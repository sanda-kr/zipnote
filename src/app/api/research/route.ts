import { NextRequest, NextResponse } from "next/server";
import { latestBook, searchGroups, briefing } from "@/lib/research/library";
import { viewer, permit } from "@/lib/research/pass";
export const dynamic = "force-dynamic";
const reply = (v: unknown, s = 200) =>
  NextResponse.json(v, {
    status: s,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie" },
  });
export async function GET(r: NextRequest) {
  const q = r.nextUrl.searchParams;
  if (q.has("q")) {
    const book = await latestBook();
    return reply(
      searchGroups(
        book.groups,
        (q.get("district") ?? "").slice(0, 5),
        (q.get("q") ?? "").slice(0, 80),
      ),
    );
  }
  const ids = [...new Set((q.get("ids") ?? "").split(",").filter(Boolean))];
  const notice = q.get("notice");
  if (
    ids.length > 3 ||
    ids.some((i) => !/^([a-f0-9]{20})$/.test(i)) ||
    (notice && !/^[a-f0-9]{16}$/.test(notice))
  )
    return reply({ error: "후보 입력을 확인해 주세요." }, 400);
  try {
    if (ids.length > 1 && !permit(await viewer()))
      return reply({ error: "여러 후보 비교는 Pro 체험에서 열립니다." }, 403);
    return reply(await briefing(ids, notice));
  } catch {
    return reply(
      { error: "자료를 다시 읽지 못했습니다. 잠시 후 다시 시도해 주세요." },
      503,
    );
  }
}
