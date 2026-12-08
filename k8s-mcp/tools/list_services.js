import { z } from "zod";
import { CoreV1Api } from "@kubernetes/client-node";
import { checkNamespace, listPages, makeApiClient } from "../lib/kube.js";
import { capText } from "../lib/limits.js";

export const config = {
  name: "list_services",
  annotations: { title: "List services", description: "List services with cluster IP and ports.", readOnlyHint: true },
  inputSchema: { namespace: z.string() },
};

export async function handler({ namespace }) {
  checkNamespace(namespace);
  const core = makeApiClient(CoreV1Api);
  const res = await listPages(page => core.listNamespacedService({ namespace, ...page }));
  const items = res.items.map(s => ({ name: s.metadata?.name, type: s.spec?.type, clusterIP: s.spec?.clusterIP, ports: s.spec?.ports?.map(p => `${p.port}/${p.protocol}`) }));
  return { content: [{ type: "text", text: capText(JSON.stringify(items, null, 2)) }] };
}
