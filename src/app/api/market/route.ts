import { latestReport } from "@/lib/market/live";
import { defaultDistrict, districts, sourceUrl } from "@/lib/market/seoul";

export async function GET(request: Request) {
  const code =
    new URL(request.url).searchParams.get("district") ?? defaultDistrict;
  if (!Object.hasOwn(districts, code))
    return Response.json(
      { error: "서울 자치구 5자리 코드를 입력하세요." },
      { status: 400 },
    );
  try {
    return Response.json({
      source: "서울특별시 열린데이터광장 OA-21275",
      sourceUrl,
      amountUnit: "만원",
      areaUnit: "㎡",
      ...(await latestReport(code)),
    });
  } catch {
    return Response.json(
      { error: "서울시 월별 자료를 확인할 수 없습니다." },
      {
        status: 503,
        headers: { "Cache-Control": "no-store", "Retry-After": "300" },
      },
    );
  }
}
