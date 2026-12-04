import test from "node:test";
import assert from "node:assert/strict";
import { applicationOrigin, emailSchema, feedbackSchema, preferencesSchema, safeRedirectPath, safeSourceUrl, watchlistInputSchema } from "../src/lib/validation";

test("auth callback accepts only known local workspace paths", () => {
  assert.equal(safeRedirectPath("/watchlist"), "/watchlist");
  assert.equal(safeRedirectPath("/reports/weekly-2026?from=email"), "/reports/weekly-2026?from=email");
  for (const malicious of ["https://evil.test", "//evil.test", "/\\evil.test", "/%2f%2fevil.test", "/settings\nLocation:evil", "javascript:alert(1)", "/login", "/unknown", "/reports/../../auth/callback"]) {
    assert.equal(safeRedirectPath(malicious), "/dashboard", malicious);
  }
});

test("production callback origin is explicit and HTTPS", () => {
  assert.equal(applicationOrigin("https://zipnote.example", true), "https://zipnote.example");
  assert.equal(applicationOrigin(undefined, false), "http://localhost:3000");
  for (const invalid of [undefined, "http://zipnote.example", "http://localhost:3000", "https://user:password@zipnote.example", "https://zipnote.example/path", "https://zipnote.example?redirect=evil"]) {
    assert.throws(() => applicationOrigin(invalid, true));
  }
});

test("imported source links do not permit script or credential URLs", () => {
  assert.equal(safeSourceUrl("https://www.data.go.kr/data/15126469/openapi.do"), "https://www.data.go.kr/data/15126469/openapi.do");
  for (const invalid of ["javascript:alert(1)", "data:text/html,test", "http://example.com", "//example.com", "https://user:pass@example.com", null, {}]) assert.equal(safeSourceUrl(invalid), null);
});

test("mutations reject invalid IDs, unknown preference fields and wrong scalar types", () => {
  const id = "d86e924d-8ba6-4f21-81b6-c665bcd8f112";
  assert.equal(watchlistInputSchema.safeParse({ complexId: id, kind: "owned" }).success, true);
  assert.equal(watchlistInputSchema.safeParse({ complexId: "1),user_id.eq.other", kind: "owned" }).success, false);
  assert.equal(watchlistInputSchema.safeParse({ complexId: id, kind: "admin" }).success, false);
  assert.equal(preferencesSchema.safeParse({ purpose: "move", notificationFrequency: "weekly", importantAlerts: true, plan: "premium" }).success, false);
  assert.equal(preferencesSchema.safeParse({ purpose: "move", notificationFrequency: "weekly", importantAlerts: "true" }).success, false);
  assert.equal(feedbackSchema.safeParse({ reportId: id, helpful: false }).success, true);
  assert.equal(emailSchema.parse(" member@example.com "), "member@example.com");
  assert.equal(emailSchema.safeParse("not-an-email").success, false);
});
