#!/usr/bin/env node
// verify-readonly: prove the cluster wall holds for THIS credential.
// It can fail: a broken credential, an unreachable cluster or a permission that
// is too wide all produce FAIL, never a silent PASS.
//
// Usage:  KUBECONFIG=./mcp.kubeconfig NAMESPACE=demo k8s-readonly-verify
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

const namespace = process.env.NAMESPACE || "demo";
const kubeconfig = process.env.KUBECONFIG || (existsSync("mcp.kubeconfig") ? "mcp.kubeconfig" : "");

if (!kubeconfig) {
  console.error("ERROR: set KUBECONFIG to the scoped credential, e.g. KUBECONFIG=./mcp.kubeconfig");
  process.exit(2);
}

function kubectl(args) {
  const r = spawnSync("kubectl", [`--kubeconfig=${kubeconfig}`, ...args], { encoding: "utf8", timeout: 15_000 });
  if (r.error && r.error.code === "ENOENT") {
    console.error("ERROR: kubectl is not installed or not on PATH");
    process.exit(2);
  }
  return { out: (r.stdout || "").trim(), err: (r.stderr || "").trim(), code: r.status };
}

let failures = 0;
const pass = (m) => console.log(`PASS  ${m}`);
const fail = (m) => { console.log(`FAIL  ${m}`); failures++; };

console.log("=== k8s-readonly verify (read-only wall proof) ===");
console.log(`Credential : ${kubeconfig}`);
console.log(`Namespace  : ${namespace}\n`);

console.log("--- 1. The credential works and can read ---");
const read = kubectl(["auth", "can-i", "list", "pods", "-n", namespace]);
if (read.out === "yes") pass("can list pods");
else fail(`cannot list pods (got "${read.out || read.err.split("\n")[0]}"). Fix the credential before trusting the checks below.`);

console.log("\n--- 2. Write and sensitive permissions must all be denied ---");
const mustDeny = [
  ["delete", "pods"], ["create", "pods"], ["patch", "pods"], ["update", "pods"],
  ["delete", "deployments"], ["patch", "deployments"],
  ["create", "pods/exec"], ["create", "pods/portforward"],
  ["get", "secrets"], ["list", "secrets"], ["watch", "secrets"],
  ["get", "configmaps"], ["list", "configmaps"], ["get", "pods/proxy"],
];
for (const [verb, resource] of mustDeny) {
  const [name, subresource] = resource.split("/");
  const args = ["auth", "can-i", verb, name, "-n", namespace];
  if (subresource) args.push("--subresource", subresource);
  const r = kubectl(args);
  if (r.out === "no") pass(`${verb} ${resource}: denied`);
  else if (r.out === "yes") fail(`${verb} ${resource}: ALLOWED (credential is not read-only)`);
  else fail(`${verb} ${resource}: could not verify (${r.err.split("\n")[0] || "no answer"})`);
}

if (process.env.K8S_VERIFY_CLUSTER !== "1") {
  const other = kubectl(["auth", "can-i", "list", "pods", "-n", "kube-system"]);
  if (other.out === "no" && namespace !== "kube-system") pass("cross-namespace pod listing denied");
  else if (namespace !== "kube-system") fail("cross-namespace pod listing denial was not verified");
}
for (const [verb, resource] of [["get", "nodes/proxy"], ["impersonate", "users"]]) {
  const [name, subresource] = resource.split("/");
  const args = ["auth", "can-i", verb, name];
  if (subresource) args.push("--subresource", subresource);
  const result = kubectl(args);
  if (result.out === "no") pass(`${verb} ${resource}: denied`);
  else fail(`${verb} ${resource}: denial was not verified`);
}

console.log(`\n=== RESULT: ${failures === 0 ? "PASS" : `FAIL (${failures} problem${failures > 1 ? "s" : ""})`} ===`);
process.exit(failures === 0 ? 0 : 1);
