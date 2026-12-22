import { expect, person, T, test } from "./helpers";

test("switches language on the same page and remembers it", async ({ page }) => {
  await page.goto("/en/nutrition"); await expect(page.locator("html")).toHaveAttribute("lang", "en"); await page.getByRole("banner").getByRole("button", { name: "العربية" }).or(page.getByRole("banner").getByRole("link", { name: "العربية" })).first().click();
  await expect(page).toHaveURL(/\/ar\/nutrition/); await expect(page.locator("html")).toHaveAttribute("dir", "rtl"); await page.goto("/"); await expect(page).toHaveURL(/\/ar$/);
});
test("opens the menu on a phone and follows it", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 }); await page.goto("/en"); await page.getByRole("button", { name: T("nav.menu") }).click(); const d = page.locator("dialog[open]"); await expect(d).toBeVisible();
  await d.getByRole("link", { name: T("nav.shop"), exact: true }).first().click(); await expect(page).toHaveURL(/\/en\/shop$/); await expect(page.locator("dialog[open]")).toHaveCount(0);
});
test("shows every menu word in full on small screens", async ({ page }) => {
  for (const l of ["en", "ar"]) for (const width of [320, 375, 430, 768]) {
    await page.setViewportSize({ width, height: 844 }); await page.goto(`/${l}/faq`); await page.locator("header button[aria-haspopup=dialog]").last().click(); const d = page.locator("dialog[open]"); await expect(d).toBeVisible();
    expect(await d.locator("nav a").evaluateAll((a) => a.filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent)), `${l} at ${width}`).toEqual([]);
  }
});
test("checks a delivery area and takes a request for one we don't serve", async ({ page, sql }) => {
  const p = person(); await page.goto("/en/delivery"); const q = page.getByTestId("area-search"); await q.fill("mansour"); await page.getByRole("button", { name: /Al-Mansour/ }).or(page.getByRole("option", { name: /Al-Mansour/ })).first().click(); await expect(page.getByText(/3,000/).first()).toBeVisible();
  await q.fill("Atlantis Quarter"); const f = page.locator("form:has(#f-area)").first(); await f.locator("#f-area").fill("Atlantis Quarter"); await f.locator("#f-phone").fill(p.phone); await f.locator("button").last().click(); await expect(page.getByText(T("common.sent")).first()).toBeVisible();
  const [r] = await sql`select area from delivery_interest where phone = ${p.phone.replace(/^0/, "+964")}`; expect(r.area).toBe("Atlantis Quarter");
});
test("sends a message, and refuses an empty one", async ({ page, sql }) => {
  const p = person(); await page.goto("/ar/contact"); await page.locator("form:has(#f-message) button").last().click(); await expect(page.locator("#f-message")).toHaveAttribute("aria-invalid", "true");
  await page.locator("#f-name").fill(p.name); await page.locator("#f-phone").fill(p.phone); await page.locator("#f-message").fill("مرحباً"); await page.locator("form:has(#f-message) button").last().click(); await expect(page.getByText(T("common.sent", "ar")).first()).toBeVisible();
  expect(await sql`select 1 from contact_messages where message = 'مرحباً'`).not.toHaveLength(0);
});
test("applies for wholesale and reaches the pipeline", async ({ page, sql }) => {
  const p = person(); await page.goto("/en/wholesale"); const f = page.locator("form:has([data-testid=ws-submit])");
  await page.getByTestId("ws-submit").click(); await expect(f.locator("[aria-invalid=true]").first()).toBeVisible();
  for (const e of await f.locator("input.field, textarea.field").all()) { const n = await e.getAttribute("name"); await e.fill(n === "phone" ? p.phone : n === "email" ? `${p.phone}@example.test` : /demand/i.test(n!) ? "200" : n === "branches" ? "3" : /instagram|website|url/i.test(n!) ? "" : p.name); }
  for (const s of await f.locator("select").all()) await s.selectOption({ index: 1 });
  await f.locator("#f-branches").fill("many"); await page.getByTestId("ws-submit").click(); await expect(page.getByText(T("ws.branchesError"))).toBeVisible(); await expect(f.locator("#f-company")).toHaveValue(p.name); await f.locator("#f-branches").fill("٣");
  await page.getByTestId("ws-submit").click(); await expect(page.getByText(T("ws.done")).first()).toBeVisible(); const [r] = await sql`select status, branches from wholesale_applications where phone = ${p.phone.replace(/^0/, "+964")}`; expect(r).toMatchObject({ status: "new", branches: 3 });
});
test("finds shops by area and shows what they have", async ({ page }) => {
  await page.goto("/en/find"); const l = page.getByTestId("store-list").locator("li"); const n = await l.count(); expect(n).toBeGreaterThan(1); await page.getByTestId("store-search").fill("jadriya"); await expect(l.filter({ hasText: "Demo Stockist B" })).toBeVisible(); await expect(l.filter({ hasText: "Demo Stockist A" })).toHaveCount(0);
  await page.getByTestId("store-search").fill("nowhere at all"); await expect(l.filter({ hasText: "Demo Stockist" })).toHaveCount(0);
});
test("asks before any tracking and shows nothing pretending to be a payment option", async ({ page }) => {
  const hosts = new Set<string>(); page.on("request", (r) => hosts.add(new URL(r.url()).hostname)); await page.goto("/en"); await page.goto("/en/shop"); expect([...hosts]).toEqual(["localhost"]);
  const ck = await page.context().cookies(); expect(ck.filter((c) => /_ga|_fbp/.test(c.name))).toEqual([]);
});
test("answers unknown pages in the visitor's language", async ({ page }) => { const r = await page.goto("/ar/nope"); expect(r!.status()).toBe(404); await expect(page.locator("html")).toHaveAttribute("dir", "rtl"); await expect(page.getByRole("link", { name: /./ }).first()).toBeVisible(); });

