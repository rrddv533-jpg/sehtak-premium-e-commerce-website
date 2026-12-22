import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/catalog";
import { siteUrl } from "@/lib/seo";

export const revalidate = 3600;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const u = siteUrl(), products = await getCatalog("en");
  const paths: [string, number][] = [["", 1], ["/shop", 0.9], ...products.map((p): [string, number] => [`/shop/${p.slug}`, 0.9]), ["/box", 0.8], ["/subscriptions", 0.8], ["/nutrition", 0.7], ["/find", 0.7], ["/delivery", 0.7], ["/wholesale", 0.7], ["/about", 0.5], ["/faq", 0.5], ["/contact", 0.5], ["/track", 0.3], ["/privacy", 0.2], ["/terms", 0.2], ["/refunds", 0.2]];
  return paths.flatMap(([p, priority]) => (["ar", "en"] as const).map((l) => ({ url: `${u}/${l}${p}`, priority, changeFrequency: "weekly" as const, alternates: { languages: { en: `${u}/en${p}`, ar: `${u}/ar${p}` } } })));
}
