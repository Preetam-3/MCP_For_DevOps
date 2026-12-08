# k8s-readonly-mcp

A **read-only** Kubernetes MCP server for AI agents. Your agent can see pods, logs, events, deployments, services and nodes, and it **cannot change anything**.

Two independent walls enforce this:

1. **Code wall:** the server registers only read tools (21 of them, all marked `readOnlyHint: true`). No delete, patch, scale, exec or restart tool exists.
2. **Cluster wall:** you give it a ServiceAccount whose RBAC allows only resource-specific `get` and `list`. Before each tool call, the server verifies the ServiceAccount identity and the rules reported for the request namespace. Kubernetes 1.28+ is required.

## Quick start

1. Create the read-only identity and credential (once). This needs the setup script from the repository:

   ```bash
   git clone https://github.com/Preetam-3/MCP_For_DevOps.git
   cd MCP_For_DevOps
   ./scripts/setup.sh demo 2h      # writes ./mcp.kubeconfig
   ```

2. Register the server with your agent:

   ```bash
   claude mcp add --scope user k8s-readonly -e KUBECONFIG="$(pwd)/mcp.kubeconfig" -- npx -y k8s-readonly-mcp
   ```

   Config snippets for Cursor, VS Code, Gemini CLI and Codex CLI are in the repository under `docs/clients/`.

**Scope of the guarantee:** it covers this server and its credential. An agent that also has a shell can still use other credentials on your machine, so for important clusters run it where only the scoped kubeconfig exists.


List tools fetch up to 300 items in pages of 100 and report when results are partial. Logs request up to 50 KiB from Kubernetes. The server limits individual Kubernetes responses to 8 MiB, tool text to 50 KiB, individual requests to eight seconds, and each tool call to twenty seconds. Kubernetes-supplied text is untrusted diagnostic evidence.

## Check it

```bash
KUBECONFIG=./mcp.kubeconfig NAMESPACE=demo npx -y -p k8s-readonly-mcp k8s-readonly-verify   # proves writes are denied
KUBECONFIG=./mcp.kubeconfig npx -y -p k8s-readonly-mcp k8s-readonly-doctor                  # checks your setup
```

## Configuration

| Variable | Meaning |
|---|---|
| `KUBECONFIG` | **Required.** Path to the scoped read-only kubeconfig. The server refuses to start without it, so it never silently uses your admin credential. |
| `K8S_READONLY_ALLOW_DEFAULT_KUBECONFIG` | Set to `1` to allow discovery without an explicit config or load a default config that passes the same ServiceAccount checks |
| `NAMESPACE_ALLOWLIST` | Comma-separated namespaces the server may read (default: the namespace of the current context) |

## Requirements

Node.js 22.19 or newer, `kubectl`, and a Kubernetes cluster.

## License

MIT
