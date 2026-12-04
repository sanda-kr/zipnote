"use client";
import { useState } from "react";
import type { Place } from "@/lib/weekly/property";
const sources: Record<string, string> = {
  학교: "15021148",
  공원: "15012890",
  전철역: "15013205",
};
export function AreaPlaces({
  places,
  point,
}: {
  places: Place[];
  point?: { lat: number; lon: number; source: string };
}) {
  const [focus, setFocus] = useState<number | null>(null);
  const current = focus === null ? null : focus === -1 ? point : places[focus];
  const coord = current ? current.lat + "," + current.lon : "";
  return (
    <div className="place-view">
      <h4>학교 · 공원 · 교통</h4>
      <p className="desk-note">
        {point
          ? "공급지 대표좌표에서 직선 2km 안의 시설을 종류별로 가까운 순서로 최대 3곳씩 표시합니다."
          : "공급지 주소와 같은 읍·면·동 또는 리에서 확인한 시설입니다. 종류별 최대 3곳을 가나다순으로 표시합니다."}{" "}
        학교 배정과 실제 통학 경로는{" "}
        <a href="https://schoolzone.emac.kr/">학구도</a>에서 확인하세요.
      </p>
      {point && (
        <button className="map-chip" onClick={() => setFocus(-1)}>
          공급지 지도 열기
        </button>
      )}
      <ul>
        {places.map((p, i) => (
          <li key={p.category + p.name + i}>
            <div>
              <b>{p.name}</b>
              <span>
                {p.sub}{" "}
                {p.distance != null
                  ? "· 직선 " + p.distance.toLocaleString() + "m"
                  : ""}
              </span>
            </div>
            <div>
              <a
                href={
                  "https://www.data.go.kr/data/" +
                  sources[p.category] +
                  "/standard.do"
                }
              >
                {p.date} 자료 ↗
              </a>
              <button onClick={() => setFocus(i)} aria-label={p.name + " 지도"}>
                위치
              </button>
            </div>
          </li>
        ))}
      </ul>
      {current && (
        <div className="place-map">
          <div>
            <b>{focus === -1 ? "공급지 대표 위치" : places[focus!].name}</b>
            <button onClick={() => setFocus(null)}>지도 닫기</button>
          </div>
          <iframe
            title="선택한 위치 지도"
            loading="lazy"
            src={
              "https://www.openstreetmap.org/export/embed.html?layer=mapnik&bbox=" +
              [
                current.lon - 0.014,
                current.lat - 0.007,
                current.lon + 0.014,
                current.lat + 0.007,
              ].join(",") +
              "&marker=" +
              coord
            }
          />
          <small>
            © OpenStreetMap contributors ·{" "}
            <a
              href={
                "https://www.openstreetmap.org/?mlat=" +
                current.lat +
                "&mlon=" +
                current.lon +
                "#map=16/" +
                current.lat +
                "/" +
                current.lon
              }
            >
              큰 지도 ↗
            </a>
            {focus === -1 && point && (
              <>
                {" "}
                · <a href={point.source}>공급지 좌표 출처 ↗</a>
              </>
            )}
          </small>
        </div>
      )}
    </div>
  );
}
