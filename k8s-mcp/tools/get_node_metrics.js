import { makeApiClient } from "../lib/kube.js";
import { z } from "zod";
import { CustomObjectsApi } from "@kubernetes/client-node";
import { capText } from "../lib/limits.js";

export const config = {
  name: "get_node_metrics",
  annotations: { title: "Get node metrics", description: "CPU/memory metrics for a node (degrades gracefully).", readOnlyHint: true },
  inputSchema: { name: z.string() },
};

export async function handler({ name }) {
  const api = makeApiClient(CustomObjectsApi);
  const metrics = await api.getClusterCustomObject({
    group: "metrics.k8s.io", version: "v1beta1", plural: "nodes", name,
  });
  const { timestamp, window, usage } = metrics;
  const result = { name: metrics.metadata?.name, timestamp, window, usage };
  return { content: [{ type: "text", text: capText(JSON.stringify(result, null, 2)) }] };
}
