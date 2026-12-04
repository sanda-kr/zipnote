import { expect, test } from "@playwright/test";

test("lands on the dated public-data report and downloads the same edition", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "샘플 리포트 읽어보기" }).click();
  await expect(
    page.getByRole("heading", { name: "마포구 거래 노트" }),
  ).toBeVisible();
  await expect(page.getByText(/2026년 11월 계약분/)).toContainText("잠정");
  const pdf = page.getByRole("link", { name: /리포트 PDF/ });
  const response = await request.get((await pdf.getAttribute("href"))!);
  expect(response.ok()).toBeTruthy();
  expect((await response.body()).subarray(0, 5).toString()).toBe("%PDF-");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  expect((await request.get("/api/market?district=invalid")).status()).toBe(
    400,
  );
});
