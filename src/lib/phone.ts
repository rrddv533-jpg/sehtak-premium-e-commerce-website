const EASTERN = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN = "۰۱۲۳۴۵۶۷۸۹";

export const toLatinDigits = (s: string) =>
  s.replace(/[٠-٩]/g, (d) => String(EASTERN.indexOf(d))).replace(/[۰-۹]/g, (d) => String(PERSIAN.indexOf(d)));

/** Accepts 07XXXXXXXXX, +9647XXXXXXXXX, 009647…, 9647… in Latin or Arabic digits. Returns E.164 or null. */
export function normalizeIraqiPhone(input: string): string | null {
  let d = toLatinDigits(input).replace(/[\s().\-\u200e\u200f\u202a-\u202e]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  if (d.startsWith("00")) d = d.slice(2);
  if (d.startsWith("964")) d = d.slice(3);
  if (d.startsWith("0")) d = d.slice(1);
  return /^7\d{9}$/.test(d) ? `+964${d}` : null;
}

export const localPhone = (e164: string) => {
  const m = /^\+964(\d{3})(\d{3})(\d{4})$/.exec(e164);
  return m ? `0${m[1]} ${m[2]} ${m[3]}` : e164;
};
export const intlPhone = (e164: string) => {
  const m = /^\+964(\d{3})(\d{3})(\d{4})$/.exec(e164);
  return m ? `+964 ${m[1]} ${m[2]} ${m[3]}` : e164;
};
export const waLink = (e164: string, text?: string) =>
  `https://wa.me/${e164.replace(/\D/g, "")}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