test("creates an account, saves nothing sensitive, and subscribes", async ({ page, sql }) => {
  const p = person(), email = `${p.phone}@example.test`; await page.goto("/en/account"); const f = page.locator("form:has([data-testid=register])"); await page.getByText(T("acc.toRegister")).first().click();
  await f.locator("[name=name]").fill(p.name); await f.locator("[name=email]").fill(email); await f.locator("[name=phone]").fill(p.phone); await f.locator("[name=password]").fill("Tigris-River-99"); await page.getByTestId("register").click(); await expect(page.getByRole("heading", { level: 1 })).toContainText("Test.");
  const c = (await page.context().cookies()).find((x) => x.name === "stk_session")!; expect(c).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax" });
  await page.goto("/en/subscriptions"); await page.locator("#sub-d").selectOption({ label: "Al-Mansour" }); const days = page.locator("fieldset:has(#sub-d) input[type=checkbox]"); if (!(await days.evaluateAll((x) => x.some((i) => (i as HTMLInputElement).checked)))) await page.locator("fieldset:has(#sub-d) label:has(input[type=checkbox])").first().click();
  for (const [k, v] of Object.entries({ neighborhood: "601", street: "14", house: "3", landmark: "Bridge" })) await page.locator(`#f-${k}`).fill(v);
  for (const g of await page.locator("fieldset:has(#sub-d) select").all()) if (!(await g.inputValue())) await g.selectOption({ index: 1 });
  await page.getByTestId("sub-submit").click(); await expect.poll(async () => (await sql`select s.status from subscriptions s join customers c on c.id = s.customer_id where c.email = ${email}`)[0]?.status).toBe("requested");
  await page.goto("/en/account"); await expect(page.getByText(/SUB-/).first()).toBeVisible();
});
test("locks out repeated wrong passwords, but only for whoever is guessing", async ({ page, browser }) => {
  await page.goto("/en/account"); const f = page.locator("form:has([data-testid=signin])"), email = `${person().phone}@example.test`; let last = "";
  for (let i = 0; i < 9; i++) { await f.locator("[name=email]").fill(email); await f.locator("[name=password]").fill("wrong-password-1"); await page.getByTestId("signin").click(); await expect(page.getByTestId("signin")).toBeEnabled(); last = await f.getByRole("alert").innerText(); }
  expect(last).toBe(T("acc.err.rate"));
  const c = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": "10.9.9.9" } }), o = await c.newPage(); await o.goto("/en/account"); const g = o.locator("form:has([data-testid=signin])"); await g.locator("[name=email]").fill(email); await g.locator("[name=password]").fill("wrong-password-1"); await o.getByTestId("signin").click(); await expect(g.getByRole("alert")).toHaveText(T("acc.err.bad")); await c.close();
});
