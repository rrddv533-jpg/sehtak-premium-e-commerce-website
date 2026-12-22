import "dotenv/config";
import { randomBytes, randomUUID } from "node:crypto";
import { and, eq, inArray, sql } from "drizzle-orm";
import * as s from "../src/db/schema";
import { addDays, baghdadDate, startOfDay, weekday } from "../src/lib/dates";
import { open, seedEssentials } from "./seed-core";

/* Sample commerce data for development and previews. It only runs against a database whose
   name contains "demo", "preview" or "test", and it marks that database permanently, so the
   storefront and dashboard show a demonstration label for as long as it is in use. */
const { db, client, name } = open();
if (!/demo|preview|test/i.test(name) && !process.argv.includes("--not-production")) {
  console.error(`Refusing to load sample data into "${name}".\nUse a separate database with "demo" in its name, or pass --not-production if you are certain.`);
  process.exit(1);
}
const [meta] = await db.select().from(s.settings).where(eq(s.settings.key, "meta"));
const isDemo = (meta?.value as { demo?: boolean })?.demo === true;
if (!isDemo && (await db.$count(s.orders)) > 0) { console.error("This database already has real orders. Nothing was changed."); process.exit(1); }
if (isDemo) { console.log("Sample data is already loaded."); process.exit(0); }

await seedEssentials(db);
await db.insert(s.settings).values({ key: "meta", value: { demo: true } }).onConflictDoUpdate({ target: s.settings.key, set: { value: { demo: true } } });

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const int = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
const today = baghdadDate();

const vars = await db.select({ id: s.productVariants.id, slug: s.products.slug, pid: s.products.id }).from(s.productVariants).innerJoin(s.products, eq(s.products.id, s.productVariants.productId)).where(eq(s.products.status, "active")).orderBy(s.products.sort);
const [malt, banana, coco] = vars;
const PRICE = 5000, COST = 2750;
await db.update(s.productVariants).set({ priceIqd: PRICE }).where(inArray(s.productVariants.id, vars.map((v) => v.id)));
await db.update(s.products).set({ shelfLifeDays: 14 }).where(eq(s.products.status, "active"));

const batches = await db.insert(s.productionBatches).values([
  { code: "DEMO-M-01", variantId: malt.id, manufacturedOn: addDays(today, -40), expiresOn: addDays(today, 6), qtyProduced: 260, qtyOnHand: 260, unitCostIqd: COST },
  { code: "DEMO-M-02", variantId: malt.id, manufacturedOn: addDays(today, -2), expiresOn: addDays(today, 26), qtyProduced: 180, qtyOnHand: 180, unitCostIqd: COST },
  { code: "DEMO-B-01", variantId: banana.id, manufacturedOn: addDays(today, -40), expiresOn: addDays(today, 9), qtyProduced: 260, qtyOnHand: 260, unitCostIqd: COST - 250 },
  { code: "DEMO-B-02", variantId: banana.id, manufacturedOn: addDays(today, -1), expiresOn: addDays(today, 27), qtyProduced: 140, qtyOnHand: 140, unitCostIqd: COST - 250 },
  { code: "DEMO-C-01", variantId: coco.id, manufacturedOn: addDays(today, -40), expiresOn: addDays(today, 20), qtyProduced: 160, qtyOnHand: 160, unitCostIqd: COST + 250 },
  { code: "DEMO-C-00", variantId: coco.id, manufacturedOn: addDays(today, -60), expiresOn: addDays(today, -4), qtyProduced: 24, qtyOnHand: 9, unitCostIqd: COST + 250 },
]).returning();
await db.insert(s.stockMovements).values(batches.map((b) => ({ batchId: b.id, type: "produced" as const, qty: b.qtyProduced, reason: "Sample batch", createdAt: startOfDay(b.manufacturedOn) })));

const live = await db.select().from(s.deliveryDistricts).where(eq(s.deliveryDistricts.isPriority, true)).orderBy(s.deliveryDistricts.sort);
for (const [i, d] of live.entries()) {
  if (i >= 12) continue; // leave a couple closed so the interest form has something to do
  await db.update(s.deliveryDistricts).set({ isActive: true, feeIqd: i < 8 ? 3000 : 5000, minOrderIqd: 10000, freeThresholdIqd: 40000, deliveryDays: i % 2 ? [0, 1, 2, 3, 4, 6] : [0, 2, 4, 6], maxDailyOrders: 20, etaEn: "Within your chosen window", etaAr: "ضمن الوقت الذي تختاره" }).where(eq(s.deliveryDistricts.id, d.id));
}
await db.insert(s.deliverySlots).values([{ startTime: "12:00", endTime: "15:00", sort: 1 }, { startTime: "15:00", endTime: "18:00", sort: 2 }, { startTime: "18:00", endTime: "21:00", sort: 3 }]);
for (const [cans, pct] of [[4, 0], [6, 5], [8, 8], [12, 12]]) await db.update(s.boxSizes).set({ discountPct: pct }).where(and(eq(s.boxSizes.cans, cans), eq(s.boxSizes.isCustom, false)));
for (const [slug, pct] of [["starter", 5], ["active", 10], ["performance", 12], ["custom", 5]] as const) await db.update(s.subscriptionPlans).set({ discountPct: pct }).where(eq(s.subscriptionPlans.slug, slug));
await db.insert(s.discountCodes).values([
  { code: "DEMO10", kind: "percent", value: 10, minSubtotalIqd: 15000, noteEn: "Sample code" },
  { code: "DEMOFREE", kind: "free_delivery", value: 0, noteEn: "Sample code" },
  { code: "DEMOOLD", kind: "fixed", value: 2000, endsAt: startOfDay(addDays(today, -3)), noteEn: "Expired sample code" },
]);
await db.insert(s.faqs).values([{ category: "product", productId: malt.pid, questionEn: "Can I eat it straight from the fridge?", questionAr: "أگدر آكله من الثلاجة مباشرة؟", answerEn: "Yes. It's ready to eat, cold, from the can.", answerAr: "نعم. جاهز للأكل بارداً من العلبة." }]);

