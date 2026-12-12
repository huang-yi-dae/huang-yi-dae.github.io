import Link from "next/link";
import { notFound } from "next/navigation";
import FavoriteButton from "@/components/favorite-button";
import RisingArticle from "@/components/rising-article";
import SilkScrollShell from "@/components/silk-scroll-shell";
import { getArticle, getRelatedArticles } from "@/lib/articles";

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = getArticle(slug);
  if (!article) notFound();
  const relatedArticles = getRelatedArticles(slug, 3);

  return (
    <SilkScrollShell
      variant="article"
      nav={
        <>
          <div className="scroll-nav-links">
            <Link className="back-link" href="/" prefetch>
              ← 光环
            </Link>
            <Link className="back-link" href="/writing" prefetch>
              文章
            </Link>
          </div>
          <FavoriteButton slug={slug} />
        </>
      }
    >
      <RisingArticle
        title={article.title}
        category={article.category}
        date={article.date}
        contentHtml={article.contentHtml}
        related={relatedArticles}
      />
    </SilkScrollShell>
  );
}
