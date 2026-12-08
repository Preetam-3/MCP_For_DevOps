// Imported by server.js before anything talks to Kubernetes.
import { credentialProblem, credentialFileProblem } from "./credential.js";

const problem = credentialProblem();
if (problem) {
  console.error(problem);
  process.exit(1);
}
const fileProblem = credentialFileProblem();
if (fileProblem) {
  console.error(`[k8s-mcp] ${fileProblem}`);
  process.exit(1);
}
