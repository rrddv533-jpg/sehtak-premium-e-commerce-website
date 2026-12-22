import { Shelf } from "@/components/site/shelf";
import { getDict } from "@/content";
export default async function NotFound() {
  const [en, ar] = await Promise.all([getDict("en"), getDict("ar")]);
  const t = (d: typeof en) => ({ title: d["404.title"], body: d["404.body"], shop: d["nav.shop"], home: d["common.home"] });
  return <Shelf en={t(en)} ar={t(ar)} />;
}
