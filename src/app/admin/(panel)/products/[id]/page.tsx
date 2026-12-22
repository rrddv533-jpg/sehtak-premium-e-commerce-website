import { and, asc, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import type { ProductInput } from "@/app/admin/actions/products";
import { ProductEditor } from "@/components/admin/product-editor";
import { Title } from "@/components/admin/ui";
import { allergens, db, ingredients, nutritionFacts, productAllergens, productConfidential, productIngredients, productMedia, products, productTranslations, productVariants } from "@/db";
import { staffPage } from "@/lib/admin/run";
import { can } from "@/lib/auth/rbac";

export const metadata = { title: "Product" };
const local = (d: Date | null | undefined) => (d ? new Date(d.getTime() + 3 * 3_600_000).toISOString().slice(0, 16) : null);
export default async function Product({ params }: PageProps<"/admin/products/[id]">) {
  const { u, l, L } = await staffPage("products"), { id } = await params, fresh = id === "new", secret = can(u.role, "confidential");
  if (!fresh && !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const of = <T,>(q: Promise<T[]>): Promise<T[]> => (fresh ? Promise.resolve([]) : q);
  const [[p], [v], ts, [n], ings, algs, ms, [c], allI, allA] = await Promise.all([of(db.select().from(products).where(eq(products.id, id))), of(db.select().from(productVariants).where(and(eq(productVariants.productId, id), eq(productVariants.isDefault, true)))), of(db.select().from(productTranslations).where(eq(productTranslations.productId, id))), of(db.select().from(nutritionFacts).where(eq(nutritionFacts.productId, id))), of(db.select().from(productIngredients).where(eq(productIngredients.productId, id)).orderBy(asc(productIngredients.sort))), of(db.select().from(productAllergens).where(eq(productAllergens.productId, id))), of(db.select().from(productMedia).where(eq(productMedia.productId, id)).orderBy(asc(productMedia.sort))),
    // Loaded only for roles allowed to see it, so it never reaches anyone else's browser.
    secret ? of(db.select().from(productConfidential).where(eq(productConfidential.productId, id))) : [], db.select().from(ingredients).orderBy(asc(ingredients.sort)), db.select().from(allergens)]);
  if (!fresh && !p) notFound();
  const tr = (x: "en" | "ar") => { const t = ts.find((y) => y.locale === x); return { name: t?.name ?? "", subtitle: t?.subtitle ?? "", description: t?.description ?? "", storage: t?.storage ?? "", shelfLife: t?.shelfLife ?? "", labelLine: t?.labelLine ?? "", seoTitle: t?.seoTitle ?? "", seoDescription: t?.seoDescription ?? "" }; };
  const init: ProductInput = {
    slug: p?.slug ?? "", status: p?.status ?? "draft", featured: p?.featured ?? false, sort: p?.sort ?? 10, tagColor: p?.tagColor ?? "#292929", scene: (p?.scene as "graphite") ?? "graphite", sceneImage: p?.sceneImage ?? "", launchAt: local(p?.launchAt), shelfLifeDays: p?.shelfLifeDays ?? null, storageMinC: p?.storageMinC ?? null, storageMaxC: p?.storageMaxC ?? null, lowStockThreshold: p?.lowStockThreshold ?? 20,
    sku: v?.sku ?? "", netWeightG: v?.netWeightG ?? null, netWeightToleranceG: v?.netWeightToleranceG ?? null, priceIqd: v?.priceIqd ?? null, salePriceIqd: v?.salePriceIqd ?? null, saleStartsAt: local(v?.saleStartsAt), saleEndsAt: local(v?.saleEndsAt), en: tr("en"), ar: tr("ar"),
    nutrition: { verified: n?.verified ?? false, source: n?.source ?? "", servingSizeG: n?.servingSizeG ?? null, servingsPerContainer: n?.servingsPerContainer ?? null, calories: n?.calories ?? null, proteinG: n?.proteinG ?? null, carbsG: n?.carbsG ?? null, fiberG: n?.fiberG ?? null, sugarsG: n?.sugarsG ?? null, addedSugarsG: n?.addedSugarsG ?? null, fatG: n?.fatG ?? null, saturatedFatG: n?.saturatedFatG ?? null, transFatG: n?.transFatG ?? null, sodiumMg: n?.sodiumMg ?? null },
    ingredients: ings.map((i) => ({ id: i.ingredientId, approved: i.approved })), allergens: algs.map((a) => ({ id: a.allergenId, mayContain: a.mayContain, noteEn: a.noteEn, noteAr: a.noteAr })), media: ms.map(({ productId: _p, sort: _s, ...m }) => m), ...(secret ? { confidential: { formulation: c?.formulation ?? "", suppliers: c?.suppliers ?? "" } } : {}),
  };
  const name = (x: { id: string; nameEn: string; nameAr: string }) => ({ id: x.id, name: l === "ar" ? x.nameAr : x.nameEn });
  return <><Title back={{ href: "/admin/products", label: L("Products", "المنتجات") }} side={p?.status === "active" && <a className="b" target="_blank" href={`/${l}/shop/${p.slug}`}>{L("See it on the website", "عرضه في الموقع")}</a>}>{fresh ? L("New product", "منتج جديد") : init[l].name}</Title><ProductEditor key={id} id={fresh ? null : id} init={init} ingredients={allI.map(name)} allergens={allA.map(name)} secret={secret} /></>;
}
