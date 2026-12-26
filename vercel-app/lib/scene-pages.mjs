// Shared HTML for the static build and Next.js server rendering.
const escape = (value) => String(value ?? "").replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const external = (url, label, project = "") => `<a class="scene-link" href="${escape(url)}" target="_blank" rel="noopener noreferrer"><span>${escape(label)}</span>${project ? `<span class="sr-only"> · ${escape(project)}</span>` : ""} <span aria-hidden="true">↗</span></a>`;
const date = (value) => String(value).slice(0, 7).replace("-", ".");
const order = ["gradus", "agentsradar", "agentsearch", "zhiheng"];
const art = {
 writing: `<svg viewBox="0 0 500 410" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="lamp" x1="240" y1="45" x2="420" y2="364" gradientUnits="userSpaceOnUse"><stop stop-color="#f9df99" stop-opacity=".85"/><stop offset="1" stop-color="#f9df99" stop-opacity="0"/></linearGradient></defs><path d="M215 102L96 367H460L300 102Z" fill="url(#lamp)"/><path d="M47 348Q220 342 460 355" stroke="#756b6c" stroke-width="2" stroke-linecap="round"/><g transform="rotate(-8 225 249)"><rect x="100" y="137" width="256" height="206" rx="10" fill="#a19aa8" opacity=".3" transform="translate(7 8)"/><path d="M99 145Q170 130 226 152Q288 130 351 145V332Q288 315 226 335Q168 315 99 332Z" fill="#fcf8eb" stroke="#463d48" stroke-width="2.5"/><path d="M225 151V335" stroke="#b8a9a5" stroke-width="2"/><path d="M119 176L203 175M118 190L199 189M117 205L202 204M116 238L201 237M115 251L185 250M114 265L199 265M114 279L187 278M248 175L326 174M247 190L324 190M246 205L315 205M247 265L325 264M247 280L308 279M246 295L326 294" stroke="#bdb2b2" stroke-width="2.3" stroke-linecap="round"/><path d="M120 222Q151 216 169 223" stroke="#9a5647" stroke-width="3" stroke-linecap="round"/><path d="M256 225L273 243L299 215L321 234" stroke="#837d9d" stroke-width="2.6" stroke-linejoin="round"/><circle cx="273" cy="243" r="3" fill="#837d9d"/><circle cx="299" cy="215" r="3" fill="#837d9d"/><path d="M223 335L218 365L228 355L237 365L234 331" fill="#ab7061"/></g><g transform="rotate(21 370 280)"><rect x="367" y="230" width="12" height="106" rx="4" fill="#4f4754"/><path d="M367 335L373 352L379 335" fill="#d9b587" stroke="#4f4754"/><path d="M367 244H379" stroke="#f6ead0" stroke-width="2"/></g><path d="M300 95Q330 40 381 56L406 93L307 125Z" fill="#6d687e" stroke="#413c50" stroke-width="2.3"/><path d="M307 125Q356 133 406 93" stroke="#f1d391" stroke-width="4"/><path d="M364 59L393 34L432 45L440 341M403 343H478" stroke="#494556" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="393" cy="34" r="7" fill="#9f94b2"/><path d="M59 277H91L86 329Q75 340 64 329Z" fill="#b5a8c8" stroke="#544a60" stroke-width="2"/><path d="M91 287Q107 284 103 302Q100 311 88 311" stroke="#544a60" stroke-width="2"/><path d="M66 267Q61 255 69 242M80 267Q75 255 82 241" stroke="#a29792" stroke-width="1.7" stroke-linecap="round" stroke-dasharray="3 5"/></svg>`,
 projects: `<svg viewBox="0 0 500 410" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="grid" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" stroke="#8b9b94" stroke-opacity=".19" stroke-width="1"/></pattern></defs><rect x="33" y="37" width="425" height="330" rx="15" fill="#d6dfd3"/><rect x="33" y="37" width="425" height="330" rx="15" fill="url(#grid)"/><path d="M57 353Q258 348 440 354" stroke="#64756a" stroke-width="2" stroke-linecap="round"/><g transform="rotate(-5 246 176)"><rect x="96" y="84" width="316" height="203" rx="13" fill="#7c8a7c" opacity=".23" transform="translate(6 8)"/><rect x="96" y="84" width="316" height="203" rx="13" fill="#303f43" stroke="#2a3638" stroke-width="2.5"/><rect x="108" y="99" width="292" height="170" rx="6" fill="#1b2c35" stroke="#72867c" stroke-width="1.5"/><circle cx="121" cy="110" r="3" fill="#c68468"/><circle cx="131" cy="110" r="3" fill="#d6bd72"/><circle cx="141" cy="110" r="3" fill="#9cb69b"/><path d="M119 124H390" stroke="#536969" stroke-width="1"/><path d="M126 135L134 141L126 147M142 146H155M170 141H229M137 155H181M192 155H267M137 169H172M185 169H220M137 183H245M126 197H160M168 197H211M137 211H225M137 225H199" stroke="#9fc1b2" stroke-width="3.3" stroke-linecap="round"/><path d="M170 141H194M192 155H221M185 169H199M168 197H183" stroke="#e0bd7c" stroke-width="3.3" stroke-linecap="round"/><path d="M294 148H318V180H342M318 180V215H354" stroke="#d0ab76" stroke-width="1.8" stroke-linecap="round" stroke-dasharray="4 4"/><rect x="342" y="164" width="37" height="31" rx="5" fill="#57736c" stroke="#b3c9a9"/><rect x="350" y="200" width="37" height="31" rx="5" fill="#57736c" stroke="#b3c9a9"/><rect x="277" y="137" width="28" height="22" rx="4" fill="#57736c" stroke="#b3c9a9"/><path d="M221 286L213 312H294L286 286" fill="#88978b" stroke="#40564b" stroke-width="2"/><path d="M188 321H320" stroke="#40564b" stroke-width="7" stroke-linecap="round"/></g><g transform="rotate(-9 110 291)"><path d="M58 247L159 241L166 338L67 341Z" fill="#efd99b" stroke="#8e835e" stroke-width="1.6"/><path d="M87 250L126 246L128 260L87 263Z" fill="#ece5ca"/><path d="M82 276H139M81 288H126M80 301H137" stroke="#837851" stroke-width="2" stroke-linecap="round"/><path d="M83 316L90 323L105 307" stroke="#597b64" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g><g transform="rotate(8 363 315)"><rect x="320" y="292" width="112" height="56" rx="6" fill="#f1ebdc" stroke="#657269" stroke-width="1.7"/><path d="M331 306H419M331 316H419M332 326H419M347 336H404" stroke="#a1a79a" stroke-width="4" stroke-linecap="round" stroke-dasharray="5 4"/></g><path d="M65 65L77 65M71 59V71M438 72L450 72M444 66V78" stroke="#bda775" stroke-width="2" stroke-linecap="round"/></svg>`,
 now: `<svg viewBox="0 0 500 410" fill="none" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><path d="M54 344Q263 339 455 349" stroke="#a79577" stroke-width="2" stroke-linecap="round"/><g transform="rotate(-5 220 225)"><rect x="111" y="82" width="250" height="257" rx="12" fill="#b6a287" opacity=".27" transform="translate(7 8)"/><rect x="111" y="82" width="250" height="257" rx="12" fill="#fff8e5" stroke="#8c785c" stroke-width="2.4"/><path d="M111 133H361V98Q361 82 345 82H127Q111 82 111 98Z" fill="#d4ad72"/><path d="M155 93V72M208 93V72M262 93V72M315 93V72" stroke="#655748" stroke-width="6" stroke-linecap="round"/><path d="M134 156H338M134 198H338M134 240H338M134 282H338M175 156V324M216 156V324M257 156V324M298 156V324" stroke="#cbbc9b" stroke-width="1.6"/><path d="M149 175L155 183L166 169M190 217L196 225L207 210M271 260L277 268L288 253" stroke="#718f6e" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="319" cy="304" r="15" stroke="#ba795c" stroke-width="2.5"/><path d="M147 111H324" stroke="#fff1d7" stroke-width="2" stroke-dasharray="13 5"/></g><g transform="rotate(10 358 259)"><rect x="300" y="200" width="145" height="105" rx="5" fill="#e8d9ed" stroke="#877b90" stroke-width="1.5"/><rect x="339" y="190" width="61" height="20" rx="2" fill="#f6e7b9" opacity=".85"/><path d="M318 227H425M318 245H403M318 264H426M318 282H390" stroke="#a392ad" stroke-width="2" stroke-linecap="round"/><path d="M320 226L325 231L335 221" stroke="#857d94" stroke-width="2.6"/></g><g transform="rotate(-18 78 268)"><path d="M70 212H80V324L75 338L70 324Z" fill="#ad745b" stroke="#7b5e4c" stroke-width="1.5"/><path d="M70 324L75 338L80 324" fill="#e7ca96"/></g><path d="M390 94Q410 67 431 94M410 73V52" stroke="#bfa971" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="4 5"/><circle cx="410" cy="104" r="24" fill="#e6c77f" opacity=".66"/></svg>`
};
const sceneMeta = {
  writing: ["02", "Writing", "思考与笔记", "关于学习如何发生、行动如何延续，以及我在技术学习中留下的解释。"],
  projects: ["01", "Projects", "作品", "把想法变成可以打开、使用和验证的东西。"],
  now: ["03", "Now", "正在做的事", "我正在学习、构建和探索的方向。"]
};

