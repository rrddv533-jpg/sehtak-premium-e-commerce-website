"use client";
import Link from "next/link";
import { useI18n } from "./i18n";

type Copy = { title: string; body: string; shop: string; home: string };
/** The empty shelf: used when a page does not exist. */
export function Shelf({ en, ar }: { en: Copy; ar: Copy }) {
  const { locale, href } = useI18n(), c = locale === "ar" ? ar : en;
  return (
    <div data-tone="dark" className="wrap flex min-h-dvh flex-col justify-between bg-ink pt-[calc(var(--head)+3rem)] pb-10 text-paper">
      <h1 className="display d-xl">{c.title}</h1>
      <div aria-hidden className="mt-16 flex items-end gap-[4vw] border-b-4 border-paper px-[3vw]">{[0, 1, 2, 3, 4].map((i) => <i key={i} className={`h-[26vh] w-[11vw] max-w-40 rounded-t-frame border-2 border-b-0 border-paper/40 ${i === 2 ? "border-dashed" : "bg-graphite"}`} />)}</div>
      <div className="mt-8 flex flex-wrap items-center gap-3"><p className="lede me-auto">{c.body}</p><Link href={href("/shop")} className="btn btn-light">{c.shop}</Link><Link href={href("/")} className="btn btn-line">{c.home}</Link></div>
    </div>
  );
}
