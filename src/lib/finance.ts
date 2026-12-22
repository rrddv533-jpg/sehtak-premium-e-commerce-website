import { sql } from "drizzle-orm";
import { db, type EXPENSE_CATEGORIES, type Executor } from "@/db";
import { addDays, daysBetween, startOfDay } from "./dates";

/* DEFINITIONS (also shown on the Finance page and in the manual)
   Revenue       money received for orders that are not cancelled, minus refunds, plus money received from shops.
                 Unpaid orders and cancelled orders are never revenue.
   Cost of goods unit cost of the batches each order was filled from, recognised in proportion to the money received.
                 Shops work the same way: the cost of what they sold (consignment) or bought, as they pay for it.
   Gross profit  revenue - cost of goods.
   Waste         damaged, expired and written-off cans at batch cost.
   Net profit    gross profit - operating expenses (delivery, advertising, employees, rent and utilities, other) - waste.
   Cash flow     every dinar in - every dinar out, including ingredients, packaging and production.
                 Those three are not deducted again from profit, because batch unit cost already contains them. */
export const OPERATING = ["delivery", "advertising", "employees", "rent_utilities", "other"] as const;
export const PRODUCTION = ["ingredients", "packaging", "production"] as const;
type Cat = (typeof EXPENSE_CATEGORIES)[number];

export type Facts = {
  received: number; refunded: number; cancelledCash: number; retailReceived: number;
  orderCogs: number; retailCogs: number; waste: number; uncostedUnits: number; expenses: Partial<Record<Cat, number>>;
};
/** Pure arithmetic, so it can be tested on its own. */
export function computeFinance(f: Facts) {
  const sum = (cats: readonly Cat[]) => cats.reduce((n, c) => n + (f.expenses[c] ?? 0), 0);
  const revenue = f.received - f.refunded + f.retailReceived, cogs = f.orderCogs + f.retailCogs, gross = revenue - cogs;
  const operating = sum(OPERATING), production = sum(PRODUCTION), net = gross - operating - f.waste;
  const cashIn = f.received - f.refunded + f.cancelledCash + f.retailReceived, cashOut = operating + production;
  return { ...f, revenue, cogs, gross, operating, production, net, grossMargin: revenue ? gross / revenue : null, netMargin: revenue ? net / revenue : null, cashIn, cashOut, cashFlow: cashIn - cashOut };
}
export type Finance = ReturnType<typeof computeFinance>;

export const span = (from: string, to: string) => ({ a: sql`${startOfDay(from).toISOString()}::timestamptz`, b: sql`${startOfDay(addDays(to, 1)).toISOString()}::timestamptz` });

export async function financeFacts(from: string, to: string, ex: Executor = db): Promise<Facts> {
  const { a, b } = span(from, to);
  const [[p], [c], [r], [w], ex1] = await Promise.all([
    ex.execute<{ received: number; refunded: number; cancelled: number }>(sql`
      select coalesce(sum(p.amount_iqd) filter (where p.direction = 'in' and o.status <> 'cancelled'), 0)::float8 received,
             coalesce(sum(p.amount_iqd) filter (where p.direction = 'out' and o.status <> 'cancelled'), 0)::float8 refunded,
             coalesce(sum(case when p.direction = 'in' then p.amount_iqd else -p.amount_iqd end) filter (where o.status = 'cancelled'), 0)::float8 cancelled
      from payments p join orders o on o.id = p.order_id where p.received_at >= ${a} and p.received_at < ${b}`),
    ex.execute<{ cogs: number; uncosted: number }>(sql`
      with paid as (select p.order_id, sum(p.amount_iqd)::float8 got from payments p where p.direction = 'in' and p.received_at >= ${a} and p.received_at < ${b} group by 1)
      select coalesce(sum(al.qty * coalesce(al.unit_cost_iqd, 0) * least(1, paid.got / nullif(o.total_iqd, 0))), 0)::float8 cogs,
             coalesce(sum(al.qty) filter (where al.unit_cost_iqd is null), 0)::float8 uncosted
      from paid join orders o on o.id = paid.order_id and o.status not in ('cancelled', 'returned') join order_items i on i.order_id = o.id join order_allocations al on al.order_item_id = i.id`),
    ex.execute<{ got: number; cogs: number; uncosted: number }>(sql`
      with sold as (
        select d.retailer_id, sum(x.n * d.wholesale_price_iqd)::float8 billed, sum(x.n * coalesce(d.unit_cost_iqd, 0))::float8 cost, coalesce(sum(x.n) filter (where d.unit_cost_iqd is null), 0)::float8 uncosted
        from retailer_deliveries d join retailers t on t.id = d.retailer_id
        cross join lateral (select case when t.terms = 'consignment' then (case when d.kind = 'sold' then d.qty else 0 end) else (case d.kind when 'delivered' then d.qty when 'returned' then -d.qty else 0 end) end n) x group by 1),
      got as (select retailer_id, sum(amount_iqd)::float8 n from retailer_payments where received_on between ${from}::date and ${to}::date group by 1)
      select coalesce(sum(g.n), 0)::float8 got, coalesce(sum(case when s.billed > 0 then s.cost * least(1, g.n / s.billed) else 0 end), 0)::float8 cogs, coalesce(sum(s.uncosted), 0)::float8 uncosted
      from got g left join sold s on s.retailer_id = g.retailer_id`),
    ex.execute<{ waste: number; uncosted: number }>(sql`
      select coalesce(sum(-m.qty * coalesce(b.unit_cost_iqd, 0)), 0)::float8 waste, coalesce(sum(-m.qty) filter (where b.unit_cost_iqd is null), 0)::float8 uncosted
      from stock_movements m join production_batches b on b.id = m.batch_id where m.type in ('damaged', 'expired', 'waste') and m.qty < 0 and m.created_at >= ${a} and m.created_at < ${b}`),
    ex.execute<{ category: Cat; n: number }>(sql`select category, sum(amount_iqd)::float8 n from expenses where spent_on between ${from}::date and ${to}::date group by 1`),
  ]);
  return { received: p.received, refunded: p.refunded, cancelledCash: p.cancelled, retailReceived: r.got, orderCogs: Math.round(c.cogs), retailCogs: Math.round(r.cogs), waste: w.waste, uncostedUnits: c.uncosted + r.uncosted + w.uncosted, expenses: Object.fromEntries(ex1.map((x) => [x.category, x.n])) };
}
export const finance = async (from: string, to: string) => computeFinance(await financeFacts(from, to));

