import { expect, test } from "@playwright/test";
test("front page leads to the sourced weekly edition and issue archive", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "이번 주 시장 브리핑 읽기 ↗" }).click();
  await expect(
    page.getByRole("heading", { name: "한 주의 주택시장" }),
  ).toBeVisible();
  await expect(page.locator("#market tbody tr")).toHaveCount(12);
  await expect(page.locator("#areas tbody tr")).toHaveCount(25);
  await expect(
    page.getByRole("heading", { name: "이번 주 청약 달력" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  await page.getByRole("link", { name: "지난 호 전체 보기" }).click();
  await expect(
    page.getByRole("heading", { name: "월요일판 보관함" }),
  ).toBeVisible();
});
