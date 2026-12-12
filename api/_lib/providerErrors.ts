/**
 * One error shape for every AI provider, plus the retry policy built on it.
 *
 * Adapters throw `ProviderError`; the gateway decides from `type` alone whether to
 * retry the same provider, fail over to the next one, or stop. Nothing here
 * matches on free-form error text except the last-resort `classifyThrown`.
 */

export type ProviderErrorType =
  | 'AUTH'
  | 'RATE_LIMIT'
  | 'QUOTA'
  | 'TIMEOUT'
  | 'BAD_REQUEST'
  | 'MODEL_NOT_FOUND'
  | 'UPSTREAM_5XX'
  | 'NETWORK'
  | 'ABORTED';

const RETRYABLE: ReadonlySet<ProviderErrorType> = new Set(['RATE_LIMIT', 'UPSTREAM_5XX', 'NETWORK']);

export class ProviderError extends Error {
  readonly type: ProviderErrorType;
  readonly provider: string;
  readonly status: number | null;
  /** Server-requested wait before retrying (from Retry-After), if any. */
  readonly retryAfterMs: number | null;

  constructor(
    type: ProviderErrorType,
    message: string,
    opts: { provider?: string; status?: number | null; retryAfterMs?: number | null } = {}
  ) {
    super(message);
    this.name = 'ProviderError';
    this.type = type;
    this.provider = opts.provider || 'unknown';
    this.status = opts.status ?? null;
    this.retryAfterMs = opts.retryAfterMs ?? null;
  }

  /** Worth retrying on the same provider. AUTH, QUOTA, BAD_REQUEST etc. never are. */
  get retryable(): boolean {
    return RETRYABLE.has(this.type);
  }

  /** Wrong key or exhausted quota: open the circuit for longer than a transient failure would. */
  get permanent(): boolean {
    return this.type === 'AUTH' || this.type === 'QUOTA';
  }
}

/** Retry-After is either delay-seconds or an HTTP date. Returns milliseconds, or null when absent/invalid. */
export function parseRetryAfterMs(header: string | null | undefined, nowMs: number = Date.now()): number | null {
  if (!header) return null;
  const value = String(header).trim();
  if (/^\d+(\.\d+)?$/.test(value)) return Math.round(Number(value) * 1000);
  const dateMs = Date.parse(value);
  if (Number.isFinite(dateMs)) return Math.max(0, dateMs - nowMs);
  return null;
}

const QUOTA_RE = /\b(quota|billing|insufficient[_ ]?(funds|credits|balance)|credit balance|exceeded your current|payment required)\b/i;
const MODEL_RE = /\b(model[_ ]not[_ ]found|unknown model|no such model|model .*(does not exist|not found|is not supported|unavailable)|invalid model)\b/i;

export function classifyHttpError(
  status: number,
  message: string,
  provider: string,
  retryAfterHeader?: string | null
): ProviderError {
  const msg = message || `HTTP ${status}`;
  const retryAfterMs = parseRetryAfterMs(retryAfterHeader);
  const make = (type: ProviderErrorType) =>
    new ProviderError(type, `${provider}: ${msg}`, { provider, status, retryAfterMs });

  if (status === 401 || status === 403) return make(QUOTA_RE.test(msg) ? 'QUOTA' : 'AUTH');
  if (status === 402) return make('QUOTA');
  if (status === 404) return make('MODEL_NOT_FOUND');
  if (status === 408) return make('TIMEOUT');
  if (status === 429) return make(QUOTA_RE.test(msg) ? 'QUOTA' : 'RATE_LIMIT');
  if (status === 400 || status === 422) return make(MODEL_RE.test(msg) ? 'MODEL_NOT_FOUND' : 'BAD_REQUEST');
  if (status >= 500) return make('UPSTREAM_5XX');
  return make('BAD_REQUEST');
}

/** Reads the provider's error body (JSON or text) and classifies the failed response. */
export async function errorFromResponse(resp: Response, provider: string): Promise<ProviderError> {
  let message = '';
  try {
    const text =
      typeof resp.text === 'function'
        ? await resp.text()
        : JSON.stringify(await (resp as any).json?.().catch(() => ({})));
    try {
      const data = JSON.parse(text);
      message =
        data?.error?.message ||
        (typeof data?.error === 'string' ? data.error : '') ||
        data?.message ||
        data?.detail ||
        '';
    } catch {
      message = text.slice(0, 300);
    }
  } catch {
    /* body unreadable */
  }
  return classifyHttpError(resp.status, String(message || `HTTP ${resp.status}`), provider, resp.headers?.get?.('retry-after'));
}

