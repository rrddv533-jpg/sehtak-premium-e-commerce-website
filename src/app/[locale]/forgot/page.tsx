import type { Metadata } from "next";
import { mailConfigured } from "@/lib/notify";
import { waLink } from "@/lib/phone";
import { getSettings } from "@/lib/settings";
import { Forgot } from "@/components/account/auth-forms";
import { I18nProvider } from "@/components/site/i18n";
import { PageHead } from "@/components/site/page-head";
import { getDict, pick } from "@/content";
import type { Locale } from "@/lib/money";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };
export default async function Page({ params }: PageProps<"/[locale]/forgot">) {
  const l = (await params).locale as Locale, [d, s] = await Promise.all([getDict(l), getSettings()]);
  return <I18nProvider dict={pick(d, ["acc"])}><PageHead title={d["acc.forgotTitle"]} size="d-lg" /><div data-tone="light" className="wrap min-h-[40vh] border-t-2 bg-paper py-10 pb-28 lg:py-14">{mailConfigured() ? <Forgot /> : <div className="max-w-[34rem]"><p className="lede">{d["acc.forgotOff"]}</p><a href={waLink(s.brand.whatsapp, d["acc.forgotOffTopic"])} target="_blank" rel="noopener" className="btn btn-dark mt-6">{d["contact.whatsapp"]}</a></div>}</div></I18nProvider>;
}
