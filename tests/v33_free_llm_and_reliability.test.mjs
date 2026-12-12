import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import crypto from 'node:crypto';

process.env.AI_LOG_SILENT = '1';

const {
  ProviderError,
  classifyHttpError,
  classifyThrown,
  parseRetryAfterMs,
  withProviderRetries,
  errorFromResponse,
} = await import('../api/_lib/providerErrors.ts');
const { parseOpenAiCompatibleStream, StreamPayloadError } = await import('../api/_lib/openAiCompatStream.ts');
const { detectConfiguredProviders, buildProviderExecutionChain, probeAllProviders, AI_PROVIDER_REGISTRY } = await import(
  '../api/_lib/aiProviderAdapters.ts'
);
const { createAiChatHandler } = await import('../api/ai/chat.ts');
const { readRawBody } = await import('../api/_lib/http.ts');
const { verifyNeoSapienWebhookSignature } = await import('../api/neosapien/mcp.ts');
const { resolveAuthenticatedUser, isLocalDevOwnerRequest } = await import('../api/_lib/db.ts');

const AI_ENV_KEYS = [
  'GEMINI_API_KEY',
  'OPENAI_API_KEY',
  'ANTHROPIC_API_KEY',
  'OPENROUTER_API_KEY',
  'HF_TOKEN',
  'HUGGINGFACE_API_KEY',
  'OLLAMA_BASE_URL',
  'FREELLMAPI_API_KEY',
  'FREELLMAPI_BASE_URL',
];

