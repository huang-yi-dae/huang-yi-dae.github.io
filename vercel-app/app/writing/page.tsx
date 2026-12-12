import Link from "next/link";
import SilkScrollShell from "@/components/silk-scroll-shell";
import { getAllArticles } from "@/lib/articles";

export default function WritingPage() {
  const articles = getAllArticles();

  return (
    <SilkScrollShell
      variant="index"
      nav={
        <Link className="back-link" href="/" prefetch>
          ← 光环
        </Link>
      }
    >
      <div className="writing-index-inner">
        <p className="eyebrow">Writing</p>
        <h1>思考与笔记</h1>
        <p className="section-copy writing-lead">关于学习如何发生、行动如何延续，以及我在技术学习中留下的解释。</p>
        <div className="article-grid">
          {articles.map((article) => (
            <Link className="article-card" href={`/writing/${article.slug}`} key={article.slug} prefetch>
              <span>{article.category}</span>
              <h3>{article.title}</h3>
              <small>{article.date}</small>
            </Link>
          ))}
        </div>
      </div>
    </SilkScrollShell>
  );
}
