import { expect, test } from "@playwright/test";
test("검색한 단지로 예산을 계산하고 저장, 재방문, 두 번째 후보 체험 진입", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("link", { name: "내 후보 분석하기" }).click();
  await expect(
    page.getByRole("heading", { name: "내 집 후보 비교" }),
  ).toBeVisible();
  await page.getByRole("searchbox").fill("은마");
  await page
    .getByRole("button", { name: "은마 76㎡대 분석", exact: true })
    .click();
  await expect(page.locator(".unit-report h3")).toContainText("은마");
  await page.getByLabel("가용 현금 (만원)").fill("0");
  await page.getByLabel("가정 금리 (%)").fill("0");
  await page.getByRole("button", { name: "내 조건 저장" }).click();
  await expect(page.getByRole("status")).toContainText("저장했습니다");
  await page.reload();
  await expect(page.locator(".unit-report h3")).toContainText("은마");
  await expect(page.getByLabel("가용 현금 (만원)")).toHaveValue("0");
  await page.getByRole("searchbox").fill("은마");
  await page
    .getByRole("button", { name: "은마 84㎡대 비교 추가", exact: true })
    .click();
  await page.getByRole("link", { name: "7일 무료 체험 →" }).click();
  await expect(
    page.getByRole("button", { name: "7일 무료 체험 시작" }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
});
