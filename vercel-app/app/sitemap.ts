import type { MetadataRoute } from "next";
import posts from "../../content/posts.json";
import { SITE } from "@/lib/site";
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: SITE, lastModified: new Date() }, ...["projects","writing","now"].map(path=>({url:`${SITE}/${path}`,lastModified:new Date()})), ...posts.map((p) => ({ url: `${SITE}/writing/${p.slug}`, lastModified: p.date }))];
}
