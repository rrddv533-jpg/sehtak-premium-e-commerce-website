import type { Metadata } from "next";
import { WAYS_LIST } from "@/components/shop/ways";
import { WholesaleForm } from "@/components/shop/forms";
import { I18nProvider } from "@/components/site/i18n";
import { PageHead } from "@/components/site/page-head";
import { Pack } from "@/components/site/pack";
import { getDict, pick } from "@/content";
import { getCatalog } from "@/lib/catalog";
import type { Locale } from "@/lib/money";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: PageProps<"/[locale]/wholesale">): Promise<Metadata> {
  const l = (await params).locale as Locale, d = await getDict(l);
  return pageMeta(l, "/wholesale", d["seo.ws.t"], d["seo.ws.d"]);
}
export default async function Wholesale({ params }: PageProps<"/[locale]/wholesale">) {
  const l = (await params).locale as Locale;
  const [d, all] = await Promise.all([getDict(l), getCatalog(l)]);
  const packs = all.filter((p) => p.hero);
  return (
    <I18nProvider dict={pick(d, ["ws", "checkout.err.phone", "checkout.fail", "track.none"])}>
      <PageHead title={d["ws.title"]} body={d["ws.body"]} tone="dark"><a href="#apply" className="btn btn-light mt-6">{d["home.wholesale.cta"]}</a></PageHead>
      {packs.length > 0 && <div data-tone="dark" className="overflow-clip bg-ink pb-14"><ul aria-hidden className="flex justify-center gap-[2.4vw]">{Array.from({ length: 11 }, (_, i) => packs[i % packs.length]).map((p, i) => <li key={i} className="w-[13vw] min-w-[5.5rem] shrink-0"><Pack media={p.hero} sizes="13vw" decorative /></li>)}</ul></div>}
      <section data-tone="light" className="sect wrap bg-paper"><h2 className="display d-md mb-8">{d["ws.ways"]}</h2><ul className="grid border-t-2 md:grid-cols-2 md:gap-x-14">{WAYS_LIST.map((w) => <li key={w} className="border-b-2 py-5 text-[clamp(1.4rem,2.6vw,2.2rem)] leading-tight font-bold tracking-[-0.035em] rtl:tracking-normal">{d[`ws.${w}`]}</li>)}</ul></section>
      <section id="apply" data-tone="light" className="wrap grid gap-10 bg-mist py-[clamp(4rem,9vw,8rem)] lg:grid-cols-[1fr_1.7fr] lg:gap-20"><h2 className="display d-md">{d["ws.form"]}</h2><WholesaleForm /></section>
    </I18nProvider>
  );
}
