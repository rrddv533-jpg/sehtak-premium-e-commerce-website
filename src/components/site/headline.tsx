import { Fragment, type ElementType } from "react";

/** Each "\n" in the copy becomes a line that rises into place. The space between lines keeps it one sentence for screen readers. */
export function Headline({ text, as: As = "h2", className = "", id, lineClass }: { text: string; as?: ElementType; className?: string; id?: string; lineClass?: (i: number) => string }) {
  return (
    <As id={id} suppressHydrationWarning className={`display reveal ${className}`}>
      {text.split("\n").map((l, i) => <Fragment key={i}>{i > 0 && " "}<span className={`reveal-line ${lineClass?.(i) ?? ""}`} style={{ "--i": i } as React.CSSProperties}><span>{l}</span></span></Fragment>)}
    </As>
  );
}
