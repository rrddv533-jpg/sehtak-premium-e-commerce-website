import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

export const revalidate = 3600;
export default async function robots(): Promise<MetadataRoute.Robots> {
  if ((await getSettings()).meta.demo) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/*/account", "/*/order/", "/*/checkout", "/*/cart", "/*/reset"] }, sitemap: `${siteUrl()}/sitemap.xml` };
}
