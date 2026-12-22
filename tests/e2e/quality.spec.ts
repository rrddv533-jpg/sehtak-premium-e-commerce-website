import AxeBuilder from "@axe-core/playwright";
import { add, expect, noOverflow, signIn, test } from "./helpers";

const PAGES = ["", "/shop", "/shop/chocolate-malt", "/box", "/subscriptions", "/nutrition", "/find", "/delivery", "/about", "/wholesale", "/faq", "/contact", "/cart", "/checkout", "/account", "/track", "/privacy", "/terms", "/refunds"];
const ADMIN = ["", "/orders", "/delivery", "/subscriptions", "/customers", "/products", "/inventory", "/retailers", "/wholesale", "/finance", "/marketing", "/content", "/settings", "/users", "/audit", "/me"];
const WIDTHS = [375, 390, 430, 768, 1024, 1440, 1920];
const axe = async (page: import("@playwright/test").Page) => (await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target} ${n.any[0]?.message ?? ""}`).join(" | ")}`);
/** Pixels wider than the screen, once the layout has settled after a resize. */
const spill = (page: import("@playwright/test").Page, width: number) => page.evaluate(async (w) => { const o = () => document.documentElement.scrollWidth - w; for (let i = 0; i < 15 && o() > 0; i++) await new Promise((r) => setTimeout(r, 100)); return o(); }, width);
const calm = { reducedMotion: "reduce" } as const;

for (const l of ["en", "ar"]) for (const half of [0, 1]) test(`accessibility, ${l}, part ${half + 1}`, async ({ page }) => {
  test.setTimeout(60_000); await page.emulateMedia(calm); if (half) { await page.goto(`/${l}/shop`); await add(page, "chocolate-malt", 2); }
  const found: string[] = []; for (const p of PAGES.filter((_, i) => i % 2 === half)) { await page.goto(`/${l}${p}`); found.push(...(await axe(page)).map((v) => `${p || "/"} ${v}`)); } expect(found).toEqual([]);
});
for (const theme of ["light", "dark"]) test(`accessibility, dashboard, ${theme}`, async ({ page }) => {
  test.setTimeout(60_000); await page.emulateMedia(calm); await signIn(page, "owner"); await page.context().addCookies([{ name: "stk_theme", value: theme, domain: "localhost", path: "/admin" }]);
  const found: string[] = []; for (const p of ADMIN) { await page.goto(`/admin${p}`); found.push(...(await axe(page)).map((v) => `${p || "/"} ${v}`)); } expect(found).toEqual([]);
});
for (const l of ["en", "ar"]) test(`fits every screen size, ${l}`, async ({ page }) => {
  test.setTimeout(60_000); await page.emulateMedia(calm); const bad: string[] = [];
  for (const p of PAGES) { await page.goto(`/${l}${p}`); for (const width of WIDTHS) { await page.setViewportSize({ width, height: 900 }); const o = await spill(page, width); if (o > 0) bad.push(`${p} @${width}: ${o}px`); } } expect(bad).toEqual([]);
});
test("fits every screen size, dashboard", async ({ page }) => {
  test.setTimeout(60_000); await signIn(page, "owner"); const bad: string[] = [];
  for (const p of ADMIN) { await page.goto(`/admin${p}`); for (const width of WIDTHS) { await page.setViewportSize({ width, height: 900 }); const o = await spill(page, width); if (o > 0) bad.push(`${p} @${width}: ${o}px`); } } expect(bad).toEqual([]); await noOverflow(page);
});
for (const l of ["en", "ar"]) test(`every internal link works, ${l}`, async ({ page }) => {
  test.setTimeout(60_000); const seen = new Set<string>(), bad: string[] = [], queue = [`/${l}`];
  while (queue.length) { const u = queue.shift()!; if (seen.has(u)) continue; seen.add(u); const r = await page.request.get(u); if (r.status() !== 200) { bad.push(`${u} ${r.status()}`); continue; }
    const html = await r.text(); for (const [, h] of html.matchAll(/<a [^>]*href="([^"]+)"/g)) { const x = h.replace(/&amp;/g, "&"); if (x === "#" || x === "") bad.push(`${u} has an empty link`); if (x.startsWith(`/${l}`)) queue.push(x.split("#")[0]); const id = x.split("#")[1]; if (id && (x.startsWith("#") || x.split("#")[0] === u) && !html.includes(`id="${id}"`)) bad.push(`${u} → ${x} has no target`); } }
  expect(seen.size).toBeGreaterThan(18); expect(bad).toEqual([]);
});
