import { z } from "zod";
import { NetworkingV1Api } from "@kubernetes/client-node";
import { checkNamespace, listPages, makeApiClient } from "../lib/kube.js";
import { capText } from "../lib/limits.js";

export const config = {
  name: "list_ingresses",
  annotations: { title: "List ingresses", description: "List ingresses with rules and hosts.", readOnlyHint: true },
  inputSchema: { namespace: z.string() },
};

export async function handler({ namespace }) {
  checkNamespace(namespace);
  const net = makeApiClient(NetworkingV1Api);
  const res = await listPages(page => net.listNamespacedIngress({ namespace, ...page }));
  const items = res.items.map(i => ({ name: i.metadata?.name, class: i.spec?.ingressClassName, hosts: i.spec?.rules?.map(r => r.host) }));
  return { content: [{ type: "text", text: capText(JSON.stringify(items, null, 2)) }] };
}
