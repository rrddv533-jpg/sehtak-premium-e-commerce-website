import { and, eq, isNull } from "drizzle-orm";
import { db, notifications, type Executor } from "@/db";

export const notifyStaff = (ex: Executor, n: { kind: string; title: string; body?: string; href?: string }) =>
  ex.insert(notifications).values({ channel: "admin", ...n });

export const mailConfigured = () => !!process.env.RESEND_API_KEY && !!process.env.MAIL_FROM;

/** Sends through Resend when configured. Otherwise the attempt is recorded and nothing pretends to have been sent. */
export async function sendMail(m: { to: string; subject: string; text: string; kind: string }): Promise<boolean> {
  let error: string | null = null;
  if (!mailConfigured()) {
    error = "No mail provider configured";
    if (process.env.NODE_ENV !== "production") console.info(`[mail:dev] to=${m.to}\n${m.subject}\n${m.text}`);
  } else {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST", headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: process.env.MAIL_FROM, to: m.to, subject: m.subject, text: m.text }),
    }).catch((e: Error) => ({ ok: false as const, status: 0, statusText: e.message }));
    if (!r.ok) error = `Mail provider returned ${r.status} ${r.statusText}`;
  }
  // The message body is never stored: it can contain a password reset link.
  await db.insert(notifications).values({ channel: "email", kind: m.kind, title: m.subject, recipient: m.to, sentAt: error ? null : new Date(), error });
  return !error;
}

export const markAllRead = () => db.update(notifications).set({ readAt: new Date() }).where(and(eq(notifications.channel, "admin"), isNull(notifications.readAt)));
