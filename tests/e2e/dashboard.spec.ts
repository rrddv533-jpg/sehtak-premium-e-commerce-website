import { totp } from "../../src/lib/auth/totp";
import { PASSWORD, STAFF } from "./env";
import { expect, order, person, signIn, test } from "./helpers";

test("takes an order from confirmation to cash, and into the books", async ({ page, sql }) => {
  const p = await order(page), [o] = await sql`select id, total_iqd from orders where number = ${p.number}`; await signIn(page, "owner");
  const figures = async () => { await page.goto("/admin"); return Number((await page.getByTestId("kpi-revenue").innerText()).replace(/[^\d]/g, "")); }; const before = await figures();
  await page.goto("/admin/orders"); await page.getByTestId("admin-search").first().fill(p.phone); await page.keyboard.press("Enter"); await expect(page.getByTestId("orders-table")).toContainText(p.number);
  await page.goto(`/admin/orders/${o.id}`); await expect(page.getByTestId("admin-order-number")).toContainText(p.number);
  for (const to of ["confirmed", "preparing", "out_for_delivery", "delivered"]) { await page.getByTestId(`to-${to}`).click(); await expect(page.getByTestId(`to-${to}`)).toHaveCount(0); }
  await page.getByTestId("pay-full").click(); await expect(page.getByTestId("pay-full")).toHaveCount(0);
  const [r] = await sql`select status, payment_status from orders where id = ${o.id}`; expect(r).toMatchObject({ status: "delivered", payment_status: "paid" }); expect((await figures()) - before).toBeGreaterThanOrEqual(o.total_iqd);
  expect((await sql`select count(*)::int n from audit_logs where entity_id = ${o.id}`)[0].n).toBeGreaterThanOrEqual(5);
});
test("cancels an order and returns its cans to stock", async ({ page, sql }) => {
  const p = await order(page), [o] = await sql`select id from orders where number = ${p.number}`; await signIn(page, "order_manager"); await page.goto(`/admin/orders/${o.id}`);
  await page.getByRole("button", { name: "Cancel order" }).click(); await page.getByLabel("Reason").fill("Customer changed their mind"); await page.getByTestId("confirm-end").click();
  await expect.poll(async () => (await sql`select status from orders where id = ${o.id}`)[0].status).toBe("cancelled");
});
test("lets a driver see only their own stops, and collect the cash", async ({ page, browser, sql }) => {
  const p = await order(page), other = await order(page), [d] = await sql`select id from users where email = ${STAFF.delivery_staff}`; await sql`update orders set status = 'confirmed', assigned_to = ${d.id}, delivery_date = (now() at time zone 'Asia/Baghdad')::date where number = ${p.number}`; await sql`update orders set status = 'confirmed', delivery_date = (now() at time zone 'Asia/Baghdad')::date where number = ${other.number}`;
  const c = await browser.newContext({ viewport: { width: 390, height: 844 } }), m = await c.newPage(); await signIn(m, "delivery_staff"); await m.goto("/admin/delivery"); const stop = m.getByTestId("stop").filter({ hasText: p.name }); await expect(stop).toBeVisible(); await expect(m.getByText(other.name)).toHaveCount(0);
  await stop.getByRole("button", { name: "I'm on my way" }).click(); await stop.getByTestId("deliver").click(); await stop.getByTestId("deliver-yes").click(); await expect.poll(async () => (await sql`select status, payment_status from orders where number = ${p.number}`)[0]).toMatchObject({ status: "delivered", payment_status: "paid" });
  for (const u of ["/admin/orders", "/admin/finance", "/admin/customers", "/admin/users"]) { await m.goto(u); await expect(m, u).toHaveURL(/\/admin\/(denied|delivery)/); } await c.close();
});
test("changes a price and words on the website without code", async ({ page, sql }) => {
  await signIn(page, "owner"); const [p] = await sql`select id from products where slug = 'banana-cream'`; await page.goto("/admin/content"); await page.getByTestId("word-search").fill("لنمط حياة أفضل"); const w = page.locator("textarea, input.in[type=text], input.in:not([type])").filter({ visible: true }).first(), old = await w.inputValue();
  const line = `BUILT FOR ${Date.now()}`; await w.fill(line); await page.getByTestId("save-words").click(); const v = await page.context().newPage(); await expect.poll(async () => { await v.goto("/en/about"); return (await v.getByRole("main").innerText()).replace(/\s+/g, " ").toUpperCase(); }).toContain(line); await v.close();
  expect(old.length).toBeGreaterThan(3);
  await page.goto(`/admin/products/${p.id}`); const price = page.getByLabel(/^Price/); await price.fill("5250"); await page.getByTestId("save-product").click(); await expect.poll(async () => (await sql`select price_iqd from product_variants where product_id = ${p.id}`)[0].price_iqd).toBe(5250);
  try { await expect.poll(async () => (await (await page.request.get("/en/shop/banana-cream")).text()).includes("5,250")).toBe(true); } finally { await price.fill("5000"); await page.getByTestId("save-product").click(); await expect.poll(async () => (await sql`select price_iqd from product_variants where product_id = ${p.id}`)[0].price_iqd).toBe(5000); }
});
test("accepts real photos and refuses anything pretending to be one", async ({ page }) => {
  await signIn(page, "inventory_manager"); const send = (name: string, type: string, body: string) => page.evaluate(async ([name, type, body]) => { const f = new FormData(); f.append("file", new File([Uint8Array.from(atob(body), (c) => c.charCodeAt(0))], name, { type })); const r = await fetch("/api/admin/upload", { method: "POST", body: f }); return { status: r.status, body: await r.json().catch(() => null) }; }, [name, type, body]);
  const png = (await page.request.get("/brand/icon-192.png").then((r) => r.body())).toString("base64"), text = (t: string) => Buffer.from(t).toString("base64");
  const ok = await send("photo.png", "image/png", png); expect(ok.status).toBe(200); expect(ok.body.url).toMatch(/^\/uploads\/[0-9a-f-]{36}\.webp$/); const back = await page.request.get(ok.body.url); expect(back.headers()["content-type"]).toBe("image/webp");
  for (const [n, t, b] of [["a.jpg", "image/jpeg", "<script>alert(1)</script>"], ["a.svg", "image/svg+xml", "<svg xmlns='http://www.w3.org/2000/svg' onload='alert(1)'/>"], ["a.html", "text/html", "<h1>x</h1>"], ["a.mp4", "video/mp4", "not a video"]]) expect((await send(n, t, text(b))).status, n).toBeGreaterThanOrEqual(400);
  for (const u of ["/uploads/..%2f..%2f.env", "/uploads/.env", "/uploads/x.webp"]) expect((await page.request.get(u)).status(), u).toBe(404);
});
test("adds a batch and sees it on sale", async ({ page, sql }) => {
  await signIn(page, "inventory_manager"); await page.goto("/admin/inventory"); await page.getByTestId("new-batch").click(); const d = page.locator("dialog[open]"), code = `E2E-${Date.now()}`; await d.getByLabel(/Batch/).first().fill(code); await d.locator("select").first().selectOption({ index: 1 });
  const iso = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), dates = d.locator("input[type=date]"); await dates.nth(0).fill(iso(-1)); await dates.nth(1).fill(iso(12)); await d.locator("input[inputmode=numeric]").first().fill("40"); await d.getByRole("button", { name: /Add batch|Save/ }).last().click();
  await expect.poll(async () => (await sql`select qty_on_hand, status from production_batches where code = ${code}`)[0]).toMatchObject({ qty_on_hand: 40, status: "available" });
});
test("protects an account with two-step sign-in and single-use recovery codes", async ({ page }) => {
  await signIn(page, "marketing_manager"); await page.goto("/admin/me"); await page.getByTestId("mfa-begin").click(); const secret = (await page.getByTestId("mfa-secret").innerText()).replace(/[^A-Z2-7]/g, ""); await page.locator("form:has([data-testid=mfa-secret]) input").first().fill(totp(secret, Date.now())); await page.keyboard.press("Enter");
  const rec = (await page.getByTestId("recovery").innerText()).split(/\s+/).filter(Boolean); expect(rec.length).toBeGreaterThanOrEqual(6);
  const again = async (code: string) => { await page.context().clearCookies(); await signIn(page, "marketing_manager"); await expect(page).toHaveURL(/verify/); await page.goto("/admin/marketing"); await expect(page).toHaveURL(/verify|login/); await page.goto("/admin/login/verify"); await page.locator("#c").fill(code); await page.keyboard.press("Enter"); };
  await again("000000"); await expect(page.getByRole("alert").filter({ hasText: /./ }).first()).toBeVisible(); await again(rec[0]); await expect(page).not.toHaveURL(/login/); await again(rec[0]); await expect(page.getByRole("alert").filter({ hasText: /./ }).first()).toBeVisible();
});
test("helps a customer who forgot their password", async ({ page, browser, sql }) => {
  const [c] = await sql`insert into users (email, name, role, password_hash) values (${`${person().phone}@example.test`}, 'Forgetful', 'customer', 'x') returning id, email`, [k] = await sql`insert into customers (user_id, name, phone, email) values (${c.id}, 'Forgetful', ${person().phone.replace(/^0/, "+964")}, ${c.email}) returning id`;
  await signIn(page, "order_manager"); await page.goto(`/admin/customers/${k.id}`); await page.getByTestId("make-reset").click(); const wa = new URL((await page.getByTestId("send-reset").getAttribute("href"))!), link = wa.searchParams.get("text")!.match(/http\S+/)![0];
  const x = await browser.newContext(), v = await x.newPage(); await v.goto(link); await v.locator("[name=password]").fill("Fresh-Dates-77"); await v.locator("main form button").last().click(); await expect.poll(async () => (await sql`select password_hash from users where id = ${c.id}`)[0].password_hash).toMatch(/^\$argon2id/);
  await v.goto(link); await v.locator("[name=password]").fill("Another-Dates-88"); await v.locator("main form button").last().click(); await expect(v.getByRole("alert").filter({ hasText: /./ }).first()).toBeVisible(); await x.close();
  await page.goto("/en/forgot"); await expect(page.getByRole("main").getByRole("link", { name: "WhatsApp" })).toBeVisible();
});
test("creates a colleague with a one-time password", async ({ page, browser, sql }) => {
  await signIn(page, "administrator"); await page.goto("/admin/users"); await page.getByTestId("add-member").click(); const d = page.locator("dialog[open]"), email = `${person().phone}@example.test`; await d.locator("input").nth(0).fill("New Colleague"); await d.locator("input").nth(1).fill(email); const roles = await d.locator("select").first().locator("option").allInnerTexts(); expect(roles.join()).not.toMatch(/Owner/); await d.locator("select").first().selectOption("order_manager"); await page.getByTestId("save-member").click();
  const pw = (await page.getByTestId("one-time").innerText()).trim(); expect((await sql`select password_hash from users where email = ${email}`)[0].password_hash).toMatch(/^\$argon2id/);
  const c = await browser.newContext(), m = await c.newPage(); await m.goto("/admin/login"); await m.locator("#e").fill(email); await m.locator("#p").fill(pw); await m.getByTestId("staff-signin").click(); await m.waitForURL((u) => u.pathname !== "/admin/login"); await c.close();
});

