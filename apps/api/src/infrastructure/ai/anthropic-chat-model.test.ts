import Anthropic from '@anthropic-ai/sdk';
import { describe, expect, it } from 'vitest';
import { AnthropicChatModel, supportsAdaptiveThinking } from './anthropic-chat-model';
import type { ChatModelRequest } from './chat-model';

/** A client that answers every request with one fixed message and records the request. */
function fakeClient(content: unknown[], stopReason = 'tool_use') {
  const requests: Record<string, unknown>[] = [];
  const client = {
    beta: {
      messages: {
        stream: (body: Record<string, unknown>) => {
          requests.push(body);
          return {
            // Streams the start of every block, as the API does.
            on: (name: string, handler: (event: unknown) => void) => {
              if (name === 'streamEvent')
                content.forEach((block, index) =>
                  handler({ type: 'content_block_start', index, content_block: block }),
                );
            },
            finalMessage: () =>
              Promise.resolve({
                content,
                stop_reason: stopReason,
                usage: { iterations: [{ type: 'message' }, { type: 'fallback_message' }] },
              }),
          };
        },
      },
    },
  } as unknown as Anthropic;
  return { client, requests };
}

const request = (overrides: Partial<ChatModelRequest> = {}): ChatModelRequest => ({
  system: { stable: 'System', dynamic: 'Heute' },
  tools: [
    { name: 'financing', description: 'Rechnet', inputSchema: { type: 'object' }, strict: true },
    { name: 'search_cars', description: 'Sucht', inputSchema: { type: 'object' }, strict: false },
  ],
  messages: [{ role: 'user', text: 'Hallo' }],
  webSearch: null,
  signal: new AbortController().signal,
  onText: () => undefined,
  ...overrides,
});

const webSearch = { maxUses: 2, blockedDomains: ['mobile.de', 'kleinanzeigen.de'] };
const cite = (url: string, title: string | null) => ({
  type: 'web_search_result_location',
  url,
  title,
  cited_text: 'Zitat',
  encrypted_index: 'e',
});

