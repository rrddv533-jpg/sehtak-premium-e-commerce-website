import { and, asc, eq, inArray, isNull, lte, or, sql } from "drizzle-orm";
import { cached } from "@/lib/cache";
import {
  allergens, boxSizes, db, faqs, ingredients, nutritionFacts, productAllergens, productIngredients, productMedia,
  products, productTranslations, productVariants, subscriptionPlans, deliveryDistricts, retailers, retailerStock, banners, galleryItems, type Executor,
} from "@/db";
import { availability } from "./inventory";
import type { Locale } from "./money";
import type { PricedVariant } from "./pricing";
import { loadSettings } from "./settings";

export type Media = { id: string; kind: "image" | "texture" | "spin" | "video"; url: string; alt: string; width: number | null; height: number | null; isCutout: boolean; isPlaceholder: boolean };
export type Nutrition = {
  servingSizeG: number | null; servingsPerContainer: number | null; calories: number | null; proteinG: number | null; carbsG: number | null; fiberG: number | null;
  sugarsG: number | null; addedSugarsG: number | null; fatG: number | null; saturatedFatG: number | null; transFatG: number | null; sodiumMg: number | null;
  other: { name: string; amount: number; unit: string }[];
};
export type Product = {
  id: string; variantId: string; slug: string; sku: string; name: string; nameEn: string; subtitle: string; description: string; storage: string; shelfLife: string; shelfLifeDays: number | null; labelLine: string;
  seoTitle: string | null; seoDescription: string | null; tagColor: string; scene: string; sceneImage: string | null; featured: boolean;
  price: number | null; listPrice: number | null; available: number; purchasable: boolean; lowStock: boolean; launchAt: string | null;
  netWeightG: number | null; netWeightToleranceG: number | null; storageMinC: number | null; storageMaxC: number | null;
  media: Media[]; hero: Media | null; nutrition: Nutrition | null; ingredients: { slug: string; name: string; note: string; image: string | null; isPlaceholder: boolean }[];
  allergens: { code: string; name: string; note: string; mayContain: boolean }[]; faqs: { q: string; a: string }[]; sort: number;
};

/** A sale price applies only inside its window. */
export function currentPrice(v: { priceIqd: number | null; salePriceIqd: number | null; saleStartsAt: Date | null; saleEndsAt: Date | null }, now = new Date()): number | null {
  const onSale = v.salePriceIqd != null && (!v.saleStartsAt || v.saleStartsAt <= now) && (!v.saleEndsAt || v.saleEndsAt > now);
  return onSale ? v.salePriceIqd : v.priceIqd;
}

