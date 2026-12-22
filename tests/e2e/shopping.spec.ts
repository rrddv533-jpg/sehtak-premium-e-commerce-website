import { add, expect, fillCheckout, order, person, T, test } from "./helpers";

test("browses, filters, searches and sorts the shop", async ({ page }) => {
  await page.goto("/en/shop"); const grid = page.getByTestId("shop-grid"), cards = grid.locator("[data-testid^=card-]"); await expect(cards).toHaveCount(3);
  await page.getByTestId("shop-search").fill("banana"); await expect(cards).toHaveCount(1); await expect(page.getByTestId("card-banana-cream")).toBeVisible();
  await page.getByTestId("shop-search").fill("zzzz"); await expect(cards).toHaveCount(0); await page.getByTestId("shop-search").fill(""); await expect(cards).toHaveCount(3);
  await page.getByTestId("shop-sort").selectOption({ index: 1 }); await expect(cards).toHaveCount(3);
  await page.getByTestId("card-choco-coco").getByRole("link").first().click(); await expect(page).toHaveURL(/\/en\/shop\/choco-coco$/); await expect(page.getByRole("heading", { level: 1 })).toContainText("Choco Coco");
});

test("keeps the cart through reloads and a change of language", async ({ page }) => {
  await page.goto("/en/shop"); await add(page, "chocolate-malt", 2); await expect(page.getByTestId("cart-count")).toHaveText("(2)");
  await page.reload(); await expect(page.getByTestId("cart-count")).toHaveText("(2)");
  await page.goto("/ar/cart"); await expect(page.locator("html")).toHaveAttribute("dir", "rtl"); const line = page.getByTestId("cart-line"); await expect(line).toHaveCount(1); await expect(line).toContainText("10,000");
  await line.getByRole("button").nth(1).click(); await expect(page.getByTestId("cart-count")).toHaveText("(3)"); await expect(line).toContainText("15,000");
  await line.getByRole("button", { name: new RegExp(T("cart.remove", "ar")) }).click(); await expect(line).toHaveCount(0); await expect(page.getByText(T("cart.empty", "ar")).first()).toBeVisible();
});

test("builds a box with its discount", async ({ page }) => {
  await page.goto("/en/box"); const go = page.getByTestId("box-submit"); await expect(go).toBeDisabled();
  await page.getByTestId("box-add-chocolate-malt").click({ clickCount: 1 }); for (let i = 0; i < 2; i++) await page.getByTestId("box-add-chocolate-malt").click(); for (let i = 0; i < 3; i++) await page.getByTestId("box-add-banana-cream").click();
  await expect(go).toBeEnabled(); await go.click(); await page.goto("/en/cart"); const b = page.getByTestId("cart-box"); await expect(b).toHaveCount(1); await expect(page.getByText("30,000").first()).toBeVisible(); await expect(page.getByText(/1,500/).first()).toBeVisible();
});

test("checks codes, fees and the minimum order", async ({ page }) => {
  await page.goto("/en/shop"); await add(page, "banana-cream", 4); await page.goto("/en/cart");
  const code = page.getByRole("main").getByLabel(T("cart.code")), use = page.getByRole("main").getByRole("button", { name: T("cart.apply") });
  await code.fill("NOPE"); await use.click(); await expect(page.getByText(T("cart.code.not_found")).first()).toBeVisible();
  await code.fill("demo10"); await use.click(); await expect(page.getByText(/2,000/).first()).toBeVisible();
  await page.goto("/en/checkout"); await page.locator("#f-district").selectOption({ label: "Al-Mansour" }); await expect(page.getByText(/21,000/).first()).toBeVisible();
});

test("orders in Arabic, opens WhatsApp with the details, and stays unconfirmed", async ({ page, context, sql }) => {
  const p = await order(page, person(), "ar"); await expect(page.locator("body")).toContainText(T("status.awaiting_confirmation", "ar"));
  const wa = page.getByTestId("wa-send"), href = new URL((await wa.getAttribute("href"))!), text = href.searchParams.get("text")!;
  expect(href.hostname).toBe("wa.me"); for (const s of [p.number, p.name, "المنصور", "18,000", "Next to the bridge"]) expect(text).toContain(s);
  await context.route("https://wa.me/**", (r) => r.fulfill({ body: "WhatsApp" })); const [pop] = await Promise.all([page.waitForEvent("popup"), wa.click()]); await pop.close();
  await page.reload(); const [o] = await sql`select status, payment_status, total_iqd from orders where number = ${p.number}`; expect(o).toMatchObject({ status: "awaiting_confirmation", payment_status: "unpaid", total_iqd: 18000 });
  await expect(page.getByTestId("cart-count")).toHaveText("(0)");
  await page.goto("/ar/track"); await page.locator("#f-number").fill(p.number.toLowerCase()); await page.locator("#f-phone").fill(p.phone); await page.locator("main form button").last().click(); await page.waitForURL(/\/order\//); await expect(page.getByTestId("order-number")).toContainText(p.number);
  await page.goto("/ar/track"); await page.locator("#f-number").fill(p.number); await page.locator("#f-phone").fill("07700000000"); await page.locator("main form button").last().click(); await expect(page.getByRole("alert").filter({ hasText: /./ }).first()).toBeVisible();
});

test("makes one order however fast the button is tapped", async ({ page, sql }) => {
  await page.goto("/en/shop"); await add(page, "banana-cream", 2); await page.goto("/en/checkout"); const p = await fillCheckout(page);
  await page.getByTestId("place-order").evaluate((b: HTMLButtonElement) => { b.click(); b.click(); b.click(); }); await page.waitForURL(/\/order\//);
  const [{ n }] = await sql`select count(*)::int n from orders where phone = ${p.phone.replace(/^0/, "+964")}`; expect(n).toBe(1);
});

test("points at what is missing instead of failing", async ({ page }) => {
  await page.goto("/en/checkout"); await expect(page.locator("main").getByText(T("cart.empty")).first()).toBeVisible();
  await page.goto("/en/shop"); await add(page, "banana-cream", 2); await page.goto("/en/checkout"); await page.getByTestId("place-order").click();
  await expect(page.locator("#f-name")).toBeFocused(); await expect(page.getByText(T("checkout.err.phone"))).toBeVisible(); await expect(page.getByText(T("checkout.err.districtId"))).toBeVisible();
});

test("says so when stock runs out while someone is ordering", async ({ page, sql }) => {
  await page.goto("/en/shop"); await add(page, "choco-coco", 2); await page.goto("/en/checkout"); await fillCheckout(page);
  const [v] = await sql`select v.id from product_variants v join products p on p.id = v.product_id where p.slug = 'choco-coco'`;
  await sql`update production_batches set status = 'quarantined' where variant_id = ${v.id} and status = 'available'`;
  try { await page.getByTestId("place-order").click(); await expect(page.getByText(T("checkout.fail.cart")).first()).toBeVisible(); expect(page.url()).toContain("/checkout"); } finally { await sql`update production_batches set status = 'available' where variant_id = ${v.id} and status = 'quarantined'`; }
});