describe('AnthropicChatModel', () => {
  it('runs only the tool calls of the model that answered after a fallback', async () => {
    const { client } = fakeClient([
      { type: 'thinking', thinking: '', signature: 'a' },
      { type: 'text', text: 'Ich rechne ' },
      { type: 'tool_use', id: 'declined', name: 'financing', input: { price_eur: 1 } },
      { type: 'fallback', model: 'claude-opus-5' },
      { type: 'text', text: 'das durch.' },
      { type: 'tool_use', id: 'kept', name: 'financing', input: { price_eur: 2 } },
    ]);
    const model = new AnthropicChatModel({
      apiKey: 'x',
      model: 'claude-opus-5-5',
      effort: 'low',
      client,
    });
    const turn = await model.turn(request());
    expect(turn.toolCalls.map((call) => call.id)).toEqual(['kept']);
    expect(turn.fallback).toBe(true);
    expect((turn.raw as { type: string }[]).map((block) => block.type)).toEqual([
      'text',
      'text',
      'tool_use',
    ]);
  });

  it('marks only the tools meant to be strict', async () => {
    const { client, requests } = fakeClient([{ type: 'text', text: 'Hallo' }], 'end_turn');
    const model = new AnthropicChatModel({
      apiKey: 'x',
      model: 'claude-opus-5-5',
      effort: 'low',
      client,
    });
    await model.turn(request());
    expect(requests[0]?.tools).toMatchObject([
      { name: 'financing', strict: true },
      { name: 'search_cars', strict: false },
    ]);
  });

  it('offers the web search with its limit, without marketplaces, from Germany', async () => {
    const { client, requests } = fakeClient([{ type: 'text', text: 'Hallo' }], 'end_turn');
    const model = new AnthropicChatModel({
      apiKey: 'x',
      model: 'claude-opus-5-5',
      effort: 'low',
      client,
    });
    await model.turn(request({ webSearch: { ...webSearch, maxUses: 1 } }));
    expect((requests[0]?.tools as unknown[]).at(-1)).toEqual({
      type: 'web_search_20260318',
      name: 'web_search',
      max_uses: 1,
      blocked_domains: ['mobile.de', 'kleinanzeigen.de'],
      user_location: { type: 'approximate', country: 'DE', timezone: 'Europe/Berlin' },
      allowed_callers: ['direct'],
    });
    await model.turn(request());
    expect(requests[1]?.tools).toHaveLength(2);
  });

  it('tells the cited pages once each, and when each search starts', async () => {
    const { client } = fakeClient([
      { type: 'server_tool_use', id: 's1', name: 'web_search', input: { query: 'sportlich' } },
      { type: 'web_search_tool_result', tool_use_id: 's1', content: [] },
      { type: 'text', text: 'Zum Beispiel ', citations: null },
      {
        type: 'text',
        text: 'der Mazda MX-5',
        citations: [
          cite('https://a.example/x', 'Sportliche Autos'),
          cite('https://a.example/x', 'A'),
        ],
      },
      { type: 'text', text: ' und der Golf GTI.', citations: [cite('https://b.example/', null)] },
      { type: 'server_tool_use', id: 's2', name: 'web_search', input: { query: 'mehr' } },
      { type: 'tool_use', id: 'c1', name: 'search_cars', input: {} },
    ]);
    const model = new AnthropicChatModel({
      apiKey: 'x',
      model: 'claude-opus-5-5',
      effort: 'low',
      client,
    });
    let started = 0;
    const turn = await model.turn(
      request({
        webSearch,
        onSearch: () => {
          started += 1;
        },
      }),
    );
    // Each search says it starts.
    expect(started).toBe(2);
    expect(turn.text).toBe('Zum Beispiel der Mazda MX-5 und der Golf GTI.');
    expect(turn.sources).toEqual([
      { url: 'https://a.example/x', title: 'Sportliche Autos' },
      { url: 'https://b.example/', title: '' },
    ]);
    expect(turn.toolCalls.map((call) => call.id)).toEqual(['c1']);
  });

  it('goes on after a paused turn, and sends no citations of searches it drops', async () => {
    const { client } = fakeClient(
      [
        { type: 'text', text: 'Laut Test ', citations: [cite('https://a.example/', 'A')] },
        { type: 'server_tool_use', id: 's1', name: 'web_search', input: { query: 'x' } },
        { type: 'web_search_tool_result', tool_use_id: 's1', content: [] },
        { type: 'fallback', model: 'claude-opus-5' },
        { type: 'text', text: 'passt das.' },
      ],
      'pause_turn',
    );
    const model = new AnthropicChatModel({
      apiKey: 'x',
      model: 'claude-opus-5-5',
      effort: 'low',
      client,
    });
    let started = 0;
    const turn = await model.turn(
      request({
        webSearch,
        onSearch: () => {
          started += 1;
        },
      }),
    );
    expect(turn.stop).toBe('pause');
    expect(turn.raw).toEqual([
      { type: 'text', text: 'Laut Test ', citations: null },
      { type: 'text', text: 'passt das.' },
    ]);
    // The declined model's search was run and costs; its text is shown with its source.
    expect(started).toBe(1);
    expect(turn.sources).toEqual([{ url: 'https://a.example/', title: 'A' }]);
  });

  it('falls back to the basic request once the API rejects the full one, and says why', async () => {
    const bodies: Record<string, unknown>[] = [];
    const rejected: string[] = [];
    const client = {
      beta: {
        messages: {
          stream: (body: Record<string, unknown>) => {
            bodies.push(body);
            const tools = body.tools as Record<string, unknown>[];
            const full = tools.some((tool) => 'strict' in tool);
            return {
              on: () => undefined,
              finalMessage: () =>
                full
                  ? Promise.reject(
                      new Anthropic.BadRequestError(
                        400,
                        {
                          type: 'error',
                          error: {
                            type: 'invalid_request_error',
                            message: 'tools.0: unsupported field',
                          },
                        },
                        'tools.0: unsupported field',
                        new Headers(),
                      ),
                    )
                  : Promise.resolve({
                      content: [{ type: 'text', text: 'Hallo' }],
                      stop_reason: 'end_turn',
                      usage: {},
                    }),
            };
          },
        },
      },
    } as unknown as Anthropic;
    const model = new AnthropicChatModel({
      apiKey: 'x',
      model: 'claude-opus-5-5',
      effort: 'low',
      client,
      onRejected: (detail) => rejected.push(detail),
    });
    expect((await model.turn(request({ webSearch }))).text).toBe('Hallo');
    expect(rejected).toHaveLength(1);
    expect(rejected[0]).toContain('tools.0: unsupported field');
    expect(bodies[0]).toMatchObject({ thinking: { type: 'adaptive' } });
    for (const key of ['cache_control', 'fallbacks', 'thinking', 'output_config'])
      expect(bodies[1]).not.toHaveProperty(key);
    expect(typeof bodies[1]?.system).toBe('string');
    // The basic request does without the web search.
    expect(bodies[1]?.tools).toHaveLength(2);
    // Later turns go straight to the basic request.
    await model.turn(request());
    expect(bodies).toHaveLength(3);
    expect(bodies[2]?.tools).toEqual([
      { name: 'financing', description: 'Rechnet', input_schema: { type: 'object' } },
      { name: 'search_cars', description: 'Sucht', input_schema: { type: 'object' } },
    ]);
  });

  it('sends the photo of the newest message as an image before its text', async () => {
    const { client, requests } = fakeClient([{ type: 'text', text: 'Eine Delle.' }], 'end_turn');
    const model = new AnthropicChatModel({
      apiKey: 'x',
      model: 'claude-opus-5-5',
      effort: 'low',
      client,
    });
    await model.turn({
      ...request(),
      messages: [
        {
          role: 'user',
          text: 'Was ist das?\n\n[Foto]',
          photo: { mediaType: 'image/jpeg', data: 'AAAA' },
        },
      ],
    });
    expect(requests[0]?.messages).toEqual([
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: 'AAAA' } },
          { type: 'text', text: 'Was ist das?\n\n[Foto]' },
        ],
      },
    ]);
  });

  it('keeps the full request when the basic one is rejected too (say, a broken photo)', async () => {
    let calls = 0;
    const client = {
      beta: {
        messages: {
          stream: () => {
            calls += 1;
            return {
              on: () => undefined,
              finalMessage: () =>
                calls <= 2
                  ? Promise.reject(
                      new Anthropic.BadRequestError(
                        400,
                        {
                          type: 'error',
                          error: {
                            type: 'invalid_request_error',
                            message: 'Could not process image',
                          },
                        },
                        'Could not process image',
                        new Headers(),
                      ),
                    )
                  : Promise.resolve({
                      content: [{ type: 'text', text: 'Hallo' }],
                      stop_reason: 'end_turn',
                      usage: {},
                    }),
            };
          },
        },
      },
    } as unknown as Anthropic;
    const bodies: Record<string, unknown>[] = [];
    const recording = {
      beta: {
        messages: {
          stream: (body: Record<string, unknown>) => {
            bodies.push(body);
            return client.beta.messages.stream(body as never);
          },
        },
      },
    } as unknown as Anthropic;
    const model = new AnthropicChatModel({
      apiKey: 'x',
      model: 'claude-opus-5-5',
      effort: 'low',
      client: recording,
    });
    await expect(model.turn(request())).rejects.toThrow();
    // The next message goes out in full again.
    expect((await model.turn(request())).text).toBe('Hallo');
    expect(bodies[2]).toMatchObject({ thinking: { type: 'adaptive' } });
  });

  it('thinks adaptively only on models that can', async () => {
    expect(supportsAdaptiveThinking('claude-opus-5-5')).toBe(true);
    expect(supportsAdaptiveThinking('claude-sonnet-4-6')).toBe(true);
    expect(supportsAdaptiveThinking('claude-haiku-5-5')).toBe(true);
    expect(supportsAdaptiveThinking('claude-fable-5-1')).toBe(true);
    expect(supportsAdaptiveThinking('claude-haiku-4-5')).toBe(false);
    expect(supportsAdaptiveThinking('claude-sonnet-4-5-20250929')).toBe(false);
    expect(supportsAdaptiveThinking('claude-opus-4-1')).toBe(false);
    expect(supportsAdaptiveThinking('something-else')).toBe(false);

    const { client, requests } = fakeClient([{ type: 'text', text: 'Hallo' }], 'end_turn');
    const model = new AnthropicChatModel({
      apiKey: 'x',
      model: 'claude-haiku-4-5',
      effort: 'low',
      client,
    });
    await model.turn(request());
    expect(requests[0]).not.toHaveProperty('thinking');
    expect(requests[0]).not.toHaveProperty('output_config');
  });
});