// Clearly fictional shops at approximate district centres, so the map can be exercised.
const spots: [string, string, string, string, string, number, number][] = [
  ["Demo Stockist A", "نقطة تجريبية أ", "al-mansour", "Al-Mansour", "المنصور", 33.3128, 44.3472],
  ["Demo Stockist B", "نقطة تجريبية ب", "al-jadriya", "Al-Jadriya", "الجادرية", 33.2786, 44.3869],
  ["Demo Stockist C", "نقطة تجريبية ج", "hay-al-jameaa", "Hay Al-Jameaa", "حي الجامعة", 33.3243, 44.3169],
  ["Demo Stockist D", "نقطة تجريبية د", "al-kadhimiya", "Al-Kadhimiya", "الكاظمية", 33.3792, 44.3411],
];
for (const [i, [nameEn, nameAr, d, areaEn, areaAr, lat, lng]] of spots.entries()) {
  const [r] = await db.insert(s.retailers).values({ nameEn, nameAr, districtId: live.find((x) => x.slug === d)?.id, areaEn, areaAr, addressEn: "Sample address", addressAr: "عنوان تجريبي", lat, lng, hoursEn: "Sample hours: 10:00 – 22:00", hoursAr: "أوقات تجريبية: 10:00 – 22:00", isVerified: true, isPublished: true, terms: i % 2 ? "purchase" : "consignment", contactPerson: "Demo contact", nextDeliveryOn: addDays(today, 2 + i), notes: "Sample data" }).returning();
  for (const [k, v] of vars.entries()) {
    const out = int(12, 30), sold = int(4, 10), left = k === i % 3 ? 0 : out - sold;
    await db.insert(s.retailerStock).values({ retailerId: r.id, variantId: v.id, qty: left, wholesalePriceIqd: 4000 });
    await db.insert(s.retailerDeliveries).values([{ retailerId: r.id, kind: "delivered", variantId: v.id, qty: out, wholesalePriceIqd: 4000, unitCostIqd: COST, occurredOn: addDays(today, -12) }, { retailerId: r.id, kind: "sold", variantId: v.id, qty: out - left, wholesalePriceIqd: 4000, unitCostIqd: COST, occurredOn: addDays(today, -3) }]);
  }
  if (i < 3) await db.insert(s.retailerPayments).values({ retailerId: r.id, amountIqd: 40000 + i * 12000, receivedOn: addDays(today, -2 - i) });
}

