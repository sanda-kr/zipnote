import { expect, test } from "@playwright/test";

test("reuse initial research data, then fetch only a changed search", async ({ page }) => {
  const calls: URL[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname === "/api/research") calls.push(url);
  });
  await page.goto("/research");
  const first = page.locator(".search-row button").first();
  await expect(first).toBeEnabled();
  const label = await first.getAttribute("aria-label");
  // Allow the 180 ms search debounce to run before changing the input.
  await page.waitForTimeout(400);
  expect(calls).toHaveLength(0);

  const search = page.getByRole("searchbox");
  const response = page.waitForResponse((res) => {
    const url = new URL(res.url());
    return url.pathname === "/api/research" && url.searchParams.get("q") === "84";
  });
  await search.fill("84");
  expect((await response).ok()).toBeTruthy();
  await search.clear();
  await expect(first).toHaveAttribute("aria-label", label!);
  await page.waitForTimeout(400);
  expect(calls).toHaveLength(1);
});
