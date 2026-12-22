"use client";
import { create } from "zustand";
import { setFavourite } from "@/app/actions/account";

type Me = { signedIn: boolean; name?: string; phone?: string; favorites: string[] };
type S = { ids: string[]; me: Me | null; load: () => void; toggle: (id: string) => void };
const KEY = "sehtak-fav";
let started = false;

/** Guests keep favourites in this browser. Signing in moves them to the account. */
export const useFav = create<S>((set, get) => ({
  ids: [], me: null,
  load: async () => {
    if (started) return; started = true;
    let local: string[] = [];
    try { local = JSON.parse(localStorage.getItem(KEY) ?? "[]"); } catch { /* storage unavailable */ }
    set({ ids: local });
    try {
      const me = (await (await fetch("/api/me")).json()) as Me;
      set({ me });
      if (me.signedIn) {
        const extra = local.filter((x) => !me.favorites.includes(x));
        set({ ids: [...me.favorites, ...extra] });
        for (const x of extra) await setFavourite(x, true);
        localStorage.removeItem(KEY);
      }
    } catch { set({ me: { signedIn: false, favorites: [] } }); }
  },
  toggle: (id) => {
    const on = !get().ids.includes(id), ids = on ? [...get().ids, id] : get().ids.filter((x) => x !== id);
    set({ ids });
    if (get().me?.signedIn) void setFavourite(id, on);
    else try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* storage unavailable */ }
  },
}));
