"use client";
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en"><body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeContent: "center", gap: 20, textAlign: "center", background: "#080808", color: "#f7f7f5", fontFamily: "Helvetica Neue, Arial, sans-serif" }}>
      <h1 style={{ margin: 0, fontSize: "clamp(2.5rem, 9vw, 6rem)", lineHeight: 0.95, letterSpacing: "-0.05em" }}>SEHTAK | صحتك</h1>
      <p style={{ margin: 0, fontSize: 18 }}>Something broke on our side. <span lang="ar" dir="rtl">صار خلل من عندنا.</span></p>
      <button onClick={reset} style={{ justifySelf: "center", padding: "14px 28px", font: "inherit", fontWeight: 700, background: "#f7f7f5", color: "#080808", border: 0, borderRadius: 4 }}>Try again / حاول مجدداً</button>
    </body></html>
  );
}
