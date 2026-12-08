// Runs against the disposable kind fixture provisioned by CI.
import assert from "node:assert/strict";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";

const namespace = process.env.NAMESPACE || "demo";
const mode = process.env.K8S_TEST_MODE || "namespace";
const node = process.env.K8S_TEST_NODE || "mcp-checklist-verify-control-plane";
const credential = process.env.KUBECONFIG;
assert.ok(credential, "KUBECONFIG must point to the test credential");

const client = new Client({ name: "kind-smoke", version: "1.0.0" });
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [fileURLToPath(new URL("../server.js", import.meta.url))],
  env: { KUBECONFIG: credential, NAMESPACE_ALLOWLIST: namespace },
  stderr: "ignore",
});

try {
  await client.connect(transport);
  const { tools } = await client.listTools();
  assert.equal(tools.length, 21);
  const call = async (name, args) => {
    const result = await client.callTool({ name, arguments: args }, undefined, { timeout: 25_000 });
    return { error: result.isError, text: result.content.map(entry => entry.text).join("\n") };
  };

  if (mode === "metrics" || mode === "metrics-namespace") {
    const pods = await call("list_pods", { namespace, labelSelector: "app=mcp-smoke" });
    assert.ok(!pods.error, pods.text);
    const pod = JSON.parse(pods.text)[0];
    assert.ok(pod?.name, pods.text);
    const podResult = await call("get_pod_metrics", { namespace, name: pod.name });
    assert.ok(!podResult.error, podResult.text);
    const podMetrics = JSON.parse(podResult.text);
    assert.equal(podMetrics.name, pod.name);
    assert.ok(podMetrics.containers.some(container => container.usage?.cpu && container.usage?.memory));
    const nodeResult = await call("get_node_metrics", { name: node });
    if (mode === "metrics-namespace") {
      assert.ok(nodeResult.error, "namespace credential must not read live node metrics");
      assert.match(nodeResult.text, /403 Forbidden/);
    } else {
      assert.ok(!nodeResult.error, nodeResult.text);
      const nodeMetrics = JSON.parse(nodeResult.text);
      assert.equal(nodeMetrics.name, node);
      assert.ok(nodeMetrics.usage.cpu && nodeMetrics.usage.memory);
    }
    console.log(`PASS live CPU/memory metrics (${mode})`);
  } else if (mode === "demo") {
    const pods = await call("list_pods", { namespace });
    assert.ok(!pods.error, pods.text);
    console.log("MCP > list_pods");
    const crash = JSON.parse(pods.text).find(item => item.name === "incident-crash");
    assert.match(crash?.status ?? "", /^(?:CrashLoopBackOff|Error)$/);
    console.log(`${crash.name}  ${crash.status}  restarts: ${crash.restarts}`);
    const diagnosis = await call("diagnose_pod", { namespace, name: crash.name });
    assert.ok(!diagnosis.error, diagnosis.text);
    assert.match(diagnosis.text, /synthetic-startup-error/);
    console.log("\nMCP > diagnose_pod");
    console.log(diagnosis.text.split("\n").filter(line => /Status:|exit 1|BackOff:/.test(line)).join("\n"));
    const logs = await call("get_pod_logs", { namespace, name: crash.name });
    assert.ok(!logs.error, logs.text);
    console.log("\nMCP > get_pod_logs");
    console.log(logs.text.trim());
    const mutation = await call("delete_pod", { namespace, name: crash.name });
    assert.ok(mutation.error, "MCP must reject the mutation");
    console.log("\nMCP > delete_pod");
    console.log(mutation.text);
  } else if (mode === "incidents") {
    const { runIncidents } = await import("./kind-incidents.js");
    await runIncidents(namespace, call);
  } else if (mode === "privileged" || mode === "invalid") {
    const result = await call("list_pods", { namespace });
    assert.ok(result.error, "unexpected credential succeeded");
    assert.match(result.text, mode === "invalid" ? /401 Unauthorized/ : /token kubeconfig|permissions could not be verified/);
    console.log(`MCP > list_pods (${mode} credential)\n${result.text}`);
  } else {
    const pods = await call("list_pods", { namespace });
    assert.ok(!pods.error, pods.text);
    const pod = JSON.parse(pods.text).find(item => item.name.startsWith("mcp-smoke-"));
    assert.ok(pod, pods.text);
    for (const { name, inputSchema } of tools) {
      const args = {};
      if (inputSchema.properties?.namespace) args.namespace = namespace;
      if (inputSchema.properties?.name) {
        if (name.includes("node")) args.name = node;
        else if (name.includes("deployment") || name === "get_rollout_status") args.name = "mcp-smoke";
        else args.name = pod.name;
      }
      const result = await call(name, args);
      if (mode === "namespace" && ["list_namespaces", "list_nodes", "get_node", "get_node_metrics"].includes(name)) {
        assert.ok(result.error, name);
        assert.match(result.text, /(?:403 Forbidden|404 Not Found)/);
      } else if (name.endsWith("_metrics") && result.error) {
        // kind has no metrics-server. Exact-name positive responses are covered by test/api-errors.test.js.
        assert.match(result.text, /404 Not Found/);
      } else {
        assert.ok(!result.error, `${name}: ${result.text}`);
        if (name === "get_rollout_status") assert.equal(JSON.parse(result.text).availableReplicas, 1);
      }
      console.log(`PASS ${mode} ${name}`);
    }
    const denial = await call("list_pods", { namespace: "kube-system" });
    assert.ok(denial.error, "MCP namespace allowlist must also apply in cluster mode");
  }
} finally {
  await client.close();
}