function home({ projects, about, updated, links }) {
  const page = key => escape(links[key]);
  const gradus = projects.find(project => project.slug === "gradus");
  const destinations = [
    ["projects", "01 / BUILD", "作品"],
    ["writing", "02 / THINK", "思考与笔记"],
    ["now", "03 / NOW", "正在做的事"]
  ];
  return `<section class="scene-page night-home" data-scene="night"
      data-legacy-projects="${page("projects")}" data-legacy-writing="${page("writing")}" data-legacy-about="${page("now")}">
    <div class="night-image" aria-hidden="true"><canvas class="character-motion" aria-hidden="true"></canvas></div>
    <div class="night-shade" aria-hidden="true"></div><div class="night-stars" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>
    <div class="night-inner">
      <div class="night-copy">
        <p class="scene-kicker"><span></span> DAE · PERSONAL SPACE</p>
        <p class="night-identity">黄毅（Dae） · 中国矿业大学 大三 · Agent infra</p>
        <h1>一些还在<br>变成现实的想法。</h1>
        <p class="night-intro">我把学习、思考与行动里容易断掉的那一步，<br class="desktop-break">做成能亲手体验的 AI 系统。</p>
        <p class="night-status"><span></span> 2027 春 / 夏实习求职中 · 上海 / 杭州 / 苏州</p>
        <nav class="night-destinations" aria-label="探索个人空间">
          ${destinations.map(([key, index, label]) => `<a href="${page(key)}"><small>${index}</small><strong>${label} <i aria-hidden="true">↗</i></strong></a>`).join("")}
        </nav>
        <div class="night-contact">
          ${gradus?.live ? external(gradus.live, "体验 Gradus") : ""}
          <a class="scene-link" href="mailto:${escape(about.contactEmail)}"><span>发邮件</span> <span aria-hidden="true">↗</span></a>
        </div>
      </div>
      <div class="night-bottom">
        <div class="scene-index" aria-hidden="true"><span>00</span> / 03 <i></i> ${escape(updated)}</div>
        <button class="night-motion-toggle" type="button" hidden><span aria-hidden="true">Ⅱ</span><span>暂停动效</span></button>
        <div class="night-caption" aria-hidden="true"><span class="caption-star">✧</span><span>FIELD NOTES<br><small>夜色里的片刻</small></span></div>
      </div>
    </div>
    <button class="pet-head" type="button" aria-label="轻轻摸摸她的头" hidden><span aria-hidden="true">✧</span></button>
    <span class="pet-feedback sr-only" role="status"></span>
  </section>`;
}

