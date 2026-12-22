import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ViewTransition } from "react";
import "../globals.css";
import { arabic, arabicDisplay, latin } from "../fonts";
import { CartDrawer } from "@/components/site/cart-view";
import { Tracking } from "@/components/site/consent";
import { Footer } from "@/components/site/footer";
import { Header } from "@/components/site/header";
import { I18nProvider } from "@/components/site/i18n";
import { ArabicMark, Wordmark } from "@/components/site/logo";
import { ScrollFx } from "@/components/site/scroll-fx";
import { ShopDataProvider } from "@/components/site/shop-data";
import { getDict, pick } from "@/content";
import { getBanner, getDistricts } from "@/lib/catalog";
import { dirOf, isLocale } from "@/lib/money";
import { waLink } from "@/lib/phone";
import { jsonLd, siteUrl } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

export const viewport: Viewport = { themeColor: "#080808", width: "device-width", initialScale: 1, viewportFit: "cover" };
// Pages render on first request and are then cached; dashboard edits purge them by tag.
export const revalidate = 300;
export const dynamicParams = true;
export const generateStaticParams = () => [];

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  const s = await getSettings();
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: "SEHTAK | صحتك", template: locale === "ar" ? "%s | صحتك" : "%s | SEHTAK" },
    ...(s.tracking.googleSiteVerification ? { verification: { google: s.tracking.googleSiteVerification } } : {}),
    ...(s.meta.demo ? { robots: { index: false, follow: false } } : {}),
  };
}

const BOOT = `(function(d,s){d.classList.add('js');try{if(!s.getItem('stk-intro')&&!matchMedia('(prefers-reduced-motion: reduce)').matches&&/^\\/(en|ar)\\/?$/.test(location.pathname)){s.setItem('stk-intro','1');d.classList.add('show-intro');setTimeout(function(){d.classList.remove('show-intro')},1900)}}catch(e){}})(document.documentElement,sessionStorage)`;

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const [dict, s, districts, banner] = await Promise.all([getDict(locale), getSettings(), getDistricts(locale), getBanner(locale)]);
  const org = {
    "@context": "https://schema.org", "@type": "Organization", name: "SEHTAK", alternateName: "صحتك", url: siteUrl(), logo: `${siteUrl()}/brand/sehtak-lockup.svg`,
    telephone: s.brand.phone, address: { "@type": "PostalAddress", streetAddress: "Airport Street", addressLocality: "Baghdad", addressCountry: "IQ" }, sameAs: [`https://www.instagram.com/${s.brand.instagram}/`],
  };
  return (
    <html lang={locale} dir={dirOf(locale)} className={`${latin.variable} ${arabic.variable} ${arabicDisplay.variable}`} suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: BOOT }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(org)} />
        <div className="intro" aria-hidden>
          <div className="relative grid h-44 w-[min(78vw,27rem)] grid-cols-2 items-center gap-10 px-8" dir="ltr">
            <svg className="absolute inset-0 size-full overflow-visible" fill="none" stroke="currentColor" strokeWidth="2"><rect width="100%" height="100%" rx="8" pathLength={1} /></svg>
            <Wordmark className="w1 w-full" /><ArabicMark className="w2 w-full" />
          </div>
        </div>
        <I18nProvider locale={locale} demo={s.meta.demo} dict={pick(dict, ["common", "nav", "cart", "product", "facts", "consent"])}>
          <ShopDataProvider districts={districts} brand={s.brand} maxQty={s.commerce.maxQtyPerLine}>
            <a href="#main" className="sr-only z-60 bg-paper px-5 py-3 font-semibold text-ink focus:not-sr-only focus:fixed focus:start-3 focus:top-3">{dict["common.skip"]}</a>
            {s.meta.demo && <p className="topbar no-print bg-paper px-4 py-2 text-center text-[0.9rem] leading-snug font-semibold text-ink" data-testid="demo-label">{dict["common.demo"]}</p>}
            {banner && <p className="topbar no-print border-b-2 border-ink bg-white px-4 py-2 text-center text-[0.95rem] font-semibold">{banner.href ? <a className="link" href={banner.href.startsWith("/") ? `/${locale}${banner.href}` : banner.href}>{banner.text}</a> : banner.text}</p>}
            <Header />
            <ViewTransition default="none" enter="page" exit="page">
              <main id="main" className="-mt-(--head) min-h-dvh">{children}</main>
            </ViewTransition>
            <Footer locale={locale} dict={dict} brand={s.brand} />
            <CartDrawer />
            <a href={waLink(s.brand.whatsapp)} target="_blank" rel="noopener" aria-label={dict["contact.whatsapp"]} className="wa-float no-print fixed end-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-30 grid size-14 place-items-center rounded-full border-2 border-paper bg-ink text-paper lg:end-6 lg:bottom-6">
              <svg viewBox="0 0 24 24" className="size-7" fill="currentColor" aria-hidden><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.6 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.200Zm4.500-6.100c-.2-.1-1.500-.7-1.700-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.200-.5.100a6.700 6.700 0 0 1-3.300-2.900c-.3-.4.2-.4.700-1.300.1-.2 0-.3 0-.4l-.8-1.800c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.4.100-.7.300-.7.800-.9 1.500-.9 2.300.1 1 .5 1.900 1.100 2.700 1.200 1.700 2.700 3 4.500 3.700 1.700.7 2.300.6 3 .5.700-.1 1.500-.6 1.700-1.200.2-.6.2-1.100.1-1.200l-.7-.3Z" /></svg>
            </a>
            <Tracking ga4Id={s.tracking.ga4Id} metaPixelId={s.tracking.metaPixelId} />
            <ScrollFx />
          </ShopDataProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
