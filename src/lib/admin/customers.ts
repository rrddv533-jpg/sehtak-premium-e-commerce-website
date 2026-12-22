import { sql, type SQL } from "drizzle-orm";
import { db } from "@/db";
import { toLatinDigits, normalizeIraqiPhone } from "@/lib/phone";

export type CustomerRow = { id: string; name: string; phone: string; registered: boolean; consent: boolean; orders: number; spent: number; first: string | null; last: string | null; favEn: string | null; favAr: string | null; districtEn: string | null; districtAr: string | null; createdAt: string };
export type Segment = "" | "new" | "loyal" | "sleeping" | "never";
/** Orders exclude cancellations; "spent" is money actually received. */
export async function customerRows(f: { q?: string; segment?: Segment; consent?: boolean; sort?: string; id?: string }, limit: number, offset = 0): Promise<CustomerRow[]> {
  const w: SQL[] = [sql`c.deleted_at is null`], s = toLatinDigits(f.q ?? "").trim();
  if (f.id) w.push(sql`c.id = ${f.id}::uuid`);
  if (s) { const like = `%${s.replace(/[%_\\]/g, "\\$&")}%`; w.push(sql`(c.name ilike ${like} or c.phone like ${normalizeIraqiPhone(s) ?? like} or c.email ilike ${like})`); }
  if (f.consent) w.push(sql`c.marketing_consent`);
  if (f.segment === "new") w.push(sql`x.orders = 1 and x.last > now() - interval '30 days'`);
  if (f.segment === "loyal") w.push(sql`x.orders >= 3`);
  if (f.segment === "sleeping") w.push(sql`x.orders > 0 and x.last < now() - interval '45 days'`);
  if (f.segment === "never") w.push(sql`x.orders is null`);
  return [...await db.execute<CustomerRow>(sql`
    select c.id, c.name, c.phone, c.user_id is not null registered, c.marketing_consent consent, c.created_at "createdAt", coalesce(x.orders, 0)::int orders, coalesce(p.spent, 0)::float8 spent, to_char(x.first at time zone 'Asia/Baghdad', 'YYYY-MM-DD') "first", to_char(x.last at time zone 'Asia/Baghdad', 'YYYY-MM-DD') "last",
      fav.name_en "favEn", fav.name_ar "favAr", d.district_name_en "districtEn", d.district_name_ar "districtAr"
    from customers c
    left join (select customer_id, count(*) orders, min(created_at) "first", max(created_at) "last" from orders where status <> 'cancelled' group by 1) x on x.customer_id = c.id
    left join (select o.customer_id, sum(case when p.direction = 'in' then p.amount_iqd else -p.amount_iqd end) spent from payments p join orders o on o.id = p.order_id where o.status <> 'cancelled' group by 1) p on p.customer_id = c.id
    left join lateral (select i.name_en, i.name_ar from order_items i join orders o on o.id = i.order_id where o.customer_id = c.id and o.status <> 'cancelled' group by 1, 2 order by sum(i.qty) desc limit 1) fav on true
    left join lateral (select district_name_en, district_name_ar from orders o where o.customer_id = c.id order by created_at desc limit 1) d on true
    where ${sql.join(w, sql` and `)} order by ${f.sort === "spent" ? sql`spent desc` : f.sort === "orders" ? sql`orders desc` : sql`coalesce(x.last, c.created_at) desc`} limit ${limit} offset ${offset}`)];
}
