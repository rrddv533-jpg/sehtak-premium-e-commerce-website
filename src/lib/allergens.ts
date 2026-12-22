import type { Locale } from "./money";
type A = { name: string; note: string; mayContain: boolean };
/** "Contains milk (including whey), gluten (from oats). May contain nuts." */
export function allergenLine(list: A[], d: Record<"product.contains" | "product.mayContain", string>, l: Locale): string {
  const part = (may: boolean) => list.filter((a) => a.mayContain === may).map((a) => (l === "en" ? a.name.toLowerCase() : a.name) + (a.note ? ` (${a.note})` : "")).join(l === "ar" ? "، " : ", ");
  return [[d["product.contains"], part(false)], [d["product.mayContain"], part(true)]].filter((x) => x[1]).map((x) => x.join(" ")).join(". ") + ".";
}
