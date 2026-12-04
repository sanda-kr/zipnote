import { expect, test } from "@playwright/test";
test("calendar filters relevant stages, distinguishes public rents and opens a verified map", async ({
  page,
}) => {
  await page.goto("/calendar?week=2026-11-30");
  await page.getByRole("searchbox").fill("트리븐");
  await expect(
    page.getByRole("heading", { name: "청약 공고 1건" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "2026-12-03 접수 공고 1개" }).click();
  await page.getByRole("link", { name: /민간분양.*트리븐/ }).click();
  await expect(
    page.getByRole("heading", { name: "트리븐 가흥 (경북 영주시)" }),
  ).toBeVisible();
  await expect(
    page.getByText("5억 2,700만 원", { exact: false }).first(),
  ).toBeVisible();
  await expect(
    page.getByText("3억 4,800만 원", { exact: false }).first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "공급지 지도 열기" }).click();
  await expect(page.getByTitle("선택한 위치 지도")).toHaveAttribute(
    "src",
    /openstreetmap.org/,
  );
  await page.getByRole("button", { name: "지도 닫기" }).click();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  await page.goto("/calendar?week=2026-11-30");
  await page.getByRole("searchbox").fill("원주무실5");
  await page.getByRole("link", { name: /공공임대.*원주무실5/ }).click();
  await expect(page.getByText(/30,831,000원 \/ 250,850원/)).toBeVisible();
  await expect(
    page.getByText("임대조건 원문 표", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /조건표 4쪽/ })).toHaveAttribute(
    "href",
    /#page=4$/,
  );
});
test("regions compare two areas and weekly report links to relevant detail", async ({
  page,
}) => {
  await page.goto("/regions");
  await page.getByLabel("기준 지역").selectOption("47210");
  await page.getByLabel("비교 지역").selectOption("41360");
  await page.getByRole("button", { name: "비교하기" }).click();
  await expect(
    page.getByRole("heading", { name: "경북 영주 아파트 시세" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "경기 남양주 아파트 시세" }),
  ).toBeVisible();
  await expect(page.locator("tbody tr")).toHaveCount(6);
  await page.goto("/weekly/2026-11-30");
  await expect(
    page.getByRole("heading", { name: "청약 전에 비교할 두 가격" }),
  ).toBeVisible();
  await page
    .locator("#apply")
    .getByRole("link", { name: /왕숙 한신더휴 센텀/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/calendar\//);
});
