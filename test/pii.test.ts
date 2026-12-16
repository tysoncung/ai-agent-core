import { test } from "node:test";
import assert from "node:assert/strict";
import { redactPii } from "../src/guardrails/pii.js";

test("redacts email", () => {
  const r = redactPii("contact john.doe@example.com please");
  assert.equal(r.redacted, "contact [EMAIL] please");
  assert.equal(r.findings[0]?.type, "email");
});

test("redacts AWS access key", () => {
  const r = redactPii("key AKIAIOSFODNN7EXAMPLE here");
  assert.equal(r.redacted, "key [AWS_KEY] here");
  assert.equal(r.findings[0]?.type, "aws_access_key");
});

test("redacts OpenAI key", () => {
  const r = redactPii("secret sk-abcdefghijklmnopqrstuvwx is here");
  assert.equal(r.redacted, "secret [API_KEY] is here");
});

test("redacts phone number", () => {
  const r = redactPii("call 0412 345 678 now");
  assert.equal(r.redacted, "call [PHONE] now");
  assert.equal(r.findings[0]?.type, "phone");
});

test("redacts contiguous card number", () => {
  const r = redactPii("card 4111111111111111 ok");
  assert.equal(r.redacted, "card [CARD] ok");
  assert.equal(r.findings[0]?.type, "card");
});

test("does not touch non-PII text", () => {
  const r = redactPii("just a normal sentence with 42 items");
  assert.equal(r.redacted, "just a normal sentence with 42 items");
  assert.equal(r.findings.length, 0);
});

test("does not retain the raw value, only a token", () => {
  const r = redactPii("akialowercase123 is not a valid key but check tyson.cung@example.com");
  assert.ok(r.findings.every((f) => !f.token.includes("tyson.cung")));
  assert.ok(r.findings.every((f) => !f.token.includes("alower")));
});