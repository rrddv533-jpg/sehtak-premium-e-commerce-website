import { and, asc, desc, eq, sql } from "drizzle-orm";
import { db, expenses, productionBatches, products, productTranslations, productVariants, wholesaleApplications } from "@/db";
import { csv } from "@/lib/admin/csv";
import { customerRows } from "@/lib/admin/customers";
import { findOrders } from "@/lib/admin/orders";
import { readRange } from "@/lib/admin/range";
import { audit } from "@/lib/admin/run";
import type { Permission } from "@/lib/auth/rbac";
import { assertStaff } from "@/lib/auth/session";
import { baghdadDate } from "@/lib/dates";
import { finance } from "@/lib/finance";

const PERM: Record<string, Permission> = { orders: "orders", customers: "customers", marketing: "marketing", inventory: "inventory", finance: "finance", expenses: "finance", wholesale: "wholesale" };
export async function GET(req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params, perm = PERM[kind];
  if (!perm) return new Response("Not found", { status: 404 });
  const u = await assertStaff(perm).catch(() => null);
  if (!u) return new Response("Forbidden", { status: 403 });
  const q = Object.fromEntries(new URL(req.url).searchParams), r = readRange(q);
  let body = "";
  if (kind === "orders") body = csv(["Order", "Placed", "Status", "Payment", "Name", "Phone", "District", "Neighborhood", "Street", "House", "Landmark", "Deliver on", "Time", "Items", "Cans", "Code", "Total IQD", "Received IQD"], (await findOrders(q, 5000)).map((o) => [o.number, new Date(o.createdAt).toISOString(), o.status, o.paymentStatus, o.name, `\u200e${o.phone}`, o.districtEn, o.neighborhood, o.street, o.house, o.landmark, o.deliveryDate, o.slot, o.items, o.cans, o.code, o.total, o.paid]));
  if (kind === "customers") body = csv(["Name", "Phone", "Orders", "Spent IQD", "Average order IQD", "First order", "Last order", "Favourite", "District", "Agreed to offers"], (await customerRows({}, 10000)).map((c) => [c.name, `\u200e${c.phone}`, c.orders, c.spent, c.orders ? Math.round(c.spent / c.orders) : 0, c.first, c.last, c.favEn, c.districtEn, c.consent ? "yes" : "no"]));
  // Marketing can only take the people who said yes, and only what a message needs.
  if (kind === "marketing") body = csv(["Name", "Phone", "Last order", "Orders", "Favourite"], (await customerRows({ consent: true }, 10000)).map((c) => [c.name, `\u200e${c.phone}`, c.last, c.orders, c.favEn]));
  if (kind === "inventory") { const rows = await db.select({ b: productionBatches, name: productTranslations.name }).from(productionBatches).innerJoin(productVariants, eq(productVariants.id, productionBatches.variantId)).innerJoin(products, eq(products.id, productVariants.productId)).innerJoin(productTranslations, and(eq(productTranslations.productId, products.id), eq(productTranslations.locale, "en"))).orderBy(asc(productionBatches.expiresOn)); body = csv(["Batch", "Product", "Made", "Expires", "Status", "Produced", "On hand", "Reserved", "Unit cost IQD"], rows.map(({ b, name }) => [b.code, name, b.manufacturedOn, b.expiresOn, b.status, b.qtyProduced, b.qtyOnHand, b.qtyReserved, b.unitCostIqd])); }
  if (kind === "expenses") body = csv(["Date", "Category", "Amount IQD", "Paid to", "Note"], (await db.select().from(expenses).where(sql`${expenses.spentOn} between ${r.from} and ${r.to}`).orderBy(desc(expenses.spentOn))).map((e) => [e.spentOn, e.category, e.amountIqd, e.vendor, e.note]));
  if (kind === "finance") { const f = await finance(r.from, r.to); body = csv(["Line", "IQD"], [["From", r.from], ["To", r.to], ["Received from orders", f.received], ["Refunds", -f.refunded], ["Received from shops", f.retailReceived], ["Revenue", f.revenue], ["Cost of goods", -f.cogs], ["Gross profit", f.gross], ...(["delivery", "advertising", "employees", "rent_utilities", "other"] as const).map((k): [string, number] => [k, -(f.expenses[k] ?? 0)]), ["Waste", -f.waste], ["Net profit", f.net], ...(["ingredients", "packaging", "production"] as const).map((k): [string, number] => [`${k} (cash only)`, -(f.expenses[k] ?? 0)]), ["Cash flow", f.cashFlow], ["Units without a cost", f.uncostedUnits]]); }
  if (kind === "wholesale") body = csv(["Received", "Status", "Name", "Company", "Type", "Partnership", "Phone", "Email", "City", "District", "Branches", "Monthly demand", "Refrigeration"], (await db.select().from(wholesaleApplications).orderBy(desc(wholesaleApplications.createdAt))).map((w) => [w.createdAt, w.status, w.fullName, w.company, w.businessType, w.partnershipType, `\u200e${w.phone}`, w.email, w.city, w.district, w.branches, w.monthlyDemand, w.hasRefrigeration ? "yes" : "no"]));
  await audit(db, u, "export", kind);
  return new Response(body, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="sehtak-${kind}-${baghdadDate()}.csv"`, "cache-control": "no-store" } });
}
