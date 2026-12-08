import { z } from "zod";
import { BatchV1Api } from "@kubernetes/client-node";
import { checkNamespace, listPages, makeApiClient } from "../lib/kube.js";
import { capText } from "../lib/limits.js";

export const config = {
  name: "list_cronjobs",
  annotations: { title: "List cronjobs", description: "List cronjobs.", readOnlyHint: true },
  inputSchema: { namespace: z.string() },
};

export async function handler({ namespace }) {
  checkNamespace(namespace);
  const batch = makeApiClient(BatchV1Api);
  const res = await listPages(page => batch.listNamespacedCronJob({ namespace, ...page }));
  const items = res.items.map(c => ({ name: c.metadata?.name, schedule: c.spec?.schedule, active: c.status?.active?.map(a => a.name) }));
  return { content: [{ type: "text", text: capText(JSON.stringify(items, null, 2)) }] };
}
