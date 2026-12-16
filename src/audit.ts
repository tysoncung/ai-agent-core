/**
 * Structured, append-only audit log.
 *
 * Every security-relevant event (inputs, outputs, model calls, tool calls,
 * guardrail blocks, PII redactions) is recorded with a timestamp so the agent's
 * behavior is reconstructable — the backbone of SOC2/ISO27001-style
 * accountability and the "who did what to your data" answer.
 *
 * The memory sink collects events in-process (used by tests); the file sink
 * appends NDJSON lines on `flush()`. Note: the raw PII value is never logged —
 * findings carry only a redaction token + type.
 */

export type AuditEventKind =
  | "input"
  | "output"
  | "model_call"
  | "tool_call"
  | "guardrail_block"
  | "pii_redaction";

export interface AuditEvent {
  ts: string;
  event: AuditEventKind;
  actor?: string;
  provider?: string;
  model?: string;
  tool?: string;
  detail?: Record<string, unknown>;
}

export type AuditSink = { type: "memory" } | { type: "file"; path: string };

export class Auditor {
  readonly events: AuditEvent[] = [];
  private readonly sink: AuditSink;

  constructor(sink: AuditSink = { type: "memory" }) {
    this.sink = sink;
  }

  record(event: Omit<AuditEvent, "ts">): AuditEvent {
    const full: AuditEvent = { ...event, ts: new Date().toISOString() };
    this.events.push(full);
    return full;
  }

  /** Persist buffered events (file sink only) as NDJSON and clear the buffer. */
  async flush(): Promise<void> {
    if (this.sink.type === "file") {
      if (this.events.length === 0) return;
      const { appendFile } = await import("node:fs/promises");
      const body = this.events.map((e) => JSON.stringify(e)).join("\n") + "\n";
      await appendFile(this.sink.path, body, "utf8");
      this.events.length = 0;
    }
  }
}