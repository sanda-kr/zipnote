import "server-only";
import { createHash } from "node:crypto";
import { cookies } from "next/headers";
import { activePaidGuideEntitlement } from "../billing/firestore";
import {
  authorization,
  customer,
  customerWrite,
  firebaseRequest as request,
  firestorePath as path,
  firestoreUrl as db,
  saveCustomer,
  type CustomerSession,
} from "./customer";
import { TrialError, trialState, type Enrollment, type TrialState } from "./trial-policy";
import { ACCOUNT_COOKIE } from "./returning-login-policy";
import { accountSessionAccess } from "./server-account";
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
export const cookieName = "zipnote_research_access";
export const validPass = (s: unknown): s is string =>
  typeof s === "string" && /^zn_[a-f0-9]{64}$/.test(s);
export type Access = TrialState;
export const free: Access = { plan: "free", expiry: null, interested: false };
export const permit = (p: Access) => p.plan === "trial" || p.plan === "pro";
type Fields = {
  owner?: { stringValue: string };
  plan?: { stringValue: string };
  started?: { timestampValue: string };
  until?: { timestampValue: string };
};
const signal = (p: string) => digest("launch-interest/" + p);
export async function access(
  p?: string,
  withInterest = false,
): Promise<Access> {
  if (!validPass(p)) return free;
  const doc = await request(db + "/trials/" + digest(p));
  if (!doc) return free;
  const f: Fields = doc.fields ?? {};
  const owner = f.owner?.stringValue;
  const [paid, interest] = await Promise.all([
    typeof owner === "string" && /^[-A-Za-z0-9_]{12,128}$/.test(owner)
      ? activePaidGuideEntitlement(owner) : Promise.resolve(null),
    withInterest ? request(db + "/signals/" + signal(p)) : Promise.resolve(null),
  ]);
  return {
    ...trialState({
      plan: paid ? "pro" : f.plan?.stringValue,
      started: f.started?.timestampValue,
      until: paid?.endsAt ?? f.until?.timestampValue,
    }),
    interested: withInterest && interest?.fields?.enabled?.booleanValue === true,
  };
}
export async function viewer() {
  const stored = await cookies();
  return (await accountSessionAccess(stored.get(ACCOUNT_COOKIE)?.value)) ?? access(stored.get(cookieName)?.value);
}
/** This ownership path is independent of a submitted recovery code. */
export async function ownedTrial(session: CustomerSession) {
  const owner = await request(`${db}/owners/${session.uid}`, { headers: authorization(session) });
  const ticket = owner?.fields?.ticket?.stringValue;
  if (typeof ticket !== "string" || !/^[a-f0-9]{64}$/.test(ticket)) return null;
  const document = await request(`${db}/trials/${ticket}`);
  if (!document || document.fields?.owner?.stringValue !== session.uid) return null;
  const fields: Fields = document.fields;
  const started = fields.started?.timestampValue;
  const state = trialState({ plan: fields.plan?.stringValue, started, until: fields.until?.timestampValue });
  return { ...state, started: started && Number.isFinite(Date.parse(started)) ? new Date(started).toISOString() : null, ticket };
}
/** Restores the existing grant by authenticated UID without minting a new pass. */
export async function customerAccess(session: CustomerSession): Promise<Access> {
  const [trial, paid] = await Promise.all([ownedTrial(session), activePaidGuideEntitlement(session.uid)]);
  if (paid) return trialState({ plan: "pro", until: paid.endsAt });
  return trial ? { plan: trial.plan, expiry: trial.expiry, interested: trial.interested } : free;
}
export async function start(p: string, session: CustomerSession, input: Enrollment) {
  if (!validPass(p)) throw new TrialError("체험 정보 형식 오류");
  const { uid } = session;
  const [existing, owner, existingCustomer] = await Promise.all([
    access(p),
    request(`${db}/owners/${uid}`, { headers: authorization(session) }),
    customer(session),
  ]);
  if (existing.plan !== "free") {
    await saveCustomer(session, input);
    return existing;
  }
  const id = digest(p);
  if (owner && owner.fields?.ticket?.stringValue !== id)
    throw new TrialError("이미 발급한 이용권이 있습니다. 저장한 복구코드로 열어 주세요.", 409);
  const writes = [
    customerWrite(session, input, existingCustomer),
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
        ...authorization(session),
      },
      body: JSON.stringify({ writes }),
    });
  } catch (e) {
    const [state, stored] = await Promise.all([access(p), customer(session)]);
    if (
      state.plan !== "free" &&
      stored?.email === input.email &&
      stored.privacyVersion === input.privacyVersion &&
      stored.marketingOptIn === input.marketingOptIn &&
      stored.monthlyReportOptIn === input.monthlyReportOptIn &&
      stored.interestRegions.join(",") === input.interestRegions.join(",")
    ) return state;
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
