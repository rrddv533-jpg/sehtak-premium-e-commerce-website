import type { Metadata } from "next";
import { PolicyPage, policyMeta } from "@/components/site/policy";
import type { Locale } from "@/lib/money";

export async function generateMetadata({ params }: PageProps<"/[locale]/terms">): Promise<Metadata> { return policyMeta("terms", (await params).locale as Locale); }
export default async function Page({ params }: PageProps<"/[locale]/terms">) { return <PolicyPage slug="terms" locale={(await params).locale as Locale} />; }
