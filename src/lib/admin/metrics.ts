import { sql } from "drizzle-orm";
import { db, type Executor } from "@/db";
import { addDays, baghdadDate } from "@/lib/dates";
import { span } from "@/lib/finance";

export type StockRow = { id: string; variantId: string; nameEn: string; nameAr: string; tagColor: string; available: number; threshold: number };
/** What can still be promised for tomorrow, per active product. */
export async function stockLevels(ex: Executor = db): Promise<StockRow[]> {
  return [...await ex.execute<StockRow>(sql`
    select p.id, v.id "variantId", e.name "nameEn", a.name "nameAr", p.tag_color "tagColor", p.low_stock_threshold threshold,
      coalesce((select sum(b.qty_on_hand - b.qty_reserved) from production_batches b where b.variant_id = v.id and b.status = 'available' and b.expires_on > ${addDays(baghdadDate(), 1)}::date), 0)::int available
    from products p join product_variants v on v.product_id = p.id and v.is_default join product_translations e on e.product_id = p.id and e.locale = 'en' join product_translations a on a.product_id = p.id and a.locale = 'ar'
    where p.status = 'active' order by p.sort`)];
}
export const lowStock = async (ex: Executor = db) => (await stockLevels(ex)).filter((p) => p.available <= p.threshold);

export async function overview(from: string, to: string) {
  const { a, b } = span(from, to), today = baghdadDate(), soon = addDays(today, 7);
  const [[o], best, [c], [x], expiring, stock, latest] = await Promise.all([
    db.execute<{ n: number; pending: number; value: number }>(sql`select count(*) filter (where status <> 'cancelled')::int n, (select count(*)::int from orders where status = 'awaiting_confirmation') pending, coalesce(sum(total_iqd) filter (where status <> 'cancelled'), 0)::float8 "value" from orders where created_at >= ${a} and created_at < ${b}`),
    db.execute<{ nameEn: string; nameAr: string; units: number }>(sql`select i.name_en "nameEn", i.name_ar "nameAr", sum(i.qty)::int units from order_items i join orders o on o.id = i.order_id where o.status not in ('cancelled', 'returned') and o.created_at >= ${a} and o.created_at < ${b} group by 1, 2 order by 3 desc limit 8`),
    db.execute<{ fresh: number; back: number }>(sql`select count(*) filter (where first >= ${a})::int fresh, count(*) filter (where first < ${a})::int back from (select customer_id, min(created_at) first, max(created_at) filter (where created_at < ${b}) last from orders where status <> 'cancelled' group by 1) z where last >= ${a} and first < ${b}`),
    db.execute<{ subs: number; subs_new: number; ws: number; area: number; msgs: number; due: number }>(sql`select (select count(*)::int from subscriptions where status = 'active') subs, (select count(*)::int from subscriptions where status in ('requested', 'cancel_requested')) subs_new, (select count(*)::int from wholesale_applications where status = 'new') ws, (select count(*)::int from delivery_interest where handled_at is null) area, (select count(*)::int from contact_messages where handled_at is null) msgs, (select count(*)::int from orders where delivery_date = ${today}::date and status in ('confirmed', 'preparing', 'out_for_delivery')) due`),
    db.execute<{ code: string; nameEn: string; nameAr: string; expiresOn: string; qty: number }>(sql`select b.code, e.name "nameEn", a.name "nameAr", b.expires_on::text "expiresOn", b.qty_on_hand qty from production_batches b join product_variants v on v.id = b.variant_id join product_translations e on e.product_id = v.product_id and e.locale = 'en' join product_translations a on a.product_id = v.product_id and a.locale = 'ar' where b.status = 'available' and b.qty_on_hand > 0 and b.expires_on <= ${soon}::date order by b.expires_on limit 8`),
    stockLevels(),
    db.execute<{ id: string; number: string; name: string; total: number; status: string; createdAt: string; districtEn: string; districtAr: string }>(sql`select id, number, name, total_iqd total, status, created_at "createdAt", district_name_en "districtEn", district_name_ar "districtAr" from orders order by (status = 'awaiting_confirmation') desc, created_at desc limit 7`),
  ]);
  return { orders: o.n, pending: o.pending, orderValue: o.value, aov: o.n ? Math.round(o.value / o.n) : 0, best: [...best], newCustomers: c.fresh, returning: c.back, ...x, expiring: [...expiring], stock, low: stock.filter((s) => s.available <= s.threshold), latest: [...latest] };
}
