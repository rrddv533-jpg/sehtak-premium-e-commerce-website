import { asc, eq } from "drizzle-orm";
import Link from "next/link";
import { Crud, type Row } from "@/components/admin/crud";
import { Panel, Status, Tabs, Title } from "@/components/admin/ui";
import { allergens, db, ingredients, nutritionFacts, productMedia, products, productTranslations, productVariants } from "@/db";
import { productLabel } from "@/lib/admin/labels";
import { stockLevels } from "@/lib/admin/metrics";
import { one } from "@/lib/admin/range";
import { staffPage } from "@/lib/admin/run";
import { currentPrice } from "@/lib/catalog";
import { formatInstant } from "@/lib/dates";
import { formatIQD } from "@/lib/money";

export const metadata = { title: "Products" };
export default async function Products({ searchParams }: PageProps<"/admin/products">) {
  const { l, L } = await staffPage("products"), tab = one((await searchParams).tab) || "products";
  const tabs = <Tabs base="/admin/products" now={tab} tabs={[{ id: "products", label: L("Products", "المنتجات") }, { id: "ingredients", label: L("Ingredients", "المكونات") }, { id: "allergens", label: L("Allergens", "مسببات الحساسية") }]} />;
  if (tab === "ingredients") return <><Title>{L("Products", "المنتجات")}</Title>{tabs}<Crud res="ingredients" rows={(await db.select().from(ingredients).orderBy(asc(ingredients.sort))) as Row[]} /></>;
  if (tab === "allergens") return <><Title>{L("Products", "المنتجات")}</Title>{tabs}<Crud res="allergens" rows={(await db.select().from(allergens).orderBy(asc(allergens.nameEn))) as Row[]} /></>;
  const [ps, vs, ts, ns, ms, st] = await Promise.all([db.select().from(products).orderBy(asc(products.sort)), db.select().from(productVariants), db.select().from(productTranslations).where(eq(productTranslations.locale, l)), db.select().from(nutritionFacts), db.select().from(productMedia).orderBy(asc(productMedia.sort)), stockLevels()]);
  return (
    <>
      <Title side={<Link className="b b-main" href="/admin/products/new">{L("Add product", "إضافة منتج")}</Link>}>{L("Products", "المنتجات")}</Title>{tabs}
      <Panel flush><table className="tbl"><thead><tr><th>{L("Product", "المنتج")}</th><th>{L("Status", "الحالة")}</th><th className="n">{L("Price", "السعر")}</th><th className="n">{L("Ready to sell", "جاهز للبيع")}</th><th>{L("Nutrition", "القيم الغذائية")}</th><th /></tr></thead>
        <tbody>{ps.map((p) => { const v = vs.find((x) => x.productId === p.id && x.isDefault), now = v && currentPrice(v), img = ms.find((m) => m.productId === p.id && m.kind === "image"), s = st.find((x) => x.id === p.id), n = ns.find((x) => x.productId === p.id);
          return <tr key={p.id}><td><Link href={`/admin/products/${p.id}`} className="flex items-center gap-4">{/* eslint-disable-next-line @next/next/no-img-element */}{img ? <img src={img.url} alt="" className="h-14 w-10 object-contain" /> : <span className="h-14 w-10 rounded border border-dashed border-(--line)" />}<span><b className="link">{ts.find((t) => t.productId === p.id)?.name}</b><span className="soft block text-[0.88rem] ltr-iso rtl:text-end">{v?.sku}</span></span></Link></td><td><Status s={p.status}>{L(...productLabel[p.status])}</Status>{p.launchAt && p.launchAt > new Date() && <span className="soft block text-[0.88rem]">{L("Launches", "الإطلاق")} {formatInstant(p.launchAt, l)}</span>}</td><td className="n">{now ? <>{formatIQD(now, l)}{v!.priceIqd !== now && <s className="soft ms-2">{formatIQD(v!.priceIqd!, l)}</s>}</> : <b className="text-(--warn)">{L("No price", "بدون سعر")}</b>}</td><td className="n">{s?.available ?? 0}</td><td>{n?.verified ? L("Verified", "موثقة") : <b className="text-(--warn)">{L("Not verified", "غير موثقة")}</b>}</td><td className="n"><Link className="b !min-h-9" href={`/admin/products/${p.id}`}>{L("Edit", "تعديل")}</Link></td></tr>; })}</tbody></table></Panel>
    </>
  );
}
