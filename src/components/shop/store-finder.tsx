"use client";
import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { Store } from "@/lib/catalog";
import { formatInstant } from "@/lib/dates";
import { useI18n } from "../site/i18n";
import { StoreMap } from "../site/store-map";
import { track } from "../site/track";

const rad = (d: number) => (d * Math.PI) / 180;
const km = (a: [number, number], b: [number, number]) => { const h = Math.sin(rad(b[1] - a[1]) / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(rad(b[0] - a[0]) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(h)); };

export function StoreFinder({ stores }: { stores: Store[] }) {
  const { t, href, locale } = useI18n();
  const [q, setQ] = useState(""), [active, setActive] = useState<string | null>(null), [view, setView] = useState<"map" | "list">("map");
  const [me, setMe] = useState<[number, number] | null>(null), [geo, setGeo] = useState<"" | "busy" | "fail">("");
  const list = useMemo(() => {
    const k = q.trim().toLowerCase();
    return stores.filter((s) => !k || `${s.name} ${s.area} ${s.address}`.toLowerCase().includes(k)).map((s) => ({ ...s, d: me ? km(me, [s.lng, s.lat]) : null })).sort((a, b) => (a.d ?? 0) - (b.d ?? 0));
  }, [stores, q, me]);
  const select = (id: string) => { setActive(id); track("store_locator", { store: stores.find((s) => s.id === id)?.name.slice(0, 80) ?? "" }); document.getElementById(`s-${id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }); };
  const locate = () => { setGeo("busy"); if (!navigator.geolocation) return setGeo("fail"); navigator.geolocation.getCurrentPosition((g) => { const p: [number, number] = [g.coords.longitude, g.coords.latitude]; setMe(p); setGeo(""); const near = [...stores].sort((a, b) => km(p, [a.lng, a.lat]) - km(p, [b.lng, b.lat]))[0]; if (near) setActive(near.id); }, () => setGeo("fail"), { timeout: 10000 }); };

  if (!stores.length) return (
    <div data-tone="light" className="grid border-t-2 bg-paper lg:grid-cols-2">
      <div className="wrap self-center py-14"><p className="display d-md">{t("find.none")}</p><p className="lede mt-4 max-w-[28rem]">{t("find.noneBody")}</p><div className="mt-7 flex flex-wrap gap-3"><Link href={href("/shop")} className="btn btn-dark">{t("nav.shop")}</Link><Link href={href("/wholesale")} className="btn btn-line">{t("nav.wholesale")}</Link></div></div>
      <StoreMap stores={stores} active={null} onSelect={() => {}} className="h-[26rem] lg:h-[40rem]" />
    </div>
  );
  return (
    <div data-tone="light" className="bg-paper">
      <div className="wrap flex flex-wrap items-center gap-3 border-t-2 py-4">
        <label className="min-w-[13rem] flex-1 sm:max-w-[24rem]"><span className="sr-only">{t("find.search")}</span><input type="search" className="field" placeholder={t("find.search")} value={q} onChange={(e) => setQ(e.target.value)} data-testid="store-search" /></label>
        <button type="button" className="btn btn-line" disabled={geo === "busy"} onClick={locate}>{t("find.nearest")}</button>
        <div role="group" className="grid w-full grid-cols-2 rounded-tag border-2 lg:hidden">{(["map", "list"] as const).map((v) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`min-h-11 font-semibold ${view === v ? "bg-ink text-paper" : ""}`}>{t(`find.${v}`)}</button>)}</div>
        {geo === "fail" && <p role="status" className="font-semibold">{t("find.geoFail")}</p>}
      </div>
      <div className="grid border-t-2 lg:h-[min(48rem,86vh)] lg:grid-cols-[26rem_1fr] xl:grid-cols-[30rem_1fr]">
        <ul className={`overflow-y-auto lg:border-e-2 ${view === "map" ? "max-lg:order-2" : ""}`} data-testid="store-list">
          {list.length === 0 && <li className="p-6 text-lg font-semibold" role="status">{t("find.noMatch")}</li>}
          {list.map((s) => { const on = active === s.id; return (
            <li key={s.id} id={`s-${s.id}`} className={`border-b-2 transition-colors ${on ? "bg-white" : ""}`}>
              <button type="button" aria-expanded={on} onClick={() => select(s.id)} className="flex w-full items-start gap-4 px-(--gutter) py-5 text-start lg:px-6">
                {s.logo && <Image src={s.logo} alt="" width={48} height={48} className="size-12 rounded-tag border-2 object-contain" />}
                <span className="flex-1"><span className="block text-2xl leading-tight font-bold tracking-[-0.035em] rtl:tracking-normal">{s.name}</span><span className="soft">{s.area}{s.d != null && <>, <span className="num">{s.d.toFixed(1)}</span> {t("find.km")}</>}</span></span>
              </button>
              {on && (
                <div className="grid gap-4 px-(--gutter) pb-6 lg:px-6" style={{ animation: "fade .4s" }}>
                  {s.photo && <div className="relative aspect-video overflow-clip rounded-frame"><Image src={s.photo} alt={s.name} fill sizes="30rem" className="object-cover" /></div>}
                  {(s.address || s.hours) && <p>{s.address}{s.hours && <><br />{s.hours}</>}</p>}
                  {s.stock.length > 0 && <div><p className="mb-1 font-semibold">{t("find.flavours")}</p><ul>{s.stock.map((x) => <li key={x.slug} className="flex justify-between gap-4 border-b border-mist py-1.5"><Link className="link" href={href(`/shop/${x.slug}`)}>{x.name}</Link><span>{t(x.inStock ? "product.inStock" : "product.out")}</span></li>)}</ul>{s.stockUpdatedAt && <p className="soft mt-2 text-[0.95rem]">{t("find.updated")}: {formatInstant(s.stockUpdatedAt, locale)}</p>}</div>}
                  <div className="flex flex-wrap gap-2.5"><a className="btn btn-dark flex-1" target="_blank" rel="noopener" href={`https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lng}`}>{t("find.directions")}</a>{s.phone && <a className="btn btn-line flex-1" href={`tel:${s.phone}`}>{t("find.call")}</a>}</div>
                </div>
              )}
            </li>); })}
        </ul>
        <StoreMap stores={stores} active={active} onSelect={select} me={me} className={`h-[60svh] lg:h-auto ${view === "list" ? "max-lg:hidden" : ""}`} />
      </div>
    </div>
  );
}
