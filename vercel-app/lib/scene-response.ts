// The four public scenes have no personalized server output. Keep the account
// request separate and load only the modules needed by the visible scene.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import about from "../../content/about.json";
import posts from "../../content/posts.json";
import projects from "../../content/projects.json";
import { renderScene } from "./scene-pages.mjs";
import { shell } from "./document.mjs";

const meta = {
  home: ["黄毅（Dae）· Agent infra 开发者", "中国矿业大学大三，方向 Agent infra。作品：Gradus、agents-radar、agent-search。正在学习 SGLang，寻找 2027 春/夏实习。"],
  projects: ["作品 · 黄毅 Dae", "Dae 的作品与实验。"],
  writing: ["思考与笔记 · 黄毅 Dae", "学习、行动与技术笔记。"],
  now: ["正在做的事 · 黄毅 Dae", "我正在学习、构建和探索的方向。"]
};

export function sceneResponse(kind: keyof typeof meta) {
  const home = kind === "home";
  const [title, description] = meta[kind];
  const html = renderScene(kind, {
    projects, posts, about,
    updated: new Date().toISOString().slice(0,10),
    links: {
      projects: "/projects", writing: "/writing", now: "/now",
      article: (slug: string) => `/writing/${slug}`
    }
  });
  const styles = readFileSync(join(process.cwd(), "..", "styles.css"), "utf8") + "\n" +
    (home ? readFileSync(join(process.cwd(), "..", "night.css"), "utf8") :
            readFileSync(join(process.cwd(), "..", "scenes.css"), "utf8"));
  const scripts = `<script type="module">
    import { initAccountMenu, initRoom } from "/scene-assets/navigation.mjs";
    initAccountMenu(document.querySelector(".account-menu"));
    ${home ? "" : 'initRoom(document.querySelector(".room-scene"));'}
  </script>${home ? `<script type="module">
    import { initSceneEffects } from "/scene-assets/scene-effects.mjs?v=wallpaper-20261231";
    initSceneEffects(document.querySelector(".night-home"));
  </script>` : ""}`;

  const document = shell({
    title, description, contact: about.contactEmail, scene: true, primary: true, styles, scripts,
    path: home ? "/" : "/" + kind,
    body: `<main id="main" tabindex="-1" class="scene-main">${html}</main>`
  });
  return new Response(document, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
