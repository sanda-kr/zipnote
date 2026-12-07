import { expect, test } from "@playwright/test";

test("공개 가이드는 근거와 조건을 보여주고 연결 전에는 사용권을 소비하지 않는다", async ({ page, request, baseURL }) => {
  await page.goto("/guide");
  await expect(page.getByRole("button", { name: /AI 보고서 생성 준비 중/ })).toBeDisabled();
  const state = await request.get("/api/pro/guide");
  expect(state.headers()["cache-control"]).toBe("private, no-store");
  expect((await state.json()).creditAvailable).toBe(false);
  const foreign = await request.post("/api/pro/guide", { headers: { Origin: "https://untrusted.example" }, data: {} });
  expect(foreign.status()).toBe(403);
  const disabled = await request.post("/api/pro/guide", { headers: { Origin: new URL(baseURL!).origin }, data: {} });
  expect(disabled.status()).toBe(503);
  expect((await disabled.json()).code).toBe("GUIDE_NOT_ENABLED");
  await page.getByRole("link", { name: "전체 가이드 읽기" }).click();
  await expect(page).toHaveURL(/\/guide\/sample$/);
  await expect(page.getByRole("heading", { name: /먼저 읽을 결론/ })).toBeVisible();
  await expect(page.getByText(/공개 예시 · 크레딧 차감 없음/)).toBeVisible();
  await expect(page.getByRole("heading", { name: /자료와 작성 기준/ })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
});

test("이메일 인증 후 생성 실패를 재시도할 때 같은 요청을 사용하고 조건 변경은 새 요청을 쓴다", async ({ page }) => {
  const sent: Record<string, unknown>[] = [];
  let verified = false;
  await page.route("**/api/pro/guide", async (route) => {
    if (route.request().method() === "GET") {
      await route.fulfill({ json: { enabled: true, authenticated: true, verified, creditAvailable: true, reports: [], message: "테스트 이용권" } });
    } else {
      sent.push(route.request().postDataJSON());
      await route.fulfill({ status: 503, json: { error: "생성 실패 · 사용권은 차감되지 않았습니다." } });
    }
  });
  await page.goto("/guide");
  await expect(page.getByRole("button", { name: /이메일 인증 후 이용할 수 있어요/ })).toBeDisabled();
  expect(sent).toHaveLength(0);
  verified = true;
  await page.getByRole("button", { name: "이용권·완성된 보고서 다시 확인" }).click();
  const generate = page.getByRole("button", { name: "AI 가이드 만들기 1크레딧" });
  await expect(generate).toBeEnabled();
  await generate.click();
  await expect(page.getByRole("main").getByRole("status")).toContainText("사용권은 차감되지 않았습니다");
  await expect(generate).toBeEnabled();
  await generate.click();
  await expect.poll(() => sent.length).toBe(2);
  expect(sent[0].requestId).toBe(sent[1].requestId);
  await expect(generate).toBeEnabled();
  await page.getByLabel(/검토 기간/).selectOption("12m");
  await generate.click();
  await expect.poll(() => sent.length).toBe(3);
  expect(sent[2].requestId).not.toBe(sent[1].requestId);
  expect(sent[2].horizon).toBe("12m");
  expect(sent[2].regions).toEqual(["11440", "11200"]);
});
