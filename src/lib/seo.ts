import type { Metadata } from "next";
import type { Locale } from "./money";

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");

export function pageMeta(l: Locale, path: string, title: string, description: string, opts: { image?: string; absolute?: boolean; index?: boolean } = {}): Metadata {
  const url = (x: Locale) => `/${x}${path}`;
  const images = [{ url: opts.image ?? "/share-image", width: 1200, height: 630 }];
  return {
    title: opts.absolute ? { absolute: title } : title, description,
    alternates: { canonical: url(l), languages: { en: url("en"), ar: url("ar"), "x-default": url("ar") } },
    openGraph: { type: "website", siteName: "SEHTAK | صحتك", title, description, url: url(l), locale: l === "ar" ? "ar_IQ" : "en_US", alternateLocale: l === "ar" ? "en_US" : "ar_IQ", images },
    twitter: { card: "summary_large_image", title, description, images: images.map((i) => i.url) },
    ...(opts.index === false ? { robots: { index: false, follow: false } } : {}),
  };
}
/** JSON-LD is escaped so product copy can never close the script tag. */
export const jsonLd = (data: object) => ({ __html: JSON.stringify(data).replace(/</g, "\\u003c") });
