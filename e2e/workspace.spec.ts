import { expect, test } from "@playwright/test";

test("public preview opens a clearly labelled sample and filters its evidence", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  await page.getByRole("link", { name: "집노트 먼저 둘러보기" }).click();
  await expect(page).toHaveURL(/\/demo$/);
  await expect(page.getByRole("heading", { name: "오늘의 집노트", exact: true })).toBeVisible();
  await expect(page.getByText("예시 데이터 · 실제 거래 정보가 아닙니다.", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "정정 안내", exact: true }).click();
  await expect(page.locator(".briefing-card")).toHaveCount(1);
  const detail = page.getByRole("button", { name: "나와 어떤 관련이 있나요?" });
  await detail.click();
  await expect(detail).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByText("실제 거래나 공고가 아닌 서비스 설명용 데이터입니다.")).toBeVisible();
  await expect(page.getByText("자료 시점", { exact: true })).toBeVisible();
  expect(errors).toEqual([]);
});

test("watchlist supports search, add, cross-tab state and removal", async ({ page }) => {
  await page.goto("/demo?view=watchlist");
  await expect(page.locator(".watchlist-grid .watch-card")).toHaveCount(3);
  await page.getByRole("button", { name: "관심 단지 추가", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "관심 단지를 담아보세요" });
  await dialog.getByRole("searchbox", { name: "단지명 또는 지역 검색" }).fill("망원");
  await expect(dialog.locator(".catalog-item")).toHaveCount(1);
  await dialog.getByRole("button", { name: "추가", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "등록됨" })).toBeDisabled();
  await dialog.getByRole("button", { name: "닫기", exact: true }).click();
  await expect(page.locator(".watchlist-grid .watch-card")).toHaveCount(4);
  await expect(page.getByRole("table", { name: "관심 단지 기본 정보 비교" })).toBeVisible();
  const navigation = page.getByRole("navigation", { name: "주요 메뉴" });
  await navigation.getByRole("link", { name: "오늘의 브리핑" }).click();
  await navigation.getByRole("link", { name: /관심 단지/ }).click();
  await expect(page.locator(".watchlist-grid .watch-card")).toHaveCount(4);
  await page.getByRole("button", { name: "망원 한강테라스 관심 목록에서 삭제" }).click();
  await expect(page.locator(".watchlist-grid .watch-card")).toHaveCount(3);
  await expect(page.getByRole("status").filter({ hasText: "삭제했어요" })).toBeVisible();
});

test("report reading and preferences explain sample-only changes", async ({ page }) => {
  await page.goto("/demo?view=reports");
  await page.getByRole("button", { name: "리포트 읽기" }).first().click();
  await expect(page).toHaveURL(/report=weekly-sample/);
  await expect(page.getByText("이 리포트의 단지·가격·사건은 서비스 설명을 위한 가상 예시입니다.")).toBeVisible();
  await page.getByRole("button", { name: "도움이 됐어요" }).click();
  await expect(page.getByRole("status").filter({ hasText: "실제로 전송되지는 않아요" })).toBeVisible();
  await expect(page.getByRole("button", { name: "도움이 됐어요" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "리포트 목록", exact: true }).click();
  await expect(page.locator(".report-card")).toHaveCount(2);
  await page.getByRole("navigation", { name: "주요 메뉴" }).getByRole("link", { name: "나의 설정" }).click();
  await page.getByLabel("어떤 목적으로 보고 있나요?").selectOption("observe");
  await page.getByRole("radio", { name: "웹에서만 보기" }).check();
  await page.getByRole("checkbox", { name: "중요 변경 알림 수신" }).uncheck();
  await page.getByRole("button", { name: "설정 저장" }).click();
  await expect(page.getByRole("status").filter({ hasText: "실제 알림은 발송되지 않아요" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "웹에서만 보기" })).toBeChecked();
  await expect(page.getByText("유료 구독은 아직 시작되지 않았어요.")).toBeVisible();
});

test("private workspace requires configured authentication", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?reason=setup/);
  await expect(page.getByRole("button", { name: "이메일로 로그인 링크 받기" })).toBeDisabled();
  await expect(page.getByLabel("이메일", { exact: true })).toBeDisabled();
  await expect(page.getByText("집노트의 계정 연결을 준비하고 있어요.", { exact: false })).toBeVisible();
  await page.goto("/auth/callback?next=https://example.com");
  await expect(page).toHaveURL(/127\.0\.0\.1:3000\/login/);
});

test("main pages fit the viewport and keep navigation accessible", async ({ page }) => {
  for (const path of ["/", "/demo", "/demo?view=watchlist", "/demo?view=settings", "/login"]) {
    await page.goto(path);
    await expect(page.getByRole("main")).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      document: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
    }));
    expect(dimensions.document, `horizontal page overflow on ${path}`).toBeLessThanOrEqual(dimensions.viewport + 1);
  }
});
