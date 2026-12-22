import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return { name: "SEHTAK | صحتك", short_name: "SEHTAK", start_url: "/", display: "standalone", background_color: "#080808", theme_color: "#080808", icons: [{ src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" }] };
}
