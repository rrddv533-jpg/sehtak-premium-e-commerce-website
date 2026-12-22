"use server";
import { and, eq, inArray, notInArray, sql } from "drizzle-orm";
import { updateTag } from "next/cache";
import { z } from "zod";
import { db, nutritionFacts, orderItems, productAllergens, productConfidential, productIngredients, productionBatches, productMedia, products, productTranslations, productVariants, stockAlerts } from "@/db";
import { audit, run, type Res } from "@/lib/admin/run";
import { can } from "@/lib/auth/rbac";
import { UserError } from "@/lib/errors";
import { ownUrl } from "@/lib/storage";

const n = (max = 1e8) => z.number().min(0).max(max).nullable(), int = (max = 1e8) => z.number().int().min(0).max(max).nullable();
const t = z.string().trim().max(4000), short = z.string().trim().max(200);
const when = z.string().regex(/^\d{4}-\d\d-\d\dT\d\d:\d\d$/).nullable().transform((v) => (v ? new Date(`${v}:00+03:00`) : null));
const tr = z.object({ name: z.string().trim().min(1).max(80), subtitle: short, description: t, storage: t, shelfLife: t, labelLine: short, seoTitle: short, seoDescription: z.string().trim().max(320) });
const schema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{2,60}$/), status: z.enum(["draft", "active", "archived"]), featured: z.boolean(), sort: z.number().int().min(0).max(999), tagColor: z.string().regex(/^#[0-9a-f]{6}$/i), scene: z.enum(["graphite", "charcoal", "cream"]), sceneImage: z.string().max(500).refine(ownUrl), launchAt: when,
  shelfLifeDays: int(730), storageMinC: z.number().int().min(-40).max(40).nullable(), storageMaxC: z.number().int().min(-40).max(40).nullable(), lowStockThreshold: z.number().int().min(0).max(100000),
  sku: z.string().trim().min(2).max(40), netWeightG: int(100000), netWeightToleranceG: int(10000), priceIqd: int(), salePriceIqd: int(), saleStartsAt: when, saleEndsAt: when,
  en: tr, ar: tr,
  nutrition: z.object({ verified: z.boolean(), source: short, servingSizeG: n(), servingsPerContainer: n(), calories: n(), proteinG: n(), carbsG: n(), fiberG: n(), sugarsG: n(), addedSugarsG: n(), fatG: n(), saturatedFatG: n(), transFatG: n(), sodiumMg: n() }),
  ingredients: z.array(z.object({ id: z.uuid(), approved: z.boolean() })).max(60),
  allergens: z.array(z.object({ id: z.uuid(), mayContain: z.boolean(), noteEn: short, noteAr: short })).max(40),
  media: z.array(z.object({ id: z.uuid().nullable(), kind: z.enum(["image", "texture", "spin", "video"]), url: z.string().max(500).refine(ownUrl), altEn: short, altAr: short, width: z.number().int().nullable(), height: z.number().int().nullable(), isCutout: z.boolean(), isPlaceholder: z.boolean() })).max(80),
  confidential: z.object({ formulation: z.string().max(20000), suppliers: z.string().max(20000) }).optional(),
});
export type ProductInput = z.input<typeof schema>;