async function loadCatalog(locale: Locale): Promise<Product[]> {
  const s = await loadSettings();
  const now = new Date();
  const rows = await db.select().from(products)
    .innerJoin(productVariants, and(eq(productVariants.productId, products.id), eq(productVariants.isDefault, true)))
    .where(eq(products.status, "active")).orderBy(asc(products.sort), asc(products.slug));
  const ids = rows.map((r) => r.products.id);
  if (!ids.length) return [];
  const [tr, nut, med, ing, alg, fq, stock] = await Promise.all([
    db.select().from(productTranslations).where(inArray(productTranslations.productId, ids)),
    db.select().from(nutritionFacts).where(and(inArray(nutritionFacts.productId, ids), eq(nutritionFacts.verified, true))),
    db.select().from(productMedia).where(inArray(productMedia.productId, ids)).orderBy(asc(productMedia.sort)),
    db.select().from(productIngredients).innerJoin(ingredients, eq(ingredients.id, productIngredients.ingredientId)).where(and(inArray(productIngredients.productId, ids), eq(productIngredients.approved, true))).orderBy(asc(productIngredients.sort)),
    db.select().from(productAllergens).innerJoin(allergens, eq(allergens.id, productAllergens.allergenId)).where(inArray(productAllergens.productId, ids)).orderBy(asc(allergens.code)),
    db.select().from(faqs).where(and(eq(faqs.isPublished, true), inArray(faqs.productId, ids))).orderBy(asc(faqs.sort)),
    availability(db, undefined, s.commerce.minDaysBeforeExpiry),
  ]);
  const ar = locale === "ar";
  return rows.map(({ products: p, product_variants: v }) => {
    const t = tr.find((x) => x.productId === p.id && x.locale === locale) ?? tr.find((x) => x.productId === p.id);
    const en = tr.find((x) => x.productId === p.id && x.locale === "en");
    const n = nut.find((x) => x.productId === p.id);
    const launched = !p.launchAt || p.launchAt <= now;
    const available = stock.get(v.id) ?? 0;
    const price = currentPrice(v, now);
    const media: Media[] = med.filter((m) => m.productId === p.id).map((m) => ({ id: m.id, kind: m.kind, url: m.url, alt: (ar ? m.altAr : m.altEn) || t?.name || p.slug, width: m.width, height: m.height, isCutout: m.isCutout, isPlaceholder: m.isPlaceholder }));
    return {
      id: p.id, variantId: v.id, slug: p.slug, sku: v.sku, name: t?.name ?? p.slug, nameEn: en?.name ?? p.slug, subtitle: t?.subtitle ?? "", description: t?.description ?? "", storage: t?.storage ?? "", shelfLife: t?.shelfLife ?? "",
      shelfLifeDays: p.shelfLifeDays, labelLine: t?.labelLine ?? "", seoTitle: t?.seoTitle ?? null, seoDescription: t?.seoDescription ?? null,
      tagColor: p.tagColor, scene: p.scene, sceneImage: p.sceneImage, featured: p.featured, price: launched ? price : null, listPrice: launched && price !== v.priceIqd ? v.priceIqd : null,
      available, purchasable: launched && v.isActive && price != null && available > 0, lowStock: available > 0 && available <= p.lowStockThreshold, launchAt: launched ? null : p.launchAt!.toISOString(),
      netWeightG: v.netWeightG, netWeightToleranceG: v.netWeightToleranceG, storageMinC: p.storageMinC, storageMaxC: p.storageMaxC,
      media, hero: media.find((m) => m.kind === "image" && m.isCutout) ?? media.find((m) => m.kind === "image") ?? null,
      nutrition: n ? { servingSizeG: n.servingSizeG, servingsPerContainer: n.servingsPerContainer, calories: n.calories, proteinG: n.proteinG, carbsG: n.carbsG, fiberG: n.fiberG, sugarsG: n.sugarsG, addedSugarsG: n.addedSugarsG, fatG: n.fatG, saturatedFatG: n.saturatedFatG, transFatG: n.transFatG, sodiumMg: n.sodiumMg, other: n.other.map((o) => ({ name: ar ? o.nameAr : o.nameEn, amount: o.amount, unit: o.unit })) } : null,
      ingredients: ing.filter((x) => x.product_ingredients.productId === p.id).map(({ ingredients: i }) => ({ slug: i.slug, name: ar ? i.nameAr : i.nameEn, note: ar ? i.noteAr : i.noteEn, image: i.image, isPlaceholder: i.imageIsPlaceholder })),
      allergens: alg.filter((x) => x.product_allergens.productId === p.id).map((x) => ({ code: x.allergens.code, name: ar ? x.allergens.nameAr : x.allergens.nameEn, note: ar ? x.product_allergens.noteAr : x.product_allergens.noteEn, mayContain: x.product_allergens.mayContain })),
      faqs: fq.filter((f) => f.productId === p.id).map((f) => ({ q: ar ? f.questionAr : f.questionEn, a: ar ? f.answerAr : f.answerEn })), sort: p.sort,
    };
  });
}
export const getCatalog = cached(loadCatalog, ["catalog"], { tags: ["catalog", "settings"], revalidate: 300 });

/** Fresh, uncached commercial facts used for every price calculation. */
export async function pricedVariants(ex: Executor, ids: string[], deliverOn: string | undefined, minDays: number): Promise<Map<string, PricedVariant>> {
  if (!ids.length) return new Map();
  const now = new Date();
  const [rows, stock] = [
    await ex.select().from(productVariants).innerJoin(products, eq(products.id, productVariants.productId)).where(inArray(productVariants.id, ids)),
    await availability(ex, deliverOn, minDays),
  ];
  return new Map(rows.map(({ product_variants: v, products: p }) => [v.id, {
    variantId: v.id, price: currentPrice(v, now), available: stock.get(v.id) ?? 0,
    sellable: v.isActive && p.status === "active" && (!p.launchAt || p.launchAt <= now),
  }]));
}

export const getBoxSizes = cached(async () => db.select().from(boxSizes).where(eq(boxSizes.isActive, true)).orderBy(asc(boxSizes.sort)), ["boxes"], { tags: ["catalog"], revalidate: 3600 });
export const getPlans = cached(async () => db.select().from(subscriptionPlans).where(eq(subscriptionPlans.isActive, true)).orderBy(asc(subscriptionPlans.sort)), ["plans"], { tags: ["catalog"], revalidate: 3600 });

