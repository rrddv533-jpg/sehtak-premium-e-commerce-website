import { desc, sql } from "drizzle-orm";
import { Bars, Columns } from "@/components/admin/charts";
import { Crud, type Row } from "@/components/admin/crud";
import { RangePicker } from "@/components/admin/range";
import { Figure, Figures, Panel, Title, withQ } from "@/components/admin/ui";
import { db, expenses, EXPENSE_CATEGORIES } from "@/db";
import { readRange } from "@/lib/admin/range";
import { staffPage } from "@/lib/admin/run";
import { addDays, baghdadDate, formatDate } from "@/lib/dates";
import { finance, OPERATING, outstanding, PRODUCTION, revenueSeries } from "@/lib/finance";
import { formatIQD } from "@/lib/money";
import { RESOURCES } from "@/lib/admin/resources";

export const metadata = { title: "Finance" };
/** First and last day of each of the last six months. */
function months() { const t = baghdadDate(), out: { from: string; to: string }[] = []; let [y, m] = t.split("-").map(Number); for (let i = 0; i < 6; i++) { const from = `${y}-${String(m).padStart(2, "0")}-01`, next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`; out.push({ from, to: i === 0 ? t : addDays(next, -1) }); m--; if (!m) { m = 12; y--; } } return out; }
export default async function Finance({ searchParams }: PageProps<"/admin/finance">) {
  const { l, L } = await staffPage("finance"), q = await searchParams, r = readRange(q, "month");
  const [f, series, owed, list, hist] = await Promise.all([finance(r.from, r.to), revenueSeries(r.from, r.to), outstanding(), db.select().from(expenses).where(sql`${expenses.spentOn} between ${r.from} and ${r.to}`).orderBy(desc(expenses.spentOn)).limit(500), Promise.all(months().map(async (m) => ({ ...m, f: await finance(m.from, m.to) })))]);
  const iqd = (n: number) => formatIQD(n, l), neg = (n: number) => (n ? `\u200e−${iqd(n)}` : iqd(0)), pct = (n: number | null) => (n == null ? "" : `\u200e${Math.round(n * 100)}%`);
  const opts = RESOURCES.expenses.fields.find((x) => x.k === "category")!.options!, cat = (c: string) => { const o = opts.find(([k]) => k === c)!; return L(o[1], o[2]); };
  const Line = ({ k, v, strong, sub }: { k: string; v: string; strong?: boolean; sub?: string }) => <tr className={strong ? "font-bold" : ""}><td className={strong ? "!border-t-2 !border-t-(--text)" : "ps-9"}>{k}</td><td className={`n ${strong ? "!border-t-2 !border-t-(--text)" : ""}`}>{v}{sub && <span className="soft ms-2 font-normal">{sub}</span>}</td></tr>;
  return (
    <>
      <Title side={<><RangePicker now={r.key} from={r.from} to={r.to} /><a className="b" href={withQ("/admin/export/finance", { from: r.from, to: r.to }, {})}>{L("Export CSV", "تصدير CSV")}</a></>}>{L("Finance", "المالية")}</Title>
      <div className="grid gap-5">
        <Figures><Figure label={L("Revenue", "الإيراد")} value={iqd(f.revenue)} /><Figure label={L("Gross profit", "الربح الإجمالي")} value={iqd(f.gross)} note={pct(f.grossMargin)} /><Figure label={L("Net profit", "صافي الربح")} value={iqd(f.net)} note={pct(f.netMargin)} /><Figure label={L("Cash flow", "التدفق النقدي")} value={iqd(f.cashFlow)} /><Figure label={L("Customers owe", "مستحق من الزبائن")} value={iqd(owed.orders)} note={L(`${owed.ordersCount} ${Number(owed.ordersCount) === 1 ? "order" : "orders"}`, `${owed.ordersCount} طلب`)} /><Figure label={L("Shops owe", "مستحق من نقاط البيع")} value={iqd(owed.retail)} /></Figures>
        {f.uncostedUnits > 0 && <p className="panel p-4 font-semibold" role="note">{L(`${f.uncostedUnits} cans came from batches with no cost, so profit looks higher than it is. Add the cost under Inventory.`, `${f.uncostedUnits} علبة من وجبات بدون كلفة، لذلك يظهر الربح أعلى من الحقيقة. أضف الكلفة من صفحة المخزون.`)}</p>}
        <div className="grid items-start gap-5 xl:grid-cols-[1fr_1.35fr]">
          <Panel flush title={L("Statement", "كشف الأرباح")} side={<span className="soft">{formatDate(r.from, l)} – {formatDate(r.to, l)}</span>}><table className="tbl" data-testid="statement"><tbody>
            <Line k={L("Received from orders", "المستلم من الطلبات")} v={iqd(f.received)} /><Line k={L("Refunds", "المبالغ المرجعة")} v={neg(f.refunded)} /><Line k={L("Received from shops", "المستلم من نقاط البيع")} v={iqd(f.retailReceived)} /><Line strong k={L("Revenue", "الإيراد")} v={iqd(f.revenue)} />
            <Line k={L("Cost of the cans sold", "كلفة العلب المباعة")} v={neg(f.cogs)} /><Line strong k={L("Gross profit", "الربح الإجمالي")} v={iqd(f.gross)} sub={pct(f.grossMargin)} />
            {OPERATING.map((c) => <Line key={c} k={cat(c)} v={neg(f.expenses[c] ?? 0)} />)}<Line k={L("Waste", "الهدر")} v={neg(f.waste)} /><Line strong k={L("Net profit", "صافي الربح")} v={iqd(f.net)} sub={pct(f.netMargin)} />
          </tbody></table></Panel>
          <div className="grid gap-5"><Panel><Columns title={series.step === "week" ? L("Revenue by week", "الإيراد أسبوعياً") : L("Revenue by day", "الإيراد يومياً")} points={series.points} step={series.step} /></Panel>
            <Panel title={L("Where the money went", "أين ذهبت الأموال")} side={<b className="tabular-nums">{iqd(f.cashOut)}</b>}>{f.cashOut ? <Bars unit={L("IQD", "د.ع")} rows={EXPENSE_CATEGORIES.map((c) => ({ name: cat(c), value: f.expenses[c] ?? 0 })).filter((x) => x.value).sort((a, b) => b.value - a.value)} /> : <p className="soft">{L("No expenses recorded in this period.", "لا توجد مصروفات مسجلة في هذه الفترة.")}</p>}</Panel></div>
        </div>
        <Panel flush title={L("Last six months", "آخر ستة أشهر")}><table className="tbl"><thead><tr><th>{L("Month", "الشهر")}</th><th className="n">{L("Revenue", "الإيراد")}</th><th className="n">{L("Gross profit", "الربح الإجمالي")}</th><th className="n">{L("Net profit", "صافي الربح")}</th><th className="n">{L("Net margin", "هامش الصافي")}</th><th className="n">{L("Cash flow", "التدفق النقدي")}</th></tr></thead><tbody>{hist.map((h) => <tr key={h.from}><td className="font-semibold">{formatDate(h.from, l, { month: "long", year: "numeric" })}</td><td className="n">{iqd(h.f.revenue)}</td><td className="n">{iqd(h.f.gross)}</td><td className={`n font-semibold ${h.f.net < 0 ? "text-(--bad)" : ""}`}>{iqd(h.f.net)}</td><td className="n">{pct(h.f.netMargin)}</td><td className="n">{iqd(h.f.cashFlow)}</td></tr>)}</tbody></table></Panel>
        <Crud res="expenses" rows={list as Row[]} />
        <details className="panel p-5"><summary className="cursor-pointer font-bold">{L("How these numbers are worked out", "كيف تُحسب هذه الأرقام")}</summary><dl className="mt-4 grid max-w-4xl gap-3 [&_dt]:font-bold">
          <div><dt>{L("Revenue", "الإيراد")}</dt><dd>{L("Money you actually received for orders that aren't cancelled, minus refunds, plus money received from shops. Unpaid and cancelled orders never count.", "الأموال المستلمة فعلاً عن الطلبات غير الملغاة، ناقص المبالغ المرجعة، زائد المستلم من نقاط البيع. لا تُحسب الطلبات غير المدفوعة أو الملغاة أبداً.")}</dd></div>
          <div><dt>{L("Cost of the cans sold", "كلفة العلب المباعة")}</dt><dd>{L("The cost per can you entered for each batch, for the cans in those orders. If an order is half paid, half its cost counts.", "كلفة العلبة المدخلة لكل وجبة، للعلب ضمن تلك الطلبات. إذا دُفع نصف الطلب تُحسب نصف كلفته.")}</dd></div>
          <div><dt>{L("Net profit", "صافي الربح")}</dt><dd>{L("Gross profit minus delivery, advertising, employees, rent and utilities, other expenses and waste.", "الربح الإجمالي ناقص التوصيل والإعلانات والموظفين والإيجار والخدمات والمصروفات الأخرى والهدر.")}</dd></div>
          <div><dt>{L("Cash flow", "التدفق النقدي")}</dt><dd>{L(`Every dinar in minus every dinar out, including ${PRODUCTION.map(cat).join(", ").toLowerCase()}. Those three don't reduce profit again, because the batch cost already contains them.`, `كل دينار دخل ناقص كل دينار خرج، بما فيه ${PRODUCTION.map(cat).join(" و")}. هذه الثلاثة لا تُخصم من الربح مرة ثانية لأن كلفة الوجبة تتضمنها.`)}</dd></div>
        </dl></details>
      </div>
    </>
  );
}
