export type Locale = "en" | "ar";
export const LOCALES: Locale[] = ["en", "ar"];
export const isLocale = (v: unknown): v is Locale => v === "en" || v === "ar";
export const dirOf = (l: Locale) => (l === "ar" ? "rtl" : "ltr");

export const formatNumber = (n: number, digits = 1) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(n);

/** 5,000 IQD / 5,000 د.ع — a no-break space keeps the unit attached. */
export function formatIQD(amount: number, locale: Locale): string {
  const n = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(amount);
  return locale === "ar" ? `${n}\u00a0د.ع` : `${n}\u00a0IQD`;
}

export const percentOf = (amount: number, pct: number) => Math.round((amount * pct) / 100);

/** Rounds to the nearest payable cash step (250 IQD by default). */
export const roundCash = (amount: number, step: number) => (step > 1 ? Math.round(amount / step) * step : Math.round(amount));
