import { NextResponse, type NextRequest } from "next/server";

const LANG = "stk_lang";

function preferred(req: NextRequest): "en" | "ar" {
  const saved = req.cookies.get(LANG)?.value;
  if (saved === "en" || saved === "ar") return saved;
  const first = (req.headers.get("accept-language") ?? "").toLowerCase().split(",").map((s) => s.trim().slice(0, 2)).find((l) => l === "ar" || l === "en");
  return first === "en" ? "en" : "ar";
}

const media = () => process.env.SUPABASE_URL ?? "";
const base = (script: string) => [
  "default-src 'self'", `script-src ${script}`, "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://www.google-analytics.com https://www.facebook.com https://tiles.openfreemap.org ${media()}`, `media-src 'self' blob: ${media()}`, "font-src 'self' data:",
  "connect-src 'self' https://tiles.openfreemap.org https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://www.facebook.com", "worker-src 'self' blob:",
  "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'",
].join("; ");

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const dev = process.env.NODE_ENV === "development";

  if (pathname.startsWith("/admin")) {
    // The dashboard is always rendered per request, so it can carry a strict nonce policy.
    const nonce = btoa(crypto.randomUUID());
    const csp = base(`'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`);
    const headers = new Headers(req.headers);
    headers.set("x-nonce", nonce); headers.set("content-security-policy", csp);
    const res = NextResponse.next({ request: { headers } });
    res.headers.set("content-security-policy", csp);
    res.headers.set("x-robots-tag", "noindex, nofollow");
    res.headers.set("cache-control", "private, no-store");
    return res;
  }

  const m = /^\/(en|ar)(?=\/|$)/.exec(pathname);
  if (!m) {
    const url = req.nextUrl.clone();
    url.pathname = `/${preferred(req)}${pathname === "/" ? "" : pathname}`;
    const res = NextResponse.redirect(url, 307);
    res.headers.set("vary", "accept-language, cookie");
    return res;
  }
  const res = NextResponse.next();
  // Storefront pages are cached and shared, so they cannot carry a per-request nonce.
  res.headers.set("content-security-policy", base(`'self' 'unsafe-inline' https://www.googletagmanager.com https://connect.facebook.net${dev ? " 'unsafe-eval'" : ""}`));
  return res;
}

export const config = { matcher: ["/((?!api/|_next/|media/|uploads/|brand/|vendor/|favicon|icon|apple-icon|robots.txt|sitemap.xml|manifest.webmanifest|share-image|opengraph-image).*)"] };
