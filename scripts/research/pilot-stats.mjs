import {join} from "node:path";
import {homedir} from "node:os";
import {readFileSync,writeFileSync,renameSync} from "node:fs";
import {pathToFileURL} from "node:url";
const project = "sanda-zipnote",
  accountEmail = "official.sanda.kr@gmail.com";
async function run() {
  const home = homedir();
  let verificationFilter;
  try {
    const file = join(home, "Library/Application Support/SANDA/Zipnote Weekly/verification-trial-id");
    const id = readFileSync(file, "utf8").trim();
    if (!/^[a-f0-9]{64}$/.test(id)) throw Error("운영 검증용 문서 식별자를 확인하세요.");
    verificationFilter = {
      field: { fieldPath: "__name__" },
      op: "NOT_EQUAL",
      value: { referenceValue: "projects/" + project + "/databases/(default)/documents/trials/" + id },
    };
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  process.env.XDG_CONFIG_HOME =
    process.env.SANDA_FIREBASE_CONFIG_HOME ||
    join(home, "Library/Application Support/SANDA/settlement-cli");
  const lib =
    process.env.SANDA_FIREBASE_TOOLS_LIB ||
    join(home, ".npm/_npx/211f5d87148fc84d/node_modules/firebase-tools/lib");
  const {default:auth}=await import(pathToFileURL(join(lib,"auth.js")).href);
  const a = auth.getGlobalDefaultAccount();
  if (a?.user.email !== accountEmail) throw Error("SANDA 운영 계정 확인 필요");
  const token = (
    await auth.getAccessToken(a.tokens.refresh_token, [
      "https://www.googleapis.com/auth/cloud-platform",
    ])
  ).access_token;
  const endpoint =
    "https://firestore.googleapis.com/v1/projects/" +
    project +
    "/databases/(default)/documents:runAggregationQuery";
  async function count(collection, filter) {
    const structuredQuery = { from: [{ collectionId: collection }] };
    if (filter) structuredQuery.where = { fieldFilter: filter };
    const r = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        structuredAggregationQuery: {
          structuredQuery,
          aggregations: [{ alias: "total", count: {} }],
        },
      }),
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) throw Error("체험 집계 실패 " + r.status);
    const data = await r.json();
    const n = data[0]?.result?.aggregateFields?.total?.integerValue;
    if (n === undefined) throw Error("집계 응답 확인 필요");
    return Number(n);
  }
  const [trials, interested] = await Promise.all([
    count("trials", verificationFilter),
    count("signals", {
      field: { fieldPath: "enabled" },
      op: "EQUAL",
      value: { booleanValue: true },
    }),
  ]);
  const output =
    JSON.stringify(
      {
        asOf: new Date().toISOString(),
        trialTickets: trials,
        priceInterest: interested,
        priceKRW: 19900,
      },
      null,
      2,
    ) + "\n";
  if (process.argv[2]) {
    const f = process.argv[2],
      tmp = f + "." + process.pid;
    writeFileSync(tmp, output, { mode: 0o600 });
    renameSync(tmp, f);
  } else process.stdout.write(output);
}
run().catch((e) => {
  console.error(e.message);
  process.exitCode = 1;
});
