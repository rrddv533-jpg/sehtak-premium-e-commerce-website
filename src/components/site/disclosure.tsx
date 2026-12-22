import type { ReactNode } from "react";

/** Native disclosure rows with a label-style keyline between them. */
export function Disclosure({ title, children, open, id }: { title: string; children: ReactNode; open?: boolean; id?: string }) {
  return (
    <details id={id} open={open} className="group border-b-2">
      <summary className="flex min-h-14 list-none items-center justify-between gap-5 py-3 text-lg leading-snug font-semibold tracking-[-0.02em] rtl:tracking-normal">{title}<span aria-hidden className="relative size-4 shrink-0"><i className="absolute inset-x-0 top-1/2 -mt-px h-[2px] bg-current" /><i className="absolute inset-y-0 start-1/2 -ms-px w-[2px] bg-current transition-transform duration-300 group-open:scale-y-0" /></span></summary>
      <div className="disclosure pb-6">{children}</div>
    </details>
  );
}
