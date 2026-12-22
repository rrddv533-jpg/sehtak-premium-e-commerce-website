"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import type { Key } from "@/content/dictionary";
import { cartCount, refreshQuote, useCart } from "./cart-store";
import { Dialog } from "./controls";
import { useI18n } from "./i18n";
import { Lockup } from "./logo";
import { useShopData } from "./shop-data";

const MAIN: [Key, string][] = [["nav.shop", "/shop"], ["nav.subscriptions", "/subscriptions"], ["nav.nutrition", "/nutrition"], ["nav.find", "/find"], ["nav.story", "/about"]];
const MORE: [Key, string][] = [["nav.box", "/box"], ["nav.delivery", "/delivery"], ["nav.wholesale", "/wholesale"], ["nav.faq", "/faq"], ["nav.contact", "/contact"], ["nav.track", "/track"]];

export function Header() {
  const { t, href, locale } = useI18n();
  const { brand } = useShopData();
  const path = usePathname();
  const count = useCart(cartCount), ready = useCart((s) => s.ready), setOpen = useCart((s) => s.setOpen), cartOpen = useCart((s) => s.open);
  const [menu, setMenu] = useState(false);
  const [bar, setBar] = useState({ tone: "dark", solid: false, hidden: false });

  useEffect(() => { useCart.persist.rehydrate(); }, []);
  const { items, boxes, code, districtId } = useCart();
  useEffect(() => { if (ready) refreshQuote(locale); }, [ready, items, boxes, code, districtId, locale]);
  useEffect(() => { setMenu(false); setOpen(false); }, [path, setOpen]);

  // The bar takes its colour from whichever section is underneath it.
  useEffect(() => {
    let last = scrollY, raf = 0;
    const read = () => {
      raf = 0;
      const y = scrollY, probe = 38;
      const under = [...document.querySelectorAll<HTMLElement>("[data-tone]")].findLast((e) => { const r = e.getBoundingClientRect(); return r.top <= probe && r.bottom > probe; });
      setBar((b) => {
        const n = { tone: under?.dataset.tone ?? "light", solid: y > 60, hidden: y > 500 && y > last + 4 ? true : y < last - 4 || y < 500 ? false : b.hidden };
        return n.tone === b.tone && n.solid === b.solid && n.hidden === b.hidden ? b : n;
      });
      last = y;
      document.documentElement.toggleAttribute("data-scrolled", y > 420);
    };
    const on = () => { raf ||= requestAnimationFrame(read); };
    read(); const late = setTimeout(read, 350);
    addEventListener("scroll", on, { passive: true }); addEventListener("resize", on);
    return () => { removeEventListener("scroll", on); removeEventListener("resize", on); clearTimeout(late); cancelAnimationFrame(raf); };
  }, [path]);

  const other = locale === "ar" ? "en" : "ar";
  const swap = `/${other}${path.replace(/^\/(en|ar)/, "")}`;
  const lang = (cls = "") => (
    <a href={swap} hrefLang={other} lang={other} className={cls} onClick={(e) => { document.cookie = `stk_lang=${other};path=/;max-age=31536000;samesite=lax`; e.currentTarget.href = swap + location.search; }}>{t("nav.switchLang")}</a>
  );
  const dark = bar.tone === "dark";
  const active = (p: string) => path === href(p) || path.startsWith(href(p) + "/");

  return (
    <>
      <header data-tone-now={bar.tone} className={`no-print sticky top-0 z-40 h-(--head) transition-[transform,background-color,color] duration-500 ease-out-soft ${bar.hidden && !menu && !cartOpen ? "-translate-y-full" : ""} ${dark ? "text-paper" : "text-ink"} ${bar.solid ? (dark ? "bg-ink/94" : "bg-paper/94") : "bg-transparent"}`}>
        <div className="wrap grid h-full grid-cols-[1fr_auto] items-center gap-6 lg:grid-cols-[1fr_auto_1fr]">
          <Link href={href("/")} aria-label={`SEHTAK ${t("common.home")}`} className="justify-self-start py-3">
            <Lockup className="h-[22px] w-auto lg:h-[26px]" latin={brand.logoLatin} arabic={brand.logoArabic} />
          </Link>
          <nav aria-label={t("nav.main")} className="hidden lg:block">
            <ul className="flex gap-7 xl:gap-9">
              {MAIN.map(([k, p]) => (
                <li key={p}><Link href={href(p)} aria-current={active(p) ? "page" : undefined} className="group relative block py-3 text-[0.95rem] font-semibold tracking-[-0.02em] rtl:tracking-normal">
                  {t(k)}<i className={`absolute inset-x-0 bottom-2 h-[2px] origin-left bg-current transition-transform duration-400 ease-out-soft rtl:origin-right ${active(p) ? "" : "scale-x-0 group-hover:scale-x-100"}`} />
                </Link></li>
              ))}
            </ul>
          </nav>
          <div className="flex items-center gap-5 justify-self-end text-[0.95rem] font-semibold tracking-[-0.02em] lg:gap-7 rtl:tracking-normal">
            {lang("hidden py-3 lg:block")}
            <Link href={href("/account")} className="hidden py-3 lg:block">{t("nav.account")}</Link>
            <button type="button" className="py-3" aria-haspopup="dialog" onClick={() => setOpen(true)}>
              {t("nav.cart")} <span className="num ltr-iso" data-testid="cart-count">({ready ? count : 0})</span>
            </button>
            <button type="button" className="-me-2 grid size-12 place-items-center lg:hidden" aria-label={t("nav.menu")} aria-haspopup="dialog" onClick={() => setMenu(true)}>
              <span className="grid gap-[7px]"><i className="block h-[2px] w-7 bg-current" /><i className="block h-[2px] w-7 bg-current" /></span>
            </button>
          </div>
        </div>
      </header>

      <Dialog open={menu} onClose={() => setMenu(false)} label={t("nav.menu")} side className="!w-screen bg-ink! text-paper!">
        <div className="flex min-h-full flex-col p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="frame flex flex-1 flex-col px-5 pt-3 pb-6">
            <div className="flex items-center justify-between">
              <Lockup className="h-[22px] w-auto" latin={brand.logoLatin} arabic={brand.logoArabic} />
              <button type="button" className="py-3 font-semibold" onClick={() => setMenu(false)}>{t("common.close")}</button>
            </div>
            <nav aria-label={t("nav.main")} className="mt-8 flex-1">
              <ul>{MAIN.map(([k, p], i) => (
                <li key={p} className="overflow-clip"><Link href={href(p)} onClick={() => setMenu(false)} className="display block py-1.5 text-[clamp(1.75rem,10.6vw,4rem)] rtl:text-[clamp(2rem,9.5vw,3.2rem)]" style={{ animation: menu ? `rise .7s var(--ease-out-soft) ${i * 60}ms backwards` : undefined }}>{t(k)}</Link></li>
              ))}</ul>
              <ul className="mt-9 grid grid-cols-2 gap-x-6">{MORE.map(([k, p]) => <li key={p}><Link href={href(p)} onClick={() => setMenu(false)} className="block py-2.5 text-lg">{t(k)}</Link></li>)}</ul>
            </nav>
            <div className="mt-8 flex items-center justify-between border-t-2 pt-4 text-lg font-semibold">
              <Link href={href("/account")} onClick={() => setMenu(false)} className="py-2">{t("nav.account")}</Link>
              {lang("py-2")}
            </div>
          </div>
        </div>
      </Dialog>
    </>
  );
}
