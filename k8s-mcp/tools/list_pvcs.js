import { z } from "zod";
import { CoreV1Api } from "@kubernetes/client-node";
import { checkNamespace, listPages, makeApiClient } from "../lib/kube.js";
import { capText } from "../lib/limits.js";

export const config = {
  name: "list_pvcs",
  annotations: { title: "List PVCs", description: "List persistent volume claims.", readOnlyHint: true },
  inputSchema: { namespace: z.string() },
};

export async function handler({ namespace }) {
  checkNamespace(namespace);
  const core = makeApiClient(CoreV1Api);
  const res = await listPages(page => core.listNamespacedPersistentVolumeClaim({ namespace, ...page }));
  const items = res.items.map(p => ({ name: p.metadata?.name, status: p.status?.phase, capacity: p.status?.capacity?.storage }));
  return { content: [{ type: "text", text: capText(JSON.stringify(items, null, 2)) }] };
}
