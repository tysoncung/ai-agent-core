import { Message, Provider, ProviderResponse, ToolCall, ToolDefinition } from "../types.js";

export interface MockProviderOptions {
  /** Optional function to produce a reply from the message history. */
  respond?: (messages: Message[]) => string;
  /** If set, the mock returns this tool call instead of a plain reply. */
  toolCall?: ToolCall;
}

/**
 * Deterministic in-process provider. Used by the test suite and the demo so
 * the kit runs with no network or API keys. Also the reference implementation
 * of the `Provider` seam for anyone writing their own backend.
 */
export class MockProvider implements Provider {
  readonly name = "mock";
  private readonly respond?: (messages: Message[]) => string;
  private readonly toolCall?: ToolCall;

  constructor(opts: MockProviderOptions = {}) {
    this.respond = opts.respond;
    this.toolCall = opts.toolCall;
  }

  async complete(messages: Message[], _tools: ToolDefinition[]): Promise<ProviderResponse> {
    const last = messages.filter((m) => m.role === "user").pop();
    const content = this.respond
      ? this.respond(messages)
      : `mock reply to: ${last?.content ?? "<empty>"}`;
    return {
      content,
      toolCalls: this.toolCall ? [this.toolCall] : undefined,
      usage: { inputTokens: 0, outputTokens: 0 },
    };
  }
}