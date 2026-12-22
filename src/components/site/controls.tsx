"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useI18n } from "./i18n";

export function Qty({ value, onChange, min = 1, max = 24, label, className = "" }: { value: number; onChange: (n: number) => void; min?: number; max?: number; label?: string; className?: string }) {
  const { t } = useI18n();
  return (
    <div className={`inline-grid grid-cols-[3rem_2.6rem_3rem] items-center rounded-tag border-2 border-current ${className}`} role="group" aria-label={label ?? t("product.qty")}>
      <button type="button" className="grid h-12 place-items-center text-xl disabled:opacity-35" aria-label={t("product.less")} disabled={value <= min} onClick={() => onChange(value - 1)}>−</button>
      <output className="num overflow-hidden text-center text-lg font-semibold"><span key={value} className="inline-block" style={{ animation: "rise .3s var(--ease-out-soft)" }}>{value}</span></output>
      <button type="button" className="grid h-12 place-items-center text-xl disabled:opacity-35" aria-label={t("product.more")} disabled={value >= max} onClick={() => onChange(value + 1)}>+</button>
    </div>
  );
}

/** Desktop buttons lean slightly toward the cursor. */
export function Magnetic({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return;
    const move = (e: PointerEvent) => { const r = el.getBoundingClientRect(); el.style.transform = `translate(${(e.clientX - r.left - r.width / 2) * 0.16}px, ${(e.clientY - r.top - r.height / 2) * 0.24}px)`; };
    const leave = () => { el.style.transform = ""; };
    el.addEventListener("pointermove", move); el.addEventListener("pointerleave", leave);
    return () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); };
  }, []);
  return <span ref={ref} className={`inline-block transition-transform duration-500 ease-out-soft ${className}`}>{children}</span>;
}

/** Native dialog: focus trapping, Escape and inert background come from the browser. */
export function Dialog({ open, onClose, label, children, className = "", side }: { open: boolean; onClose: () => void; label: string; children: ReactNode; className?: string; side?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  // Content mounts on first open and stays, so the closing animation is never empty.
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    const d = ref.current; if (!d) return;
    if (open && !d.open) { d.showModal(); document.documentElement.style.overflow = "hidden"; }
    if (!open && d.open) d.close();
    if (!open) document.documentElement.style.overflow = "";
    return () => { document.documentElement.style.overflow = ""; };
  }, [open]);
  return (
    <dialog ref={ref} aria-label={label} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className={`sheet ${side ? "sheet-side" : "sheet-center"} max-h-none max-w-none bg-paper p-0 text-ink ${className}`}>
      {mounted && children}
    </dialog>
  );
}
