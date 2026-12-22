import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { startOfDay, addDays } from "@/lib/dates";
import { normalizeIraqiPhone, toLatinDigits } from "@/lib/phone";
import { one } from "./range";

export type OrderRow = { id: string; number: string; name: string; phone: string; status: string; paymentStatus: string; districtEn: string; districtAr: string; neighborhood: string; street: string; house: string; landmark: string; deliveryDate: string; slot: string; total: number; paid: number; cans: number; createdAt: string; items: string; source: string; code: string | null };
/** Shared by the orders page and its CSV export, so both always show the same rows. */
export async function findOrders(q: Record<string, string | string[] | undefined>, limit: number, offset = 0): Promise<OrderRow[]> {
  const w: SQL[] = [sql`true`], s = toLatinDigits(one(q.q)).trim(), day = (v: string) => (/^\d{4}-\d\d-\d\d$/.test(v) ? v : "");
  if (s) { const like = `%${s.replace(/[%_\\]/g, "\\$&")}%`, p = normalizeIraqiPhone(s); w.push(sql`(o.number ilike ${like} or o.name ilike ${like} or o.phone like ${p ?? like} or o.neighborhood ilike ${like})`); }
  if (one(q.status)) w.push(sql`o.status::text = ${one(q.status)}`);
  if (one(q.pay)) w.push(sql`o.payment_status::text = ${one(q.pay)}`);
  if (/^[0-9a-f-]{36}$/.test(one(q.district))) w.push(sql`o.district_id = ${one(q.district)}::uuid`);
  if (day(one(q.from))) w.push(sql`o.created_at >= ${startOfDay(one(q.from)).toISOString()}::timestamptz`);
  if (day(one(q.to))) w.push(sql`o.created_at < ${startOfDay(addDays(one(q.to), 1)).toISOString()}::timestamptz`);
  return [...await db.execute<OrderRow>(sql`
    select o.id, o.number, o.name, o.phone, o.status, o.payment_status "paymentStatus", o.district_name_en "districtEn", o.district_name_ar "districtAr", o.neighborhood, o.street, o.house, o.landmark, o.delivery_date::text "deliveryDate", o.slot_label slot, o.total_iqd total, o.created_at "createdAt", o.source, o.discount_code code,
      coalesce((select sum(case when direction = 'in' then amount_iqd else -amount_iqd end) from payments p where p.order_id = o.id), 0)::float8 paid,
      (select coalesce(sum(qty), 0)::int from order_items i where i.order_id = o.id) cans, (select string_agg(i.name_en || ' x' || i.qty, '; ') from order_items i where i.order_id = o.id) items
    from orders o where ${sql.join(w, sql` and `)} order by o.created_at desc limit ${limit} offset ${offset}`)];
}
