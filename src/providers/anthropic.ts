import { Message, Provider, ProviderResponse, ToolCall, ToolDefinition } from "../types.js";

export interface AnthropicProviderOptions {
  model: string;
  apiKey: string;
  maxTokens?: number;
}

/**
 * Anthropic backend.
 *
 * Requires the optional peer dep `@anthropic-ai/sdk`
 * (`pnpm add @anthropic-ai/sdk`), kept behind a dynamic import for the same
 * reason as Bedrock: the security core stays dependency-free.
 *
 * The `as` cast on `input_schema` is deliberate — the SDK requires a specific
 * `InputSchema` shape while our `ToolDefinition` carries an open JSON schema.
 */
export class AnthropicProvider implements Provider {
  readonly name = "anthropic";
  private readonly opts: AnthropicProviderOptions;

  constructor(opts: AnthropicProviderOptions) {
    this.opts = opts;
  }

  async complete(messages: Message[], tools: ToolDefinition[]): Promise<ProviderResponse> {
    const { Anthropic } = await import("@anthropic-ai/sdk");
    const client = new Anthropic({ apiKey: this.opts.apiKey });

    const system = messages
      .filter((m) => m.role === "system")
      .map((m) => m.content)
      .join("\n");
    const rest = messages.filter((m) => m.role !== "system");

    const res = await client.messages.create({
      model: this.opts.model,
      max_tokens: this.opts.maxTokens ?? 1024,
      system: system || undefined,
      messages: rest.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
      tools: tools.map((t) => ({
        name: t.name,
        description: t.description,
        input_schema: (t.inputSchema ?? {}) as unknown as { type: "object" }, // see class doc
      })),
    });

    const toolCalls: ToolCall[] | undefined = res.content
      .filter((b) => b.type === "tool_use")
      .map((b) => ({
        tool: b.name,
        input: b.input as Record<string, unknown>,
      }));

    const text = res.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("\n");

    return {
      content: text,
      toolCalls: toolCalls && toolCalls.length > 0 ? toolCalls : undefined,
      usage: {
        inputTokens: res.usage?.input_tokens,
        outputTokens: res.usage?.output_tokens,
      },
    };
  }
}