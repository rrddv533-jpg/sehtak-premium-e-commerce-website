import type { Metadata } from "next";
import { PolicyPage, policyMeta } from "@/components/site/policy";
import type { Locale } from "@/lib/money";

export async function generateMetadata({ params }: PageProps<"/[locale]/privacy">): Promise<Metadata> { return policyMeta("privacy", (await params).locale as Locale); }
export default async function Page({ params }: PageProps<"/[locale]/privacy">) { return <PolicyPage slug="privacy" locale={(await params).locale as Locale} />; }
