import { expect, test } from "@playwright/test";
import config from "../src/lib/research/firebase-web.json";

test("returning login remains explicitly unavailable without server setup", async ({ page, request, baseURL }) => {
  const status = await request.get("/api/pro/login");
  expect(status.status()).toBe(200);
  expect(await status.json()).toEqual({ enabled: false });
  expect(status.headers()["cache-control"]).toBe("private, no-store");
  const disabled = await request.post("/api/pro/login", { headers: { Origin: new URL(baseURL!).origin }, data: { email: "reader@example.com" } });
  expect(disabled.status()).toBe(503);
  expect(disabled.headers()["set-cookie"]).toBeUndefined();
  await page.goto(`/auth/login?mode=signIn&oobCode=synthetic-link-for-ui-check&loginProof=${"b".repeat(64)}`);
  await expect(page).toHaveURL(/\/auth\/login$/);
  await expect(page.getByText("이메일 재로그인을 준비 중입니다.", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "로그인 링크 요청" })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
});

test("returning login confirms a preexisting account without invoking anonymous signup", async ({ page }) => {
  let anonymousRequests = 0;
  page.on("request", (request) => { if (request.url().includes("accounts:signUp")) anonymousRequests += 1; });
  await page.addInitScript(() => {
    localStorage.setItem("zipnote.research.pass.v1", "zn_" + "0".repeat(64));
    sessionStorage.setItem("zipnote.customer.pending.v1", "old-device-identity");
  });
  await page.route("**/api/pro/login", (route) => route.fulfill({ json: { enabled: true } }));
  await page.route("**/api/pro/login/complete", async (route) => {
    expect(route.request().postDataJSON()).toEqual({ email: "reader@example.com", oobCode: "a".repeat(40), loginProof: "b".repeat(64) });
    await route.fulfill({ json: { authenticated: true, email: "reader@example.com" } });
  });
  await page.goto(`/auth/login?mode=signIn&oobCode=${"a".repeat(40)}&apiKey=${config.apiKey}&loginProof=${"b".repeat(64)}`);
  await page.getByLabel("이미 확인한 이메일").fill("reader@example.com");
  await page.getByRole("button", { name: "기존 계정으로 로그인" }).click();
  await expect(page.getByText("기존 계정으로 로그인했습니다.", { exact: true })).toBeVisible();
  expect(new URL(page.url()).search).toBe("");
  expect(await page.evaluate(() => localStorage.getItem("zipnote.research.pass.v1"))).toBeNull();
  expect(await page.evaluate(() => sessionStorage.getItem("zipnote.customer.pending.v1"))).toBeNull();
  expect(anonymousRequests).toBe(0);
});

test("returning login API rejects cross-origin requests before account lookup", async ({ request }) => {
  const response = await request.post("/api/pro/login", {
    headers: { origin: "https://another.example", "content-type": "application/json" },
    data: { email: "reader@example.invalid" },
  });
  expect(response.status()).toBe(403);
  expect(response.headers()["cache-control"]).toContain("no-store");
  const completion = await request.post("/api/pro/login/complete", {
    headers: { origin: "https://another.example", "content-type": "application/json" },
    data: { email: "reader@example.invalid", oobCode: "a".repeat(40) },
  });
  expect(completion.status()).toBe(403);
});
