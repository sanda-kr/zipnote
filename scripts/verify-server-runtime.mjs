import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

// Production builds alone missed Firebase Auth's external CJS -> ESM load failure.
// Exercise the built route graphs with require(ESM) disabled, as in the failing
// serverless runtime. Module loading does not call Auth, Firestore, AI, or mail.
const manifest = JSON.parse(readFileSync(resolve(".next/server/app-paths-manifest.json"), "utf8"));
const paths = [
  "/api/pro/pass/route",
  "/api/pro/guide/route",
  "/api/pro/email-link/route",
  "/api/pro/verify/route",
  "/api/pro/login/route",
];
const files = paths.map((path) => {
  if (typeof manifest[path] !== "string") throw new Error(`Missing built route: ${path}. Run npm run build first.`);
  return resolve(".next/server", manifest[path]);
});
const result = spawnSync(process.execPath, [
  "--no-experimental-require-module", "--input-type=commonjs", "-e",
  `if (process.features.require_module !== false) throw new Error("require(ESM) must be disabled for this regression check");
   for (const file of JSON.parse(process.argv[1])) require(file);
   console.log("Server runtime module check: " + JSON.parse(process.argv[1]).length + " route graphs loaded without require(ESM).");`,
  JSON.stringify(files),
], { encoding: "utf8", timeout: 20_000, maxBuffer: 1024 * 1024, env: { ...process.env, NODE_ENV: "production" } });
if (result.stdout) process.stdout.write(result.stdout);
if (result.stderr) process.stderr.write(result.stderr);
if (result.error) throw result.error;
if (result.status !== 0) process.exit(result.status ?? 1);
