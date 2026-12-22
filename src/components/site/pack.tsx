import Image from "next/image";
import { ViewTransition } from "react";
import type { Media } from "@/lib/catalog";

/** The supplied pack artwork, uncropped and undistorted. `morph` pairs the shop card with the product page. */
export function Pack({ media, sizes, className = "", priority, lit, morph, decorative }: { media: Media | null; sizes: string; className?: string; priority?: boolean; lit?: boolean; morph?: string; decorative?: boolean }) {
  if (!media) return <div className={`pack grid place-items-center rounded-frame border-2 border-dashed border-silver ${className}`} aria-hidden />;
  const body = (
    <div className={`pack ${lit ? "pack-lit" : ""} ${className}`} style={lit ? ({ "--mask": `url(/_next/image?url=${encodeURIComponent(media.url)}&w=640&q=75)` } as React.CSSProperties) : undefined}>
      <Image src={media.url} alt={decorative ? "" : media.alt} width={media.width ?? 1043} height={media.height ?? 1600} sizes={sizes} priority={priority} quality={85} draggable={false} />
    </div>
  );
  return morph ? <ViewTransition name={`pack-${morph}`} share="morph" default="none">{body}</ViewTransition> : body;
}
