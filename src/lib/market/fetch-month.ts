import { createHash } from "node:crypto";
import { aggregate, sourceUrl } from "./seoul";

export async function fetchRawMonth(
  period: string,
  dataset: "OA-21275" | "OA-21276" = "OA-21275",
  timeoutMs = 25000,
) {
  if (!/^20\d{2}(0[1-9]|1[0-2])$/.test(period)) throw Error("잘못된 계약월");
  const response = await fetch(
    "https://datafile.seoul.go.kr/bigfile/iot/sheet/json/download.do",
    {
      method: "POST",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Referer: sourceUrl.replace("OA-21275", dataset) },
      body: new URLSearchParams({
        srvType: "S",
        infId: dataset,
        serviceKind: "0",
        pageNo: "1",
        ssUserId: "SAMPLE_VIEW",
        strOrderby: "CTRT_DAY DESC",
        filterCol: "CTRT_DAY",
        txtFilter: period,
      }),
    },
  );
  if (!response.ok) throw Error("서울시 자료 응답 " + response.status);
  const bytes = Buffer.from(await response.arrayBuffer());
  const hash = createHash("sha256").update(bytes).digest("hex");
  return {
    document: JSON.parse(bytes.toString("utf8")),
    checkedAt: new Date().toISOString(),
    hash,
  };
}
export async function fetchMonth(period: string) {
  const raw = await fetchRawMonth(period);
  return aggregate(raw.document, period, raw.checkedAt, raw.hash);
}
