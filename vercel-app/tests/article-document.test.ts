import { describe, expect, it } from "vitest";
import { GET, generateStaticParams } from "../app/writing/[slug]/route";
import { articleBody } from "../lib/article-document.mjs";
import { getArticle, getRelatedArticles } from "../lib/articles";
import { SITE } from "../lib/site";
import posts from "../../content/posts.json";

describe("public article documents", () => {
  it("builds only published slugs and leaves personalized state out of the response", async () => {
    expect(generateStaticParams()).toEqual(posts.map(({ slug }) => ({ slug })));
    for (const { slug, date, title } of posts) {
      const url = SITE + "/writing/" + slug;
      const result = await GET(new Request(url), { params: Promise.resolve({ slug }) });
      const html = await result.text();
      expect(result.headers.get("content-type")).toContain("text/html");
      expect(html).toContain(`rel="canonical" href="${url}"`);
      expect(html).toContain(`property="article:published_time" content="${date}"`);
      expect(html).toContain(`<title>${title} · 黄毅 Dae</title>`);
      expect(html).toContain(`data-article="${slug}"`);
      expect(html).toContain(getArticle(slug)!.contentHtml);
      expect(html).toContain("initArticleToc");
      expect(html).toContain("initFavorite");
      expect(html).not.toContain("取消收藏");
      expect(html).not.toContain("/_next/");
      expect(html).not.toContain("night.webp");
      for (const suggestion of getRelatedArticles(slug)) {
        expect(html).toContain(`href="/writing/${suggestion.slug}"`);
      }
    }
  });

  it("uses local .html links and keeps the Pages favorite link on the primary site", () => {
    const post = getArticle("agent-fundamentals")!;
    const other = getRelatedArticles(post.slug)[0];
    const html = articleBody({ ...post, title: "<title> &" }, [other], { site: SITE });
    expect(html).toContain(`href="${other.slug}.html"`);
    expect(html).toContain(`href="${SITE}/writing/${post.slug}"`);
    expect(html).toContain("&lt;title&gt; &amp;");
    expect(html).not.toContain("data-article=");
  });
});
