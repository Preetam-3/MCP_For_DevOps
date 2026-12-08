import { listPages, makeApiClient } from "../lib/kube.js";
import { z } from "zod";
import { CoreV1Api } from "@kubernetes/client-node";
import { capText } from "../lib/limits.js";

export const config = {
  name: "list_namespaces",
  annotations: { title: "List namespaces", description: "List all namespaces in the cluster.", readOnlyHint: true },
  inputSchema: {},
};

export async function handler() {
  const core = makeApiClient(CoreV1Api);
  const res = await listPages(page => core.listNamespace(page));
  const ns = res.items.map(n => ({ name: n.metadata?.name, status: n.status?.phase }));
  return { content: [{ type: "text", text: capText(JSON.stringify(ns, null, 2)) }] };
}