export async function saveProduct(id: string | null, raw: ProductInput): Promise<Res> {
  return run("products", async (u) => {
    const p = schema.parse(raw), has = Object.entries(p.nutrition).some(([k, v]) => !["verified", "source"].includes(k) && v != null);
    if (p.status === "active" && p.nutrition.verified && !has) throw new UserError("Add the nutrition figures before marking them as verified.", "أضف القيم الغذائية قبل وضع علامة موثقة.");
    if (p.confidential && !can(u.role, "confidential")) delete p.confidential;
    const out = await db.transaction(async (tx) => {
      const core = { slug: p.slug, status: p.status, featured: p.featured, sort: p.sort, tagColor: p.tagColor.toLowerCase(), scene: p.scene, sceneImage: p.sceneImage || null, launchAt: p.launchAt, shelfLifeDays: p.shelfLifeDays || null, storageMinC: p.storageMinC, storageMaxC: p.storageMaxC, lowStockThreshold: p.lowStockThreshold };
      const [row] = id ? await tx.update(products).set(core).where(eq(products.id, z.uuid().parse(id))).returning({ id: products.id }) : await tx.insert(products).values(core).returning({ id: products.id });
      if (!row) throw new UserError("That product no longer exists.", "هذا المنتج لم يعد موجوداً.");
      const v = { sku: p.sku, netWeightG: p.netWeightG, netWeightToleranceG: p.netWeightToleranceG, priceIqd: p.priceIqd || null, salePriceIqd: p.salePriceIqd || null, saleStartsAt: p.saleStartsAt, saleEndsAt: p.saleEndsAt };
      const [cur] = await tx.select().from(productVariants).where(and(eq(productVariants.productId, row.id), eq(productVariants.isDefault, true)));
      if (cur) await tx.update(productVariants).set(v).where(eq(productVariants.id, cur.id)); else await tx.insert(productVariants).values({ productId: row.id, ...v });
      for (const l of ["en", "ar"] as const) await tx.insert(productTranslations).values({ productId: row.id, locale: l, ...p[l], seoTitle: p[l].seoTitle || null, seoDescription: p[l].seoDescription || null }).onConflictDoUpdate({ target: [productTranslations.productId, productTranslations.locale], set: { ...p[l], seoTitle: p[l].seoTitle || null, seoDescription: p[l].seoDescription || null } });
      const [old] = await tx.select().from(nutritionFacts).where(eq(nutritionFacts.productId, row.id));
      const nut = { ...p.nutrition, source: p.nutrition.source || null, verifiedAt: p.nutrition.verified ? (old?.verified ? old.verifiedAt : new Date()) : null, verifiedBy: p.nutrition.verified ? (old?.verified ? old.verifiedBy : u.id) : null };
      if (has || old) await tx.insert(nutritionFacts).values({ productId: row.id, ...nut }).onConflictDoUpdate({ target: nutritionFacts.productId, set: nut });
      await tx.delete(productIngredients).where(eq(productIngredients.productId, row.id));
      if (p.ingredients.length) await tx.insert(productIngredients).values(p.ingredients.map((x, i) => ({ productId: row.id, ingredientId: x.id, approved: x.approved, sort: i })));
      await tx.delete(productAllergens).where(eq(productAllergens.productId, row.id));
      if (p.allergens.length) await tx.insert(productAllergens).values(p.allergens.map(({ id: allergenId, ...x }) => ({ productId: row.id, allergenId, ...x })));
      const keep = p.media.flatMap((m) => (m.id ? [m.id] : []));
      await tx.delete(productMedia).where(and(eq(productMedia.productId, row.id), keep.length ? notInArray(productMedia.id, keep) : sql`true`));
      for (const [i, { id: mid, ...m }] of p.media.entries()) if (mid) await tx.update(productMedia).set({ ...m, sort: i }).where(and(eq(productMedia.id, mid), eq(productMedia.productId, row.id))); else await tx.insert(productMedia).values({ productId: row.id, ...m, sort: i });
      if (p.confidential) await tx.insert(productConfidential).values({ productId: row.id, ...p.confidential }).onConflictDoUpdate({ target: productConfidential.productId, set: p.confidential });
      await audit(tx, u, id ? "update" : "create", "product", row.id, { slug: p.slug, status: p.status, priceIqd: p.priceIqd, salePriceIqd: p.salePriceIqd, nutritionVerified: p.nutrition.verified, ...(p.confidential ? { formulation: true } : {}) });
      return row.id;
    });
    updateTag("catalog"); updateTag("stores");
    return { id: out };
  });
}
/** Only a product nobody has ever ordered or produced can be deleted. Everything else is archived. */
export async function deleteProduct(id: string): Promise<Res> {
  return run("products", async (u) => {
    const vs = (await db.select({ id: productVariants.id }).from(productVariants).where(eq(productVariants.productId, z.uuid().parse(id)))).map((v) => v.id);
    if (vs.length && ((await db.$count(orderItems, inArray(orderItems.variantId, vs))) || (await db.$count(productionBatches, inArray(productionBatches.variantId, vs))))) throw new UserError("This product has orders or batches. Archive it instead, so your records stay complete.", "لهذا المنتج طلبات أو وجبات. أرشفه حتى تبقى سجلاتك كاملة.");
    await db.delete(products).where(eq(products.id, id)); await audit(db, u, "delete", "product", id); updateTag("catalog");
  });
}
/** After staff message the people who asked to be told, their requests are closed. */
export async function closeAlert(id: string): Promise<Res> {
  return run("customers", async () => { await db.update(stockAlerts).set({ notifiedAt: new Date() }).where(eq(stockAlerts.id, z.uuid().parse(id))); });
}
