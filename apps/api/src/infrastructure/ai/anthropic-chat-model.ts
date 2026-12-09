import Anthropic from '@anthropic-ai/sdk';
import { claudeModelFeatures, mapAnthropicError } from './anthropic-provider';
import type {
  ChatModel,
  ChatModelMessage,
  ChatModelRequest,
  ChatModelTurn,
  ChatSource,
} from './chat-model';
import { AiProviderError } from './types';

export interface AnthropicChatModelOptions {
  apiKey: string;
  model: string;
  effort: 'low' | 'medium' | 'high' | 'xhigh' | 'max';
  /** Injectable for tests. */
  client?: Anthropic;
  /** Told why the API rejected a request (no message content, only the API's reason). */
  onRejected?: (detail: string) => void;
}

/**
 * Adaptive thinking exists on Opus and Sonnet 4.6+, Haiku 5+, Fable and
 * Mythos; older models (e.g. `claude-haiku-4-5`) reject it.
 */
export function supportsAdaptiveThinking(model: string): boolean {
  const match = /^claude-(opus|sonnet|haiku|fable|mythos)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?$/.exec(
    model,
  );
  if (!match) return false;
  const [, family, major = '0', minor = '0'] = match;
  const version = Number(major) + Number(minor) / 100;
  if (family === 'fable' || family === 'mythos') return true;
  if (family === 'haiku') return version >= 5;
  return version >= 4.06;
}

/** Room for adaptive thinking and the answer; more effort thinks longer. */
const MAX_TOKENS: Record<AnthropicChatModelOptions['effort'], number> = {
  low: 8_000,
  medium: 12_000,
  high: 16_000,
  xhigh: 32_000,
  max: 32_000,
};

const STOP: Record<string, ChatModelTurn['stop']> = {
  end_turn: 'end',
  stop_sequence: 'end',
  tool_use: 'tool_use',
  pause_turn: 'pause',
  max_tokens: 'max_tokens',
  refusal: 'refusal',
};

function toParam(message: ChatModelMessage): Anthropic.Beta.BetaMessageParam {
  switch (message.role) {
    case 'user':
      return message.photo
        ? {
            role: 'user',
            content: [
              {
                type: 'image',
                source: {
                  type: 'base64',
                  media_type: message.photo.mediaType,
                  data: message.photo.data,
                },
              },
              { type: 'text', text: message.text },
            ],
          }
        : { role: 'user', content: message.text };
    case 'assistant':
      return { role: 'assistant', content: message.text };
    case 'assistant_turn':
      // Back unchanged, thinking and fallback blocks included.
      return {
        role: 'assistant',
        content: message.turn.raw as Anthropic.Beta.BetaContentBlockParam[],
      };
    case 'tool_results':
      return {
        role: 'user',
        content: message.results.map((result) => ({
          type: 'tool_result' as const,
          tool_use_id: result.toolUseId,
          content: result.content,
          is_error: result.isError,
        })),
      };
  }
}

/**
 * Claude for the chat: streamed, adaptive thinking, strict tool schemas, the
 * stable system prompt and tools cached. On models with refusal classifiers
 * the server-side fallback answers a false positive with another model.
 */
export class AnthropicChatModel implements ChatModel {
  readonly isMock = false;
  readonly model: string;
  private readonly client: Anthropic;
  private readonly effort: AnthropicChatModelOptions['effort'];
  private readonly features: ReturnType<typeof claudeModelFeatures>;
  private readonly thinking: boolean;
  private readonly onRejected: (detail: string) => void;
  /**
   * After the API rejected the full request once, the chat runs with the
   * basic form (plain tools and messages only: no thinking, effort, strict
   * schemas, eager tool streaming, caching or refusal fallback) until the
   * next restart.
   */
  private basic = false;

  constructor(options: AnthropicChatModelOptions) {
    this.model = options.model;
    this.effort = options.effort;
    this.features = claudeModelFeatures(options.model);
    this.thinking = supportsAdaptiveThinking(options.model);
    this.client = options.client ?? new Anthropic({ apiKey: options.apiKey, maxRetries: 1 });
    this.onRejected = options.onRejected ?? (() => undefined);
  }

