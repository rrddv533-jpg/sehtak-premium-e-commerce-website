import { notFound } from "next/navigation";
import { getDict, getPage } from "@/content";
import { formatInstant } from "@/lib/dates";
import type { Locale } from "@/lib/money";
import { pageMeta } from "@/lib/seo";
import { PageHead } from "./page-head";

export async function policyMeta(slug: string, l: Locale) {
  const p = await getPage(slug, l);
  return p ? pageMeta(l, `/${slug}`, p.title, p.body.replace(/[#*\n]+/g, " ").trim().slice(0, 155)) : {};
}
/** Policies are written in a tiny Markdown subset: "## heading", "- item" and paragraphs. Everything else is plain text, so no HTML can be injected. */
export async function PolicyPage({ slug, locale }: { slug: string; locale: Locale }) {
  const [d, p] = await Promise.all([getDict(locale), getPage(slug, locale)]);
  if (!p) notFound();
  const blocks = p.body.trim().split(/\n{2,}|\n(?=## )|(?<=^## .*)\n/m).map((b) => b.trim()).filter(Boolean);
  return (
    <>
      <PageHead title={p.title} size="d-lg" />
      <div data-tone="light" className="wrap border-t-2 bg-paper py-10 pb-28 lg:py-14">
        <div className="max-w-[44rem]">
          {p.needsReview && <p className="frame mb-8 bg-white p-4 font-semibold">{d["policy.review"]}</p>}
          {blocks.map((b, i) => b.startsWith("## ") ? <h2 key={i} className="mt-10 mb-3 text-2xl font-bold tracking-[-0.03em] first:mt-0 rtl:tracking-normal">{b.slice(3)}</h2> : b.startsWith("- ") ? <ul key={i} className="mb-4 list-disc ps-5 text-lg">{b.split("\n").map((x, k) => <li key={k}>{x.replace(/^- /, "")}</li>)}</ul> : <p key={i} className="mb-4 text-lg">{b}</p>)}
          <p className="soft mt-10">{d["policy.updated"]}: {formatInstant(p.updatedAt, locale)}</p>
        </div>
      </div>
    </>
  );
}