function writing({ posts, links }) {
  const sorted = [...posts].sort((a,b) => Number(!!b.featured) - Number(!!a.featured) || b.date.localeCompare(a.date));
  return `<div class="scene-content manuscript" role="region" aria-label="文章目录">
    <div class="scene-panel-heading"><span>文章目录</span><small>${sorted.length} 篇</small></div>
    <div class="scene-article-list">${sorted.map((post, index) => `
      <a href="${escape(links.article(post.slug))}" class="scene-article-row">
        <span class="row-number" aria-hidden="true">${String(index + 1).padStart(2,"0")}</span>
        <div>
          <span class="scene-category" data-category="${escape(post.tag)}">${escape(post.series || post.tag)}</span>
          <h2 lang="${escape(post.lang || "zh-CN")}">${escape(post.title)}</h2>
        </div>
        <time datetime="${escape(post.date)}">${date(post.date)}</time>
        <span class="row-arrow" aria-hidden="true">↗</span>
      </a>`).join("")}
    </div>
  </div>`;
}

function projectRow(project, index) {
  const { name, repo, live, slug, description, detail, tags } = project;
  const label = live ? "打开作品" : slug === "agentsearch" ? "CLI 用法" : "README";
  return `<article class="scene-project-row">
    <span class="project-index" aria-hidden="true">[${String(index + 1).padStart(2,"0")}]</span>
    <div>
      <h2>${escape(name)}</h2>
      <p>${escape(description)}</p>
      <details>
        <summary>详细说明<span class="sr-only"> · ${escape(name)}</span></summary>
        <p>${escape(detail)}</p>
        <div class="scene-project-tags">${tags.map(tag => `<span>${escape(tag)}</span>`).join("")}</div>
      </details><div class="scene-project-links">
        ${external(repo, "源码", name)}
        ${external(live || repo + "#readme", label, name)}
      </div>
    </div>
  </article>`;
}

