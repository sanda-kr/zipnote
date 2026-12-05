import { NextRequest, NextResponse } from "next/server";
import {
  access,
  cookieName,
  free,
  setInterest,
  start,
  validPass,
} from "@/lib/research/pass";
export const dynamic = "force-dynamic";
const json = (v: unknown, s = 200) =>
  NextResponse.json(v, {
    status: s,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
export async function GET(r: NextRequest) {
  try {
    return json(await access(r.cookies.get(cookieName)?.value, true));
  } catch {
    return json({ error: "이용권 상태를 다시 확인해 주세요." }, 503);
  }
}
export async function POST(r: NextRequest) {
  if (
    !new Set([
      r.nextUrl.origin,
      r.nextUrl.protocol + "//" + r.headers.get("host"),
    ]).has(r.headers.get("origin") ?? "") ||
    !r.headers.get("content-type")?.startsWith("application/json")
  )
    return json({ error: "요청 출처를 확인해 주세요." }, 403);
  try {
    const raw = await r.text();
    if (raw.length > 6500) return json({ error: "입력이 너무 깁니다." }, 413);
    const b = JSON.parse(raw);
    const saved = r.cookies.get(cookieName)?.value;
    if (
      b.action === "interest" &&
      validPass(saved) &&
      typeof b.enabled === "boolean"
    )
      return json(await setInterest(saved, b.enabled));
    if (b.action === "leave") {
      const out = json(free);
      out.cookies.delete(cookieName);
      return out;
    }
    if (!validPass(b.pass) || !["start", "restore"].includes(b.action))
      return json({ error: "복구코드를 확인해 주세요." }, 400);
    const state =
      b.action === "start" &&
      typeof b.uid === "string" &&
      typeof b.idToken === "string"
        ? await start(b.pass, b.uid, b.idToken)
        : await access(b.pass, true);
    if (state.plan === "free")
      return json({ error: "등록된 이용권을 찾지 못했습니다." }, 404);
    const out = json(state);
    out.cookies.set(cookieName, b.pass, {
      httpOnly: true,
      secure: r.nextUrl.protocol === "https:",
      sameSite: "lax",
      path: "/",
      maxAge: 365 * 86400,
    });
    return out;
  } catch {
    return json(
      {
        error: "이용권 요청을 완료하지 못했습니다. 잠시 뒤 다시 시도해 주세요.",
      },
      503,
    );
  }
}
