import { eq, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as s from "../src/db/schema";
import { ALLERGENS, DISTRICTS, FAQS, GALLERY, INGREDIENTS, PLANS, POLICIES, PRODUCTS, RETAILERS, SHARED } from "./data";

export function open() {
  const url = process.env.DATABASE_URL;
  if (!url) { console.error("DATABASE_URL is not set."); process.exit(1); }
  const client = postgres(url, { max: 1, onnotice: () => {} });
  return { db: drizzle(client, { schema: s, casing: "snake_case" }), client, name: new URL(url).pathname.slice(1) };
}
export type SeedDb = ReturnType<typeof open>["db"];

/** Idempotent: inserts what is missing and never overwrites anything edited in the dashboard. */
export async function seedEssentials(db: SeedDb) {
  await db.insert(s.ingredients).values(INGREDIENTS.map((i, n) => ({ ...i, sort: n }))).onConflictDoNothing();
  await db.insert(s.allergens).values(ALLERGENS.map(({ code, nameEn, nameAr }) => ({ code, nameEn, nameAr }))).onConflictDoNothing();
  const ings = await db.select().from(s.ingredients), algs = await db.select().from(s.allergens);

  for (const p of PRODUCTS) {
    const [exists] = await db.select({ id: s.products.id }).from(s.products).where(eq(s.products.slug, p.slug));
    if (exists) continue;
    const real = p.status === "active";
    const [row] = await db.insert(s.products).values({ slug: p.slug, status: p.status, sort: p.sort, featured: p.featured, tagColor: p.tagColor, scene: p.scene, sceneImage: p.sceneImage, storageMinC: real ? 4 : null, storageMaxC: real ? 8 : null }).returning();
    await db.insert(s.productVariants).values({ productId: row.id, sku: p.sku, netWeightG: real ? 230 : null, netWeightToleranceG: real ? 5 : null });
    for (const l of ["en", "ar"] as const)
      await db.insert(s.productTranslations).values({ productId: row.id, locale: l, name: p[l].name, subtitle: p[l].subtitle, description: p[l].description, storage: real ? SHARED.storage[l] : "", labelLine: real ? SHARED.labelLine[l] : "" });
    if (p.nutrition) await db.insert(s.nutritionFacts).values({ productId: row.id, verified: true, verifiedAt: new Date(), ...p.nutrition });
    if (p.image) await db.insert(s.productMedia).values({ productId: row.id, url: p.image, altEn: `SEHTAK ${p.en.name} protein pudding, 25 g protein`, altAr: `صحتك ${p.ar.name}، بودينغ بروتين 25 غ`, width: 1043, height: 1600, isCutout: true, sort: 0 });
    if (real) {
      await db.insert(s.productIngredients).values(ings.map((i) => ({ productId: row.id, ingredientId: i.id, approved: true, sort: i.sort })));
      await db.insert(s.productAllergens).values(algs.filter((a) => ALLERGENS.some((x) => x.code === a.code)).map((a) => { const x = ALLERGENS.find((y) => y.code === a.code)!; return { productId: row.id, allergenId: a.id, noteEn: x.noteEn, noteAr: x.noteAr }; }));
    }
    if (p.slug === "chocolate-malt") await db.insert(s.productMedia).values([
      { productId: row.id, url: "/media/car-thumb.jpg", altEn: "Chocolate Malt in hand, in the car", altAr: "شوكولاتة مالت باليد داخل السيارة", width: 1200, height: 1500, sort: 1 },
      { productId: row.id, kind: "texture", url: "/media/car-spoon.jpg", altEn: "Close-up of a spoonful of Chocolate Malt pudding", altAr: "لقطة قريبة لملعقة من بودينغ شوكولاتة مالت", width: 1200, height: 1500, sort: 2 },
      { productId: row.id, url: "/media/life-training.jpg", altEn: "Chocolate Malt beside a loaded barbell", altAr: "شوكولاتة مالت بجانب الأثقال", width: 850, height: 1275, sort: 3 },
    ]);
    if (p.slug === "banana-cream") await db.insert(s.productMedia).values([
      { productId: row.id, url: "/media/life-morning.jpg", altEn: "Banana Cream in morning light", altAr: "كريمة الموز بضوء الصباح", width: 850, height: 1275, sort: 1 },
      { productId: row.id, url: "/media/gal-palm.jpg", altEn: "Banana Cream in palm-leaf shadow", altAr: "كريمة الموز بظل سعف النخيل", width: 1020, height: 1020, sort: 2 },
    ]);
    if (p.slug === "choco-coco") await db.insert(s.productMedia).values([
      { productId: row.id, url: "/media/life-lectures.jpg", altEn: "Choco Coco on lecture-hall steps", altAr: "شوكو كوكو على مدرجات الجامعة", width: 850, height: 1275, sort: 1 },
      { productId: row.id, url: "/media/gal-block.jpg", altEn: "Choco Coco on a concrete block", altAr: "شوكو كوكو على كتلة خرسانية", width: 1020, height: 1020, sort: 2 },
    ]);
  }

  await db.insert(s.deliveryDistricts).values(DISTRICTS.map(([slug, nameEn, nameAr, side, isPriority], i) => ({ slug, nameEn, nameAr, side, isPriority, sort: i }))).onConflictDoNothing();
  const dists = await db.select().from(s.deliveryDistricts);
  if (RETAILERS.length && !(await db.$count(s.retailers))) await db.insert(s.retailers).values(RETAILERS.map(([nameEn, nameAr, areaEn, areaAr, d]) => ({ nameEn, nameAr, areaEn, areaAr, districtId: dists.find((x) => x.slug === d)?.id ?? null, notes: "From the launch brief. Confirm name, address, coordinates, hours and stock before publishing." })));
  await db.insert(s.subscriptionPlans).values([...PLANS]).onConflictDoNothing();
  if (!(await db.$count(s.boxSizes))) await db.insert(s.boxSizes).values([4, 6, 8, 12].map((cans, i) => ({ cans, sort: i })).concat([{ cans: 3, sort: 9, isCustom: true, maxCans: 24 } as never]));
  if (!(await db.$count(s.faqs))) await db.insert(s.faqs).values(FAQS.map(([category, questionEn, questionAr, answerEn, answerAr], i) => ({ category, questionEn, questionAr, answerEn, answerAr, sort: i })));
  await db.insert(s.pages).values(POLICIES.flatMap((p) => (["en", "ar"] as const).map((l) => ({ slug: p.slug, locale: l, title: p[l].title, body: p[l].body })))).onConflictDoNothing();
  if (!(await db.$count(s.galleryItems))) await db.insert(s.galleryItems).values(GALLERY.map(([image, altEn, altAr], i) => ({ image, altEn, altAr, sort: i, href: "https://www.instagram.com/sehtak.iq/" })));
  await db.execute(sql`analyze`);
}
