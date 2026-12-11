import "server-only";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, Timestamp } from "firebase-admin/firestore";
import { getLedgerAdminApp } from "../guide/admin-ledger";
import { activePaidGuideEntitlement } from "../billing/firestore";
import { normalizeEmail, TrialError, trialState, type TrialState } from "./trial-policy";

const iso = (value: unknown) => value instanceof Timestamp ? value.toDate().toISOString() : typeof value === "string" ? value : undefined;

/** Only a Firebase-issued, current, non-revoked verified account can use this path. */
export async function accountSessionAccess(cookie: string | undefined): Promise<TrialState | null> {
  if (!cookie) return null;
  const app = getLedgerAdminApp();
  if (!app) return null;
  try {
    const auth = getAuth(app);
    const claims = await auth.verifySessionCookie(cookie, true);
    const user = await auth.getUser(claims.uid);
    if (user.disabled || !user.emailVerified || claims.email_verified !== true || normalizeEmail(user.email) !== normalizeEmail(claims.email)) return null;
    const db = getFirestore(app);
    const [owner, paid] = await Promise.all([
      db.collection("owners").doc(claims.uid).get(), activePaidGuideEntitlement(claims.uid),
    ]);
    if (paid) return trialState({ plan: "pro", until: paid.endsAt });
    const ticket = owner.data()?.ticket;
    if (typeof ticket !== "string" || !/^[a-f0-9]{64}$/.test(ticket)) return { plan: "free", expiry: null, interested: false };
    const trial = await db.collection("trials").doc(ticket).get();
    if (trial.data()?.owner !== claims.uid) return { plan: "free", expiry: null, interested: false };
    return trialState({ plan: trial.data()?.plan, started: iso(trial.data()?.started), until: iso(trial.data()?.until) });
  } catch (error) {
    if (["auth/session-cookie-expired", "auth/session-cookie-revoked", "auth/invalid-session-cookie", "auth/argument-error", "auth/user-disabled", "auth/user-not-found"].includes((error as { code?: string }).code ?? "")) return null;
    throw new TrialError("계정 이용권을 확인하지 못했습니다. 잠시 후 다시 시도해 주세요.", 503);
  }
}
