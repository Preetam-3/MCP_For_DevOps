import { makeApiClient } from "../lib/kube.js";
import { z } from "zod";
import { CoreV1Api } from "@kubernetes/client-node";
import { capText } from "../lib/limits.js";
import { resourceIdentity } from "../lib/redact.js";

export const config = {
  name: "get_node",
  annotations: { title: "Get node", description: "Node summary (conditions, capacity, taints).", readOnlyHint: true },
  inputSchema: { name: z.string() },
};

export async function handler({ name }) {
  const core = makeApiClient(CoreV1Api);
  const node = await core.readNode({ name });
  return { content: [{ type: "text", text: capText(JSON.stringify({ metadata: resourceIdentity(node.metadata), taints: node.spec?.taints, conditions: node.status?.conditions, capacity: node.status?.capacity, allocatable: node.status?.allocatable }, null, 2)) }] };
}
