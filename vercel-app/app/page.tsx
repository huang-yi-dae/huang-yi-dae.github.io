import type { Metadata } from "next";
import Link from "next/link";
import projects from "../../content/projects.json";
import about from "../../content/about.json";
import { getListedPosts } from "@/lib/articles";
import { fmtDate, pageMetadata } from "@/lib/site";

export const metadata: Metadata = {
  ...pageMetadata({ title: "黄毅（Dae）· Agent infra 开发者", path: "/" }),
  title: { absolute: "黄毅（Dae）· Agent infra 开发者" },
};
export const revalidate = 3600;
const UPDATED = new Date().toISOString().slice(0, 10);
const featuredSlugs = ["gradus", "agentsradar", "agentsearch", "zhiheng"];
const featured = featuredSlugs.map((s) => projects.find((p) => p.slug === s)!).filter(Boolean);
const lab = projects.filter((p) => !featuredSlugs.includes(p.slug));
const sortedPosts = [...getListedPosts()].sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0) || b.date.localeCompare(a.date));

function liveLabel(p: (typeof projects)[number]) {
  if (p.live) return <a href={p.live}>打开作品 ↗</a>;
  if (p.slug === "agentsearch") return <a href={p.repo}>CLI 用法 ↗</a>;
  return <a href={p.repo}>README ↗</a>;
}

