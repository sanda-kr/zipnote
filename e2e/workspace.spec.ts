import { expect, test } from "@playwright/test";

test("the legacy demo stays clearly labelled and filters its illustrative evidence", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/demo");
  await expect(page).toHaveURL(/\/demo$/);
  await expect(
    page.getByRole("heading", { name: "오늘의 집노트", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("예시 데이터", { exact: true })).toBeVisible();
  await expect(
    page.getByText("실제 거래 정보가 아닙니다.", { exact: false }),
  ).toBeVisible();
  const briefings = page.getByRole("region", { name: "관심 대상 브리핑" });
  await expect(briefings.getByRole("article")).toHaveCount(4);
  const corrections = briefings.getByRole("button", {
    name: "정정 안내",
    exact: true,
  });
  await corrections.click();
  await expect(corrections).toHaveAttribute("aria-pressed", "true");
  const article = briefings.getByRole("article");
  await expect(article).toHaveCount(1);
  await expect(
    article.getByRole("heading", {
      name: "분당 느티마을 거래 정정, 이전 비교 자료 재확인",
    }),
  ).toBeVisible();
  await article
    .getByRole("button", { name: "관련성과 근거 보기", exact: true })
    .click();
  await expect(
    article.getByRole("button", { name: "상세 접기", exact: true }),
  ).toHaveAttribute("aria-expanded", "true");
  await expect(
    article.getByText("실제 거래나 공고가 아닌 서비스 설명용 예시입니다."),
  ).toBeVisible();
  await expect(article.getByText("자료 시점", { exact: true })).toBeVisible();
  await expect(
    article.getByText("계약일 2026년 11월 12일", { exact: true }),
  ).toBeVisible();
  await expect(
    article.getByText("원문 게시 2026년 12월 2일", { exact: true }),
  ).toBeVisible();
  await expect(
    article.getByText("최초 확인 2026년 12월 2일 16:00", { exact: true }),
  ).toBeVisible();
  await expect(
    article.getByText("보고서 형식 예시", { exact: true }),
  ).toBeVisible();
  await expect(
    article.getByRole("link", { name: "보고서 형식 예시" }),
  ).toHaveCount(0);
  await article.getByRole("button", { name: "상세 접기", exact: true }).click();
  await expect(
    article.getByRole("button", { name: "관련성과 근거 보기", exact: true }),
  ).toHaveAttribute("aria-expanded", "false");
  await expect(article.getByText("자료 시점", { exact: true })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("legacy demo anchors open the matching illustrative briefing", async ({
  page,
}) => {
  for (const story of [
    { title: "연남 숲길마을 84㎡, 신규 거래 공개", id: "demo-event-1" },
    {
      title: "분당 느티마을 거래 정정, 이전 비교 자료 재확인",
      id: "demo-event-4",
    },
  ]) {
    await page.goto(`/demo#briefing-${story.id}`);
    await expect(page).toHaveURL(new RegExp(`/demo#briefing-${story.id}$`));
    const article = page.locator(`#briefing-${story.id}`);
    await expect(
      article.getByRole("heading", { name: story.title, exact: true }),
    ).toBeVisible();
    await expect(
      article.getByRole("heading", { name: story.title, exact: true }),
    ).toBeInViewport();
    await expect(article.getByText("가상 예시", { exact: true })).toBeVisible();
  }
});

test("watchlist supports search, add, cross-tab state and removal", async ({
  page,
}) => {
  await page.goto("/demo?view=watchlist");
  const table = page.getByRole("table", { name: "관심 단지 기본 정보 비교" });
  const rows = table
    .getByRole("row")
    .filter({ has: page.getByRole("rowheader") });
  await expect(table).toBeVisible();
  await expect(rows).toHaveCount(3);
  await page
    .getByRole("button", { name: "관심 단지 추가", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "관심 단지 추가",
    exact: true,
  });
  await dialog
    .getByRole("searchbox", { name: "단지명 또는 지역 검색" })
    .fill("망원");
  await expect(
    dialog.getByText("검색 결과 1건", { exact: true }),
  ).toBeVisible();
  await expect(
    dialog.getByRole("button", { name: / (추가|등록됨)$/ }),
  ).toHaveCount(1);
  await dialog
    .getByRole("combobox", { name: "등록 구분", exact: true })
    .selectOption("owned");
  await dialog
    .getByRole("button", { name: "망원 한강테라스 추가", exact: true })
    .click();
  await expect(
    dialog.getByRole("button", { name: "망원 한강테라스 등록됨", exact: true }),
  ).toBeDisabled();
  await dialog.getByRole("button", { name: "닫기", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(rows).toHaveCount(4);
  const addedRow = rows.filter({ hasText: "망원 한강테라스" });
  await expect(
    addedRow.getByRole("cell", { name: "보유", exact: true }),
  ).toBeVisible();
  const navigation = page.getByRole("navigation", { name: "주요 메뉴" });
  await navigation.getByRole("link", { name: "오늘의 브리핑" }).click();
  await expect(
    navigation.getByRole("link", { name: "오늘의 브리핑" }),
  ).toHaveAttribute("aria-current", "page");
  await navigation.getByRole("link", { name: /관심 단지/ }).click();
  await expect(
    navigation.getByRole("link", { name: /관심 단지/ }),
  ).toHaveAttribute("aria-current", "page");
  await expect(rows).toHaveCount(4);
  await expect(
    addedRow.getByRole("cell", { name: "보유", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "망원 한강테라스 관심 목록에서 삭제" })
    .click();
  await expect(rows).toHaveCount(3);
  await expect(addedRow).toHaveCount(0);
  await expect(
    page.getByRole("status").filter({ hasText: "삭제했어요" }),
  ).toBeVisible();
});

test("watchlist search combines with ownership filters and restores each sort order", async ({
  page,
}) => {
  await page.goto("/demo?view=watchlist");
  const table = page.getByRole("table", { name: "관심 단지 기본 정보 비교" });
  const names = table.getByRole("rowheader");
  const query = page.getByRole("searchbox", {
    name: "관심 단지 검색",
    exact: true,
  });
  const owned = page.getByRole("button", { name: "보유", exact: true });
  const candidates = page.getByRole("button", {
    name: "매수 후보",
    exact: true,
  });
  const all = page.getByRole("button", { name: "전체", exact: true });
  const sort = page.getByRole("combobox", {
    name: "관심 단지 정렬",
    exact: true,
  });

  await expect(names).toHaveText([
    /^연남 숲길마을/,
    /^성수 리버가든/,
    /^분당 느티마을/,
  ]);
  await query.fill("  연남  ");
  await expect(names).toHaveText([/^연남 숲길마을/]);
  await query.fill("정자동");
  await expect(names).toHaveText([/^분당 느티마을/]);
  await query.fill("성동구");
  await expect(names).toHaveText([/^성수 리버가든/]);
  await owned.click();
  await expect(owned).toHaveAttribute("aria-pressed", "true");
  await expect(names).toHaveCount(0);
  await expect(
    table.getByText("일치하는 단지가 없습니다. 검색어나 구분을 변경해 주세요."),
  ).toBeVisible();
  await expect(
    page.getByText("0개 결과 · 전체 3개 단지", { exact: true }),
  ).toBeVisible();
  await candidates.click();
  await expect(candidates).toHaveAttribute("aria-pressed", "true");
  await expect(owned).toHaveAttribute("aria-pressed", "false");
  await expect(names).toHaveText([/^성수 리버가든/]);
  await query.fill("");
  await expect(names).toHaveText([/^성수 리버가든/, /^분당 느티마을/]);
  await owned.click();
  await expect(names).toHaveText([/^연남 숲길마을/]);
  await all.click();
  await expect(all).toHaveAttribute("aria-pressed", "true");
  await expect(owned).toHaveAttribute("aria-pressed", "false");
  await expect(names).toHaveCount(3);

  await query.fill("존재하지 않는 단지");
  await expect(names).toHaveCount(0);
  await expect(
    table.getByText("일치하는 단지가 없습니다. 검색어나 구분을 변경해 주세요."),
  ).toBeVisible();
  await query.fill("");
  await sort.selectOption("name");
  await expect(names).toHaveText([
    /^분당 느티마을/,
    /^성수 리버가든/,
    /^연남 숲길마을/,
  ]);
  await sort.selectOption("district");
  await expect(names).toHaveText([
    /^연남 숲길마을/,
    /^성수 리버가든/,
    /^분당 느티마을/,
  ]);
  await sort.selectOption("name");
  await sort.selectOption("added");
  await expect(names).toHaveText([
    /^연남 숲길마을/,
    /^성수 리버가든/,
    /^분당 느티마을/,
  ]);
});

test("report reading and preferences explain sample-only changes", async ({
  page,
}) => {
  await page.goto("/demo?view=reports");
  const reportList = page.getByRole("region", { name: "발행된 리포트" });
  await expect(reportList.getByRole("article")).toHaveCount(2);
  await page.getByRole("button", { name: "리포트 읽기" }).first().click();
  await expect(page).toHaveURL(/report=weekly-sample/);
  await expect(
    page.getByRole("heading", {
      name: "연남·성수·분당, 이번 주 확인할 변화",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "이 리포트의 단지·가격·사건은 서비스 설명을 위한 가상 예시입니다.",
    ),
  ).toBeVisible();
  const helpful = page.getByRole("button", {
    name: "도움이 됐어요",
    exact: true,
  });
  const unhelpful = page.getByRole("button", { name: "아쉬워요", exact: true });
  await expect(helpful).toHaveAttribute("aria-pressed", "false");
  await expect(unhelpful).toHaveAttribute("aria-pressed", "false");
  await helpful.click();
  await expect(
    page.getByRole("status").filter({ hasText: "실제로 전송되지는 않아요" }),
  ).toBeVisible();
  await expect(helpful).toHaveAttribute("aria-pressed", "true");
  await expect(unhelpful).toHaveAttribute("aria-pressed", "false");
  await unhelpful.click();
  await expect(unhelpful).toHaveAttribute("aria-pressed", "true");
  await expect(helpful).toHaveAttribute("aria-pressed", "false");
  await page.getByRole("button", { name: "리포트 목록", exact: true }).click();
  await expect(reportList.getByRole("article")).toHaveCount(2);
  const navigation = page.getByRole("navigation", { name: "주요 메뉴" });
  await navigation.getByRole("link", { name: "나의 설정" }).click();
  await page.getByLabel("어떤 목적으로 보고 있나요?").selectOption("observe");
  await page.getByRole("radio", { name: "웹에서만 보기" }).check();
  await page.getByRole("checkbox", { name: "중요 변경 알림 수신" }).uncheck();
  await page.getByRole("button", { name: "설정 저장" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "실제 알림은 발송되지 않아요" }),
  ).toBeVisible();
  await navigation.getByRole("link", { name: "오늘의 브리핑" }).click();
  await navigation.getByRole("link", { name: "나의 설정" }).click();
  await expect(page.getByLabel("어떤 목적으로 보고 있나요?")).toHaveValue(
    "observe",
  );
  await expect(
    page.getByRole("radio", { name: "웹에서만 보기" }),
  ).toBeChecked();
  await expect(
    page.getByRole("checkbox", { name: "중요 변경 알림 수신" }),
  ).not.toBeChecked();
  await expect(
    page.getByText("유료 구독은 아직 시작되지 않았어요."),
  ).toBeVisible();
});

test("private workspace requires configured authentication", async ({
  page,
}) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login\?reason=setup/);
  await expect(
    page.getByRole("button", { name: "이메일로 로그인 링크 받기" }),
  ).toBeDisabled();
  await expect(page.getByLabel("이메일", { exact: true })).toBeDisabled();
  await expect(
    page.getByText("집노트의 계정 연결을 준비하고 있어요.", { exact: false }),
  ).toBeVisible();
  const callback = await page.goto("/auth/callback?next=https://example.com");
  if (process.env.PLAYWRIGHT_USE_PRODUCTION === "true") {
    // The local runner uses HTTP. Production callbacks require an explicit HTTPS
    // APP_URL and must refuse configuration errors instead of following `next`.
    expect(callback?.status()).toBe(503);
    await expect(page.getByText("로그인 설정을 확인하고 다시 시도해 주세요.")).toBeVisible();
  } else {
    await expect(page).toHaveURL(/127\.0\.0\.1:3000\/login/);
  }
});

test("main pages fit the viewport and keep navigation accessible", async ({
  page,
}) => {
  for (const path of [
    "/",
    "/demo",
    "/demo?view=watchlist",
    "/demo?view=reports",
    "/demo?view=reports&report=weekly-sample",
    "/demo?view=settings",
    "/login",
  ]) {
    await page.goto(path);
    await expect(page.getByRole("main")).toBeVisible();
    if (path.startsWith("/demo")) {
      const navigation = page.getByRole("navigation", { name: "주요 메뉴" });
      await expect(navigation).toBeVisible();
      await expect(navigation.getByRole("link")).toHaveCount(4);
    }
    const dimensions = await page.evaluate(() => ({
      document: document.documentElement.scrollWidth,
      viewport: document.documentElement.clientWidth,
    }));
    expect(
      dimensions.document,
      `horizontal page overflow on ${path}`,
    ).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
    expect(
      dimensions.viewport,
      `layout viewport expands on ${path}`,
    ).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
  }
});
