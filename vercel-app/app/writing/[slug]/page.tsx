import Link from "next/link";
import { notFound } from "next/navigation";
import FavoriteButton from "@/components/favorite-button";
import RisingArticle from "@/components/rising-article";
import { getArticle, getRelatedArticles } from "@/lib/articles";

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) notFound();
  const relatedArticles = getRelatedArticles(slug, 3);

  return (
    <main className="scroll-stage">
      <div className="article-top-nav">
        <div className="scroll-nav-links">
          <Link className="back-link" href="/">
            ← 光环
          </Link>
          <Link className="back-link" href="/writing">
            文章
          </Link>
        </div>
        <FavoriteButton slug={slug} />
      </div>
      <RisingArticle
        title={article.title}
        category={article.category}
        date={article.date}
        contentHtml={article.contentHtml}
        related={relatedArticles}
      />
    </main>
  );
}
