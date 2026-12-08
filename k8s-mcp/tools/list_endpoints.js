import { z } from "zod";
import { CoreV1Api } from "@kubernetes/client-node";
import { checkNamespace, listPages, makeApiClient } from "../lib/kube.js";
import { capText } from "../lib/limits.js";

export const config = {
  name: "list_endpoints",
  annotations: { title: "List endpoints", description: "List endpoints (addresses and ports).", readOnlyHint: true },
  inputSchema: { namespace: z.string() },
};

export async function handler({ namespace }) {
  checkNamespace(namespace);
  const core = makeApiClient(CoreV1Api);
  const res = await listPages(page => core.listNamespacedEndpoints({ namespace, ...page }));
  const items = res.items.map(endpoint => ({
    name: endpoint.metadata?.name,
    readyAddressCount: (endpoint.subsets ?? []).reduce((count, subset) => count + (subset.addresses?.length ?? 0), 0),
    subsets: endpoint.subsets?.map(subset => ({
      addresses: (subset.addresses ?? []).map(address => address.ip),
      notReadyAddressCount: subset.notReadyAddresses?.length ?? 0,
      ports: subset.ports?.map(port => `${port.port}/${port.protocol}`),
    })),
  }));
  return { content: [{ type: "text", text: capText(JSON.stringify(items, null, 2)) }] };
}
