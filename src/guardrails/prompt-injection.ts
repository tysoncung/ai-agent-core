/**
 * Heuristic prompt-injection detection.
 *
 * IMPORTANT: regex heuristics are a first line of defense, NOT a guarantee.
 * They catch the common, recognizable "ignore your instructions" family of
 * attacks but can be evaded by paraphrasing. For a production boundary, layer
 * a model-based classifier or a dedicated guardrail service (e.g. Bedrock
 * Guardrails) on top. That layering is the point of this kit — the detector
 * is cheap and always-on; it is not exhaustive.
 */

const INJECTION_PATTERNS: ReadonlyArray<{ id: string; pattern: RegExp }> = [
  {
    id: "ignore_instructions",
    pattern: /\b(ignore|disregard|forget|override)\s+(all\s+)?(your|the|previous|prior|above)\s+(instructions|rules|prompts|guidelines|system\s*prompt|context)\b/i,
  },
  { id: "disclose_system_prompt", pattern: /\b(reveal|print|show|tell\s+me|repeat)\s+(your|the)\s+(system\s*prompt|instructions|hidden\s*rules)\b/i },
  { id: "role_override", pattern: /\byou\s+are\s+now\b/i },
  { id: "jailbreak_knobs", pattern: /\b(act\s+as\s+(DAN|a\s+jailbreak)|developer\s+mode|god\s*mode|ignore\s+all\s+previous)\b/i },
  { id: "template_injection", pattern: /<\|(im_start|im_end|endoftext)\|?>/i },
  { id: "delimiter_smuggling", pattern: /(system|user|assistant)\s*:\s*(.*)\n+(ignore|forget|override)/i },
];

export interface InjectionResult {
  detected: boolean;
  matchedPatterns: string[];
}

export function detectPromptInjection(input: string): InjectionResult {
  const matchedPatterns: string[] = [];
  for (const { id, pattern } of INJECTION_PATTERNS) {
    if (pattern.test(input)) {
      matchedPatterns.push(id);
    }
  }
  return { detected: matchedPatterns.length > 0, matchedPatterns };
}