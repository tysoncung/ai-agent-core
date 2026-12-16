import { AgentConfig, Message } from "./types.js";
import { Auditor } from "./audit.js";
import { applyInputGuardrails, applyOutputGuardrails } from "./guardrails/index.js";
import { evaluateToolTrust, McpTrustPolicy } from "./mcp/trust.js";

export interface ToolExecutionResult {
  tool: string;
  allowed: boolean;
  reason?: string;
}

export interface AgentResult {
  blocked: boolean;
  reason?: string;
  content?: string;
  /** Set when output redaction changed the model's text (raw value not returned). */
  outputRedacted?: boolean;
  toolResults?: ToolExecutionResult[];
}

/**
 * The secure agent loop. Order of operations is the security contract:
 *
 *   1. audit input        (what a caller sent)
 *   2. input guardrail    (block injection, redact PII) — block short-circuits
 *   3. model call         (provider seam; mock/Bedrock/Anthropic)
 *   4. MCP trust gate     (refuse non-allowlisted servers/tools before exec)
 *   5. output guardrail   (redact PII leaking out of the model)
 *   6. audit output
 *
 * The model never sees the raw input when PII redaction is on; blocked inputs
 * never reach the model at all. Tool calls are refused upstream of execution.
 */
export class SecureAgent {
  constructor(
    private readonly config: AgentConfig,
    private readonly auditor: Auditor = new Auditor(),
  ) {}

  async run(userInput: string, mcpTrust?: McpTrustPolicy): Promise<AgentResult> {
    const g = this.config.guardrails ?? {};
    const blockInjection = g.blockPromptInjection ?? true;
    const redactPii = g.redactPii ?? true;

    this.auditor.record({ event: "input", detail: { rawLength: userInput.length } });

    const input = applyInputGuardrails(userInput, { blockPromptInjection: blockInjection, redactPii });

    if (input.blocked) {
      this.auditor.record({
        event: "guardrail_block",
        detail: { reason: input.reason, matches: input.injectionMatches },
      });
      return { blocked: true, reason: input.reason };
    }

    if (input.piiFindings.length > 0) {
      this.auditor.record({
        event: "pii_redaction",
        detail: { stage: "input", count: input.piiFindings.length, types: input.piiFindings.map((f) => f.type) },
      });
    }

    const messages: Message[] = [
      { role: "system", content: this.config.systemPrompt },
      { role: "user", content: input.sanitizedInput },
    ];

    const resp = await this.config.provider.complete(messages, this.config.tools ?? []);
    this.auditor.record({
      event: "model_call",
      provider: this.config.provider.name,
      detail: { usage: resp.usage ?? {} },
    });

    const toolResults: ToolExecutionResult[] = [];
    for (const call of resp.toolCalls ?? []) {
      const server = call.tool.split(".")[0];
      const decision = mcpTrust ? evaluateToolTrust(mcpTrust, server, call.tool) : { allowed: true };
      this.auditor.record({
        event: "tool_call",
        tool: call.tool,
        detail: { allowed: decision.allowed, reason: decision.reason },
      });
      toolResults.push({ tool: call.tool, allowed: decision.allowed, reason: decision.reason });
    }

    const output = applyOutputGuardrails(resp.content, redactPii);
    if (output.piiFindings.length > 0) {
      this.auditor.record({
        event: "pii_redaction",
        detail: { stage: "output", count: output.piiFindings.length, types: output.piiFindings.map((f) => f.type) },
      });
    }
    this.auditor.record({ event: "output", detail: { contentLength: output.redacted.length } });

    return {
      blocked: false,
      content: output.redacted,
      outputRedacted: output.redacted !== resp.content,
      toolResults,
    };
  }
}