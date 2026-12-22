"use client";
import { track } from "../site/track";
/** Opening WhatsApp only counts as a click. The order stays unconfirmed until staff confirm it. */
export function WaSend({ link, children, className = "" }: { link: string; children: React.ReactNode; className?: string }) {
  return <a href={link} target="_blank" rel="noopener" className={`btn ${className}`} onClick={() => track("whatsapp_click", { from: "order" })} data-testid="wa-send">{children}</a>;
}
