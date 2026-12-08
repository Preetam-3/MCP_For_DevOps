import { z } from "zod";
import { CustomObjectsApi } from "@kubernetes/client-node";
import { checkNamespace, makeApiClient } from "../lib/kube.js";
import { capText } from "../lib/limits.js";

export const config = {
  name: "get_pod_metrics",
  annotations: { title: "Get pod metrics", description: "CPU/memory metrics for a pod (degrades gracefully if metrics-server missing).", readOnlyHint: true },
  inputSchema: { namespace: z.string(), name: z.string() },
};

export async function handler({ namespace, name }) {
  checkNamespace(namespace);
  const api = makeApiClient(CustomObjectsApi);
  const metrics = await api.getNamespacedCustomObject({
    group: "metrics.k8s.io", version: "v1beta1", plural: "pods", name, namespace,
  });
  const { timestamp, window, containers } = metrics;
  const result = { name: metrics.metadata?.name, timestamp, window, containers };
  return { content: [{ type: "text", text: capText(JSON.stringify(result, null, 2)) }] };
}
