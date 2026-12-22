"use client";
import type { InputHTMLAttributes, ReactNode } from "react";
import { useI18n } from "./i18n";

type P = Omit<InputHTMLAttributes<HTMLInputElement>, "id"> & { name: string; label: string; hint?: string; error?: string; optional?: boolean; area?: boolean };
/** Label above, hint below, error tied to the input for screen readers. */
export function Field({ name, label, hint, error, optional, area, className = "", ...rest }: P) {
  const { t } = useI18n();
  const d = [hint && `${name}-h`, error && `${name}-e`].filter(Boolean).join(" ") || undefined;
  const props = { id: `f-${name}`, name, "aria-invalid": !!error, "aria-describedby": d, required: !optional, className: `field ${area ? "min-h-28" : ""} ${rest.dir === "ltr" ? "rtl:text-end" : ""}`, ...rest };
  return (
    <div className={className}>
      <label htmlFor={`f-${name}`} className="mb-1.5 block font-semibold">{label}{optional && <span className="soft font-normal"> ({t("common.optional")})</span>}</label>
      {area ? <textarea {...(props as object)} rows={4} /> : <input {...props} />}
      {hint && <p id={`${name}-h`} className="soft mt-1.5 text-[0.95rem]">{hint}</p>}
      {error && <p id={`${name}-e`} className="mt-1.5 text-[0.95rem] font-semibold text-alert">{error}</p>}
    </div>
  );
}
export const Trap = () => <div className="absolute -start-[200vw]" aria-hidden><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>;
export function Box({ children, on, className = "" }: { children: ReactNode; on?: boolean; className?: string }) {
  return <span className={`grid min-h-12 cursor-pointer content-center rounded-tag border-2 px-3 py-1.5 text-center transition-colors ${on ? "border-ink bg-ink text-paper" : "border-silver bg-white hover:border-ink"} ${className}`}>{children}</span>;
}
