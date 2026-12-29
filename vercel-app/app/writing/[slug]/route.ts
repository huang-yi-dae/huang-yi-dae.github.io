import { readFileSync } from "node:fs";
import { join } from "node:path";
import { notFound } from "next/navigation";
import about from "../../../../content/about.json";
import posts from "../../../../content/posts.json";
import { getArticle, getRelatedArticles } from "@/lib/articles";
import { articleBody } from "@/lib/article-document.mjs";
import { shell } from "@/lib/document.mjs";
import { SITE } from "@/lib/site";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return posts.map(({ slug }) => ({ slug }));
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) notFound();
  const styles = readFileSync(join(process.cwd(), "..", "styles.css"), "utf8") + "\n" +
    readFileSync(join(process.cwd(), "..", "typography.css"), "utf8");
  const html = shell({
    article: true, primary: true, path: `/writing/${slug}`, contact: about.contactEmail,
    title: `${article.title} · 黄毅 Dae`, description: article.title,
    published: posts.find(post => post.slug === slug)?.date,
    body: articleBody(article, getRelatedArticles(slug), { primary: true, site: SITE }),
    styles,
    scripts: `<script type="module">
      import { bindDisclosure, initAccountMenu } from "/scene-assets/navigation.mjs";
      import { initArticleToc } from "/scene-assets/article-toc.mjs";
      initArticleToc(document, bindDisclosure);
      initAccountMenu(document.querySelector(".account-menu"));
    </script>
    <script type="module">
      import { initFavorite } from "/scene-assets/favorite.mjs";
      initFavorite(document.querySelector(".article-favorite"));
    </script>`
  });
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
