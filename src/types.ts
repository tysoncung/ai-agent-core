/**
 * Core shared types for ai-agent-core.
 *
 * These are deliberately minimal — the point of this kit is the security
 * boundary around the agent, not another agent framework. The `Provider`
 * interface is the integration seam: drop in Bedrock, Anthropic, OpenAI, or a
 * local model without touching the guardrail / audit / trust layers.
 */

export type Role = "system" | "user" | "assistant";

export interface Message {
  role: Role;
  content: string;
}

export interface ToolDefinition {
  name: string;
  description: string;
  /** JSON Schema describing the tool's input, if any. */
  inputSchema?: Record<string, unknown>;
}

export interface ToolCall {
  /** Tool name, conventionally namespaced like `server.tool`. */
  tool: string;
  input: Record<string, unknown>;
}

export interface ProviderUsage {
  inputTokens?: number;
  outputTokens?: number;
}

export interface ProviderResponse {
  content: string;
  toolCalls?: ToolCall[];
  usage?: ProviderUsage;
}

/**
 * A model/LLM backend. Implementations exist for Bedrock, Anthropic, and a
 * deterministic mock (used in tests and the demo so the kit runs offline).
 */
export interface Provider {
  readonly name: string;
  complete(messages: Message[], tools: ToolDefinition[]): Promise<ProviderResponse>;
}

export interface GuardrailConfig {
  /** Block the request if prompt-injection is detected. Default true. */
  blockPromptInjection?: boolean;
  /** Redact PII from the input (and model output) before it leaves. Default true. */
  redactPii?: boolean;
}

export interface AgentConfig {
  provider: Provider;
  systemPrompt: string;
  tools?: ToolDefinition[];
  guardrails?: GuardrailConfig;
}