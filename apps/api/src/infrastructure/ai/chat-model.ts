/**
 * The language model behind the chat assistant, independent of the SDK: one
 * call is one model turn that streams text and may ask for tools. The chat
 * service runs the loop and the tools.
 */

import type { AiImageInput } from './types';

/** A tool the model may call; `inputSchema` is JSON Schema with `additionalProperties: false`. */
export interface ChatToolSpec {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  /**
   * The model's input always matches the schema. The API caps strict schemas
   * per request (24 optional parameters in all), so tools with many optional
   * fields rely on their own validation instead.
   */
  strict: boolean;
}

export interface ChatToolCall {
  id: string;
  name: string;
  input: unknown;
}

/** A page the web search found and the answer cites. */
export interface ChatSource {
  url: string;
  /** As the search returned it; may be empty. */
  title: string;
}

/**
 * Claude's web search, the same for every call of one answer: the API counts
 * the searches over the whole answer, and changed tools would break it.
 */
export interface ChatWebSearch {
  /** Searches in the whole answer. */
  maxUses: number;
  /** Never searched (subdomains included). */
  blockedDomains: readonly string[];
}

export interface ChatToolResult {
  toolUseId: string;
  content: string;
  isError: boolean;
}

export type ChatModelMessage =
  /** `photo`: only with the newest message, the one it was sent with. */
  | { role: 'user'; text: string; photo?: AiImageInput }
  /** An answer from an earlier turn, as text. */
  | { role: 'assistant'; text: string }
  /** The model's own turn within this answer, passed back unchanged (with its tool calls). */
  | { role: 'assistant_turn'; turn: ChatModelTurn }
  | { role: 'tool_results'; results: ChatToolResult[] };

export interface ChatModelTurn {
  text: string;
  toolCalls: ChatToolCall[];
  /**
   * `end`: answered; `tool_use`: wants tools; `pause`: the provider paused a long
   * turn of its own tools (send it back unchanged to go on); the rest end the answer early.
   */
  stop: 'end' | 'tool_use' | 'pause' | 'max_tokens' | 'refusal' | 'other';
  /** True when another model answered because the first one declined. */
  fallback: boolean;
  /** The provider's own content blocks, to send back unchanged. */
  raw: unknown;
  /** Pages of the web search the text cites, in order, each once. */
  sources?: ChatSource[];
  /** Web searches this turn asked for (each one costs). */
  searches?: number;
}

export interface ChatModelRequest {
  /** `stable` is cached with the tools; `dynamic` (e.g. today's date) follows it. */
  system: { stable: string; dynamic: string };
  tools: readonly ChatToolSpec[];
  messages: readonly ChatModelMessage[];
  /** Claude's web search, or null for none. */
  webSearch: ChatWebSearch | null;
  signal: AbortSignal;
  onText: (delta: string) => void;
  /** A web search starts. */
  onSearch?: () => void;
}

export interface ChatModel {
  readonly model: string;
  readonly isMock: boolean;
  turn(request: ChatModelRequest): Promise<ChatModelTurn>;
}
