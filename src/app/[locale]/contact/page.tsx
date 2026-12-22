import type { Metadata } from "next";
import { ContactForm } from "@/components/shop/forms";
import { I18nProvider } from "@/components/site/i18n";
import { PageHead } from "@/components/site/page-head";
import { getDict, pick } from "@/content";
import type { Locale } from "@/lib/money";
import { intlPhone, waLink } from "@/lib/phone";
import { pageMeta } from "@/lib/seo";
import { getSettings } from "@/lib/settings";

export async function generateMetadata({ params }: PageProps<"/[locale]/contact">): Promise<Metadata> {
  const l = (await params).locale as Locale, d = await getDict(l);
  return pageMeta(l, "/contact", d["seo.contact.t"], d["seo.contact.d"]);
}
export default async function Contact({ params }: PageProps<"/[locale]/contact">) {
  const l = (await params).locale as Locale;
  const [d, s] = await Promise.all([getDict(l), getSettings()]), b = s.brand;
  const rows = [
    [d["contact.whatsapp"], intlPhone(b.whatsapp), waLink(b.whatsapp)], [d["contact.phone"], intlPhone(b.phone), `tel:${b.phone}`], [d["contact.instagram"], `@${b.instagram}`, `https://www.instagram.com/${b.instagram}/`],
    ...(b.email ? [[d["contact.email"], b.email, `mailto:${b.email}`]] : []), [d["contact.address"], l === "ar" ? b.addressAr : b.addressEn, ""],
  ];
  return (
    <I18nProvider dict={pick(d, ["contact", "checkout.phone", "checkout.err.phone", "checkout.fail", "track.none"])}>
      <PageHead title={d["contact.title"]} tone="dark" className="!pb-0" />
      <div data-tone="dark" className="wrap bg-ink pt-10 pb-16 text-paper lg:pb-24">
        <dl className="border-t-2">{rows.map(([k, v, h]) => <div key={k} className="grid gap-1 border-b-2 py-5 md:grid-cols-[14rem_1fr] md:items-baseline"><dt className="soft">{k}</dt><dd className="text-[clamp(1.4rem,3.4vw,2.8rem)] leading-tight font-extrabold tracking-[-0.04em] rtl:tracking-normal">{h ? <a href={h} target={h.startsWith("http") ? "_blank" : undefined} rel="noopener" className="link decoration-2"><bdi dir="ltr">{v}</bdi></a> : v}</dd></div>)}</dl>
      </div>
      <section data-tone="light" className="sect wrap grid gap-10 bg-paper lg:grid-cols-[1fr_1.6fr] lg:gap-20"><h2 className="display d-md">{d["contact.form"]}</h2><ContactForm /></section>
    </I18nProvider>
  );
}
