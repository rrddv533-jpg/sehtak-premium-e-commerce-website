"use client";
import { useEffect, useState } from "react";
import { subscribeStockAlert } from "@/app/actions/public";
import type { Product } from "@/lib/catalog";
import { useCart } from "./cart-store";
import { useI18n } from "./i18n";
import { useShopData } from "./shop-data";
import { track } from "./track";

export function useAdd() {
  const add = useCart((s) => s.add);
  return (p: Pick<Product, "variantId" | "slug" | "price">, qty = 1) => { add(p.variantId, qty); track("add_to_cart", { item: p.slug, qty, value: (p.price ?? 0) * qty, currency: "IQD" }); };
}

export function AddButton({ product, qty = 1, className = "", children }: { product: Product; qty?: number; className?: string; children?: React.ReactNode }) {
  const { t } = useI18n();
  const add = useAdd();
  const [done, set] = useState(false);
  useEffect(() => { if (done) { const x = setTimeout(() => set(false), 1600); return () => clearTimeout(x); } }, [done]);
  const label = product.launchAt ? t("product.soon") : product.price == null ? t("product.notOnSale") : product.available < 1 ? t("product.out") : done ? t("product.added") : (children ?? t("product.add"));
  return <button type="button" className={`btn ${className}`} disabled={!product.purchasable} onClick={() => { add(product, qty); set(true); }} data-testid={`add-${product.slug}`}><span key={String(done)} style={{ animation: "fade .3s" }}>{label}</span></button>;
}

export function Price({ product, className = "" }: { product: Product; className?: string }) {
  const { t, iqd } = useI18n();
  if (product.price == null) return <span className={className}>{t("common.tba")}</span>;
  return <span className={`num ${className}`}>{product.listPrice != null && <s className="soft me-2 font-normal">{iqd(product.listPrice)}</s>}{iqd(product.price)}</span>;
}

export function StockLine({ product }: { product: Product }) {
  const { t } = useI18n();
  return <>{product.launchAt ? t("product.soon") : product.price == null ? t("product.notOnSale") : product.available < 1 ? t("product.out") : product.lowStock ? t("product.low") : t("product.inStock")}</>;
}

export function StockAlert({ productId }: { productId: string }) {
  const { t, locale } = useI18n();
  const [state, set] = useState<"idle" | "busy" | "done" | "phone" | "rate">("idle");
  if (state === "done") return <p role="status" className="font-semibold">{t("product.notifyDone")}</p>;
  return (
    <form action={async (f) => { set("busy"); const r = await subscribeStockAlert(productId, String(f.get("phone")), locale); set(r.ok ? "done" : r.code === "rate" ? "rate" : "phone"); }}>
      <label className="mb-1.5 block font-semibold" htmlFor={`sa-${productId}`}>{t("product.notify")}</label>
      <div className="flex"><input id={`sa-${productId}`} name="phone" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" required placeholder="07XX XXX XXXX" className="field !rounded-e-none rtl:text-end" aria-invalid={state === "phone"} /><button className="btn btn-dark !rounded-s-none" disabled={state === "busy"}>{t("common.send")}</button></div>
      {(state === "phone" || state === "rate") && <p role="alert" className="mt-2 font-semibold text-alert">{t(state === "phone" ? "checkout.err.phone" : "checkout.fail.rate")}</p>}
    </form>
  );
}
/** Quantity ceiling for a product: the smaller of the shop limit and what is in stock. */
export const useMaxQty = (p: Product) => Math.max(1, Math.min(useShopData().maxQty, p.available || 1));