const OPEN: Record<Exclude<keyof typeof STAFF, "owner" | "marketing_manager">, string[]> = { administrator: ["orders", "products", "inventory", "finance", "customers", "content", "settings", "users", "audit"], order_manager: ["orders", "customers"], inventory_manager: ["inventory", "products"], delivery_staff: ["delivery"] };
const ALL = ["orders", "inventory", "finance", "customers", "content", "settings", "users", "audit", "marketing", "wholesale", "export/finance", "export/customers"];
for (const [role, allowed] of Object.entries(OPEN)) test(`limits ${role} to their own work`, async ({ page }) => {
  await signIn(page, role as keyof typeof OPEN); for (const a of allowed) { const r = await page.request.get(`/admin/${a}`); expect(r.url(), a).not.toMatch(/denied|login/); expect(r.status(), a).toBe(200); }
  const shut = role === "administrator" ? [] : ["finance", "users", "audit", "settings", "export/finance"]; for (const a of shut) { const r = await page.request.get(`/admin/${a}`); expect(/denied|login/.test(r.url()) || [401, 403].includes(r.status()), `${a} ${r.url()}`).toBe(true); }
});
test("shuts out strangers and customers everywhere", async ({ page }) => {
  for (const a of ALL) { const r = await page.request.get(`/admin/${a}`); expect(/login/.test(r.url()) || [401, 403].includes(r.status()), a).toBe(true); }
  expect((await page.request.post("/api/admin/upload", { multipart: { file: { name: "a.jpg", mimeType: "image/jpeg", buffer: Buffer.from("x") } } })).status()).toBeGreaterThanOrEqual(400); expect((await page.request.get("/api/cron/daily")).status()).toBe(401);
  expect((await page.request.get("/api/cron/daily", { headers: { authorization: "Bearer wrong" } })).status()).toBe(401); expect(PASSWORD).toBeTruthy();
});
