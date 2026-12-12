/**
 * Parser for OpenAI-compatible `chat/completions` Server-Sent Event streams
 * (OpenAI, OpenRouter, Hugging Face Router, Ollama, FreeLLMAPI).
 *
 * Emits text deltas as they arrive and reassembles tool calls, whose name and
 * JSON arguments arrive in fragments keyed by `index`.
 */

export interface StreamedToolCall {
  id: string;
  type: 'function';
  function: { name: string; arguments: string };
}

export interface OpenAiStreamResult {
  text: string;
  toolCalls: StreamedToolCall[];
  finishReason: string | null;
  usage: { prompt_tokens: number; completion_tokens: number } | null;
  model: string | null;
}

/** Error reported inside the stream body (some routers send `{"error":{...}}` frames mid-stream). */
export class StreamPayloadError extends Error {
  readonly status: number | null;
  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = 'StreamPayloadError';
    this.status = status;
  }
}

export async function parseOpenAiCompatibleStream(
  body: ReadableStream<Uint8Array>,
  onTextDelta?: (delta: string) => void
): Promise<OpenAiStreamResult> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let text = '';
  let finishReason: string | null = null;
  let usage: OpenAiStreamResult['usage'] = null;
  let model: string | null = null;
  const calls = new Map<number, StreamedToolCall>();

  const handleData = (payload: string) => {
    if (!payload || payload === '[DONE]') return;
    let chunk: any;
    try {
      chunk = JSON.parse(payload);
    } catch {
      return; // partial or non-JSON keep-alive frame
    }
    if (chunk?.error) {
      const e = chunk.error;
      throw new StreamPayloadError(
        typeof e === 'string' ? e : e?.message || 'Upstream stream error',
        typeof e?.code === 'number' ? e.code : typeof e?.status === 'number' ? e.status : null
      );
    }
    if (chunk?.model && !model) model = String(chunk.model);
    if (chunk?.usage) {
      usage = {
        prompt_tokens: Number(chunk.usage.prompt_tokens || 0),
        completion_tokens: Number(chunk.usage.completion_tokens || 0),
      };
    }
    const choice = chunk?.choices?.[0];
    if (!choice) return;
    if (choice.finish_reason) finishReason = String(choice.finish_reason);
    const delta = choice.delta || choice.message || {};
    if (typeof delta.content === 'string' && delta.content.length > 0) {
      text += delta.content;
      onTextDelta?.(delta.content);
    }
    if (Array.isArray(delta.tool_calls)) {
      for (const tc of delta.tool_calls) {
        const idx = typeof tc.index === 'number' ? tc.index : calls.size;
        const cur = calls.get(idx) || { id: '', type: 'function' as const, function: { name: '', arguments: '' } };
        if (tc.id) cur.id = String(tc.id);
        if (tc.function?.name) cur.function.name += String(tc.function.name);
        if (tc.function?.arguments) cur.function.arguments += String(tc.function.arguments);
        calls.set(idx, cur);
      }
    }
  };

  const flushEvent = (eventText: string) => {
    const dataLines = eventText
      .split(/\r?\n/)
      .filter((l) => l.startsWith('data:'))
      .map((l) => l.slice(5).replace(/^ /, ''));
    if (dataLines.length) handleData(dataLines.join('\n').trim());
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let sep: RegExpExecArray | null;
    const sepRe = /\r?\n\r?\n/;
    while ((sep = sepRe.exec(buffer))) {
      const eventText = buffer.slice(0, sep.index);
      buffer = buffer.slice(sep.index + sep[0].length);
      flushEvent(eventText);
    }
  }
  buffer += decoder.decode();
  if (buffer.trim()) flushEvent(buffer);

  const toolCalls = Array.from(calls.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([i, c]) => ({ ...c, id: c.id || `call_${i}` }))
    .filter((c) => c.function.name);

  return { text, toolCalls, finishReason, usage, model };
}
