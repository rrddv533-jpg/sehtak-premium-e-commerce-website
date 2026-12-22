"use client";
import "maplibre-gl/dist/maplibre-gl.css";
import type { LngLatBoundsLike, Map as GlMap, Marker, StyleSpecification } from "maplibre-gl";
import { useEffect, useRef, useState } from "react";
import type { Store } from "@/lib/catalog";
import { useI18n } from "./i18n";

const BAGHDAD: LngLatBoundsLike = [[44.24, 33.2], [44.54, 33.46]];

/** Baghdad in the brand's own ink: paper city, black Tigris. Vector data from OpenStreetMap through OpenFreeMap. */
const style = (ar: boolean): StyleSpecification => {
  const src = "omt", name = ["coalesce", ["get", ar ? "name:ar" : "name:en"], ["get", "name"]] as const;
  const road = (id: string, cls: string[], color: string, a: number, b: number) => ({ id, type: "line" as const, source: src, "source-layer": "transportation", filter: ["in", ["get", "class"], ["literal", cls]], layout: { "line-cap": "round" as const, "line-join": "round" as const }, paint: { "line-color": color, "line-width": ["interpolate", ["exponential", 1.5], ["zoom"], 9, a, 16, b] } });
  return {
    version: 8, glyphs: "https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf",
    sources: { [src]: { type: "vector", url: "https://tiles.openfreemap.org/planet" } },
    layers: [
      { id: "bg", type: "background", paint: { "background-color": "#efefec" } },
      { id: "green", type: "fill", source: src, "source-layer": "park", paint: { "fill-color": "#e4e4e0" } },
      { id: "bld", type: "fill", source: src, "source-layer": "building", minzoom: 14, paint: { "fill-color": "#dededa" } },
      road("minor", ["minor", "service", "tertiary"], "#dcdcd8", 0.3, 9), road("major", ["primary", "secondary"], "#c6c6c2", 0.8, 13), road("fast", ["motorway", "trunk"], "#a3a3a0", 1.2, 15),
      { id: "water", type: "fill", source: src, "source-layer": "water", paint: { "fill-color": "#080808" } },
      { id: "place", type: "symbol", source: src, "source-layer": "place", filter: ["in", ["get", "class"], ["literal", ["suburb", "neighbourhood", "quarter", "city", "town"]]], layout: { "text-field": name, "text-font": ["Noto Sans Regular"], "text-size": ["interpolate", ["linear"], ["zoom"], 10, 11, 15, 15], "text-max-width": 7 }, paint: { "text-color": "#6b6b6b", "text-halo-color": "#efefec", "text-halo-width": 1.6 } },
    ] as StyleSpecification["layers"],
  };
};

export function StoreMap({ stores, active, onSelect, me, className = "", interactive = true }: { stores: Store[]; active: string | null; onSelect: (id: string) => void; me?: [number, number] | null; className?: string; interactive?: boolean }) {
  const { t, ar } = useI18n();
  const box = useRef<HTMLDivElement>(null), map = useRef<GlMap | null>(null), pins = useRef(new Map<string, Marker>());
  const select = useRef(onSelect); useEffect(() => { select.current = onSelect; });
  const [state, set] = useState<"wait" | "ready" | "fail">("wait");

  useEffect(() => {
    const el = box.current; if (!el) return;
    let dead = false;
    const io = new IntersectionObserver(async ([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      try {
        const gl = await import("maplibre-gl");
        if (dead) return;
        gl.setWorkerUrl(`${location.origin}/vendor/maplibre-gl-worker.mjs`);
        const m = new gl.Map({ container: el, style: style(ar), bounds: BAGHDAD, fitBoundsOptions: { padding: 20 }, minZoom: 8, maxZoom: 17, attributionControl: { compact: true }, cooperativeGestures: false, dragRotate: false, pitchWithRotate: false, scrollZoom: false, interactive });
        map.current = m;
        if (interactive) m.addControl(new gl.NavigationControl({ showCompass: false }), ar ? "top-left" : "top-right");
        m.on("load", () => !dead && set("ready"));
        m.on("error", () => { if (!dead && !m.isStyleLoaded()) set((s) => (s === "wait" ? "fail" : s)); });
        for (const s of stores) {
          const b = document.createElement("button");
          b.type = "button"; b.className = "pin"; b.setAttribute("aria-label", s.name); b.dataset.id = s.id; b.innerHTML = "<i></i>";
          b.addEventListener("click", () => select.current(s.id));
          pins.current.set(s.id, new gl.Marker({ element: b, anchor: "bottom" }).setLngLat([s.lng, s.lat]).addTo(m));
        }
        if (stores.length > 1) { const lb = new gl.LngLatBounds(); stores.forEach((s) => lb.extend([s.lng, s.lat])); m.fitBounds(lb, { padding: 70, maxZoom: 13, animate: false }); }
        else if (stores.length === 1) m.jumpTo({ center: [stores[0].lng, stores[0].lat], zoom: 13 });
      } catch { if (!dead) set("fail"); }
    }, { rootMargin: "300px" });
    io.observe(el);
    const all = pins.current;
    return () => { dead = true; io.disconnect(); all.clear(); map.current?.remove(); map.current = null; };
  }, [stores, ar, interactive]);

  useEffect(() => {
    pins.current.forEach((p, id) => p.getElement().classList.toggle("on", id === active));
    const s = stores.find((x) => x.id === active);
    if (s && map.current) map.current.easeTo({ center: [s.lng, s.lat], zoom: Math.max(map.current.getZoom(), 12.8), duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 900 });
  }, [active, stores, state]);

  useEffect(() => {
    if (!me || !map.current) return; let mk: Marker | undefined;
    import("maplibre-gl").then((gl) => { if (map.current) { const d = document.createElement("div"); d.className = "me-dot"; mk = new gl.Marker({ element: d }).setLngLat(me).addTo(map.current); } });
    return () => { mk?.remove(); };
  }, [me, state]);

  return (
    <div className={`relative overflow-clip bg-[#efefec] ${className}`} dir="ltr">
      <div ref={box} role="region" aria-label={t("find.mapLabel")} className="absolute! inset-0" data-map={state} />
      {state === "fail" && <p className="absolute inset-0 grid place-items-center bg-mist p-8 text-center font-semibold text-ink" dir="auto">{t("find.mapFail")}</p>}
    </div>
  );
}
