"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { DICT } from "@/content/errors";
export default function Failed({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const l = usePathname().startsWith("/ar") ? "ar" : "en", d = DICT[l];
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div data-tone="dark" className="wrap flex min-h-dvh flex-col justify-end bg-ink pt-[calc(var(--head)+3rem)] pb-14 text-paper">
      <h1 className="display d-xl">{d.title}</h1><p className="lede mt-6">{d.body}</p>
      <div className="mt-8 flex flex-wrap gap-3"><button type="button" className="btn btn-light" onClick={reset}>{d.retry}</button><a className="btn btn-line" href={`/${l}`}>{d.home}</a></div>
      {error.digest && <p className="soft mt-6 text-[0.95rem]"><span className="ltr-iso">{error.digest}</span></p>}
    </div>
  );
}
