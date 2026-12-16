/**
 * Regex-based PII detection and redaction.
 *
 * Regex PII is heuristic: it covers common high-value identifiers (email,
 * phone, card numbers, cloud/API keys) but misses formatted variants and
 * entirely misses unstructured PII (names, addresses, free-text dates).
 * For production, swap the detector for an entity-recognition engine
 * (Microsoft Presidio, AWS Comprehend PII, or Bedrock Guardrails) — the
 * `GuardrailPipeline` return shape is the seam, not these regexes.
 *
 * Known limitation: a card number written with spaces ("4111 1111 1111 1111")
 * may be partially caught by the phone rule first. Use a contiguous digit run
 * or a Luhn/lookup-backed detector for card data you must handle precisely.
 */

export type PiiType = "email" | "phone" | "card" | "aws_access_key" | "openai_key";

export interface PiiFinding {
  type: PiiType;
  /** The redaction token (the raw value is deliberately NOT retained). */
  token: string;
}

/**
 * Order matters: rules run top-to-bottom, and text already matched by an
 * earlier rule is not re-scanned by a later one. Most-specific (keys) first,
 * most-generic (card digit runs) last.
 */
const RULES: ReadonlyArray<{ type: PiiType; pattern: RegExp; token: string }> = [
  { type: "aws_access_key", pattern: /\bAKIA[0-9A-Z]{16}\b/g, token: "[AWS_KEY]" },
  { type: "openai_key", pattern: /\bsk-[A-Za-z0-9_-]{20,}\b/g, token: "[API_KEY]" },
  { type: "email", pattern: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, token: "[EMAIL]" },
  { type: "phone", pattern: /(?:\+?\d{1,3}[ .-]?)?(?:\(\d{2,4}\)|\d{2,4})[ .-]\d{3,4}[ .-]\d{3,4}/g, token: "[PHONE]" },
  { type: "card", pattern: /\b\d{13,16}\b/g, token: "[CARD]" },
];

export interface RedactionResult {
  redacted: string;
  findings: PiiFinding[];
}

export function redactPii(input: string): RedactionResult {
  let redacted = input;
  const findings: PiiFinding[] = [];
  for (const { type, pattern, token } of RULES) {
    pattern.lastIndex = 0;
    redacted = redacted.replace(pattern, () => {
      findings.push({ type, token });
      return token;
    });
  }
  return { redacted, findings };
}