export default function HomePage() {
  return (
    <main>
      <section className="intro">
        <div className="intro-copyblock">
          <p className="eyebrow">黄毅（Dae）· 中国矿业大学 大三 · Agent infra</p>
          <h1 className="hero-title">一些还在<br />变成现实的想法。</h1>
          <p className="lede intro-copy">我把学习、思考与行动里容易断掉的那一步，做成能亲手体验的 AI 系统。</p>
          <p className="status"><span className="dot" aria-hidden /> 2027 春/夏实习求职中 · 上海 / 杭州 / 苏州 · 更新于 {UPDATED}</p>
          <div className="cta">
            <a className="btn btn-primary" href="https://gradus.dpdns.org/" target="_blank" rel="noopener noreferrer">体验 Gradus ↗</a>
            <a className="btn" href="mailto:dae201459@gmail.com">发邮件</a>
          </div>
        </div>
        <div className="desk" aria-label="探索者工作台">
          <a className="desk-note note-build" href="#projects"><small>正在构建</small><strong>把模糊意图<br />变成下一步</strong><span>打开作品 ↓</span></a>
          <a className="desk-note note-think" href="#writing"><small>最近在想</small><strong>掌握感<br />不是能力</strong><span>阅读文章 ↗</span></a>
          {projects.filter((project) => project.desk).map((project) => (
            <a key={project.order} className={`desk-note note-${project.slug}`} href={project.live} target="_blank" rel="noreferrer"><small>作品 / {project.order}</small><strong>{project.en}</strong><span>在线体验 ↗</span></a>
          ))}
        </div>
      </section>

      <section id="projects" className="section">
        <p className="eyebrow">Selected work</p><h2>作品</h2>
        <div className="projects featured-grid">
          {featured.map((project) => (
            <article key={project.order} className="project-card">
              <div className="project-order">/{project.order}</div>
              <div>
                <p className="eyebrow">{project.en}</p><h3>{project.name}</h3>
                <p className="project-description tagline">{project.description}</p>
                <details className="detail"><summary>展开详细说明</summary><p>{project.detail}</p></details>
                <div className="tags">{project.tags.slice(0, 3).map((tag) => <span key={tag}>{tag}</span>)}</div>
                <p className="links card-links"><a href={project.repo}>源码 ↗</a>{liveLabel(project)}</p>
              </div>
            </article>
          ))}
        </div>
        <details className="more">
          <summary>更多实验与工具（{lab.length}）</summary>
          <ul className="lab-list">
            {lab.map((p) => (
              <li key={p.slug}>
                <h3>{p.name} {p.slug === "qwen3raglab" ? <span className="tag-neg">Negative result</span> : null}</h3>
                <p>{p.slug === "qwen3raglab" ? "3 个 LoRA 均未过验收；保留了归因与复现脚本。" : p.description}</p>
                <p className="links card-links"><a href={p.repo}>源码 ↗</a>{liveLabel(p)}</p>
              </li>
            ))}
          </ul>
        </details>
      </section>

      <section id="opensource" className="section opensource">
        <p className="eyebrow">Open source</p><h2>开源与社区</h2>
        <p className="opensource-item"><a href="https://github.com/volcengine/OpenViking/pull/3019" target="_blank" rel="noreferrer">OpenViking #3019 · 已合并 ↗</a></p>
        <p>修复向量数据库模块在 Windows 11 上遇到的 platform.machine() 空值和循环导入问题。</p>
        <p>Datawhale 助教：设计 C++ LLM Engine 课程 Task02。</p>
      </section>

      <section id="map" className="section">
        <p className="eyebrow">Capability map</p><h2>Agent infra 能力地图</h2>
        <div className="table-wrap"><table className="map-table">
          <thead><tr><th>层</th><th>我做过什么</th><th>证据</th></tr></thead>
          <tbody>
            <tr><td>工具接入（MCP）</td><td>Gradus 支持 MCP 接入；agents-radar 对外提供 MCP 工具</td><td><a href="https://github.com/huang-yi-dae/Gradus">Gradus 仓库</a> · <a href="https://github.com/huang-yi-dae/agents-radar">agents-radar 仓库</a></td></tr>
            <tr><td>检索路由</td><td>agent-search：统一检索入口 + HTTP 402 按次计费；qwen3-rag-lab：两层 RAG</td><td><a href="https://github.com/huang-yi-dae/agent-search">agent-search</a> · <a href="https://github.com/huang-yi-dae/qwen3-rag-lab">qwen3-rag-lab</a></td></tr>
            <tr><td>运行时与沙箱</td><td>文章《为什么绑定一个文件夹不算沙箱》；SGLang 离线 Agent runtime（进行中，2027-01 黑客松）</td><td><Link href="/writing/why-binding-a-folder-is-not-a-sandbox">文章</Link></td></tr>
            <tr><td>可信与可观测</td><td>ZhiHeng：live/cache/fixture/本地降级分级；CS336 Lab：REAL/SIMULATION 分级</td><td><a href="https://github.com/huang-yi-dae/zhiyan">ZhiHeng</a> · <a href="https://github.com/huang-yi-dae/cs336-lab">CS336 Lab</a></td></tr>
          </tbody>
        </table></div>
        <p>我的共同做法：不掩饰来源与失败，把 live / cache / fixture、REAL / SIMULATION 分开标注。</p>
      </section>

      <section id="writing" className="section writing">
        <p className="eyebrow">Writing</p><h2>思考与笔记</h2>
        <p className="section-copy">关于学习如何发生、行动如何延续，以及我在技术学习中留下的解释。</p>
        <div className="article-grid">
          {sortedPosts.map((p) => (
            <Link className={`article-card${p.featured ? " is-featured" : ""}`} href={`/writing/${p.slug}`} key={p.slug} prefetch={false}>
              <span>{p.series || p.tag}</span>
              <h3 lang={p.lang}>{p.title}</h3>
              <small><time dateTime={p.date}>{p.date ? fmtDate(p.date) : ""}</time></small>
            </Link>
          ))}
        </div>
      </section>

      <section id="about" className="about">
        <p className="eyebrow">{about.eyebrow}</p><h2>{about.heading}</h2>
        <p className="status">2027 年春/夏我在找 Agent infra 方向的实习，上海、杭州、苏州。</p>
        <p>{about.intro}</p>
        <ul>{about.principles.map((line) => <li key={line}>{line}</li>)}</ul>
        <h3 className="about-subheading">Now · {about.nowHeading}（更新于 {UPDATED}）</h3>
        <ul className="about-list">
          {about.now.map((item) => (
            <li key={item.title}><strong>{item.title}</strong><span>{item.detail}</span>
              {"linkUrl" in item && item.linkUrl ? <a href={item.linkUrl} target="_blank" rel="noreferrer">{item.linkLabel}</a> : null}
            </li>
          ))}
        </ul>
        <h3 className="about-subheading">{about.stackHeading}</h3>
        <div className="about-stack">{about.stack.map((item) => <span key={item}>{item}</span>)}</div>
        <div className="about-contact-row">
          <span className="contact-label">联系我 / Contact:</span>
          <a className="contact-link" href={`mailto:${about.contactEmail}`}>{about.contactEmail} ↗</a>
          <span className="contact-sep">/</span>
          <a className="contact-link" href={about.githubUrl} target="_blank" rel="noreferrer">GitHub ↗</a>
        </div>
      </section>
    </main>
  );
}
