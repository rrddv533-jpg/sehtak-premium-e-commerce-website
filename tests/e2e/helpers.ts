import { expect, test as base, type Locator, type Page } from "@playwright/test";
import postgres from "postgres";
import { DICTIONARY } from "../../src/content/dictionary";
import { E2E_DB, PASSWORD, STAFF } from "./env";

export { expect };
export const T = (k: keyof typeof DICTIONARY, l: "en" | "ar" = "en") => DICTIONARY[k][l === "en" ? 0 : 1];
/** Every test arrives from its own address, so the rate limits behave as they would for separate visitors.
    Browser errors fail the test that caused them. */
export const test = base.extend<{ quiet: void; sql: postgres.Sql }>({
  context: async ({ browser, contextOptions }, use) => {
    const ip = `10.${Array.from({ length: 3 }, () => Math.floor(Math.random() * 250) + 1).join(".")}`;
    const c = await browser.newContext({ ...contextOptions, extraHTTPHeaders: { "x-forwarded-for": ip } }); await use(c); await c.close();
  },
  sql: async ({}, use) => { const s = postgres(E2E_DB, { max: 2 }); await use(s); await s.end(); },
  quiet: [async ({ page }, use) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error" && !/status of (400|403|404)|WebGL|GPU|openfreemap/i.test(`${m.text()} ${m.location().url}`)) errors.push(m.text()); });
    await use(); expect(errors, "browser console").toEqual([]);
  }, { auto: true }],
});
/** Adding opens the cart drawer; close it before carrying on, as a person would. */
export const add = async (page: Page, slug: string, times = 1) => { for (let i = 0; i < times; i++) { await page.getByTestId(`add-${slug}`).first().click(); const d = page.locator("dialog.sheet[open]"); await expect(d).toBeVisible(); await page.keyboard.press("Escape"); await expect(d).toHaveCount(0); } };
export const noOverflow = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
export const person = (n = Math.floor(Math.random() * 1e7)) => ({ name: `Test ${n}`, phone: `0771${String(n).padStart(7, "0")}` });

export async function fillCheckout(page: Page, p = person(), l: "en" | "ar" = "en") {
  await page.locator("#f-name").fill(p.name); await page.locator("#f-phone").fill(p.phone);
  const d = page.locator("#f-district"); if (!(await d.inputValue())) await d.selectOption({ label: l === "en" ? "Al-Mansour" : "المنصور" });
  for (const [k, v] of Object.entries({ neighborhood: "601", street: "14", house: "3", landmark: "Next to the bridge" })) await page.locator(`#f-${k}`).fill(v);
  await pick(page.getByRole("radiogroup").nth(0)); await pick(page.getByRole("radiogroup").nth(1));
  return p;
}
const pick = async (g: Locator) => { await g.locator("label:not(.pointer-events-none)").first().click(); };
export async function order(page: Page, p = person(), l: "en" | "ar" = "en") {
  await page.goto(`/${l}/shop`); await add(page, "chocolate-malt", 3); await page.goto(`/${l}/checkout`); await fillCheckout(page, p, l);
  await page.getByTestId("place-order").click(); await page.waitForURL(/\/order\//);
  return { ...p, number: (await page.getByTestId("order-number").innerText()).trim() };
}
export async function signIn(page: Page, role: keyof typeof STAFF) {
  await page.goto("/admin/login"); await page.locator("#e").fill(STAFF[role]); await page.locator("#p").fill(PASSWORD); await page.getByTestId("staff-signin").click();
  await page.waitForURL((u) => u.pathname !== "/admin/login");
}
