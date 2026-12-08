import { z } from "zod";
import { CoreV1Api } from "@kubernetes/client-node";
import { checkNamespace, makeApiClient } from "../lib/kube.js";
import { capText } from "../lib/limits.js";
import { resourceIdentity, workloadSpec } from "../lib/redact.js";

export const config = {
  name: "get_pod",
  annotations: {
    title: "Get pod",
    description: "Read selected pod metadata, configuration and status.",
    readOnlyHint: true,
  },
  inputSchema: {
    namespace: z.string(),
    name: z.string(),
  },
};

export async function handler({ namespace, name }) {
  checkNamespace(namespace);
  const core = makeApiClient(CoreV1Api);
  const pod = await core.readNamespacedPod({ namespace, name });
  return { content: [{ type: "text", text: capText(JSON.stringify({ metadata: resourceIdentity(pod.metadata), spec: workloadSpec(pod.spec), status: pod.status }, null, 2)) }] };
}
