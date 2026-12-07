import { expect, test } from "@playwright/test";
import { PRIVACY_VERSION } from "../src/lib/research/trial-policy";

test("등록은 필수 동의를 요구하고 저장 실패 후 같은 이용권으로 재시도하며 수신 변경·삭제를 제공한다", async ({ page }) => {
  let anonymousRequests = 0;
  const starts: Record<string, unknown>[] = [];
  let customer: Record<string, unknown> | null = null;
  let state = { plan: "free", expiry: null as string | null, interested: false };
  await page.route("**/api/pro/verify", (route) => route.fulfill({ json: { verified: false, email: customer?.email ?? null } }));
  await page.route("https://identitytoolkit.googleapis.com/**", async (route) => {
    anonymousRequests += 1;
    await route.fulfill({ json: { refreshToken: "test_" + "a".repeat(100) } });
  });
  await page.route("**/api/pro/pass", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({ json: { ...state, customer, customerSession: customer !== null } });
      return;
    }
    const body = route.request().postDataJSON() as Record<string, unknown>;
    if (body.action === "start") {
      starts.push(body);
      if (starts.length === 1) {
        await route.fulfill({ status: 503, json: { error: "저장소가 잠시 응답하지 않습니다." } });
        return;
      }
      state = { ...state, plan: "trial", expiry: "2027-01-06T12:00:00.000Z" };
    }
    if (body.action === "start" || body.action === "profile") {
      customer = { email: String(body.email).trim().toLowerCase(), interestRegions: body.interestRegions, monthlyReportOptIn: body.monthlyReportOptIn, marketingOptIn: body.marketingOptIn, privacyVersion: PRIVACY_VERSION, reportCadence: "monthly" };
    }
    if (body.action === "delete-customer") customer = null;
    await route.fulfill({ json: { ...state, customer, customerSession: true } });
  });

  await page.goto("/pro");
  await page.getByLabel("이메일", { exact: true }).fill("Reader@Example.com");
  await page.getByRole("combobox", { name: "관심 지역 1 (기본)" }).selectOption("11440");
  const submit = page.getByRole("button", { name: /무료 체험 시작/ });
  await expect(submit).toBeEnabled();
  await submit.click();
  expect(starts).toHaveLength(0);
  expect(anonymousRequests).toBe(0);
  await page.getByLabel(/필수.*이메일·관심 지역 수집/).check();
  await page.getByLabel(/관심 지역 리포트를 월 1회 이메일/).check();
  await submit.click();
  await expect(page.locator("#access").getByRole("alert")).toContainText("저장소가 잠시 응답하지 않습니다.");
  await expect(page.getByText("이메일·관심 지역 등록 완료", { exact: true })).toHaveCount(0);
  await submit.click();
  await expect(page.getByText("이메일·관심 지역 등록 완료", { exact: true })).toBeVisible();
  await expect(page.getByText("reader@example.com", { exact: true })).toBeVisible();
  expect(anonymousRequests).toBe(1);
  expect(starts).toHaveLength(2);
  expect(starts[1].pass).toBe(starts[0].pass);
  expect(starts[1].monthlyReportOptIn).toBe(true);
  expect(starts[1].marketingOptIn).toBe(false);
  expect(starts[1].interestRegions).toEqual(["11440"]);

  await page.getByRole("button", { name: "관심 지역·수신 설정 변경" }).click();
  await page.getByRole("combobox", { name: "관심 지역 1 (기본)" }).selectOption("11680");
  await page.getByLabel(/관심 지역 리포트를 월 1회 이메일/).uncheck();
  await page.getByLabel(/필수.*이메일·관심 지역 수집/).check();
  await page.getByRole("button", { name: "지역 리포트 수신 설정 저장" }).click();
  await expect(page.getByText("월간 이메일 수신 중지", { exact: true })).toBeVisible();
  await expect(page.getByText("서울 강남구 · 기본", { exact: true })).toBeVisible();
  expect(anonymousRequests).toBe(1);

  await page.getByRole("button", { name: "이메일·관심 지역 수신 등록 삭제", exact: true }).click();
  await page.getByRole("button", { name: "수신 등록 삭제하기", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("수신 목록에서 삭제했습니다");
  await expect(page.getByText("reader@example.com", { exact: true })).toHaveCount(0);
  await expect(page.getByText(/Pro 이용 기한/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
});

test("체험 API는 외부 출처·잘못된 입력·누락된 필수 동의를 저장 전에 거절한다", async ({ request, baseURL }) => {
  const crossOrigin = await request.post("/api/pro/pass", { headers: { Origin: "https://other.example" }, data: { action: "leave" } });
  expect(crossOrigin.status()).toBe(403);
  const base = { action: "start", pass: "zn_" + "a".repeat(64), email: "reader@example.com", privacyVersion: PRIVACY_VERSION, privacyAccepted: true, marketingOptIn: false, monthlyReportOptIn: true, interestRegions: ["11440"] };
  for (const change of [{ privacyAccepted: false }, { email: "broken" }, { interestRegions: ["99999"] }, { interestRegions: ["11440", "11440"] }]) {
    const response = await request.post("/api/pro/pass", { headers: { Origin: new URL(baseURL!).origin }, data: { ...base, ...change } });
    expect(response.status()).toBe(400);
    expect(response.headers()["cache-control"]).toBe("private, no-store");
  }
});
