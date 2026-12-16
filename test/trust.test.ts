import { test } from "node:test";
import assert from "node:assert/strict";
import { evaluateServerTrust, evaluateToolTrust, McpTrustPolicy } from "../src/mcp/trust.js";

const policy: McpTrustPolicy = {
  allowedServers: ["github", "filesystem"],
  allowedTools: { github: ["search_repos"], filesystem: ["read_file", "write_file"] },
};

test("allows an allowlisted server", () => {
  assert.equal(evaluateServerTrust(policy, "github").allowed, true);
});

test("default-denies a non-allowlisted server", () => {
  const d = evaluateServerTrust(policy, "evil-server");
  assert.equal(d.allowed, false);
  assert.match(d.reason ?? "", /not allowlisted/);
});

test("allows an allowlisted tool on an allowlisted server", () => {
  assert.equal(evaluateToolTrust(policy, "github", "search_repos").allowed, true);
});

test("denies a tool that is not on the server's allowlist", () => {
  const d = evaluateToolTrust(policy, "github", "delete_everything");
  assert.equal(d.allowed, false);
  assert.match(d.reason ?? "", /not allowlisted/);
});

test("denies a tool on a wholly-unknown server", () => {
  const d = evaluateToolTrust(policy, "mystery", "any_tool");
  assert.equal(d.allowed, false);
});