import { siteUrl } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
/** A stable address for link previews. The picture behind it is chosen in the dashboard. */
export async function GET() { return Response.redirect(new URL((await getSettings()).images.share || "/media/share.jpg", siteUrl()), 302); }
