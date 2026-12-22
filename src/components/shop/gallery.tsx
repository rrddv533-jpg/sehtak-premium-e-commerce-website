"use client";
import Image from "next/image";
import { useRef, useState } from "react";
import type { Media, Product } from "@/lib/catalog";
import { Dialog } from "../site/controls";
import { useI18n } from "../site/i18n";
import { Pack } from "../site/pack";

function Spin({ frames }: { frames: Media[] }) {
  const { t } = useI18n();
  const [i, set] = useState(0);
  const from = useRef<{ x: number; i: number } | null>(null);
  const turn = (d: number) => set((v) => (v + d + frames.length) % frames.length);
  return (
    <div role="slider" tabIndex={0} aria-label={t("product.spin")} aria-valuemin={1} aria-valuemax={frames.length} aria-valuenow={i + 1} className="relative grid size-full cursor-ew-resize touch-pan-y place-items-center select-none"
      onKeyDown={(e) => { if (e.key === "ArrowLeft") turn(-1); if (e.key === "ArrowRight") turn(1); }}
      onPointerDown={(e) => { from.current = { x: e.clientX, i }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerUp={() => { from.current = null; }}
      onPointerMove={(e) => { if (from.current) { const n = frames.length, d = Math.round((e.clientX - from.current.x) / Math.max(6, 420 / n)); set((((from.current.i + d) % n) + n) % n); } }}>
      {frames.map((f, k) => <Image key={f.id} src={f.url} alt={k === i ? f.alt : ""} fill sizes="50vw" draggable={false} className={`object-contain p-[7%] ${k === i ? "" : "invisible"}`} />)}
      <p className="absolute inset-x-0 bottom-4 text-center font-semibold">{t("product.spin")}</p>
    </div>
  );
}

/** Pictures, an optional 360° turn when frames exist, and video. Nothing is shown for media that has not been supplied. */
export function Gallery({ p }: { p: Product }) {
  const { t, ar } = useI18n();
  const rail = useRef<HTMLUListElement>(null);
  const [on, set] = useState(0), [zoom, setZoom] = useState<Media | null>(null), [open, setOpen] = useState(false);
  const spin = p.media.filter((m) => m.kind === "spin");
  const slides: { id: string; m?: Media; spin?: boolean }[] = [...p.media.filter((m) => m.kind !== "spin").map((m) => ({ id: m.id, m })), ...(spin.length >= 8 ? [{ id: "spin", spin: true }] : [])];
  const dark = p.scene !== "cream";
  const go = (i: number) => { const el = rail.current; if (el) el.scrollTo({ left: (ar ? -1 : 1) * i * el.clientWidth, behavior: "smooth" }); };
  const bg = { background: dark ? "#191919" : "#f3ead2" };
  return (
    <div className="lg:sticky lg:top-[calc(var(--head)+0.5rem)]">
      <div className="frame relative overflow-clip border-ink">
        <ul ref={rail} aria-label={t("product.gallery")} tabIndex={0} className="no-bar flex h-[min(118vw,72svh)] snap-x snap-mandatory overflow-x-auto lg:h-[calc(100svh-var(--head)-var(--bar)-7.5rem)] lg:min-h-[32rem]"
          onScroll={(e) => set(Math.round(Math.abs(e.currentTarget.scrollLeft) / e.currentTarget.clientWidth))}>
          {slides.map((s) => (
            <li key={s.id} className={`relative isolate size-full shrink-0 snap-center ${dark ? "text-paper" : "text-ink"}`} style={bg}>
              {s.spin ? <Spin frames={spin} /> : s.m!.kind === "video" ? <video src={s.m!.url} controls playsInline preload="metadata" className="size-full object-cover" aria-label={s.m!.alt} />
                : s.m!.isCutout ? (
                  <>
                    {p.sceneImage && <Image src={p.sceneImage} alt="" fill priority sizes="(min-width: 1024px) 55vw, 100vw" className={`-z-10 object-cover ${dark ? "opacity-55" : "opacity-90"}`} />}
                    <button type="button" className="flex size-full cursor-zoom-in items-center justify-center" aria-label={`${t("product.zoom")}: ${s.m!.alt}`} onClick={() => { setZoom(s.m!); setOpen(true); }}><span className="block h-[86%] [aspect-ratio:1043/1600] max-w-[78%]"><Pack media={s.m!} priority morph={p.slug} sizes="(min-width: 1024px) 32rem, 72vw" /></span></button>
                  </>
                ) : <button type="button" className="relative block size-full cursor-zoom-in" aria-label={`${t("product.zoom")}: ${s.m!.alt}`} onClick={() => { setZoom(s.m!); setOpen(true); }}><Image src={s.m!.url} alt={s.m!.alt} fill sizes="(min-width: 1024px) 55vw, 100vw" className="object-cover" /></button>}
              {s.m?.isPlaceholder && <p className="absolute start-3 bottom-3 rounded-tag bg-paper px-2 py-1 text-[0.9rem] text-ink">{t("common.placeholderImage")}</p>}
            </li>
          ))}
        </ul>
      </div>
      {slides.length > 1 && (
        <ul className="no-bar mt-2.5 flex gap-2.5 overflow-x-auto py-0.5">
          {slides.map((s, i) => <li key={s.id}><button type="button" aria-label={`${t("product.gallery")} ${i + 1}`} aria-current={i === on} onClick={() => go(i)} className={`relative grid h-20 w-16 place-items-center overflow-clip rounded-tag border-2 text-[0.9rem] font-semibold transition-opacity ${i === on ? "border-ink" : "border-transparent opacity-65 hover:opacity-100"}`} style={s.m?.isCutout ? bg : undefined}>{s.spin ? "360°" : s.m!.kind === "video" ? <span aria-hidden>▶</span> : <Image src={s.m!.url} alt="" fill sizes="64px" className={s.m!.isCutout ? "object-contain p-1.5" : "object-cover"} />}</button></li>)}
        </ul>
      )}
      <Dialog open={open} onClose={() => setOpen(false)} label={zoom?.alt ?? ""} className="!h-dvh !max-h-none !w-screen !rounded-none">{zoom && <Zoom m={zoom} close={() => setOpen(false)} />}</Dialog>
    </div>
  );
}

/** Large enough to read the label. Drag or scroll to look around. */
function Zoom({ m, close }: { m: Media; close: () => void }) {
  const { t } = useI18n();
  const [big, set] = useState(false);
  const box = useRef<HTMLDivElement>(null), drag = useRef<{ x: number; y: number; l: number; t: number; moved: boolean } | null>(null);
  const toggle = (e: React.MouseEvent) => {
    if (drag.current?.moved) return;
    const el = box.current!, r = el.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width, fy = (e.clientY - r.top) / r.height;
    set(!big);
    if (!big) requestAnimationFrame(() => el.scrollTo(fx * el.scrollWidth - r.width / 2, fy * el.scrollHeight - r.height / 2));
  };
  return (
    <div className="relative h-dvh bg-mist" dir="ltr">
      <button type="button" className="btn btn-dark absolute end-4 top-4 z-10" onClick={close}>{t("common.close")}</button>
      <div ref={box} className={`size-full overflow-auto ${big ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in"}`} onClick={toggle}
        onPointerDown={(e) => { const el = box.current!; drag.current = { x: e.clientX, y: e.clientY, l: el.scrollLeft, t: el.scrollTop, moved: false }; }}
        onPointerMove={(e) => { const d = drag.current, el = box.current!; if (d && e.buttons === 1 && e.pointerType === "mouse" && big) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) d.moved = true; el.scrollTo(d.l - (e.clientX - d.x), d.t - (e.clientY - d.y)); } }}>
        <div className={big ? "w-[max(230vw,1500px)] lg:w-[max(130vw,1600px)]" : "h-full"}>
          {/* The supplied file at full resolution, so the small print stays legible. */}
          <Image src={m.url} alt={m.alt} width={m.width ?? 1200} height={m.height ?? 1500} quality={85} sizes={big ? "2560px" : "80vw"} draggable={false} className={big ? "h-auto w-full" : "size-full object-contain p-4"} />
        </div>
      </div>
    </div>
  );
}
