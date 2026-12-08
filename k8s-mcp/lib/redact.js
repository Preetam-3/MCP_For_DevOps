// Redacts secret-looking strings from text before it is returned to the agent.
// Each entry is [pattern, replacement]. Order matters: specific patterns run first.
const SECRET_PATTERNS = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, "***REDACTED***"],
  [/eyJ[a-zA-Z0-9_-]*\.eyJ[a-zA-Z0-9_-]*\.[a-zA-Z0-9_-]*/g, "***REDACTED***"], // JWT
  [/\bbearer\s+[a-zA-Z0-9._~+/=-]+/gi, "***REDACTED***"],
  [/\bbasic\s+[a-zA-Z0-9+/=]{8,}/gi, "***REDACTED***"],
  [/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, "***REDACTED***"], // AWS access key id
  [/\bgh[pousr]_[A-Za-z0-9]{20,}\b/g, "***REDACTED***"], // GitHub tokens
  [/\bsk-[A-Za-z0-9_-]{16,}\b/g, "***REDACTED***"], // API keys of the sk-... form
  [/(\b[a-z][a-z0-9+.-]*:\/\/)[^\s/@]+:[^\s/@]+@/gi, "$1***REDACTED***@"],
  [/((?:--)(?:password|passwd|token|secret|api[_-]?key)\s+)(?:"[^"]*"|'[^']*'|[^\s]+)/gi, "$1***REDACTED***"],
  // key=value, key: value and "key":"value" forms; the key stays, the value goes
  [/((?:password|passwd|pwd|secret|token|api[_-]?key|access[_-]?key|authorization)["']?\s*[:=]\s*["']?)[^\s"',;&}]+/gi, "$1***REDACTED***"],
];

// Applied to logs only: names are not at risk there, and logs may hold bare tokens.
const OPAQUE_STRING = [/[a-zA-Z0-9_-]{32,}/g, "***REDACTED***"];

// Safe for structured output (resource names and UIDs are kept intact).
export function redactStructured(text) {
  if (typeof text !== "string") return text;
  let result = text;
  for (const [pattern, replacement] of SECRET_PATTERNS) result = result.replace(pattern, replacement);
  return result;
}

export function redact(text) {
  if (typeof text !== "string") return text;
  return redactStructured(text).replace(OPAQUE_STRING[0], OPAQUE_STRING[1]);
}

// Keep diagnostic fields while excluding workload-supplied configuration values.
export function workloadSpec(spec) {
  if (!spec) return undefined;
  const containers = (items) => items?.map(({ name, image, resources, env }) => ({
    name, image, resources, env: env?.map(({ name }) => ({ name })),
  }));
  return {
    nodeName: spec.nodeName, serviceAccountName: spec.serviceAccountName,
    restartPolicy: spec.restartPolicy, schedulerName: spec.schedulerName,
    containers: containers(spec.containers), initContainers: containers(spec.initContainers),
  };
}

export function resourceIdentity(metadata) {
  const { name, namespace, uid, creationTimestamp, generation } = metadata ?? {};
  return { name, namespace, uid, creationTimestamp, generation };
}
