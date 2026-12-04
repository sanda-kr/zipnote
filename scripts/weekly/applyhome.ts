// Optional approved Open Data Portal access. Each stage retains its own dates.
import { shift } from "../../src/lib/weekly/dates";
export async function applyHome(
  monday: string,
  end = shift(monday, 6),
  asOf = monday,
) {
  const secret = process.env.APPLYHOME_SERVICE_KEY;
  if (!secret) return [];
  const results = [];
  const root =
    "https://api.odcloud.kr/api/ApplyhomeInfoDetailSvc/v1/getAPTLttotPblancDetail";
  for (let page = 1; page <= 100; page++) {
    const q = new URLSearchParams({
      page: String(page),
      perPage: "100",
      "cond[RCRIT_PBLANC_DE::GTE]": shift(asOf, -90),
      "cond[RCRIT_PBLANC_DE::LTE]": asOf,
    });
    const r = await fetch(root + "?" + q, {
      headers: { Authorization: "Infuser " + secret },
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) throw Error("청약홈 인증·조회 확인 필요 " + r.status);
    const v = await r.json();
    if (
      !Array.isArray(v.data) ||
      !Number.isInteger(v.matchCount) ||
      v.matchCount < 0
    )
      throw Error("청약홈 응답 구조 변경");
    for (const h of v.data) {
      if (h.RCRIT_PBLANC_DE > asOf || h.RCRIT_PBLANC_DE < shift(asOf, -90))
        throw Error("청약홈 공고일 필터 불일치");
      const url = h.PBLANC_URL;
      if (
        typeof url !== "string" ||
        !/^https:\/\/(www\.)?applyhome\.co\.kr\//.test(url)
      )
        continue;
      const stages = [["특별공급", "SPSPLY_RCEPT_BGNDE", "SPSPLY_RCEPT_ENDDE"]];
      for (const rank of [1, 2])
        for (const [field, area] of [
          ["CRSPAREA", "해당지역"],
          ["ETC_GG", "기타경기"],
          ["ETC_AREA", "기타지역"],
        ]) {
          const prefix = "GNRL_RNK" + rank + "_" + field;
          stages.push([
            rank + "순위 " + area,
            prefix + "_RCPTDE",
            prefix + "_ENDDE",
          ]);
        }
      for (const [type, a, b] of stages) {
        const start = String(h[a] ?? "").match(/\d{4}-\d{2}-\d{2}/g)?.[0],
          finish = String(h[b] ?? "")
            .match(/\d{4}-\d{2}-\d{2}/g)
            ?.at(-1);
        if (start && finish && start <= end && finish >= monday)
          results.push({
            name: String(h.HOUSE_NM),
            profile: {
              sites: [
                {
                  name: String(h.HOUSE_NM),
                  address: String(h.HSSPLY_ADRES ?? ""),
                  homes: h.TOT_SUPLY_HSHLDCO
                    ? String(h.TOT_SUPLY_HSHLDCO)
                    : undefined,
                  move: h.MVN_PREARNGE_YM
                    ? String(h.MVN_PREARNGE_YM)
                    : undefined,
                  units: [],
                },
              ],
            },
            type: "청약홈 " + type,
            start,
            end: finish,
            published: String(h.RCRIT_PBLANC_DE),
            url,
          });
      }
    }
    if (page * 100 >= v.matchCount) return results;
    if (!v.data.length) throw Error("청약홈 일부 페이지 누락");
  }
  throw Error("청약홈 조회 범위 초과");
}
