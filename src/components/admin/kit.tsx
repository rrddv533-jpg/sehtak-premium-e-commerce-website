"use client";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, useTransition, type InputHTMLAttributes, type ReactNode } from "react";
import type { Res, Say } from "@/lib/admin/run";
import { formatIQD, type Locale } from "@/lib/money";

const Ctx = createContext<Locale>("en");
export const AdminLocale = ({ l, children }: { l: Locale; children: ReactNode }) => <Ctx.Provider value={l}>{children}</Ctx.Provider>;
export function useAdmin(): { l: Locale; L: Say; iqd: (n: number) => string } {
  const l = useContext(Ctx);
  return { l, L: (en, ar) => (l === "ar" ? ar : en), iqd: (n) => formatIQD(n, l) };
}

/** Runs a dashboard action: one at a time, with a visible result, then refreshes the page data. */
export function useAct(onDone?: (r: Extract<Res, { ok: true }>) => void) {
  const { L } = useAdmin(), router = useRouter();
  const [busy, start] = useTransition(), [res, setRes] = useState<Res | null>(null);
  const done = useRef(onDone); done.current = onDone;
  const act = useCallback((p: () => Promise<Res>) => start(async () => {
    const r = await p().catch((): Res => ({ ok: false, en: "The connection dropped. Try again.", ar: "انقطع الاتصال. حاول مجدداً." }));
    setRes(r); if (r.ok) { router.refresh(); done.current?.(r); }
  }), [router]);
  useEffect(() => { if (res?.ok) { const t = setTimeout(() => setRes(null), 3500); return () => clearTimeout(t); } }, [res]);
  const note = res && (res.ok ? <p role="status" className="font-semibold text-(--good)">{L("Saved.", "تم الحفظ.")}</p> : <p role="alert" className="font-semibold text-(--bad)">{L(res.en, res.ar)}</p>);
  return { act, busy, note, res, bad: (k: string) => !!res && !res.ok && !!res.fields?.includes(k), clear: () => setRes(null) };
}

type FP = Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value"> & { label: string; hint?: ReactNode; bad?: boolean; value: string | number; onChange: (v: string) => void; area?: boolean; opts?: [string, string][] };
export function F({ label, hint, bad, value, onChange, area, opts, className = "", ...rest }: FP) {
  const id = useId();
  const p = { id, className: "in", "aria-invalid": bad || undefined, "aria-describedby": hint ? `${id}h` : undefined, value: value ?? "", onChange: (e: { target: { value: string } }) => onChange(e.target.value) };
  return (
    <div className={className}><label htmlFor={id} className="mb-1 block font-semibold">{label}</label>
      {opts ? <select {...p} disabled={rest.disabled}>{opts.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select> : area ? <textarea {...p} rows={4} dir={rest.dir} maxLength={rest.maxLength} /> : <input {...rest} {...p} />}
      {hint && <p id={`${id}h`} className="soft mt-1 text-[0.88rem]">{hint}</p>}
    </div>
  );
}
export function Check({ label, checked, onChange, hint, disabled }: { label: ReactNode; checked: boolean; onChange: (v: boolean) => void; hint?: string; disabled?: boolean }) {
  return <label className={`flex min-h-11 cursor-pointer items-center gap-3 ${disabled ? "opacity-55" : ""}`}><input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} /><span><span className="font-semibold">{label}</span>{hint && <span className="soft block text-[0.88rem]">{hint}</span>}</span></label>;
}
export function Sheet({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null), { L } = useAdmin(), id = useId();
  useEffect(() => { const d = ref.current; if (!d) return; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }} className={`sheet sheet-side ${wide ? "!w-[min(100vw,46rem)]" : ""}`}>
      {open && <div className="flex h-full flex-col"><div className="flex items-center justify-between gap-4 border-b border-(--line) px-5 py-4"><h2 id={id}>{title}</h2><button type="button" className="b !min-h-10 !px-3" onClick={onClose}>{L("Close", "إغلاق")}</button></div><div className="flex-1 overflow-y-auto overscroll-contain p-5">{children}</div></div>}
    </dialog>
  );
}
/** A second tap confirms; it resets by itself if nothing happens. */
export function Sure({ children, sure, onYes, disabled, className = "b b-bad" }: { children: ReactNode; sure?: string; onYes: () => void; disabled?: boolean; className?: string }) {
  const { L } = useAdmin(), [ask, set] = useState(false);
  useEffect(() => { if (ask) { const t = setTimeout(() => set(false), 4000); return () => clearTimeout(t); } }, [ask]);
  return <button type="button" className={className} disabled={disabled} onClick={() => { if (ask) { set(false); onYes(); } else set(true); }}>{ask ? sure ?? L("Tap again to confirm", "اضغط مجدداً للتأكيد") : children}</button>;
}

/** Shrinks large photos in the browser before upload, so phone pictures fit hosting limits. */
async function prepare(f: File): Promise<File> {
  if (!f.type.startsWith("image/") || f.size < 3_500_000) return f;
  const bmp = await createImageBitmap(f), k = Math.min(1, 2600 / Math.max(bmp.width, bmp.height)), c = document.createElement("canvas");
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k); c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  const b = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", 0.92));
  return b ? new File([b], "upload.webp", { type: b.type }) : f;
}
export type Uploaded = { url: string; width: number | null; height: number | null; video: boolean };
export function Upload({ onDone, label, accept = "image/jpeg,image/png,image/webp,image/avif" }: { onDone: (u: Uploaded) => void; label?: string; accept?: string }) {
  const { L } = useAdmin(), [state, set] = useState<"" | "busy" | string>("");
  return (
    <span className="inline-flex flex-wrap items-center gap-3">
      <label className={`b cursor-pointer has-focus-visible:outline-2 ${state === "busy" ? "opacity-50" : ""}`}>{state === "busy" ? L("Uploading", "جارٍ الرفع") : label ?? L("Upload", "رفع ملف")}
        <input type="file" accept={accept} className="sr-only" disabled={state === "busy"} onChange={async (e) => {
          const f = e.target.files?.[0]; e.target.value = ""; if (!f) return; set("busy");
          try { const body = new FormData(); body.set("file", await prepare(f)); const r = await (await fetch("/api/admin/upload", { method: "POST", body })).json(); if (r.ok) { set(""); onDone(r); } else set(L(r.en, r.ar)); }
          catch { set(L("The upload didn't finish. Try again.", "لم يكتمل الرفع. حاول مجدداً.")); }
        }} /></label>
      {state && state !== "busy" && <span role="alert" className="font-semibold text-(--bad)">{state}</span>}
    </span>
  );
}
export function ImageField({ label, value, onChange, hint, clearable = true }: { label: string; value: string; onChange: (v: string) => void; hint?: string; clearable?: boolean }) {
  const { L } = useAdmin();
  return (
    <div><p className="mb-1 font-semibold">{label}</p>
      <div className="flex flex-wrap items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {value ? <img src={value} alt="" className="h-20 w-20 rounded border border-(--line) bg-(--wash) object-contain" /> : <span className="soft grid h-20 w-20 place-items-center rounded border border-dashed border-(--line) text-center text-[0.8rem]">{L("Empty", "فارغ")}</span>}
        <Upload onDone={(u) => onChange(u.url)} label={value ? L("Replace", "استبدال") : undefined} />{value && clearable && <button type="button" className="b" onClick={() => onChange("")}>{L("Remove", "إزالة")}</button>}
      </div>{hint && <p className="soft mt-1 text-[0.88rem]">{hint}</p>}
    </div>
  );
}
