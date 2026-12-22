import { ARABIC, LATIN } from "./logo-paths";

const GAP = 34, AR = 0.72;
const W = LATIN.width + GAP * 2 + ARABIC.width * AR;

export function Wordmark({ className }: { className?: string }) {
  return <svg viewBox={`0 0 ${LATIN.width} 100`} className={className} aria-hidden fill="currentColor"><path fillRule="evenodd" d={LATIN.d} /></svg>;
}
export function ArabicMark({ className }: { className?: string }) {
  return <svg viewBox={`0 0 ${ARABIC.width} 100`} className={className} aria-hidden fill="currentColor"><path fillRule="evenodd" d={ARABIC.d} /></svg>;
}
/** SEHTAK | صحتك. Uploaded master files take priority over the traced marks. */
export function Lockup({ className, latin, arabic }: { className?: string; latin?: string; arabic?: string }) {
  if (latin || arabic) return (
    <span className={`inline-flex items-center gap-[0.5em] ${className ?? ""}`} dir="ltr">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {latin && <img src={latin} alt="" className="h-full w-auto" />}{latin && arabic && <i className="h-full w-px bg-current" />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {arabic && <img src={arabic} alt="" className="h-[72%] w-auto" />}
    </span>
  );
  return (
    <svg viewBox={`0 0 ${W} 100`} className={className} aria-hidden fill="currentColor">
      <path fillRule="evenodd" d={LATIN.d} />
      <rect x={LATIN.width + GAP - 2.5} y="0" width="5" height="100" />
      <g transform={`translate(${LATIN.width + GAP * 2} ${100 - 100 * AR - 6}) scale(${AR})`}><path fillRule="evenodd" d={ARABIC.d} /></g>
    </svg>
  );
}
