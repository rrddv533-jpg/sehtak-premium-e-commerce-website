import type { ReactNode } from "react";
import { Headline } from "./headline";

/** The opening of every inner page: one oversized line, and what to do next beside it. */
export function PageHead({ title, body, tone = "light", children, className = "", size = "d-xl" }: { title: string; body?: string; tone?: "light" | "dark"; children?: ReactNode; className?: string; size?: string }) {
  return (
    <div data-tone={tone} className={`wrap ${tone === "dark" ? "bg-ink text-paper" : "bg-paper"} pt-[calc(var(--head)+clamp(2.5rem,6vw,5.5rem))] pb-[clamp(2rem,4vw,4rem)] ${className}`}>
      <div className="grid items-end gap-x-10 gap-y-6 lg:grid-cols-[1fr_auto]">
        <Headline as="h1" text={title} className={size} />
        {(body || children) && <div className="max-w-[25rem] lg:pb-3">{body && <p className="lede">{body}</p>}{children}</div>}
      </div>
    </div>
  );
}