const people = await db.insert(s.customers).values(Array.from({ length: 22 }, (_, i) => ({ name: `Demo Customer ${String(i + 1).padStart(2, "0")}`, phone: `+9647700000${String(100 + i)}`, marketingConsent: i % 3 === 0, createdAt: startOfDay(addDays(today, -44 + i * 2)) }))).returning();
const stock = new Map(batches.filter((b) => b.code !== "DEMO-C-00").map((b) => [b.id, b]));
for (let n = 0; n < 74; n++) {
  const back = Math.floor(44 * Math.pow(1 - n / 74, 1.15));
  const day = addDays(today, -back), c = people[Math.min(people.length - 1, Math.floor(rnd() * (6 + n / 4)))], d = live[int(0, 7)];
  const lines = vars.filter(() => rnd() > 0.38); if (!lines.length) lines.push(vars[int(0, 2)]);
  const items = lines.map((v) => ({ v, qty: int(1, 4) }));
  while (items.reduce((a, i) => a + i.qty, 0) < 2) items[0].qty++;
  const subtotal = items.reduce((a, i) => a + i.qty * PRICE, 0), fee = subtotal >= 40000 ? 0 : 3000, total = subtotal + fee;
  const status = back <= 1 ? (["awaiting_confirmation", "confirmed", "preparing", "out_for_delivery"] as const)[n % 4] : rnd() < 0.06 ? "cancelled" : "delivered";
  const at = new Date(+startOfDay(day) + int(10, 20) * 3_600_000 + int(0, 59) * 60_000), when = at > new Date() ? new Date(Date.now() - int(5, 90) * 60_000) : at;
  const paid = status === "delivered" && !(back < 6 && rnd() < 0.25);
  const [{ v }] = await db.execute<{ v: string }>(sql`select nextval('order_number_seq') as v`);
  let deliver = addDays(day, 1); while (!d.isActive && weekday(deliver) === 5) deliver = addDays(deliver, 1);
  const committed = status === "delivered" || status === "out_for_delivery";
  const [o] = await db.insert(s.orders).values({
    number: `STK-${v.padStart(4, "0")}`, publicToken: randomBytes(18).toString("base64url"), idempotencyKey: randomUUID(), customerId: c.id, status, paymentStatus: paid ? "paid" : "unpaid", locale: n % 3 ? "ar" : "en",
    name: c.name, phone: c.phone, districtId: d.id, districtNameEn: d.nameEn, districtNameAr: d.nameAr, neighborhood: "Sample 601", street: "Sample 12", landmark: "Sample landmark", house: String(int(1, 60)), deliveryDate: status === "out_for_delivery" ? today : deliver, slotLabel: "15:00 – 18:00",
    subtotalIqd: subtotal, deliveryFeeIqd: fee, totalIqd: total, createdAt: when, confirmedAt: status !== "awaiting_confirmation" ? when : null, deliveredAt: status === "delivered" ? startOfDay(deliver) : null, paidAt: paid ? new Date(+startOfDay(deliver) + 57_600_000) : null, stockCommitted: committed, cancelReason: status === "cancelled" ? "Sample cancellation" : null,
  }).returning();
  await db.insert(s.orderEvents).values({ orderId: o.id, toStatus: status, note: "Sample order", createdAt: when });
  if (paid) await db.insert(s.payments).values({ orderId: o.id, amountIqd: total, receivedAt: new Date(+startOfDay(deliver) + 57_600_000), note: "Sample payment" });
  for (const it of items) {
    const [row] = await db.insert(s.orderItems).values({ orderId: o.id, variantId: it.v.id, qty: it.qty, unitPriceIqd: PRICE, nameEn: { "chocolate-malt": "Chocolate Malt", "banana-cream": "Banana Cream", "choco-coco": "Choco Coco" }[it.v.slug]!, nameAr: { "chocolate-malt": "شوكولاتة مالت", "banana-cream": "كريمة الموز", "choco-coco": "شوكو كوكو" }[it.v.slug]! }).returning();
    let left = it.qty;
    for (const b of [...stock.values()].filter((b) => b.variantId === it.v.id).sort((a, b) => a.expiresOn.localeCompare(b.expiresOn))) {
      const take = Math.min(left, b.qtyOnHand - b.qtyReserved); if (!take) continue;
      left -= take;
      await db.insert(s.orderAllocations).values({ orderItemId: row.id, batchId: b.id, qty: take, unitCostIqd: b.unitCostIqd });
      if (status !== "cancelled") {
        if (committed) { b.qtyOnHand -= take; await db.insert(s.stockMovements).values({ batchId: b.id, type: "sale", qty: -take, orderId: o.id, createdAt: when }); } else b.qtyReserved += take;
        await db.update(s.productionBatches).set({ qtyOnHand: b.qtyOnHand, qtyReserved: b.qtyReserved }).where(eq(s.productionBatches.id, b.id));
      }
    }
  }
}
await db.insert(s.expenses).values([
  { category: "ingredients", amountIqd: 620000, spentOn: addDays(today, -38), vendor: "Sample supplier" }, { category: "packaging", amountIqd: 210000, spentOn: addDays(today, -37), vendor: "Sample supplier" },
  { category: "delivery", amountIqd: 95000, spentOn: addDays(today, -21) }, { category: "advertising", amountIqd: 60000, spentOn: addDays(today, -16), note: "Sample campaign" },
  { category: "delivery", amountIqd: 74000, spentOn: addDays(today, -6) }, { category: "advertising", amountIqd: 45000, spentOn: addDays(today, -4) },
]);
await db.insert(s.wholesaleApplications).values([
  { fullName: "Demo Applicant A", company: "Demo Gym", businessType: "gym", phone: "+9647700000901", city: "Baghdad", district: "Al-Mansour", partnershipType: "retail", hasRefrigeration: true, status: "new", monthlyDemand: "200" },
  { fullName: "Demo Applicant B", company: "Demo Café", businessType: "cafe", phone: "+9647700000902", city: "Baghdad", district: "Al-Jadriya", partnershipType: "cafe", hasRefrigeration: true, status: "sample_requested", monthlyDemand: "120" },
]);
await db.insert(s.banners).values({ textEn: "Free delivery on orders over 40,000 IQD", textAr: "توصيل مجاني للطلبات فوق 40,000 د.ع", href: "/delivery", isActive: false });
await client.end();
console.log(`Sample data is in "${name}". The site will show a demonstration label.`);
