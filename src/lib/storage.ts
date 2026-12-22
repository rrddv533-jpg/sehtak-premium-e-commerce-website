import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { db, mediaAssets } from "@/db";
import { UserError } from "./errors";

/* Two drivers behind one function: Supabase Storage in production, a local folder in development.
   Images are always decoded and re-encoded, so a file that merely claims to be an image is rejected
   and any hidden payload or location metadata is dropped. SVG is refused because it can carry scripts. */
const LOCAL = () => path.resolve(/*turbopackIgnore: true*/ process.env.UPLOAD_DIR || "./storage/uploads");
const BUCKET = () => process.env.SUPABASE_BUCKET || "media";
const remote = () => !!process.env.SUPABASE_URL && !!process.env.SUPABASE_SERVICE_ROLE_KEY;
const MAX_IMAGE = 12 * 1024 * 1024, MAX_VIDEO = 40 * 1024 * 1024;

function sniff(b: Buffer): "image" | "mp4" | "webm" | null {
  const hex = b.subarray(0, 12).toString("hex"), tag = b.subarray(4, 12).toString("latin1");
  if (hex.startsWith("ffd8ff") || hex.startsWith("89504e470d0a1a0a") || (hex.startsWith("52494646") && b.subarray(8, 12).toString("latin1") === "WEBP") || /^ftyp(avif|avis)/.test(tag)) return "image";
  if (/^ftyp(isom|iso2|mp4|avc1|M4V |MSNV|dash)/.test(tag)) return "mp4";
  if (hex.startsWith("1a45dfa3")) return "webm";
  return null;
}

async function put(key: string, body: Buffer, mime: string): Promise<string> {
  if (remote()) {
    const r = await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/${BUCKET()}/${key}`, { method: "POST", headers: { authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`, "content-type": mime, "cache-control": "31536000" }, body: new Uint8Array(body) });
    if (!r.ok) throw new UserError(`The storage service refused the file (${r.status}).`, `خدمة التخزين رفضت الملف (${r.status}).`);
    return `${process.env.SUPABASE_URL}/storage/v1/object/public/${BUCKET()}/${key}`;
  }
  if (process.env.VERCEL) throw new UserError("File storage isn't connected. Add the Supabase keys first.", "التخزين غير مربوط. أضف مفاتيح Supabase أولاً.");
  await mkdir(/*turbopackIgnore: true*/ LOCAL(), { recursive: true });
  await writeFile(/*turbopackIgnore: true*/ path.join(LOCAL(), key), body);
  return `/uploads/${key}`;
}

export async function storeUpload(file: File, userId: string) {
  if (file.size > MAX_VIDEO) throw new UserError("The file is larger than 40 MB.", "حجم الملف أكبر من 40 ميغابايت.");
  const raw = Buffer.from(await file.arrayBuffer()), kind = sniff(raw), id = randomUUID();
  let out: { key: string; body: Buffer; mime: string; width: number | null; height: number | null };
  if (kind === "image") {
    if (raw.length > MAX_IMAGE) throw new UserError("Images can be up to 12 MB.", "الحد الأقصى للصورة 12 ميغابايت.");
    const done = await sharp(raw, { limitInputPixels: 80_000_000, failOn: "error" }).rotate().resize({ width: 2600, height: 2600, fit: "inside", withoutEnlargement: true }).webp({ quality: 90 }).toBuffer({ resolveWithObject: true })
      .catch(() => { throw new UserError("This image can't be read. Export it again as JPG, PNG or WebP.", "لا يمكن قراءة الصورة. احفظها مجدداً بصيغة JPG أو PNG أو WebP."); });
    out = { key: `${id}.webp`, body: done.data, mime: "image/webp", width: done.info.width, height: done.info.height };
  } else if (kind) out = { key: `${id}.${kind}`, body: raw, mime: `video/${kind}`, width: null, height: null };
  else throw new UserError("Use JPG, PNG, WebP or AVIF for images, and MP4 or WebM for video.", "استخدم JPG أو PNG أو WebP أو AVIF للصور، وMP4 أو WebM للفيديو.");
  const url = await put(out.key, out.body, out.mime);
  await db.insert(mediaAssets).values({ url, storageKey: out.key, mime: out.mime, bytes: out.body.length, width: out.width, height: out.height, uploadedBy: userId });
  return { url, width: out.width, height: out.height, video: kind !== "image" };
}

export async function readLocal(name: string): Promise<{ body: Buffer; mime: string } | null> {
  const m = /^[0-9a-f-]{36}\.(webp|mp4|webm)$/.exec(name);
  if (!m) return null;
  const body = await readFile(/*turbopackIgnore: true*/ path.join(LOCAL(), name)).catch(() => null);
  return body && { body, mime: m[1] === "webp" ? "image/webp" : `video/${m[1]}` };
}
/** Only files we host may be placed on the storefront. */
export const ownUrl = (u: string) => !u || /^\/(media|uploads|brand)\/[\w./-]+$/.test(u) || (!!process.env.SUPABASE_URL && u.startsWith(`${process.env.SUPABASE_URL}/storage/v1/object/public/`));
