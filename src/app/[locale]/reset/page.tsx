import type { Metadata } from "next";
import { Reset } from "@/components/account/auth-forms";
import { I18nProvider } from "@/components/site/i18n";
import { PageHead } from "@/components/site/page-head";
import { getDict, pick } from "@/content";
import type { Locale } from "@/lib/money";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };
export default async function Page({ params, searchParams }: PageProps<"/[locale]/reset">) {
  const d = await getDict((await params).locale as Locale), token = (await searchParams).token;
  return <I18nProvider dict={pick(d, ["acc"])}><PageHead title={d["acc.forgotTitle"]} size="d-lg" /><div data-tone="light" className="wrap min-h-[40vh] border-t-2 bg-paper py-10 pb-28 lg:py-14"><Reset token={typeof token === "string" ? token : ""} /></div></I18nProvider>;
}
