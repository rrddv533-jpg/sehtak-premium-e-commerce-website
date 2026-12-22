"use client";
import Link from "next/link";
import { useState } from "react";
import type { Store } from "@/lib/catalog";
import { useI18n } from "../site/i18n";
import { StoreMap } from "../site/store-map";

export function StoresTeaser({ stores }: { stores: Store[] }) {
  const { t, href } = useI18n();
  const [on, set] = useState<string | null>(null);
  return (
    <div className="grid border-t-2 lg:grid-cols-[1fr_1.7fr]">
      <ul className="order-2 max-h-[34rem] overflow-y-auto border-ink max-lg:border-t-2 lg:order-none lg:border-e-2">
        {stores.map((s) => (
          <li key={s.id} className="border-b-2 last:border-b-0"><button type="button" aria-pressed={on === s.id} onClick={() => set(s.id)} className={`block w-full px-(--gutter) py-4 text-start transition-colors ${on === s.id ? "bg-ink text-paper" : "hover:bg-mist"}`}><span className="block text-xl font-bold tracking-[-0.03em] rtl:tracking-normal">{s.name}</span><span className="soft">{s.area}</span></button></li>
        ))}
        <li className="p-(--gutter)"><Link href={href("/find")} className="btn btn-dark w-full">{t("home.stores.cta")}</Link></li>
      </ul>
      <StoreMap stores={stores} active={on} onSelect={set} className="h-[26rem] lg:h-[34rem]" />
    </div>
  );
}
