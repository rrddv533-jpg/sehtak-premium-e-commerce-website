import { asc } from "drizzle-orm";
import Link from "next/link";
import { Crud, type Row } from "@/components/admin/crud";
import { Figure, Figures, Title } from "@/components/admin/ui";
import { db, retailers } from "@/db";
import { staffPage } from "@/lib/admin/run";
import { retailBalances } from "@/lib/finance";
import { formatIQD } from "@/lib/money";

export const metadata = { title: "Shops" };
export default async function Retailers() {
  const { l, L } = await staffPage("retailers"), [rows, bal] = await Promise.all([db.select().from(retailers).orderBy(asc(retailers.nameEn)), retailBalances()]);
  const sum = (k: "delivered" | "sold" | "returned" | "billed" | "paid") => bal.reduce((n, b) => n + b[k], 0);
  return (
    <>
      <Title>{L("Shops", "نقاط البيع")}</Title>
      <div className="mb-5"><Figures><Figure label={L("On the website", "ظاهرة في الموقع")} value={`${rows.filter((r) => r.isPublished).length}/${rows.length}`} /><Figure label={L("Delivered", "سُلّم")} value={sum("delivered")} note={L("cans", "علبة")} /><Figure label={L("Sold", "بيع")} value={sum("sold")} note={L("cans", "علبة")} /><Figure label={L("On shelves", "على الرفوف")} value={sum("delivered") - sum("sold") - sum("returned")} note={L("cans", "علبة")} /><Figure label={L("Paid", "المدفوع")} value={formatIQD(sum("paid"), l)} /><Figure label={L("Owed to you", "مستحق لك")} value={formatIQD(bal.reduce((n, b) => n + Math.max(0, b.balance), 0), l)} /></Figures></div>
      <Crud res="retailers" search rows={rows as Row[]} extra={Object.fromEntries(rows.map((r) => { const b = bal.find((x) => x.id === r.id); return [r.id, <Link key={r.id} className="link font-semibold whitespace-nowrap" href={`/admin/retailers/${r.id}`}>{b && b.balance > 0 ? L(`Owes ${formatIQD(b.balance, l)}`, `عليه ${formatIQD(b.balance, l)}`) : L("Stock and payments", "المخزون والدفعات")}</Link>]; }))} />
      <p className="soft mt-3 max-w-3xl">{L("The shops from the launch brief are saved here but hidden. Check each name, address, map position and hours with the shop, tick “Details verified”, then show it on the website.", "نقاط البيع من ملف الإطلاق محفوظة هنا ومخفية. تأكد من الاسم والعنوان والموقع وأوقات العمل، ثم علّم \"المعلومات موثقة\" وأظهرها في الموقع.")}</p>
    </>
  );
}
