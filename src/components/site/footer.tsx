import Link from "next/link";
import type { Dict, Key } from "@/content/dictionary";
import type { Locale } from "@/lib/money";
import { waLink } from "@/lib/phone";
import type { Settings } from "@/lib/settings";
import { ArabicMark, Wordmark } from "./logo";
import { Headline } from "./headline";

export function Footer({ locale, dict, brand }: { locale: Locale; dict: Dict; brand: Settings["brand"] }) {
  const cols: [Key, [string, string][]][] = [
    ["footer.shop", [[dict["nav.shop"]!, "/shop"], [dict["nav.box"]!, "/box"], [dict["nav.subscriptions"]!, "/subscriptions"], [dict["nav.nutrition"]!, "/nutrition"]]],
    ["footer.help", [[dict["nav.contact"]!, "/contact"], [dict["nav.faq"]!, "/faq"], [dict["nav.track"]!, "/track"], [dict["nav.delivery"]!, "/delivery"], [dict["nav.find"]!, "/find"]]],
    ["footer.company", [[dict["nav.story"]!, "/about"], [dict["nav.wholesale"]!, "/wholesale"], [dict["contact.instagram"]!, `https://www.instagram.com/${brand.instagram}/`], [dict["contact.whatsapp"]!, waLink(brand.whatsapp)]]],
    ["footer.legal", [[dict["footer.privacy"]!, "/privacy"], [dict["footer.terms"]!, "/terms"], [dict["footer.refunds"]!, "/refunds"]]],
  ];
  const other = locale === "ar" ? "en" : "ar";
  return (
    <footer data-tone="dark" className="no-print bg-ink p-3 text-paper lg:p-5">
      <div className="frame px-5 pt-10 pb-6 lg:px-10 lg:pt-14">
        <div className="grid gap-14 lg:grid-cols-[1fr_1.5fr]">
          <Headline as="p" text={dict["footer.line"]!} className="d-md max-w-[9ch] rtl:max-w-[12ch]" />
          <nav aria-label={dict["footer.help"]} className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4">
            {cols.map(([k, links]) => (
              <div key={k}><h2 className="soft mb-3">{dict[k]}</h2>
                <ul>{links.map(([l, p]) => <li key={p}>{p.startsWith("/") ? <Link className="link block py-1.5 no-underline hover:underline" href={`/${locale}${p}`}>{l}</Link> : <a className="link block py-1.5 no-underline hover:underline" href={p} target="_blank" rel="noopener">{l}</a>}</li>)}</ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="mt-16 grid items-end gap-x-[3.4vw] gap-y-8 lg:mt-24 lg:grid-cols-[1.52fr_1fr]" dir="ltr">
          <Wordmark className="w-full" /><ArabicMark className="w-[66%] justify-self-end lg:w-full" />
        </div>
        <div className="mt-10 flex flex-wrap items-center gap-x-10 gap-y-2 border-t-2 pt-5 pe-16">
          <p>{dict["footer.rights"]} {dict["footer.city"]}</p>
          <a href={`/${other}`} hrefLang={other} lang={other} className="link py-2">{dict["nav.switchLang"]}</a>
        </div>
      </div>
    </footer>
  );
}
