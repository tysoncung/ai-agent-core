import { detectPromptInjection } from "./prompt-injection.js";
import { PiiFinding, redactPii } from "./pii.js";

export interface GuardrailOptions {
  blockPromptInjection: boolean;
  redactPii: boolean;
}

export interface InputGuardrailResult {
  blocked: boolean;
  reason?: string;
  sanitizedInput: string;
  injectionMatches: string[];
  piiFindings: PiiFinding[];
}

/**
 * Input guardrail: detect prompt injection (optionally block) and redact PII
 * before the text ever reaches the model. A blocked result short-circuits —
 * the model is never called.
 */
export function applyInputGuardrails(input: string, opts: GuardrailOptions): InputGuardrailResult {
  const injection = detectPromptInjection(input);

  if (opts.blockPromptInjection && injection.detected) {
    return {
      blocked: true,
      reason: "prompt_injection",
      sanitizedInput: input,
      injectionMatches: injection.matchedPatterns,
      piiFindings: [],
    };
  }

  const pii = opts.redactPii
    ? redactPii(input)
    : { redacted: input, findings: [] as PiiFinding[] };

  return {
    blocked: false,
    sanitizedInput: pii.redacted,
    injectionMatches: injection.matchedPatterns,
    piiFindings: pii.findings,
  };
}

export interface OutputGuardrailResult {
  redacted: string;
  piiFindings: PiiFinding[];
}

/**
 * Output guardrail: redact PII that may leak out of a model response (models
 * echo PII they saw, or fabricate it). Run before the result leaves the node.
 */
export function applyOutputGuardrails(output: string, redactPiiFlag: boolean): OutputGuardrailResult {
  if (!redactPiiFlag) {
    return { redacted: output, piiFindings: [] };
  }
  const r = redactPii(output);
  return { redacted: r.redacted, piiFindings: r.findings };
}