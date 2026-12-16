# Security

This document describes the threat model, how to report a vulnerability, and
the honest limits of the built-in defenses. It is written for people who are
*reaching for* this kit because they care.

## Threat model

An AI agent instructs a model that can call tools, read data, and produce
output consumed by users and downstream systems. Four threats are in scope
(see the README for the full table):

1. **Prompt injection** — untrusted content instructing the model to violate
   its instructions.
2. **Untrusted tool execution** — a malicious or misconfigured MCP server
   reaching tools it should not.
3. **PII / secret leakage** — sensitive data exfiltration, in either
   direction (into the model, or out of its output).
4. **Missing accountability** — no record of what the agent did.

## Built-in defenses and their limits

- **Prompt-injection detection** is regex-based and heuristic. It catches the
  common "ignore your instructions" family but is *evadable by paraphrasing*.
  Treat it as a cheap first line, not a control. Layer a model-based
  classifier or a guardrail service for a real boundary.
- **PII redaction** is regex-based. It covers common high-value identifiers
  (email, phone, card numbers, API/AWS keys) but misses formatted variants and
  unstructured PII (names, addresses). Use an entity-recognition engine
  (Presidio, AWS Comprehend PII, Bedrock Guardrails) for production data.
- **MCP trust** is a default-deny policy model. It is only as strong as the
  code that *enforces* it before connecting/executing — the kit models the
  decision; the integrator must call it (the SDK client wiring is on the
  roadmap).

These are layers, not a walled garden. Defense in depth is the point.

## Reporting a vulnerability

Please do **not** open a public GitHub issue for a security vulnerability.

Report it privately to the maintainer. Include:

- A clear description of the issue and its impact.
- Steps to reproduce (a minimal input string or snippet is enough).
- Any relevant environment details (provider, model, SDK versions).

You will receive an acknowledgement, and a fix will be prioritized. Credit is
given with the fix unless you ask otherwise.

## Security design notes

- **Raw PII is never logged.** Audit findings carry only a redaction token and
  a type (`[EMAIL]`, `[AWS_KEY]`, …), never the underlying value.
- **Blocked inputs never reach the model.** The guardrail short-circuits.
- **Default-deny on tools.** A server or tool not explicitly allowlisted is
  refused — there is no "allow everything" implicit path.
- **Ordering is the contract.** The README's *How the loop works* sequence is
  the security invariant; changes to it are changes to the security model and
  are reviewed as such.