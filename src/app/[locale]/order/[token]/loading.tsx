export default function Loading() {
  return <div data-tone="light" className="wrap min-h-dvh bg-paper pt-[calc(var(--head)+3.5rem)]" role="status" aria-label="Loading / جارٍ التحميل"><div className="skeleton h-[clamp(3.4rem,11vw,10rem)] w-3/4" /><div className="mt-14 grid gap-6 sm:grid-cols-3"><div className="skeleton h-72" /><div className="skeleton h-72 max-sm:hidden" /><div className="skeleton h-72 max-sm:hidden" /></div></div>;
}