async function withEnv(vars, fn) {
  const saved = {};
  for (const k of AI_ENV_KEYS) {
    saved[k] = process.env[k];
    delete process.env[k];
  }
  Object.assign(process.env, vars);
  try {
    return await fn();
  } finally {
    for (const k of AI_ENV_KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
}

function sseResponse(frames, { status = 200 } = {}) {
  const enc = new TextEncoder();
  const body = new ReadableStream({
    start(controller) {
      for (const f of frames) controller.enqueue(enc.encode(f));
      controller.close();
    },
  });
  return new Response(body, { status, headers: { 'Content-Type': 'text/event-stream' } });
}

const delta = (content) => `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`;

function authedDb() {
  const chain = new Proxy(function () {}, {
    get: (_t, k) => (k === 'then' ? (ok) => ok({ data: [], error: null }) : chain),
    apply: () => chain,
  });
  return {
    auth: { getUser: async () => ({ data: { user: { id: 'owner-1', email: 'owner@test.dev' } }, error: null }) },
    from: () => chain,
  };
}

/** Response double that records SSE frames and supports the 'close' listener. */
function streamRes() {
  const listeners = {};
  const out = { code: 200, headers: {}, frames: [], body: null, ended: false };
  const res = {
    statusCode: 200,
    writableEnded: false,
    headersSent: false,
    setHeader: (k, v) => {
      out.headers[k.toLowerCase()] = v;
    },
    status(c) {
      out.code = c;
      this.statusCode = c;
      return this;
    },
    json(b) {
      out.body = b;
      this.writableEnded = true;
      return this;
    },
    write(chunk) {
      this.headersSent = true;
      for (const part of String(chunk).split('\n\n')) {
        if (part.startsWith('data: ')) out.frames.push(JSON.parse(part.slice(6)));
      }
      return true;
    },
    end() {
      out.ended = true;
      this.writableEnded = true;
      return this;
    },
    on(evt, fn) {
      (listeners[evt] ||= []).push(fn);
    },
    emit(evt) {
      for (const fn of listeners[evt] || []) fn();
    },
  };
  return { res, out };
}

const chatReq = (body, headers = { authorization: 'Bearer user-jwt' }) => ({
  method: 'POST',
  query: {},
  headers,
  body: { workspaceSnapshot: { tasks: [], projects: [] }, ...body },
});

// ---------------------------------------------------------------------------
// ProviderError taxonomy
// ---------------------------------------------------------------------------

test('ProviderError classifies all 9 failure types', () => {
  assert.equal(classifyHttpError(401, 'invalid api key', 'X').type, 'AUTH');
  assert.equal(classifyHttpError(429, 'You exceeded your current quota', 'X').type, 'QUOTA');
  assert.equal(classifyHttpError(402, 'payment required', 'X').type, 'QUOTA');
  assert.equal(classifyHttpError(429, 'slow down', 'X').type, 'RATE_LIMIT');
  assert.equal(classifyHttpError(408, 'timeout', 'X').type, 'TIMEOUT');
  assert.equal(classifyHttpError(400, 'messages must not be empty', 'X').type, 'BAD_REQUEST');
  assert.equal(classifyHttpError(400, 'The model gpt-9 does not exist', 'X').type, 'MODEL_NOT_FOUND');
  assert.equal(classifyHttpError(404, 'not found', 'X').type, 'MODEL_NOT_FOUND');
  assert.equal(classifyHttpError(503, 'overloaded', 'X').type, 'UPSTREAM_5XX');
  assert.equal(classifyThrown(new TypeError('fetch failed'), 'X').type, 'NETWORK');
  assert.equal(classifyThrown(Object.assign(new Error('x'), { name: 'TimeoutError' }), 'X').type, 'TIMEOUT');
  assert.equal(classifyThrown(Object.assign(new Error('x'), { name: 'AbortError' }), 'X').type, 'ABORTED');

  assert.equal(classifyHttpError(429, 'slow', 'X').retryable, true);
  assert.equal(classifyHttpError(401, 'bad key', 'X').retryable, false);
  assert.equal(classifyHttpError(401, 'bad key', 'X').permanent, true);
  assert.equal(classifyHttpError(400, 'bad', 'X').retryable, false);
});

test('Retry-After is parsed as seconds or HTTP date', async () => {
  assert.equal(parseRetryAfterMs('3'), 3000);
  assert.equal(parseRetryAfterMs('Wed, 01 Jan 2025 00:00:10 GMT', Date.parse('Wed, 01 Jan 2025 00:00:00 GMT')), 10000);
  assert.equal(parseRetryAfterMs(null), null);
  assert.equal(parseRetryAfterMs('soon'), null);

  const resp = new Response(JSON.stringify({ error: { message: 'Too many requests' } }), {
    status: 429,
    headers: { 'Retry-After': '2' },
  });
  const err = await errorFromResponse(resp, 'OpenAI');
  assert.equal(err.type, 'RATE_LIMIT');
  assert.equal(err.retryAfterMs, 2000);
  assert.match(err.message, /Too many requests/);
});

test('withProviderRetries retries only transient errors and honours Retry-After', async () => {
  const delays = [];
  const sleep = async (ms) => {
    delays.push(ms);
  };

  let calls = 0;
  const value = await withProviderRetries(
    'p',
    async () => {
      calls++;
      if (calls === 1) throw new ProviderError('RATE_LIMIT', 'slow', { retryAfterMs: 1500 });
      return 'ok';
    },
    { sleep }
  );
  assert.equal(value, 'ok');
  assert.deepEqual(delays, [1500]);

  calls = 0;
  await assert.rejects(
    withProviderRetries('p', async () => {
      calls++;
      throw new ProviderError('AUTH', 'bad key');
    }, { sleep }),
    (e) => e.type === 'AUTH'
  );
  assert.equal(calls, 1, 'AUTH is never retried');

  calls = 0;
  await assert.rejects(
    withProviderRetries('p', async () => {
      calls++;
      throw new ProviderError('RATE_LIMIT', 'slow', { retryAfterMs: 60000 });
    }, { sleep, maxDelayMs: 8000 }),
    (e) => e.type === 'RATE_LIMIT'
  );
  assert.equal(calls, 1, 'a Retry-After longer than the budget fails over instead of waiting');

  calls = 0;
  await assert.rejects(
    withProviderRetries('p', async () => {
      calls++;
      throw new ProviderError('UPSTREAM_5XX', 'boom');
    }, { sleep, canRetry: () => false }),
    (e) => e.type === 'UPSTREAM_5XX'
  );
  assert.equal(calls, 1, 'canRetry veto (tokens already streamed) stops retries');
});

// ---------------------------------------------------------------------------
// OpenAI-compatible SSE parser
// ---------------------------------------------------------------------------

test('SSE parser streams text deltas and reassembles fragmented tool calls', async () => {
  const frames = [
    `data: ${JSON.stringify({ model: 'gemini-3.5-flash-lite', choices: [{ delta: { content: 'Hel' } }] })}\n\n`,
    delta('lo'),
    `data: ${JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, id: 'call_a', function: { name: 'list_', arguments: '{"sta' } }] } }] })}\n\n`,
    `data: ${JSON.stringify({ choices: [{ delta: { tool_calls: [{ index: 0, function: { name: 'tasks', arguments: 'tus":"open"}' } }] }, finish_reason: 'tool_calls' }] })}\n\n`,
    `data: ${JSON.stringify({ choices: [], usage: { prompt_tokens: 11, completion_tokens: 7 } })}\n\n`,
    'data: [DONE]\n\n',
  ];
  const seen = [];
  const out = await parseOpenAiCompatibleStream(sseResponse(frames).body, (d) => seen.push(d));
  assert.deepEqual(seen, ['Hel', 'lo']);
  assert.equal(out.text, 'Hello');
  assert.equal(out.model, 'gemini-3.5-flash-lite');
  assert.equal(out.finishReason, 'tool_calls');
  assert.deepEqual(out.usage, { prompt_tokens: 11, completion_tokens: 7 });
  assert.equal(out.toolCalls.length, 1);
  assert.equal(out.toolCalls[0].function.name, 'list_tasks');
  assert.deepEqual(JSON.parse(out.toolCalls[0].function.arguments), { status: 'open' });
});

test('SSE parser surfaces an error frame sent mid-stream', async () => {
  const frames = [delta('partial'), `data: ${JSON.stringify({ error: { message: 'upstream died', code: 502 } })}\n\n`];
  await assert.rejects(parseOpenAiCompatibleStream(sseResponse(frames).body), (e) => e instanceof StreamPayloadError && e.status === 502);
});

// ---------------------------------------------------------------------------
// FreeLLMAPI provider
// ---------------------------------------------------------------------------

test('FreeLLMAPI is detected from FREELLMAPI_API_KEY, never private, and probed against its base URL', async () => {
  assert.equal(detectConfiguredProviders({}).freellmapi, false);
  const cfg = detectConfiguredProviders({ FREELLMAPI_API_KEY: 'free-key' });
  assert.equal(cfg.freellmapi, true);
  assert.equal(AI_PROVIDER_REGISTRY.freellmapi.capabilities.localPrivate, false);
  assert.deepEqual(buildProviderExecutionChain('auto', cfg), ['freellmapi']);

  let probedUrl = '';
  let probedAuth = '';
  const reports = await probeAllProviders(
    { FREELLMAPI_API_KEY: 'free-key', FREELLMAPI_BASE_URL: 'http://127.0.0.1:31415/v1/' },
    async (url, init) => {
      if (String(url).includes('31415')) {
        probedUrl = String(url);
        probedAuth = init?.headers?.Authorization || '';
        return new Response(JSON.stringify({ data: [{ id: 'auto' }, { id: 'gemini-2.5-flash' }] }), { status: 200 });
      }
      return new Response('{}', { status: 401 });
    },
    1000
  );
  const free = reports.find((r) => r.id === 'freellmapi');
  assert.equal(probedUrl, 'http://127.0.0.1:31415/v1/models');
  assert.equal(probedAuth, 'Bearer free-key');
  assert.equal(free.status, 'connected');
  assert.equal(free.discoveredModelsCount, 2);
});

test('Chat streams real FreeLLMAPI tokens and reports the provider in the done event', async () => {
  await withEnv({ FREELLMAPI_API_KEY: 'free-key' }, async () => {
    let sentBody = null;
    const handler = createAiChatHandler(authedDb(), async (url, init) => {
      if (String(url) === 'http://127.0.0.1:31415/v1/chat/completions') {
        sentBody = JSON.parse(init.body);
        return sseResponse([
          `data: ${JSON.stringify({ model: 'llama-3.3-70b', choices: [{ delta: { content: 'Free ' } }] })}\n\n`,
          delta('answer.'),
          'data: [DONE]\n\n',
        ]);
      }
      return new Response('{}', { status: 404 });
    });
    const { res, out } = streamRes();
    await handler(chatReq({ prompt: 'hello', stream: true, provider: 'auto' }), res);

    assert.equal(sentBody.model, 'auto');
    assert.equal(sentBody.stream, true);
    const tokens = out.frames.filter((f) => f.type === 'token').map((f) => f.delta);
    assert.deepEqual(tokens, ['Free ', 'answer.']);
    const done = out.frames.find((f) => f.type === 'done');
    assert.equal(done.provider, 'freellmapi');
    assert.equal(done.text, 'Free answer.');
    assert.match(done.modelId, /llama-3\.3-70b/);
    assert.equal(out.ended, true);
  });
});

test('A provider failing mid-stream is replaced cleanly: reset event, then the fallback answer', async () => {
  await withEnv({ FREELLMAPI_API_KEY: 'free-key', OPENROUTER_API_KEY: 'or-key' }, async () => {
    const handler = createAiChatHandler(authedDb(), async (url) => {
      const u = String(url);
      if (u.includes('31415')) {
        return sseResponse([delta('half an ans'), `data: ${JSON.stringify({ error: { message: 'upstream died', code: 502 } })}\n\n`]);
      }
      if (u.includes('openrouter.ai')) {
        return sseResponse([delta('Complete answer.'), 'data: [DONE]\n\n']);
      }
      return new Response('{}', { status: 404 });
    });
    const { res, out } = streamRes();
    await handler(chatReq({ prompt: 'hello', stream: true, provider: 'freellmapi' }), res);

    const types = out.frames.map((f) => f.type);
    const resetAt = types.indexOf('reset');
    assert.ok(resetAt > 0, 'reset is sent after the partial tokens');
    const afterReset = out.frames.slice(resetAt + 1).filter((f) => f.type === 'token').map((f) => f.delta).join('');
    assert.equal(afterReset, 'Complete answer.');
    const done = out.frames.find((f) => f.type === 'done');
    assert.equal(done.provider, 'openrouter');
    assert.match(done.failoverNotice, /FreeLLMAPI/);
  });
});

test('Private / offline mode never falls back to a cloud provider', async () => {
  await withEnv({ FREELLMAPI_API_KEY: 'free-key', OPENROUTER_API_KEY: 'or-key', GEMINI_API_KEY: 'g-key' }, async () => {
    const called = [];
    const handler = createAiChatHandler(authedDb(), async (url) => {
      called.push(String(url));
      return new Response('{}', { status: 500 });
    });
    const { res, out } = streamRes();
    await handler(chatReq({ prompt: 'summarise my notes', privateOfflineOnly: true }), res);
    assert.equal(out.code, 200);
    assert.equal(out.body.provider, 'local_heuristic');
    assert.match(out.body.providerNotice, /Private \/ offline mode/);
    assert.deepEqual(
      called.filter((u) => /31415|openrouter|generativelanguage|openai|anthropic|huggingface/.test(u)),
      [],
      'no cloud provider was contacted'
    );
  });
});

test('Every provider failing returns a clear typed error, not a fake "no keys" notice', async () => {
  await withEnv({ FREELLMAPI_API_KEY: 'bad-key' }, async () => {
    const handler = createAiChatHandler(authedDb(), async () =>
      new Response(JSON.stringify({ error: { message: 'Invalid API key' } }), { status: 401 })
    );
    const { res, out } = streamRes();
    await handler(chatReq({ prompt: 'hello' }), res);
    assert.equal(out.body.providerMode, 'grounded_fallback_after_error');
    assert.equal(out.body.providerErrorType, 'AUTH');
    assert.match(out.body.providerNotice, /rejected the API key/);
  });
});

test('Closing the client connection aborts the upstream provider request', async () => {
  await withEnv({ FREELLMAPI_API_KEY: 'free-key' }, async () => {
    let upstreamSignal = null;
    const { res, out } = streamRes();
    const handler = createAiChatHandler(authedDb(), (url, init) => {
      upstreamSignal = init.signal;
      // Simulate the browser going away while the model is still thinking.
      setTimeout(() => res.emit('close'), 10);
      return new Promise((_resolve, reject) => {
        init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
      });
    });
    await handler(chatReq({ prompt: 'hello', stream: true }), res);
    assert.equal(upstreamSignal?.aborted, true);
    assert.equal(out.frames.some((f) => f.type === 'done'), false, 'nothing is sent to a client that left');
  });
});

// ---------------------------------------------------------------------------
// Security fixes
// ---------------------------------------------------------------------------

test('Media generation and the media job list require sign-in', async () => {
  const handler = createAiChatHandler(authedDb(), async () => new Response('{}', { status: 500 }));
  const post = streamRes();
  await handler({ method: 'POST', query: { action: 'media_generate' }, headers: {}, body: { prompt: 'a video' } }, post.res);
  assert.equal(post.out.code, 401);

  const jobs = streamRes();
  await handler({ method: 'GET', query: { action: 'media_jobs' }, headers: {} }, jobs.res);
  assert.equal(jobs.out.code, 401);
});

test('Webhook signatures are checked against the exact raw bytes', async () => {
  const secret = 'whsec_test';
  const raw = '{ "memory":  {"id": "m1", "text": "hello"} }'; // spacing a re-encode would lose
  const ts = String(Math.floor(Date.now() / 1000));
  const sig = crypto.createHmac('sha256', secret).update(`${ts}.${raw}`).digest('hex');

  const req = Object.assign(Readable.from([Buffer.from(raw)]), { headers: {}, method: 'POST' });
  const body = await readRawBody(req);
  assert.equal(body, raw);
  assert.deepEqual(req.body, { memory: { id: 'm1', text: 'hello' } });
  assert.equal(verifyNeoSapienWebhookSignature(body, ts, sig, secret).valid, true);
  // The old approach (re-serialising the parsed body) would have rejected the genuine webhook.
  assert.equal(verifyNeoSapienWebhookSignature(JSON.stringify(req.body), ts, sig, secret).valid, false);
});

test('Local dev owner mode needs the in-process marker and is ignored on Vercel', async () => {
  assert.equal(isLocalDevOwnerRequest({ headers: {} }), false);
  assert.equal(isLocalDevOwnerRequest({ headers: {}, __localDevOwner: 'true' }), false);
  assert.equal(isLocalDevOwnerRequest({ headers: {}, __localDevOwner: true }), true);

  const owner = await resolveAuthenticatedUser({ headers: {}, __localDevOwner: true });
  assert.equal(owner.authenticated, true);
  assert.equal(owner.userId, null);
  assert.equal(owner.isLocalDevOwner, true);

  const anon = await resolveAuthenticatedUser({ headers: {} });
  assert.equal(anon.authenticated, false);

  process.env.VERCEL = '1';
  try {
    assert.equal(isLocalDevOwnerRequest({ headers: {}, __localDevOwner: true }), false);
  } finally {
    delete process.env.VERCEL;
  }
});
