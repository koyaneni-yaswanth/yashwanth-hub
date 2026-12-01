import test from 'node:test';
import assert from 'node:assert/strict';

const {
  buildProviderExecutionChain,
  detectConfiguredProviders,
  probeAllProviders,
} = await import('../api/_lib/aiProviderAdapters.ts');
const { LocalAgentClient } = await import('../src/services/ai/localAgentClient.ts');

test('1. Missing API keys report not_configured without breaking health check', async () => {
  const mockFetch = async () => new Response(JSON.stringify({ data: [] }), { status: 200 });
  const cfg = detectConfiguredProviders({});
  assert.equal(cfg.gemini, false);
  assert.equal(cfg.openai, false);
  assert.equal(cfg.anthropic, false);
  assert.equal(cfg.openrouter, false);
  assert.equal(cfg.huggingface, false);
  assert.equal(cfg.ollama, false);

  const reports = await probeAllProviders({}, mockFetch, 1000);
  const anthropic = reports.find((r) => r.id === 'anthropic');
  assert.equal(anthropic?.status, 'not_configured');
});

test('2. HUGGINGFACE_API_KEY and HF_TOKEN aliases are both detected', () => {
  assert.equal(detectConfiguredProviders({ HUGGINGFACE_API_KEY: 'hf_test_123' }).huggingface, true);
  assert.equal(detectConfiguredProviders({ HF_TOKEN: 'hf_test_456' }).huggingface, true);
});

test('3. Invalid API key (401) reports degraded status without leaking key', async () => {
  const secretKey = 'sk-super-secret-invalid-key-999';
  const mockFetch = async () =>
    new Response(JSON.stringify({ error: { message: 'Invalid API key' } }), { status: 401 });
  const reports = await probeAllProviders({ OPENAI_API_KEY: secretKey }, mockFetch, 1000);
  const openai = reports.find((r) => r.id === 'openai');
  assert.equal(openai?.status, 'degraded');
  assert.equal(JSON.stringify(reports).includes(secretKey), false, 'secret must never appear in report');
});

test('4. Successful connection (200) reports connected with discovered models', async () => {
  const mockFetch = async (url) => {
    const u = String(url);
    if (u.includes('generativelanguage.googleapis.com')) {
      return new Response(JSON.stringify({ models: [{ name: 'models/gemini-2.5-flash' }] }), { status: 200 });
    }
    return new Response(JSON.stringify({ data: [{ id: 'gpt-4o-mini' }] }), { status: 200 });
  };
  const reports = await probeAllProviders(
    { GEMINI_API_KEY: 'gm_ok', OPENAI_API_KEY: 'sk_ok' },
    mockFetch,
    1000
  );
  assert.equal(reports.find((r) => r.id === 'gemini')?.status, 'connected');
  assert.equal(reports.find((r) => r.id === 'openai')?.status, 'connected');
});

test('5. Provider timeout (AbortError) reports unreachable cleanly', async () => {
  const mockFetch = async () => {
    const err = new Error('The operation was aborted');
    err.name = 'AbortError';
    throw err;
  };
  const reports = await probeAllProviders({ OPENROUTER_API_KEY: 'or_ok' }, mockFetch, 1000);
  const or = reports.find((r) => r.id === 'openrouter');
  assert.equal(or?.status, 'unreachable');
});

test('6. Rate limiting (429) marks provider degraded without crashing', async () => {
  const mockFetch = async () => new Response('Rate limit exceeded', { status: 429 });
  const reports = await probeAllProviders({ ANTHROPIC_API_KEY: 'ant_ok' }, mockFetch, 1000);
  const ant = reports.find((r) => r.id === 'anthropic');
  assert.equal(ant?.status, 'degraded');
});

test('7. Malformed JSON response from provider is caught gracefully', async () => {
  const mockFetch = async () => new Response('<<<NOT_JSON>>>', { status: 200 });
  const reports = await probeAllProviders({ OPENAI_API_KEY: 'sk_ok' }, mockFetch, 1000);
  const openai = reports.find((r) => r.id === 'openai');
  assert.ok(openai);
  assert.equal(openai.status, 'connected');
});

test('8. Fallback chain prioritizes preferred provider then other configured providers', () => {
  const chain = buildProviderExecutionChain(
    'openai',
    {
      gemini: true,
      openai: true,
      anthropic: false,
      openrouter: true,
      huggingface: false,
      ollama: false,
    }
  );
  assert.equal(chain[0], 'openai');
  assert.equal(chain.includes('gemini'), true);
  assert.equal(chain.includes('openrouter'), true);
});

test('9. Ollama offline reports unreachable when OLLAMA_BASE_URL is set', async () => {
  const mockFetch = async () => {
    throw new Error('connect ECONNREFUSED 127.0.0.1:11434');
  };
  const reports = await probeAllProviders(
    { OLLAMA_BASE_URL: 'http://127.0.0.1:11434' },
    mockFetch,
    1000
  );
  const ollama = reports.find((r) => r.id === 'ollama');
  assert.equal(ollama?.status, 'unreachable');
});

test('10. LocalAgentClient reports offline cleanly when local runtime is disconnected', async () => {
  const orig = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new Error('ECONNREFUSED');
  };
  try {
    const health = await LocalAgentClient.probeHealth();
    assert.equal(health.online, false);
  } finally {
    globalThis.fetch = orig;
  }
});
