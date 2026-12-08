# Security Policy

## Read-only by design
This MCP server exposes only read-only Kubernetes tools. No delete, patch, scale, restart, exec, create or apply tool exists, and a test (`k8s-mcp/test/server.test.js`) fails the build if one appears.

## Cluster wall
`rbac.yaml` grants resource-specific `get` and `list` permissions in one namespace. The optional `rbac-cluster.yaml` widens reads to cluster-scoped resources and other namespaces. Rerunning setup in namespace mode revokes the project-managed cluster binding for that ServiceAccount, including for previously issued tokens.

Before each tool call, the server verifies the ServiceAccount identity and checks the effective rules Kubernetes reports for the request namespace. Kubernetes RBAC remains authoritative. These checks do not audit other namespaces, external authorizers, or separate tools and credentials. Run `k8s-readonly-verify` to check a selected authorization matrix using the deployed credential.

## Scope of the guarantee
The read-only guarantee covers this MCP server and the credential it uses. It cannot restrict other tools an agent has. An agent with a shell can run `kubectl` with any credential on your machine, including an admin kubeconfig. For important clusters, run the agent where only the scoped kubeconfig is available, or disable its shell tool.

## Credential hygiene
- The server refuses to start unless `KUBECONFIG` is set, so it cannot silently run with your admin credential.
- `mcp.kubeconfig` is git-ignored (`*.kubeconfig`). Never commit it.
- `scripts/setup.sh` creates a ServiceAccount token with a short expiry (default 2 hours).
- Everything the tools return is masked for common secret formats (tokens, passwords, API keys, private keys). Environment variable values with secret-like names are masked in pod and deployment output, and the last-applied copy of the manifest is left out. Secrets themselves are not readable at all (no permission). Redaction is best-effort: do not rely on it as your only protection, and keep real credentials out of plain environment variables and logs.

## Reporting a vulnerability
Please use GitHub's private vulnerability reporting: open the repository's **Security** tab and choose **Report a vulnerability**. Do not open a public issue for security problems.
