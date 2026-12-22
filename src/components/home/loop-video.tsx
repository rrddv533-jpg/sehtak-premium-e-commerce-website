"use client";
import { useEffect, useRef, useState } from "react";
/** Decorative loop. It only loads when in view, and never for people who asked for less motion or less data. */
export function LoopVideo({ src, poster }: { src: string; poster: string }) {
  const ref = useRef<HTMLVideoElement>(null), [on, set] = useState(false);
  useEffect(() => {
    const v = ref.current, c = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
    if (!v || c?.saveData || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { set(true); v.play().catch(() => {}); } else v.pause(); }, { rootMargin: "200px" });
    o.observe(v); return () => o.disconnect();
  }, []);
  return <video ref={ref} aria-hidden muted loop playsInline preload="none" poster={poster} src={on ? src : undefined} className="absolute inset-0 h-full w-full object-cover" />;
}
