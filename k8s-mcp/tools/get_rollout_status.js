import { z } from "zod";
import { AppsV1Api } from "@kubernetes/client-node";
import { checkNamespace, makeApiClient } from "../lib/kube.js";
import { capText } from "../lib/limits.js";

export const config = {
  name: "get_rollout_status",
  annotations: { title: "Get rollout status", description: "Rollout status of a deployment.", readOnlyHint: true },
  inputSchema: { namespace: z.string(), name: z.string() },
};

export async function handler({ namespace, name }) {
  checkNamespace(namespace);
  const apps = makeApiClient(AppsV1Api);
  const deployment = await apps.readNamespacedDeployment({ namespace, name });
  const status = { generation: deployment.metadata?.generation, ...deployment.status };
  return { content: [{ type: "text", text: capText(JSON.stringify(status, null, 2)) }] };
}