export type Point = { date: string; value: number };
/** Revenue per day, or per week once the range is long. Days without sales are real zeros. */
export async function revenueSeries(from: string, to: string): Promise<{ step: "day" | "week"; points: Point[] }> {
  const { a, b } = span(from, to), step = daysBetween(from, to) > 62 ? "week" : "day";
  const rows = await db.execute<{ d: string; n: number }>(sql`
    select d::text, sum(n)::float8 n from (
      select (p.received_at at time zone 'Asia/Baghdad')::date d, case when p.direction = 'in' then p.amount_iqd else -p.amount_iqd end n from payments p join orders o on o.id = p.order_id and o.status <> 'cancelled' where p.received_at >= ${a} and p.received_at < ${b}
      union all select received_on, amount_iqd from retailer_payments where received_on between ${from}::date and ${to}::date) x group by 1`);
  const by = new Map(rows.map((r) => [r.d, r.n])), points: Point[] = [], w = step === "week" ? 7 : 1;
  for (let d = from; d <= to; d = addDays(d, w)) { let v = 0; for (let i = 0; i < w; i++) { const x = addDays(d, i); if (x <= to) v += by.get(x) ?? 0; } points.push({ date: d, value: v }); }
  return { step, points };
}
/** Money customers and shops still owe for goods already confirmed or handed over. */
export async function outstanding(): Promise<{ orders: number; ordersCount: number; retail: number }> {
  const [[o], bal] = await Promise.all([
    db.execute<{ due: number; n: number }>(sql`
      select coalesce(sum(o.total_iqd - coalesce(p.net, 0)), 0)::float8 due, count(*)::int n from orders o
      left join (select order_id, sum(case when direction = 'in' then amount_iqd else -amount_iqd end) net from payments group by 1) p on p.order_id = o.id
      where o.status in ('confirmed', 'preparing', 'out_for_delivery', 'delivered') and o.payment_status in ('unpaid', 'partial')`),
    retailBalances(),
  ]);
  return { orders: o.due, ordersCount: o.n, retail: bal.reduce((n, r) => n + Math.max(0, r.balance), 0) };
}
export type RetailBalance = { id: string; delivered: number; sold: number; returned: number; billed: number; cost: number; paid: number; balance: number; lastDelivery: string | null };
export async function retailBalances(): Promise<RetailBalance[]> {
  const rows = await db.execute<Omit<RetailBalance, "balance">>(sql`
    select t.id, coalesce(d.delivered, 0)::float8 delivered, coalesce(d.sold, 0)::float8 sold, coalesce(d.returned, 0)::float8 returned, coalesce(d.billed, 0)::float8 billed, coalesce(d.cost, 0)::float8 "cost", coalesce(p.paid, 0)::float8 paid, d.last::text "lastDelivery"
    from retailers t
    left join (select x.retailer_id, sum(qty) filter (where kind = 'delivered') delivered, sum(qty) filter (where kind = 'sold') sold, sum(qty) filter (where kind = 'returned') returned, max(occurred_on) filter (where kind = 'delivered') last,
        sum(case when r.terms = 'consignment' then (case when kind = 'sold' then qty else 0 end) else (case kind when 'delivered' then qty when 'returned' then -qty else 0 end) end * wholesale_price_iqd) billed,
        sum(case when r.terms = 'consignment' then (case when kind = 'sold' then qty else 0 end) else (case kind when 'delivered' then qty when 'returned' then -qty else 0 end) end * coalesce(unit_cost_iqd, 0)) "cost"
      from retailer_deliveries x join retailers r on r.id = x.retailer_id group by 1) d on d.retailer_id = t.id
    left join (select retailer_id, sum(amount_iqd) paid from retailer_payments group by 1) p on p.retailer_id = t.id`);
  return rows.map((r) => ({ ...r, balance: r.billed - r.paid }));
}
