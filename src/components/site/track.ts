"use client";
/* First-party events carry no identifiers. GA4 and Meta receive events only if they are
   configured and the visitor has allowed them (see consent.tsx). */
export type EventName = "product_view" | "add_to_cart" | "checkout_start" | "whatsapp_click" | "order_placed" | "subscription_request" | "wholesale_application" | "store_locator";
type W = Window & { gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void };
const GA: Partial<Record<EventName, string>> = { product_view: "view_item", add_to_cart: "add_to_cart", checkout_start: "begin_checkout" };
const META: Partial<Record<EventName, string>> = { product_view: "ViewContent", add_to_cart: "AddToCart", checkout_start: "InitiateCheckout", whatsapp_click: "Contact", wholesale_application: "Lead" };

export function track(name: EventName, props: Record<string, string | number> = {}) {
  try {
    navigator.sendBeacon?.("/api/track", new Blob([JSON.stringify({ name, props, locale: document.documentElement.lang })], { type: "application/json" }));
    const w = window as W;
    w.gtag?.("event", GA[name] ?? name, props);
    if (META[name]) w.fbq?.("track", META[name], props); else w.fbq?.("trackCustom", name, props);
  } catch { /* analytics must never break the shop */ }
}
