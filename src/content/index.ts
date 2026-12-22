import { eq } from "drizzle-orm";
import { cached } from "@/lib/cache";
import { contentTranslations, db, pages } from "@/db";
import type { Locale } from "@/lib/money";
import { DICTIONARY, type Dict, type Key } from "./dictionary";

export const defaultDict = (l: Locale): Record<Key, string> =>
  Object.fromEntries(Object.entries(DICTIONARY).map(([k, v]) => [k, v[l === "ar" ? 1 : 0]])) as Record<Key, string>;

const overrides = cached(async (l: Locale) => db.select({ key: contentTranslations.key, value: contentTranslations.value }).from(contentTranslations).where(eq(contentTranslations.locale, l)), ["content"], { tags: ["content"], revalidate: 3600 });

export async function getDict(l: Locale): Promise<Record<Key, string>> {
  const d = defaultDict(l);
  for (const o of await overrides(l)) if (o.key in d) d[o.key as Key] = o.value;
  return d;
}
export const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
export type T = (k: Key, v?: Record<string, string | number>) => string;
export async function getT(l: Locale): Promise<T> {
  const d = await getDict(l);
  return (k, v) => (v ? fill(d[k], v) : d[k]);
}
/** Only the strings a client component needs are sent to the browser. */
export const pick = (d: Record<Key, string>, prefixes: string[]): Dict =>
  Object.fromEntries(Object.entries(d).filter(([k]) => prefixes.some((p) => k.startsWith(p + ".") || k === p)));

export const getPage = cached(async (slug: string, l: Locale) => (await db.select().from(pages).where(eq(pages.slug, slug))).find((p) => p.locale === l) ?? null, ["pages"], { tags: ["content"], revalidate: 3600 });
