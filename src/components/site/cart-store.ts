"use client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Quote } from "@/lib/quote";

export type CartLine = { variantId: string; qty: number };
export type CartBox = { key: string; sizeId: string; items: CartLine[] };
type State = {
  items: CartLine[]; boxes: CartBox[]; code: string; districtId: string | null;
  open: boolean; ready: boolean; quote: Quote | null; quoteState: "idle" | "loading" | "error"; lastAdded: string | null;
  add: (variantId: string, qty?: number, opts?: { silent?: boolean }) => void;
  setQty: (variantId: string, qty: number) => void;
  putBox: (b: CartBox) => void; removeBox: (key: string) => void;
  setCode: (c: string) => void; setDistrict: (id: string | null) => void;
  setOpen: (o: boolean) => void; clear: () => void;
};

export const useCart = create<State>()(persist((set) => ({
  items: [], boxes: [], code: "", districtId: null, open: false, ready: false, quote: null, quoteState: "idle", lastAdded: null,
  add: (variantId, qty = 1, opts) => set((s) => {
    const hit = s.items.find((i) => i.variantId === variantId);
    return {
      items: hit ? s.items.map((i) => (i === hit ? { ...i, qty: i.qty + qty } : i)) : [...s.items, { variantId, qty }],
      lastAdded: `${variantId}:${Date.now()}`, ...(opts?.silent ? {} : { open: true }),
    };
  }),
  setQty: (variantId, qty) => set((s) => ({ items: qty < 1 ? s.items.filter((i) => i.variantId !== variantId) : s.items.map((i) => (i.variantId === variantId ? { ...i, qty } : i)) })),
  putBox: (b) => set((s) => ({ boxes: s.boxes.some((x) => x.key === b.key) ? s.boxes.map((x) => (x.key === b.key ? b : x)) : [...s.boxes, b], open: true })),
  removeBox: (key) => set((s) => ({ boxes: s.boxes.filter((b) => b.key !== key) })),
  setCode: (code) => set({ code }),
  setDistrict: (districtId) => set({ districtId }),
  setOpen: (open) => set({ open }),
  clear: () => set({ items: [], boxes: [], code: "", quote: null }),
}), {
  name: "sehtak-cart", version: 1, skipHydration: true, storage: createJSONStorage(() => localStorage),
  partialize: (s) => ({ items: s.items, boxes: s.boxes, code: s.code, districtId: s.districtId }),
  onRehydrateStorage: () => () => useCart.setState({ ready: true }),
}));

export const cartCount = (s: Pick<State, "items" | "boxes">) =>
  s.items.reduce((n, i) => n + i.qty, 0) + s.boxes.reduce((n, b) => n + b.items.reduce((m, i) => m + i.qty, 0), 0);

let timer: ReturnType<typeof setTimeout> | undefined, seq = 0;
/** Prices always come from the server; the browser only ever sends ids and quantities. */
export function refreshQuote(locale: string, delay = 220) {
  clearTimeout(timer);
  timer = setTimeout(async () => {
    const { items, boxes, code, districtId } = useCart.getState();
    if (!items.length && !boxes.length) return useCart.setState({ quote: null, quoteState: "idle" });
    const mine = ++seq;
    useCart.setState({ quoteState: "loading" });
    try {
      const r = await fetch("/api/quote", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ locale, cart: { items, boxes }, code, districtId }) });
      if (!r.ok) throw new Error(String(r.status));
      const quote = (await r.json()) as Quote;
      if (mine === seq) useCart.setState({ quote, quoteState: "idle" });
    } catch { if (mine === seq) useCart.setState({ quoteState: "error" }); }
  }, delay);
}
