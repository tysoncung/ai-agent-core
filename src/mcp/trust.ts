/**
 * MCP trust policy — the boundary between the agent and external tool servers.
 *
 * MCP servers are blind-execution tools: connecting to an untrusted server (or
 * permitting a tool you didn't intend) lets it hijack the agent. This module
 * models the *decisions* a client must make before connecting to a server and
 * before executing a tool. It is pure and testable; the real MCP SDK client
 * calls `evaluateServerTrust` before `connect` and `evaluateToolTrust` before
 * every `callTool`.
 *
 * Default-deny: a server or tool not explicitly listed is refused.
 */

export interface McpTrustPolicy {
  /** Server names the agent may connect to. Empty list = connect to none. */
  allowedServers: string[];
  /** Optional per-server tool allowlist. Omit a server to allow all its tools. */
  allowedTools?: Record<string, string[]>;
  /** Optional constraints enforced externally (SDK client / transport). */
  maxInputBytes?: number;
  maxOutputBytes?: number;
  denyFileSystem?: boolean;
  allowedNetworkHosts?: string[];
}

export interface McpTrustDecision {
  allowed: boolean;
  reason?: string;
}

export function evaluateServerTrust(policy: McpTrustPolicy, server: string): McpTrustDecision {
  if (!policy.allowedServers.includes(server)) {
    return { allowed: false, reason: `server '${server}' is not allowlisted` };
  }
  return { allowed: true };
}

export function evaluateToolTrust(policy: McpTrustPolicy, server: string, tool: string): McpTrustDecision {
  const serverDecision = evaluateServerTrust(policy, server);
  if (!serverDecision.allowed) {
    return serverDecision;
  }
  const allowedForServer = policy.allowedTools?.[server];
  if (allowedForServer && !allowedForServer.includes(tool)) {
    return { allowed: false, reason: `tool '${tool}' on server '${server}' is not allowlisted` };
  }
  return { allowed: true };
}