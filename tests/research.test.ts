import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import {
  describe,
  monthlyPayment,
  median,
  type ResearchBook,
} from "../src/lib/research/model";
test("납입액과 중앙값은 0%·현금 구입·짝수 표본을 처리한다", () => {
  assert.equal(monthlyPayment(0, 4, 30), 0);
  assert.equal(monthlyPayment(12000, 0, 10), 100);
  assert.ok(Math.abs(monthlyPayment(10000, 4, 30) - 47.7415) < 0.001);
  assert.equal(median([50000, 30000]), 40000);
  assert.equal(median([]), null);
});
test("발행 원본의 단지·전용 구간과 12주 합계·날짜·표본이 일치한다", () => {
  const b: ResearchBook = JSON.parse(
    gunzipSync(readFileSync("data/research/2026-11-30.json.gz")).toString(),
  );
  assert.equal(new Set(b.groups.map((g) => g.id)).size, b.groups.length);
  assert.ok(b.sources.every((r) => /^[0-9a-f]{64}$/.test(r.sha256)));
  for (const g of b.groups) {
    const d = describe(g, b.start);
    assert.equal(
      d.count,
      d.weeks.reduce((s, v) => s + v, 0),
    );
    assert.ok(d.low <= d.mid && d.mid <= d.high);
    assert.ok(
      g.deals.every(
        (r) =>
          Math.floor(r.area) === g.band &&
          r.day >= b.start &&
          r.day <= b.end &&
          r.amount > 0,
      ),
    );
  }
});