  private body(request: ChatModelRequest, basic: boolean) {
    return {
      model: this.model,
      max_tokens: MAX_TOKENS[this.effort],
      // The conversation so far is cached too: the next step and the next message read it.
      ...(basic ? {} : { cache_control: { type: 'ephemeral' as const } }),
      ...(this.thinking && !basic ? { thinking: { type: 'adaptive' as const } } : {}),
      ...(this.features.effort && !basic ? { output_config: { effort: this.effort } } : {}),
      ...(this.features.refusalFallbacks && !basic
        ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const }
        : {}),
      system: basic
        ? `${request.system.stable}\n\n${request.system.dynamic}`
        : [
            {
              type: 'text' as const,
              text: request.system.stable,
              cache_control: { type: 'ephemeral' as const },
            },
            { type: 'text' as const, text: request.system.dynamic },
          ],
      tools: [
        ...request.tools.map((tool): Anthropic.Beta.BetaToolUnion => ({
          name: tool.name,
          description: tool.description,
          input_schema: tool.inputSchema as Anthropic.Beta.BetaTool.InputSchema,
          ...(basic ? {} : { strict: tool.strict, eager_input_streaming: true }),
        })),
        ...(request.webSearch && !basic
          ? [
              {
                type: 'web_search_20260318' as const,
                name: 'web_search' as const,
                max_uses: request.webSearch.maxUses,
                blocked_domains: [...request.webSearch.blockedDomains],
                user_location: {
                  type: 'approximate' as const,
                  country: 'DE',
                  timezone: 'Europe/Berlin',
                },
                // Called directly, not from code: every result comes back with citations.
                allowed_callers: ['direct' as const],
              },
            ]
          : []),
      ],
      messages: request.messages.map(toParam),
    };
  }

  private async send(
    request: ChatModelRequest,
    basic: boolean,
  ): Promise<Anthropic.Beta.BetaMessage> {
    const stream = this.client.beta.messages.stream(this.body(request, basic), {
      signal: request.signal,
      timeout: 90_000,
    });
    stream.on('text', (delta) => request.onText(delta));
    return stream.finalMessage();
  }

  async turn(request: ChatModelRequest): Promise<ChatModelTurn> {
    let message: Anthropic.Beta.BetaMessage;
    try {
      try {
        message = await this.send(request, this.basic);
      } catch (error) {
        // Rejected before any output: tell why and try the basic form once. It stays only
        // when it works: a request the basic form fails too (say, a broken photo) is no reason.
        if (this.basic || !(error instanceof Anthropic.BadRequestError)) throw error;
        this.onRejected(error.message.slice(0, 500));
        message = await this.send(request, true);
        this.basic = true;
      }
    } catch (error) {
      if (error instanceof Anthropic.APIError && !(error instanceof Anthropic.APIUserAbortError))
        this.onRejected(`${error.status ?? 'no status'}: ${error.message.slice(0, 500)}`);
      // A tool input that is no JSON at all ends up here too: the chat retries the turn.
      throw mapAnthropicError(error);
    }

    // After a fallback mid-answer, the declined model's thinking and tool calls
    // before the last `fallback` block are neither run nor sent back; its text stays,
    // without citations of searches that are not sent back.
    const boundary = message.content.findLastIndex((block) => block.type === 'fallback');
    const content = message.content.flatMap((block, index): Anthropic.Beta.BetaContentBlock[] => {
      if (index > boundary) return [block];
      return block.type === 'text' && boundary !== -1 ? [{ ...block, citations: null }] : [];
    });
    const text = content.flatMap((block) => (block.type === 'text' ? [block.text] : [])).join('');
    // Every search the model asked for, also the declined model's: each one costs.
    const searches = message.content.filter(
      (block) => block.type === 'server_tool_use' && block.name === 'web_search',
    );
    const answered = new Set(
      content.flatMap((block) =>
        block.type === 'web_search_tool_result' ? [block.tool_use_id] : [],
      ),
    );
    const toolCalls = content.flatMap((block) =>
      block.type === 'tool_use' ? [{ id: block.id, name: block.name, input: block.input }] : [],
    );
    const stop = STOP[message.stop_reason ?? ''] ?? 'other';
    if (stop === 'tool_use' && toolCalls.length === 0) {
      throw new AiProviderError('invalid_output', 'Tool use without a tool call');
    }
    return {
      text,
      toolCalls,
      stop,
      fallback: (message.usage.iterations ?? []).some((entry) => entry.type === 'fallback_message'),
      raw: content,
      sources: citedSources(message.content),
      searches: searches.length,
      searchPending: content.some(
        (block) =>
          block.type === 'server_tool_use' &&
          block.name === 'web_search' &&
          !answered.has(block.id),
      ),
    };
  }
}

/** The pages of the web search the text cites, in order, each once. */
function citedSources(content: readonly Anthropic.Beta.BetaContentBlock[]): ChatSource[] {
  const sources = new Map<string, ChatSource>();
  for (const block of content) {
    if (block.type !== 'text') continue;
    for (const citation of block.citations ?? []) {
      if (citation.type !== 'web_search_result_location' || sources.has(citation.url)) continue;
      sources.set(citation.url, { url: citation.url, title: citation.title ?? '' });
    }
  }
  return [...sources.values()];
}
