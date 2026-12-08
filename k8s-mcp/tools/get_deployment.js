import { z } from "zod";
import { AppsV1Api } from "@kubernetes/client-node";
import { checkNamespace, makeApiClient } from "../lib/kube.js";
import { capText } from "../lib/limits.js";
import { resourceIdentity, workloadSpec } from "../lib/redact.js";

export const config = {
  name: "get_deployment",
  annotations: { title: "Get deployment", description: "Deployment replica count, selected workload configuration and status.", readOnlyHint: true },
  inputSchema: { namespace: z.string(), name: z.string() },
};

export async function handler({ namespace, name }) {
  checkNamespace(namespace);
  const apps = makeApiClient(AppsV1Api);
  const d = await apps.readNamespacedDeployment({ namespace, name });
  return { content: [{ type: "text", text: capText(JSON.stringify({ metadata: resourceIdentity(d.metadata), replicas: d.spec?.replicas, template: workloadSpec(d.spec?.template?.spec), status: d.status }, null, 2)) }] };
}
