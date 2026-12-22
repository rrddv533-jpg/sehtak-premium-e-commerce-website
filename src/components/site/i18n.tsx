"use client";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { Dict, Key } from "@/content/dictionary";
import { formatIQD, type Locale } from "@/lib/money";

type Ctx = { locale: Locale; dict: Dict; demo: boolean };
const I18n = createContext<Ctx>({ locale: "en", dict: {}, demo: false });

/** Nested providers add to the strings already available, so each page ships only its own copy. */
export function I18nProvider({ locale, dict, demo, children }: { locale?: Locale; dict: Dict; demo?: boolean; children: ReactNode }) {
  const parent = useContext(I18n);
  const value = useMemo(() => ({ locale: locale ?? parent.locale, demo: demo ?? parent.demo, dict: { ...parent.dict, ...dict } }), [locale, parent, dict, demo]);
  return <I18n.Provider value={value}>{children}</I18n.Provider>;
}
export function useI18n() {
  const { locale, dict, demo } = useContext(I18n);
  return useMemo(() => ({
    locale, demo, ar: locale === "ar",
    t: (k: Key, v?: Record<string, string | number>) => (dict[k] ?? k).replace(/\{(\w+)\}/g, (m, x) => (v && x in v ? String(v[x]) : m)),
    iqd: (n: number) => formatIQD(n, locale),
    href: (p: string) => `/${locale}${p === "/" ? "" : p}`,
  }), [locale, dict, demo]);
}
