"use client";
import Script from "next/script";
import { useEffect, useState } from "react";
import { useI18n } from "./i18n";

/** Renders nothing at all unless a tracking ID has been configured in the dashboard. */
export function Tracking({ ga4Id, metaPixelId }: { ga4Id: string; metaPixelId: string }) {
  const { t } = useI18n();
  const [state, set] = useState<"unknown" | "yes" | "no" | "loading">("loading");
  useEffect(() => { set((localStorage.getItem("sehtak-consent") as "yes" | "no" | null) ?? "unknown"); }, []);
  if (!ga4Id && !metaPixelId) return null;
  const choose = (v: "yes" | "no") => { localStorage.setItem("sehtak-consent", v); set(v); };
  return (
    <>
      {state === "unknown" && (
        <div role="region" aria-label={t("consent.body")} className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-50 grid items-center gap-4 rounded-frame border-2 border-ink bg-paper p-5 text-ink sm:start-auto sm:w-[27rem]">
          <p>{t("consent.body")}</p>
          <div className="flex gap-3"><button className="btn btn-line flex-1" onClick={() => choose("no")}>{t("consent.no")}</button><button className="btn btn-dark flex-1" onClick={() => choose("yes")}>{t("consent.yes")}</button></div>
        </div>
      )}
      {state === "yes" && ga4Id && <><Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(ga4Id)}`} strategy="lazyOnload" /><Script id="ga4" strategy="lazyOnload">{`window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag('js',new Date());gtag('config',${JSON.stringify(ga4Id)});`}</Script></>}
      {state === "yes" && metaPixelId && <Script id="meta" strategy="lazyOnload">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init',${JSON.stringify(metaPixelId)});fbq('track','PageView');`}</Script>}
    </>
  );
}