/** Turns anything thrown during a provider call into a ProviderError. */
export function classifyThrown(err: any, provider: string): ProviderError {
  if (err instanceof ProviderError) return err;
  const name = String(err?.name || '');
  const message = String(err?.message || err || 'error');
  if (name === 'TimeoutError' || (name === 'AbortError' && /timeout|timed out/i.test(String(err?.cause || message)))) {
    return new ProviderError('TIMEOUT', `${provider}: request timed out`, { provider });
  }
  if (name === 'AbortError') {
    return new ProviderError('ABORTED', `${provider}: request cancelled`, { provider });
  }
  const status = message.match(/\bHTTP (\d{3})\b/)?.[1];
  if (status) return classifyHttpError(Number(status), message, provider);
  if (name === 'TypeError' || /fetch failed|ECONNREFUSED|ECONNRESET|ENOTFOUND|EAI_AGAIN|network|socket/i.test(message)) {
    return new ProviderError('NETWORK', `${provider}: ${message}`, { provider });
  }
  return new ProviderError('UPSTREAM_5XX', `${provider}: ${message}`, { provider });
}

/** A timeout signal that also fires when the caller (e.g. a disconnected client) aborts. */
export function linkedTimeoutSignal(timeoutMs: number, parent?: AbortSignal | null): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  return parent ? AbortSignal.any([timeout, parent]) : timeout;
}

export interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  /** A Retry-After longer than this is not waited out: fail over to the next provider instead. */
  maxDelayMs?: number;
  /** Absolute time (ms) after which no new attempt starts. */
  deadlineMs?: number;
  /** Extra veto, e.g. "tokens were already streamed to the user". */
  canRetry?: (err: ProviderError) => boolean;
  signal?: AbortSignal | null;
  sleep?: (ms: number) => Promise<void>;
  onRetry?: (err: ProviderError, attempt: number, delayMs: number) => void;
}

export function backoffDelayMs(attempt: number, baseMs = 300, random: () => number = Math.random): number {
  const exp = baseMs * Math.pow(2, Math.max(0, attempt));
  return Math.min(4000, Math.round(exp + random() * baseMs));
}

/**
 * Runs `fn`, retrying only RATE_LIMIT, UPSTREAM_5XX and NETWORK failures with
 * exponential backoff + jitter, honouring Retry-After. Always rejects with a ProviderError.
 */
export async function withProviderRetries<T>(
  provider: string,
  fn: (attempt: number) => Promise<T>,
  opts: RetryOptions = {}
): Promise<T> {
  const maxAttempts = opts.maxAttempts ?? 3;
  const maxDelayMs = opts.maxDelayMs ?? 8000;
  const sleep = opts.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));

  for (let attempt = 0; ; attempt++) {
    try {
      return await fn(attempt);
    } catch (raw) {
      const err = classifyThrown(raw, provider);
      if (opts.signal?.aborted) throw new ProviderError('ABORTED', `${provider}: request cancelled`, { provider });
      const last = attempt + 1 >= maxAttempts;
      if (!err.retryable || last || (opts.canRetry && !opts.canRetry(err))) throw err;
      const delay = err.retryAfterMs ?? backoffDelayMs(attempt, opts.baseDelayMs ?? 300);
      if (delay > maxDelayMs) throw err;
      if (opts.deadlineMs && Date.now() + delay >= opts.deadlineMs) throw err;
      opts.onRetry?.(err, attempt + 1, delay);
      await sleep(delay);
    }
  }
}

/** Plain-language message for the user; never includes keys or raw upstream payloads. */
export function userFacingProviderMessage(err: ProviderError, providerName: string): string {
  switch (err.type) {
    case 'AUTH':
      return `${providerName} rejected the API key. Update it in Settings → AI providers.`;
    case 'QUOTA':
      return `${providerName} quota or credits are used up.`;
    case 'RATE_LIMIT':
      return `${providerName} is rate-limiting requests right now.`;
    case 'TIMEOUT':
      return `${providerName} took too long to answer.`;
    case 'MODEL_NOT_FOUND':
      return `${providerName} does not offer the selected model.`;
    case 'BAD_REQUEST':
      return `${providerName} rejected the request.`;
    case 'UPSTREAM_5XX':
      return `${providerName} had a server error.`;
    case 'NETWORK':
      return `${providerName} could not be reached.`;
    case 'ABORTED':
      return 'Request cancelled.';
  }
}
