import { readSession } from "@/lib/auth/session";
import { can, isStaff } from "@/lib/auth/rbac";
import { explain } from "@/lib/errors";
import { rateLimit } from "@/lib/rate-limit";
import { storeUpload } from "@/lib/storage";

const no = (status: number, en: string, ar: string) => Response.json({ ok: false, en, ar }, { status });
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (!origin || new URL(origin).host !== (req.headers.get("x-forwarded-host") ?? req.headers.get("host"))) return no(403, "Request refused.", "الطلب مرفوض.");
  const u = await readSession();
  if (!u || u.mfaPending || !isStaff(u.role) || !(["products", "content", "marketing", "retailers", "settings"] as const).some((p) => can(u.role, p))) return no(403, "You don't have permission to upload files.", "ليست لديك صلاحية لرفع الملفات.");
  if (!(await rateLimit("upload", 120, 600, u.id))) return no(429, "Too many uploads. Wait a few minutes.", "عدد كبير من الملفات. انتظر بضع دقائق.");
  try {
    const file = (await req.formData()).get("file");
    if (!(file instanceof File) || !file.size) return no(400, "Choose a file first.", "اختر ملفاً أولاً.");
    return Response.json({ ok: true, ...(await storeUpload(file, u.id)) });
  } catch (e) { return Response.json({ ok: false, ...explain(e) }, { status: 400 }); }
}
