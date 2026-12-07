import { expect, test } from "@playwright/test";

test("lands on the dated public-data report and downloads the same edition", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "이번 달 보고서 읽기" }).click();
  await expect(page).toHaveURL(/\/monthly\/2026-12\/11440$/);
  await expect(
    page.getByRole("heading", { name: "마포구 주택시장 리포트", level: 1 }),
  ).toBeVisible();
  await expect(page.getByText(/2026년 11월/).first()).toBeVisible();
  await expect(page.getByText(/신고 시차/).first()).toBeVisible();
  const pdf = page.getByRole("link", { name: "PDF 내려받기 ↓" });
  await expect(pdf).toHaveAttribute("href", "/reports/monthly-2026-12-11440.pdf");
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
