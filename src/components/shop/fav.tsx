"use client";
import { useEffect } from "react";
import { useFav } from "../site/fav-store";
import { useI18n } from "../site/i18n";

export function Fav({ id, name, className = "" }: { id: string; name: string; className?: string }) {
  const { t } = useI18n();
  const { ids, load, toggle } = useFav();
  useEffect(() => { load(); }, [load]);
  const on = ids.includes(id);
  return (
    <button type="button" aria-pressed={on} aria-label={`${t(on ? "product.unfavourite" : "product.favourite")}: ${name}`} onClick={() => toggle(id)} className={`grid size-12 place-items-center ${className}`}>
      <svg viewBox="0 0 24 24" className={`size-6 transition-transform duration-300 ease-out-soft ${on ? "scale-110" : ""}`} fill={on ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="miter" aria-hidden><path d="M12 20.5 3.6 12.300a5.300 5.300 0 0 1 0-7.600 5.500 5.500 0 0 1 7.700 0l.7.7.7-.7a5.500 5.500 0 0 1 7.700 0 5.300 5.300 0 0 1 0 7.600Z" /></svg>
    </button>
  );
}
