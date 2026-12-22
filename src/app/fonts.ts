import localFont from "next/font/local";

export const latin = localFont({ src: "../fonts/inter.woff2", weight: "100 900", variable: "--font-latin", display: "swap", preload: true, fallback: ["Helvetica Neue", "Arial"] });
export const arabicDisplay = localFont({ src: "../fonts/alexandria-ar.woff2", weight: "100 900", variable: "--font-arabic-display", display: "swap", preload: false });
export const arabic = localFont({ src: [{ path: "../fonts/plex-ar-400.woff2", weight: "400" }, { path: "../fonts/plex-ar-600.woff2", weight: "600" }], variable: "--font-arabic", display: "swap", preload: false });
