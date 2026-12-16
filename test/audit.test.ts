import { test } from "node:test";
import assert from "node:assert/strict";
import { unlink } from "node:fs/promises";
import { Auditor } from "../src/audit.js";

test("records events with an ISO timestamp", () => {
  const a = new Auditor();
  const e = a.record({ event: "input", detail: { rawLength: 5 } });
  assert.equal(e.event, "input");
  assert.match(e.ts, /^\d{4}-\d{2}-\d{2}T/);
  assert.equal(a.events.length, 1);
});

test("file sink appends NDJSON and clears the buffer", async () => {
  const path = `/tmp/audit-test-${Date.now()}.jsonl`;
  const a = new Auditor({ type: "file", path });
  a.record({ event: "guardrail_block", detail: { reason: "prompt_injection" } });
  a.record({ event: "output", detail: { contentLength: 10 } });
  await a.flush();

  const { readFile } = await import("node:fs/promises");
  const lines = (await readFile(path, "utf8")).trim().split("\n");
  assert.equal(lines.length, 2);
  assert.equal(a.events.length, 0, "buffer should clear after flush");

  await unlink(path).catch(() => {});
});