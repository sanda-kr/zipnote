import test from "node:test";
import assert from "node:assert/strict";
import { load } from "cheerio";
import { readFileSync } from "node:fs";
import {
  datesInMonth,
  monthRange,
  type Outlook,
} from "../src/lib/weekly/property";
import { matchRegion, type Benchmarks } from "../src/lib/weekly/regional";
import { entries, lhProfile } from "../scripts/weekly/property";
import { parseNational, selectContracts } from "../scripts/weekly/comparables";
import { nearbyPlaces } from "../scripts/weekly/amenities";
const book = JSON.parse(
  readFileSync("data/benchmarks/2026-10.json", "utf8"),
) as Benchmarks;
test("publication distinguishes Gyeonggi Gwangju, Gwangju and municipal aggregates", () => {
  assert.equal(
    matchRegion("경기도 광주시 경안동", book.regions)?.code,
    "41610",
  );
  assert.equal(
    matchRegion("서울특별시 마포구 성암로 28", book.regions)?.code,
    "11440",
  );
  assert.equal(
    matchRegion("전남광주통합특별시 나주시 빛가람동", book.regions)?.city,
    "나주",
  );
  assert.equal(
    matchRegion("경기도 남양주시 진건읍", book.regions)?.sale.at(-1),
    44250,
  );
  assert.equal(
    matchRegion("경상북도 영주시 가흥동", book.regions)?.sale.at(-1),
    13050,
  );
  assert.equal(matchRegion("경기도 미공표군", book.regions)?.code, "41000");
});
test("calendar handles overlapping stages, cross-year windows and leap February", () => {
  const s = {
    name: "A",
    published: "2026-12-01",
    url: "https://example.com/1",
    type: "접수",
    start: "2026-12-31",
    end: "2027-01-02",
  };
  assert.deepEqual(monthRange(s.start, s.end), ["2026-12", "2027-01"]);
  assert.equal(datesInMonth("2028-02").length, 29);
  assert.equal(entries([s, s, { ...s, type: "1순위" }])[0].stages.length, 2);
});
test("unconfirmed rent is missing and money is preserved in won", () => {
  const p = lhProfile(
    load(
      '<div id="wrtancSbdTab0"><h4>갑</h4><li>소재지 : 서울특별시 마포구</li><table><thead><tr><th>주택형</th><th>전용면적(㎡)</th><th>금회공급 세대수</th><th>임대보증금(원)</th><th>월임대료(원)</th></tr></thead><tbody><tr><th>A</th><td>51.93</td><td>40</td><td>공고문 확인</td><td>250,850</td></tr></tbody></table></div>',
    ),
  );
  assert.deepEqual(p.sites[0].units[0], {
    name: "A",
    area: 51.93,
    count: 40,
    deposit: undefined,
    rent: "250,850",
  });
});
test("recent same-dong and same-size sale excludes cancellations", () => {
  const item = (c: string) =>
    "<item><aptNm>아파트</aptNm><umdNm>가흥동</umdNm><dealYear>2026</dealYear><dealMonth>11</dealMonth><dealDay>22</dealDay><floor>3</floor><dealAmount>37,500</dealAmount><excluUseAr>84.95</excluUseAr>" +
    c +
    "</item>";
  const { rows } = parseNational(
    "<r><resultCode>000</resultCode><totalCount>2</totalCount>" +
      item("") +
      item("<cdealDay>26.11.23</cdealDay>") +
      "</r>",
    "sale",
    "47210",
  );
  const site = {
    name: "가흥",
    address: "경상북도 영주시 가흥동 1059-10",
    units: [{ name: "84", area: 84 }],
  };
  assert.equal(
    selectContracts(site, rows, "47210", "2026-11-01", "2026-11-30").length,
    1,
  );
  assert.equal(
    selectContracts(site, rows, "47210", "2026-11-01", "2026-11-20").length,
    0,
  );
  assert.equal(
    selectContracts(
      { ...site, units: [{ name: "59", area: 59 }] },
      rows,
      "47210",
      "2026-11-01",
      "2026-11-30",
    ).length,
    0,
  );
});
test("addresses and actual distances are distinct for local facilities", () => {
  const site = { name: "A", address: "경상북도 영주시 가흥동", units: [] };
  const p = {
    category: "학교",
    name: "초",
    sub: "초등학교",
    address: "경상북도 영주시 가흥동 300",
    date: "2026-10-01",
    lat: 36.82,
    lon: 128.6,
  };
  assert.equal(
    nearbyPlaces(site, [p, { ...p, address: "경상북도 다른시 가흥동" }]).length,
    1,
  );
  assert.equal(nearbyPlaces(site, [p])[0].distance, undefined);
  assert.equal(
    nearbyPlaces(
      { ...site, point: { lat: 36.82, lon: 128.6, source: "fixture" } },
      [p, { ...p, lat: 37.8 }],
    )[0].distance,
    0,
  );
});
test("published calendar keeps all confirmed complexes and current source links", () => {
  const c = JSON.parse(
    readFileSync("data/calendar/2026-11-30.json", "utf8"),
  ) as Outlook;
  assert.ok(c.entries.length >= 12);
  const sale = c.entries.find((x) => x.name.includes("트리븐"))!;
  assert.equal(sale.profile.sites[0].units[0].maxPrice, 52700);
  assert.ok(sale.profile.compare![0].contracts.length >= 2);
  assert.ok(sale.profile.sites[0].places?.some((p) => p.category === "학교"));
  assert.ok(c.entries.some((e) => e.profile.sites.length > 2));
});
test("LH separates base pairs from deposit conversion and verifies mixed monetary units", async () => {
  const { rentTerms } = await import("../scripts/weekly/rent-terms");
  const profile = {
    sites: [
      {
        name: "거제장평3 국민임대",
        address: "경상남도 거제시",
        units: [{ name: "59", area: 59.88 }],
      },
    ],
  };
  const proof = rentTerms(
    "임대보증금(원) 월임대료\n계 계약금 잔금 (원)\n(+)28,000,000 57,382,000 104,830\n거제장평3 59 29,382,000 1,469,100 27,912,900 244,830\n",
    profile,
  );
  assert.deepEqual(proof?.low, { deposit: 29382000, rent: 244830, page: 1 });
  assert.equal(proof?.verifiedPairs, 1);
  assert.equal(
    rentTerms(
      "임대보증금(천원) 월임대료(원)\n계 계약금 잔금\n36형 69,200 3,460 65,740 322,930",
      { sites: [] },
    )?.low?.deposit,
    69200000,
  );
  assert.equal(
    rentTerms(
      "임대보증금(원) 월임대료\n계 계약금 잔금\n39T 25,688,000 1,284,400 24,403,000 219,760",
      { sites: [] },
    )?.verifiedPairs,
    0,
  );
});
