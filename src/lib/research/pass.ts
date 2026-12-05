import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import config from "./firebase-web.json";
const db =
  "https://firestore.googleapis.com/v1/projects/" +
  config.projectId +
  "/databases/(default)/documents";
const path = "projects/" + config.projectId + "/databases/(default)/documents";
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
export const cookieName = "zipnote_research_access";
export const validPass = (s: unknown): s is string =>
  typeof s === "string" && /^zn_[a-f0-9]{64}$/.test(s);
export type Access = {
  plan: "free" | "trial" | "pro" | "expired";
  expiry: string | null;
  interested: boolean;
};
export const free: Access = { plan: "free", expiry: null, interested: false };
export const permit = (p: Access) => p.plan === "trial" || p.plan === "pro";
type Fields = {
  plan?: { stringValue: string };
  started?: { timestampValue: string };
  until?: { timestampValue: string };
};
async function request(url: string, opts: RequestInit = {}) {
  const r = await fetch(url, {
    ...opts,
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (r.status === 404) return null;
  if (!r.ok) throw Error("이용권 저장소 확인 지연 (" + r.status + ")");
  return r.json();
}
const signal = (p: string) => digest("launch-interest/" + p);
export async function access(
  p?: string,
  withInterest = false,
): Promise<Access> {
  if (!validPass(p)) return free;
  const doc = await request(db + "/trials/" + digest(p));
  if (!doc) return free;
  const f: Fields = doc.fields,
    start = Date.parse(f.started?.timestampValue ?? "");
  const isPro = f.plan?.stringValue === "pro",
    isTrial = f.plan?.stringValue === "trial";
  const until = isPro
    ? Date.parse(f.until?.timestampValue ?? "")
    : start + 7 * 86400000;
  const active =
    (isTrial || isPro) && Number.isFinite(until) && until > Date.now();
  return {
    plan: active ? (isPro ? "pro" : "trial") : "expired",
    expiry: Number.isFinite(until) ? new Date(until).toISOString() : null,
    interested:
      withInterest &&
      (await request(db + "/signals/" + signal(p)))?.fields?.enabled
        ?.booleanValue === true,
  };
}
export async function viewer() {
  return access((await cookies()).get(cookieName)?.value);
}
export async function start(p: string, uid: string, idToken: string) {
  if (
    !validPass(p) ||
    !/^[-A-Za-z0-9_]{12,128}$/.test(uid) ||
    idToken.length > 4096
  )
    throw Error("체험 정보 형식 오류");
  const existing = await access(p);
  if (existing.plan !== "free") return existing;
  const id = digest(p);
  const writes = [
    {
      update: {
        name: path + "/signals/" + signal(p),
        fields: {
          trial: { stringValue: id },
          enabled: { booleanValue: false },
        },
      },
      updateTransforms: [{ fieldPath: "at", setToServerValue: "REQUEST_TIME" }],
      currentDocument: { exists: false },
    },
    {
      update: {
        name: path + "/owners/" + uid,
        fields: {
          ticket: { stringValue: id },
          signal: { stringValue: signal(p) },
        },
      },
      currentDocument: { exists: false },
    },
    {
      update: {
        name: path + "/trials/" + id,
        fields: {
          owner: { stringValue: uid },
          plan: { stringValue: "trial" },
        },
      },
      updateTransforms: [
        { fieldPath: "started", setToServerValue: "REQUEST_TIME" },
      ],
      currentDocument: { exists: false },
    },
  ];
  try {
    await request(db + ":commit", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + idToken,
      },
      body: JSON.stringify({ writes }),
    });
  } catch (e) {
    const state = await access(p);
    if (state.plan !== "free") return state;
    throw e;
  }
  return access(p);
}
export async function setInterest(p: string, yes: boolean) {
  if ((await access(p)).plan === "free")
    throw Error("먼저 체험을 시작해 주세요.");
  const name = path + "/signals/" + signal(p);
  await request(db + ":commit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      writes: [
        {
          update: { name, fields: { enabled: { booleanValue: yes } } },
          updateMask: { fieldPaths: ["enabled"] },
          updateTransforms: [
            { fieldPath: "at", setToServerValue: "REQUEST_TIME" },
          ],
          currentDocument: { exists: true },
        },
      ],
    }),
  });
  return access(p, true);
}
