import Link from "next/link";
import projects from "../../content/projects.json";
import about from "../../content/about.json";

const articles = [
  ["behavioral-residual-heat", "学习与行动", "行为的残余热量", "2026.05"],
  ["purposeful-concept-expansion", "学习与行动", "没有明确目的的概念扩张", "2026.05"],
  ["mastery-is-not-ability", "学习与行动", "掌握感不是能力", "2026.06"],
  ["thinking-is-not-action", "学习与行动", "思考代替行动", "2026.05"],
  ["lagrange-duality", "技术笔记", "Where the Name ‘Lagrange Duality’ Comes From", "2026.03"]
];

export default function HomePage() {
  return (
    <main>
      <section className="intro">
        <div className="intro-copyblock">
          <p className="eyebrow">Dae / Independent developer</p>
          <h1>一些还在<br />变成现实的想法。</h1>
          <p className="intro-copy">我把学习、思考与行动里容易断掉的那一步，做成能亲手体验的 AI 系统。</p>
        </div>
        <div className="desk" aria-label="探索者工作台">
          <a className="desk-note note-build" href="#projects">
            <small>正在构建</small>
            <strong>把模糊意图<br />变成下一步</strong>
            <span>打开作品 ↓</span>
          </a>
          <a className="desk-note note-think" href="#writing">
            <small>最近在想</small>
            <strong>掌握感<br />不是能力</strong>
            <span>阅读文章 ↗</span>
          </a>
          {projects
            .filter((project) => project.desk)
            .map((project) => (
              <a key={project.order} className={`desk-note note-${project.slug}`} href={project.live} target="_blank" rel="noreferrer">
                <small>作品 / {project.order}</small>
                <strong>{project.en}</strong>
                <span>在线体验 ↗</span>
              </a>
            ))}
        </div>
      </section>

      <section id="projects" className="section">
        <p className="eyebrow">Selected work</p>
        <h2>作品</h2>
        <div className="projects">
          {projects.map((project) => (
            <article key={project.order} className={`project-card ${project.order === "02" ? "project-02" : ""}`}>
              <div className="project-order">/{project.order}</div>
              <div>
                <p className="eyebrow">{project.en}</p>
                <h3>{project.name}</h3>
                <p className="project-description">{project.description}</p>
                <p>{project.detail}</p>
                <div className="tags">{project.tags.map((tag) => <span key={tag}>{tag}</span>)}</div>
                <p className="links">
                  <a href={project.repo}>源码 ↗</a>
                  {project.live ? (
                    <a href={project.live}>打开作品 ↗</a>
                  ) : (
                    <span className="link-muted">暂无在线演示</span>
                  )}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section id="writing" className="section writing">
        <p className="eyebrow">Writing</p>
        <h2>思考与笔记</h2>
        <p className="section-copy">关于学习如何发生、行动如何延续，以及我在技术学习中留下的解释。</p>
        <div className="article-grid">
          {articles.map(([slug, category, title, date]) => (
            <Link className="article-card" href={`/writing/${slug}`} key={slug}>
              <span>{category}</span>
              <h3>{title}</h3>
              <small>{date}</small>
            </Link>
          ))}
        </div>
      </section>

      <section id="about" className="about">
        <p className="eyebrow">{about.eyebrow}</p>
        <h2>{about.heading}</h2>
        <p>{about.intro}</p>
        {about.principles.map((line) => (
          <p key={line}>{line}</p>
        ))}
        <h3 className="about-subheading">{about.nowHeading}</h3>
        <ul className="about-list">
          {about.now.map((item) => (
            <li key={item.title}>
              <strong>{item.title}</strong>
              <span>{item.detail}</span>
            </li>
          ))}
        </ul>
        <h3 className="about-subheading">{about.stackHeading}</h3>
        <div className="about-stack">
          {about.stack.map((item) => (
            <span key={item}>{item}</span>
          ))}
        </div>
        <p>
          {about.closing.split(about.afdianLabel).map((part, index, parts) => (
            <span key={index}>
              {part}
              {index < parts.length - 1 ? (
                <a href={about.afdianUrl} target="_blank" rel="noreferrer">
                  {about.afdianLabel}
                </a>
              ) : null}
            </span>
          ))}
        </p>

        <div className="about-contact-row">
          <span className="contact-label">联系我 / Contact:</span>
          <a className="contact-link" href={`mailto:${about.contactEmail}`}>
            {about.contactEmail} ↗
          </a>
          <span className="contact-sep">/</span>
          <a className="contact-link" href={about.githubUrl} target="_blank" rel="noreferrer">
            GitHub ↗
          </a>
        </div>
      </section>
    </main>
  );
}

