import { readableOn } from "@/lib/color";

/** The flavour tag from the label. It is the only place colour is used in the interface. */
export function Tag({ color, children, className = "" }: { color: string; children: React.ReactNode; className?: string }) {
  return <span className={`inline-block rounded-tag px-[0.6em] py-[0.32em] leading-tight font-semibold tracking-[-0.02em] rtl:tracking-normal ${className}`} style={{ background: color, color: readableOn(color) }}>{children}</span>;
}
