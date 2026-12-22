"use client";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { readAll } from "@/app/admin/actions/auth";
export function ReadAll({ label }: { label: string }) { const r = useRouter(), [busy, go] = useTransition(); return <button type="button" className="b" disabled={busy} onClick={() => go(async () => { await readAll(); r.refresh(); })}>{label}</button>; }
