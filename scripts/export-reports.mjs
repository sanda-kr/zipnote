/** Reproducible fixed report PDFs from the same HTML/CSS readers see. Start Next first. */
import { chromium } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";

const base = process.argv[2] ?? "http://127.0.0.1:3000";
const output = path.resolve(process.argv[3] ?? "public/reports");
const month = "2026-12";
const sample = JSON.parse(await readFile("src/lib/market/sample.json", "utf8"));
const regions = ["11680", "11740", "11305", "11500", "11620", "11215", "11530", "11545", "11350", "11320", "11230", "11590", "11440", "11410", "11650", "11200", "11290", "11710", "11470", "11560", "11170", "11380", "11110", "11140", "11260"];
const only = process.env.ZIPNOTE_PDF_REGION;
const targets = only
  ? [{ route: `/monthly/${month}/${only}`, file: `monthly-${month}-${only}.pdf`, selector: ".monthly-report article" }]
  : [
    { route: "/market/sample", file: `mapo-${sample.months[0].period.slice(0, 4)}-${sample.months[0].period.slice(4)}.pdf`, selector: ".market-sheet" },
    { route: "/weekly/2026-12-07", file: "weekly-2026-12-07.pdf", selector: ".week-paper article" },
    ...regions.map((region) => ({ route: `/monthly/${month}/${region}`, file: `monthly-${month}-${region}.pdf`, selector: ".monthly-report article" })),
    { route: "/guide/sample", file: "guide-mapo-seongdong-2026-12.pdf", selector: "article.guide-document" },
  ];
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true, ...(process.env.ZIPNOTE_CHROMIUM_EXECUTABLE ? { executablePath: process.env.ZIPNOTE_CHROMIUM_EXECUTABLE } : {}) });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 }, locale: "ko-KR", timezoneId: "Asia/Seoul" });
  for (const target of targets) {
    const response = await page.goto(new URL(target.route, base).href, { waitUntil: "networkidle" });
    if (!response?.ok()) throw Error(`${target.route}: HTTP ${response?.status()}`);
    await page.locator(target.selector).waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.emulateMedia({ media: "print" });
    await page.pdf({ path: path.join(output, target.file), format: "A4", preferCSSPageSize: true, printBackground: true, tagged: true, outline: true });
    process.stdout.write(`${target.file}\n`);
  }
} finally {
  await browser.close();
}
