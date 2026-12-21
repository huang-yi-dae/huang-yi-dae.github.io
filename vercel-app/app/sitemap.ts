import type { MetadataRoute } from "next";
import { getListedPosts } from "@/lib/articles";
import { SITE } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE, lastModified: new Date() },
    { url: `${SITE}/writing`, lastModified: new Date() },
    ...getListedPosts().map((post) => ({ url: `${SITE}/writing/${post.slug}`, lastModified: post.date || undefined })),
  ];
}
