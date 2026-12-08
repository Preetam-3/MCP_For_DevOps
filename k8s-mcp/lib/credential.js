// The server must use the scoped read-only credential, never the user's default admin kubeconfig.
import { accessSync, constants, statSync } from "node:fs";

export const ALLOW_DEFAULT_ENV = "K8S_READONLY_ALLOW_DEFAULT_KUBECONFIG";

export function credentialProblem(env = process.env) {
  if (env[ALLOW_DEFAULT_ENV] === "1") return null; // explicit opt-out
  if (env.KUBERNETES_SERVICE_HOST) return null; // running inside a cluster with its own ServiceAccount
  if (env.KUBECONFIG && env.KUBECONFIG.trim()) return null;
  return (
    "k8s-readonly-mcp will not start without KUBECONFIG.\n" +
    "It must point at the read-only credential created by setup (for example mcp.kubeconfig), " +
    "so the agent can never silently use your admin kubeconfig.\n" +
    "Fix: set KUBECONFIG=/full/path/to/mcp.kubeconfig in your agent's MCP server configuration.\n" +
    `(To deliberately use your default kubeconfig, set ${ALLOW_DEFAULT_ENV}=1. Not recommended.)`
  );
}

export function credentialFileProblem(env = process.env) {
  const path = env.KUBECONFIG;
  if (!path?.trim()) return null;
  try {
    if (statSync(path).isFile()) {
      accessSync(path, constants.R_OK);
      return null;
    }
  } catch {
    // Emit a single startup error for a missing or inaccessible credential file.
  }
  return "KUBECONFIG must point to one readable file.";
}
