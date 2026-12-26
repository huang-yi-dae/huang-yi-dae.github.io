import "../../../../typography.css";
import Link from "next/link";
import { notFound } from "next/navigation";
import FavoriteButton from "@/components/favorite-button";
import ArticleTocControls from "@/components/article-toc-controls";
import type { Metadata } from "next";
import { getArticle, getRelatedArticles } from "@/lib/articles";
import posts from "../../../../content/posts.json";
export const dynamicParams = false;

export function generateStaticParams() {
  return posts.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = posts.find((p) => p.slug === slug);
  if (!post) return {};
  return { title: post.title, alternates: { canonical: `/writing/${slug}` }, openGraph: { type: "article", url: `/writing/${slug}`, publishedTime: post.date, title: post.title } };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = getArticle(slug);

  if (!article) notFound();

  const relatedArticles = getRelatedArticles(slug, 3);

  return (
    <main className="article-wrap">
      <ArticleTocControls slug={slug} />
      <div className="article-top-nav">
        <Link prefetch={false} className="back-link" href="/writing">
          ← 返回文章列表
        </Link>
        <FavoriteButton slug={slug} />
      </div>
      <article className="article">
        <p className="eyebrow">
          <span data-category={article.category}>{article.category}</span>
          {article.date ? ` · ${article.date}` : ""}
        </p>
        <h1 lang={article.lang}>{article.title}</h1>
        <div
          className="article-content"
          lang={article.lang}
          dangerouslySetInnerHTML={{ __html: article.contentHtml }}
        />
      </article>

      {relatedArticles.length > 0 && (
        <section className="related-articles" id="related-articles">
          <p className="eyebrow">Related Articles</p>
          <h2>相关阅读</h2>
          <div className="related-grid">
            {relatedArticles.map((rel) => (
              <Link
                key={rel.slug}
                prefetch={false}
                href={`/writing/${rel.slug}`}
                className="related-card"
              >
                <span data-category={rel.category}>{rel.category}</span>
                <h3>{rel.title}</h3>
                <small>{rel.date}</small>
              </Link>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