function projects({ projects: all }) {
  const featured = order.map(slug => all.find(project => project.slug === slug)).filter(Boolean);
  const lab = all.filter(project => !order.includes(project.slug));
  return `<div class="scene-content project-journal" role="region" aria-label="作品列表">
    <div class="scene-panel-heading"><span>精选作品</span><small>${featured.length} 个</small></div>
    <div class="project-scene-list">${featured.map(projectRow).join("")}</div>
    <details class="scene-lab">
      <summary>更多实验与工具（${lab.length}）</summary>
      <div>${lab.map((project,index) => projectRow(project, index + featured.length)).join("")}</div>
    </details>
  </div>`;
}

function now({ about, updated }) {
  return `<div class="scene-content now-journal" role="region" aria-label="进行中">
    <div class="scene-panel-heading"><span>进行中</span><small>${escape(updated)}</small></div>
    <ol class="scene-now-list">${about.now.map((item,index) => `<li>
      <span class="now-index" aria-hidden="true">${String(index + 1).padStart(2,"0")}</span>
      <div><h2>${escape(item.title)}</h2><p>${escape(item.detail)}</p>
        ${item.linkUrl ? external(item.linkUrl, item.linkLabel.replace(/\s*↗$/, "")) : ""}
      </div>
    </li>`).join("")}</ol>
    <a class="scene-link scene-mail" href="mailto:${escape(about.contactEmail)}"><span>${escape(about.contactEmail)}</span> <span aria-hidden="true">↗</span></a>
  </div>`;
}

export function renderScene(kind, data) {
  if (kind === "home") return home(data);
  const [n, en, title, description] = sceneMeta[kind];
  const renderContent = { writing, projects, now }[kind];
  return `<section class="scene-page room-scene room-${kind}" data-scene="${kind}">
    <div class="room-inner">
      <div class="room-copy">
        <p class="scene-kicker"><span></span> ${n} / ${en.toUpperCase()}</p>
        <h1>${title}</h1><p class="room-description">${description}</p>
        <div class="room-art">${art[kind]}</div>
        <div class="room-label" aria-hidden="true"><span>DAE'S FIELD NOTES</span><span>${n} / 03</span></div>
      </div>
      ${renderContent(data)}
    </div>
  </section>`;
}