export type PublicDistrict = { id: string; slug: string; name: string; altName: string; side: string; active: boolean; priority: boolean; fee: number | null; minOrder: number; freeThreshold: number | null; days: number[]; eta: string; notes: string; lat: number | null; lng: number | null };
export const getDistricts = cached(async (locale: Locale): Promise<PublicDistrict[]> => {
  const ar = locale === "ar";
  const rows = await db.select().from(deliveryDistricts).orderBy(sql`${deliveryDistricts.isPriority} desc`, asc(deliveryDistricts.sort));
  return rows.map((d) => ({ id: d.id, slug: d.slug, name: ar ? d.nameAr : d.nameEn, altName: ar ? d.nameEn : d.nameAr, side: d.side, active: d.isActive, priority: d.isPriority, fee: d.isActive ? d.feeIqd : null, minOrder: d.isActive ? d.minOrderIqd : 0, freeThreshold: d.isActive ? d.freeThresholdIqd : null, days: d.isActive ? d.deliveryDays : [], eta: ar ? d.etaAr : d.etaEn, notes: ar ? d.notesAr : d.notesEn, lat: d.lat, lng: d.lng }));
}, ["districts"], { tags: ["delivery"], revalidate: 3600 });

export type Store = { id: string; name: string; area: string; address: string; lat: number; lng: number; phone: string | null; hours: string; photo: string | null; logo: string | null; stock: { slug: string; name: string; inStock: boolean }[]; stockUpdatedAt: string | null };
/** Published, verified shops only. Contact people, prices, balances and exact quantities never leave the server. */
export const getStores = cached(async (locale: Locale): Promise<Store[]> => {
  const ar = locale === "ar";
  const rs = await db.select().from(retailers).where(and(eq(retailers.isPublished, true), eq(retailers.isVerified, true))).orderBy(asc(retailers.nameEn));
  if (!rs.length) return [];
  const st = await db.select({ r: retailerStock.retailerId, qty: retailerStock.qty, at: retailerStock.updatedAt, slug: products.slug, name: productTranslations.name }).from(retailerStock)
    .innerJoin(productVariants, eq(productVariants.id, retailerStock.variantId)).innerJoin(products, eq(products.id, productVariants.productId))
    .innerJoin(productTranslations, and(eq(productTranslations.productId, products.id), eq(productTranslations.locale, locale))).where(eq(products.status, "active")).orderBy(asc(products.sort));
  return rs.filter((r) => r.lat != null && r.lng != null).map((r) => {
    const mine = st.filter((s) => s.r === r.id);
    return { id: r.id, name: ar ? r.nameAr : r.nameEn, area: ar ? r.areaAr : r.areaEn, address: ar ? r.addressAr : r.addressEn, lat: r.lat!, lng: r.lng!, phone: r.phone, hours: ar ? r.hoursAr : r.hoursEn, photo: r.photo, logo: r.logo,
      stock: mine.map((s) => ({ slug: s.slug, name: s.name, inStock: s.qty > 0 })), stockUpdatedAt: mine.length ? new Date(Math.max(...mine.map((s) => +new Date(s.at)))).toISOString() : null };
  });
}, ["stores"], { tags: ["stores", "catalog"], revalidate: 3600 });

export const getFaqs = cached(async (locale: Locale) => {
  const rows = await db.select().from(faqs).where(and(eq(faqs.isPublished, true), isNull(faqs.productId))).orderBy(asc(faqs.sort));
  return rows.map((f) => ({ id: f.id, category: f.category, q: locale === "ar" ? f.questionAr : f.questionEn, a: locale === "ar" ? f.answerAr : f.answerEn }));
}, ["faqs"], { tags: ["content"], revalidate: 3600 });

export const getBanner = cached(async (locale: Locale) => {
  const now = new Date();
  const [b] = await db.select().from(banners).where(and(eq(banners.isActive, true), or(isNull(banners.startsAt), lte(banners.startsAt, now)), or(isNull(banners.endsAt), sql`${banners.endsAt} > now()`))).orderBy(asc(banners.sort)).limit(1);
  return b ? { text: locale === "ar" ? b.textAr : b.textEn, href: b.href } : null;
}, ["banner"], { tags: ["content"], revalidate: 300 });

export const getGallery = cached(async (locale: Locale) => {
  const rows = await db.select().from(galleryItems).where(eq(galleryItems.isActive, true)).orderBy(asc(galleryItems.sort));
  return rows.map((g) => ({ id: g.id, image: g.image, alt: locale === "ar" ? g.altAr : g.altEn, href: g.href }));
}, ["gallery"], { tags: ["content"], revalidate: 3600 });
