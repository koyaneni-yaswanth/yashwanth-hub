/**
 * Shared HTTP helpers for API routes: an origin allowlist for CORS and an
 * error summary that is safe to log.
 */

/** Production, this project's Vercel previews, local dev and the Capacitor Android app. */
const STATIC_ORIGINS = new Set([
  'https://yashwanth-hub.vercel.app',
  'capacitor://localhost',
  'https://localhost',
  'http://localhost',
]);
const PATTERNS = [
  /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
  /^https:\/\/yashwanth-[a-z0-9-]+-koyaneniyaswanth-9270s-projects\.vercel\.app$/,
];

export function isAllowedOrigin(origin: string | undefined | null): boolean {
  if (!origin) return false;
  if (STATIC_ORIGINS.has(origin)) return true;
  const extra = (process.env.ALLOWED_ORIGINS || '').split(',').map((o) => o.trim()).filter(Boolean);
  if (extra.includes(origin)) return true;
  return PATTERNS.some((re) => re.test(origin));
}

/**
 * Sets CORS headers only for allowed origins (no wildcard). Requests without an
 * Origin (same-origin, server-to-server webhooks, Vercel cron) are unaffected.
 */
export function applyCors(req: any, res: any, methods: string, headers = 'Content-Type, Authorization'): void {
  const origin = req.headers?.origin as string | undefined;
  res.setHeader('Vary', 'Origin');
  if (isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Methods', methods);
    res.setHeader('Access-Control-Allow-Headers', headers);
  }
}

/**
 * Returns the request body exactly as it was sent, for signature checks.
 * With `config.api.bodyParser = false` Vercel leaves the stream unread, so the
 * bytes are read here and `req.body` is filled with the parsed JSON for the rest
 * of the handler. When a body was already provided (tests, other runtimes), a
 * string or Buffer is used as-is; only a pre-parsed object falls back to
 * re-serialising, which cannot match a signature over different bytes.
 */
export async function readRawBody(req: any): Promise<string> {
  if (typeof req.rawBody === 'string') return req.rawBody;
  if (Buffer.isBuffer(req.rawBody)) return req.rawBody.toString('utf8');
  const existing = req.body;
  if (typeof existing === 'string') {
    req.rawBody = existing;
    return existing;
  }
  if (Buffer.isBuffer(existing)) {
    req.rawBody = existing.toString('utf8');
    return req.rawBody;
  }
  if (existing === undefined && typeof req.on === 'function' && req.readable !== false) {
    const chunks: Buffer[] = [];
    await new Promise<void>((resolve, reject) => {
      req.on('data', (c: Buffer | string) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
      req.on('end', () => resolve());
      req.on('error', reject);
    });
    const raw = Buffer.concat(chunks).toString('utf8');
    req.rawBody = raw;
    try {
      req.body = raw ? JSON.parse(raw) : {};
    } catch {
      req.body = raw;
    }
    return raw;
  }
  return JSON.stringify(existing ?? {});
}

/** A loggable summary of an error: code and message only, never request config, headers or bodies. */
export function safeError(err: any): string {
  const code = err?.response?.data?.error || err?.code || err?.status || err?.name || 'error';
  const message = String(err?.message || '').slice(0, 300);
  return `${typeof code === 'string' ? code : JSON.stringify(code)} - ${message}`;
}
