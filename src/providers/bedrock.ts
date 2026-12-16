import { Message, Provider, ProviderResponse, ToolCall, ToolDefinition } from "../types.js";

export interface BedrockProviderOptions {
  modelId: string;
  region: string;
  credentials?: {
    accessKeyId: string;
    secretAccessKey: string;
    sessionToken?: string;
  };
}

/**
 * AWS Bedrock backend via the Converse API.
 *
 * Requires the optional peer dep `@aws-sdk/client-bedrock-runtime`
 * (`pnpm add @aws-sdk/client-bedrock-runtime`). Kept behind a dynamic import
 * so the core (guardrails / PII / audit / MCP trust) installs and tests with
 * zero AWS dependencies.
 *
 * The `as` casts at the SDK boundary are deliberate: the Bedrock SDK types its
 * tool schema as a strict discriminated union, while our `ToolDefinition`
 * carries a caller-supplied JSON schema. The cast narrows the adapter seam,
 * not the schema validation (which remains the caller's/guardrail's job).
 */
export class BedrockProvider implements Provider {
  readonly name = "bedrock";
  private readonly opts: BedrockProviderOptions;

  constructor(opts: BedrockProviderOptions) {
    this.opts = opts;
  }

  async complete(messages: Message[], tools: ToolDefinition[]): Promise<ProviderResponse> {
    const { BedrockRuntimeClient, ConverseCommand } = await import(
      "@aws-sdk/client-bedrock-runtime"
    );

    const client = new BedrockRuntimeClient({
      region: this.opts.region,
      credentials: this.opts.credentials,
    });

    const system = messages
      .filter((m) => m.role === "system")
      .map((m) => m.content)
      .join("\n");
    const turnMessages = messages
      .filter((m) => m.role !== "system")
      .map((m) => ({ role: m.role as "user" | "assistant", content: [{ text: m.content }] }));

    const toolConfig =
      tools.length > 0
        ? ({
            tools: tools.map((t) => ({
              toolSpec: {
                name: t.name,
                description: t.description,
                inputSchema: { json: t.inputSchema ?? {} },
              },
            })),
            // AWS SDK types `Tool` as a strict union; we serve an open JSON schema.
          } as NonNullable<ConstructorParameters<typeof ConverseCommand>[0]["toolConfig"]>)
        : undefined;

    const command = new ConverseCommand({
      modelId: this.opts.modelId,
      system: system ? [{ text: system }] : undefined,
      messages: turnMessages,
      toolConfig,
    });

    const res = await client.send(command);
    const output = res.output?.message;

    const text =
      output?.content
        ?.filter((c): c is Extract<typeof c, { text?: string }> => "text" in c)
        .map((c) => c.text ?? "")
        .join("\n") ?? "";

    const toolCalls: ToolCall[] | undefined = output?.content
      ?.filter((c): c is Extract<typeof c, { toolUse?: { name?: string; input?: unknown } }> => "toolUse" in c)
      .map((c) => ({
        tool: c.toolUse?.name ?? "",
        input: (c.toolUse?.input ?? {}) as Record<string, unknown>,
      }))
      .filter((t) => t.tool !== "");

    const toolCallsWithUsage = toolCalls && toolCalls.length > 0 ? toolCalls : undefined;

    return {
      content: text,
      toolCalls: toolCallsWithUsage,
      usage: {
        inputTokens: res.usage?.inputTokens,
        outputTokens: res.usage?.outputTokens,
      },
    };
  }
}