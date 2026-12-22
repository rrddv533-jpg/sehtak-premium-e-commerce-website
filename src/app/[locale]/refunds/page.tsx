import type { Metadata } from "next";
import { PolicyPage, policyMeta } from "@/components/site/policy";
import type { Locale } from "@/lib/money";

export async function generateMetadata({ params }: PageProps<"/[locale]/refunds">): Promise<Metadata> { return policyMeta("refunds", (await params).locale as Locale); }
export default async function Page({ params }: PageProps<"/[locale]/refunds">) { return <PolicyPage slug="refunds" locale={(await params).locale as Locale} />; }
