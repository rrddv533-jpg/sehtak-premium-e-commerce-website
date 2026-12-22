import type { Metadata } from "next";
import { FaqList } from "@/components/shop/faq-list";
import { I18nProvider } from "@/components/site/i18n";
import { PageHead } from "@/components/site/page-head";
import { getDict, pick } from "@/content";
import { getFaqs } from "@/lib/catalog";
import type { Locale } from "@/lib/money";
import { jsonLd, pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/faq">): Promise<Metadata> {
  const l = (await params).locale as Locale, d = await getDict(l);
  return pageMeta(l, "/faq", d["seo.faq.t"], d["seo.faq.d"]);
}
export default async function Faq({ params }: PageProps<"/[locale]/faq">) {
  const l = (await params).locale as Locale;
  const [d, faqs] = await Promise.all([getDict(l), getFaqs(l)]);
  const ld = { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })) };
  return (
    <I18nProvider dict={pick(d, ["faq"])}>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ld)} />
      <PageHead title={d["faq.title"]} />
      <FaqList items={faqs} />
    </I18nProvider>
  );
}
