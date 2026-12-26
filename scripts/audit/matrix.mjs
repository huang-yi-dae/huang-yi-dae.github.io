// Route, accessibility and viewport regression checks. Saves exact URLs and unedited browser screenshots.
import { chromium, firefox, webkit } from "playwright";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
const require = createRequire(import.meta.url);
const env = process.env, engine = env.ENGINE || "chromium", out = env.OUT || "audit-results";
const urls = { next: env.NEXT_URL || "http://127.0.0.1:4211", static: env.PAGES_URL || "http://127.0.0.1:4210" };
const launch = engine === "chromium" ? {
  executablePath: env.CHROMIUM_PATH,
  args: env.SOFTWARE_GL ? ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : []
} : engine === "webkit" ? { executablePath: webkit.executablePath() } : {};
const browser = await ({ chromium, firefox, webkit })[engine].launch({
  ...launch, ...(env.AUDIT_PROXY ? { proxy: { server: env.AUDIT_PROXY } } : {})
});
const articles = JSON.parse(readFileSync("content/posts.json", "utf8")).map(p => p.slug);
const views = [[1440,900],[390,844],[320,568],[768,1024],[1024,768],[1366,620],[844,390],[1280,720]];
const scenes = ["home","projects","writing","now"];
const accounts = ["sign-in","sign-up","reset-password","account","account/settings"];
const results = { engine, version: browser.version(), pages: [] };
const selected = (values, item) => !values || values.split(",").includes(String(item));
mkdirSync(out, { recursive: true });
const save = () => writeFileSync(out + "/matrix.json", JSON.stringify(results, null, 2));
const fail = r => r.error || r.errors.length || r.http !== 200 || r.h1 !== 1 || r.overflow > 1 || r.axe?.length;

try {
  for (const [stack, root] of Object.entries(urls)) {
    if (!selected(env.STACK, stack)) continue;
    const backup = stack === "static";
    const routes = [...scenes, ...articles, ...(backup ? [] : accounts)];
    for (const [w,h] of views) {
      if (!selected(env.WIDTHS, w)) continue;
      const primary = [1440,390,320].includes(w), touch = w < 430 || w === 844;
      const page = await browser.newPage({
        viewport: { width: w, height: h }, locale: "zh-CN", deviceScaleFactor: 1, hasTouch: touch,
        ...(engine === "firefox" ? {} : { isMobile: touch }),
        ignoreHTTPSErrors: !!env.AUDIT_PROXY
      });
      page.setDefaultTimeout(root.startsWith("https") ? 30000 : 8500);
      let r;
      page.on("pageerror", error => r.errors.push(error.message.slice(0, 220)));
      page.on("console", m => {
        if (m.type() === "error") r.errors.push(m.text().slice(0, 220));
        if (m.type() === "warning") r.warnings.push(m.text().slice(0, 140));
      });
      page.on("response", res => { if (res.status() >= 400) r.errors.push([res.status(), new URL(res.url()).pathname]); });
      page.on("requestfailed", req => {
        const reason = req.failure()?.errorText || "";
        if (!/aborted|cancelled|NS_BINDING_ABORTED/i.test(reason)) r.errors.push([reason, new URL(req.url()).pathname]);
      });
      for (const name of routes) {
        if (!selected(env.PAGES, name)) continue;
        if (!primary && !env.FULL && ![...scenes,"agent-fundamentals","step-5-preview-indexer","sign-up"].includes(name)) continue;
        const article = articles.includes(name);
        const path = name === "home" ? "/" : article ? "/writing/" + name + (backup ? ".html" : "") : "/" + name + (backup ? "/" : "");
        r = { stack, name, w, h, path, errors: [], warnings: [] };
        results.pages.push(r);
        try {
          const response = await page.goto(root + path + (env.REVISION ? "?v=" + env.REVISION : ""));
          r.http = response.status();
          r.url = page.url();
          await page.locator("h1").first().waitFor();
          await page.evaluate(() => document.fonts.ready);
          if (name === "home") await page.locator(".night-motion-toggle").waitFor();
          if (article) await page.locator(".toc-desktop [aria-current]").waitFor({state:"attached"});
          await page.waitForTimeout(name === "home" ? 800 : 120);
          Object.assign(r, await page.evaluate(() => {
            const all = sel => [...document.querySelectorAll(sel)];
            const box = e => { const b = e.getBoundingClientRect(); return [b.x,b.y,b.width,b.height].map(Math.round); };
            const shapes = ["header", ".night-copy", ".pet-head",".night-destinations",".night-motion-toggle",".scene-index",".scene-content",".article-toc","footer"];
            const boxes = Object.fromEntries(shapes.flatMap(sel => {
              const item = document.querySelector(sel);
              return item ? [[sel, box(item)]] : [];
            }));
            const clipped = all("main *,header *,footer *").filter(e =>
              !e.closest("svg,canvas,details:not([open]),.article-table,pre,.article-math,.sr-only") &&
              !e.matches(".night-home") && e.clientWidth && e.scrollWidth > e.clientWidth + 2 &&
              ["hidden","clip","visible"].includes(getComputedStyle(e).overflowX)
            ).map(e => [e.className || e.tagName, e.scrollWidth - e.clientWidth]).slice(0, 10);
            return {
              title: document.title, h1: all("h1").length, overflow: document.documentElement.scrollWidth - innerWidth,
              length: document.documentElement.scrollHeight, boxes, clipped,
              motion: document.querySelector(".night-motion-toggle")?.innerText,
              images: all(".article img").length, formulas: all(".article math").length, toc: all(".toc-desktop a").length,
              active: document.querySelector("header a[aria-current]")?.getAttribute("href"),
              articleBytes: document.querySelector(".article-content")?.textContent.length
            };
          }));
          if (env.SHOTS !== "0" && (primary || name === "home" || env.FULL)) {
            await page.screenshot({ path: `${out}/${stack}-${w}-${name.replace("/", "-")}.png` });
          }
          if (env.AXE !== "0" && primary && !name.startsWith("account")) {
            await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
            r.axe = await page.evaluate(async () => {
              const runOnly = { type: "tag", values: ["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"] };
              const { violations } = await window.axe.run(document, {runOnly});
              return violations.map(v => [v.id,v.impact,v.nodes.length,v.nodes[0]?.target]);
            });
          }
        } catch (error) { r.error = error.message.slice(0, 260); }
        if (fail(r)) console.error("CHECK", stack, w, name, r.error || r.axe, r.errors.slice(0,2));
      }
      await page.close();
      save();
      console.log(stack, w, results.pages.length);
    }
  }
} finally {
  save();
  await browser.close();
}
const bad = results.pages.filter(fail);
console.log(engine, results.version, "routes", results.pages.length, "axe", results.pages.filter(r => r.axe).length, "fail", bad.length);
if (bad.length) process.exitCode = 1;
