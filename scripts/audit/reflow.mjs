// Exercise text enlargement independently from the small CSS viewport.
import { launch, origins, route, screen, screens, ENGINE } from "./browser.mjs";
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
const articles = JSON.parse(readFileSync("content/posts.json","utf8")).map(p => "writing/" + p.slug);
const browser = await launch(), failures = [];
let count = 0;

function inspect() {
  const all = sel => [...document.querySelectorAll(sel)];
  const errors = [];
  const box = e => e.getBoundingClientRect();
  if (document.documentElement.scrollWidth > innerWidth + 1) errors.push("page width");
  for (const e of all("header *,main *,footer *")) {
    if (!e.clientWidth || e.closest("svg,.sr-only,.toc-current,.article-table,pre,.article-math,annotation,math")) continue;
    if (e.matches(".night-home,.night-stars,.night-image,.night-shade,.room-art,input")) continue;
    if (e.scrollWidth - e.clientWidth > 2 && ["visible","hidden","clip"].includes(getComputedStyle(e).overflowX)) {
      errors.push([e.className || e.tagName,e.scrollWidth-e.clientWidth]);
    }
  }
  for (const e of all("header nav > a, .wordmark, header summary, main button, .night-destinations a, .scene-content summary, .scene-content a, .site-footer a, .back-link, .toc-compact summary, .favorite-link")) {
    const rect = box(e);
    if (!rect.width || !rect.height) continue;
    if (rect.width < 24 || rect.height < 24) errors.push(["small",e.className||e.textContent.slice(0,10),rect.width,rect.height]);
    if (rect.left < -1 || rect.right > innerWidth + 1) errors.push(["outside",e.className||e.tagName]);
  }
  const panel = box(document.querySelector(".account-popover"));
  if (panel.left < -1 || panel.right > innerWidth + 1) errors.push("account width");
  const scene = document.querySelector(".night-home");
  if (scene) {
    const date = box(scene.querySelector(".scene-index")), toggle = box(scene.querySelector(".night-motion-toggle"));
    if (date.right > toggle.left && date.bottom > toggle.top && date.top < toggle.bottom) errors.push("toggle overlap");
    const pet = box(scene.querySelector(".pet-head"));
    if (pet.width && box(scene.querySelector("h1")).top < pet.bottom && box(scene.querySelector("h1")).right > pet.left) errors.push("pet overlap");
  }
  return errors.slice(0,6);
}
try {
  for (const [stack,root] of Object.entries(origins)) {
    const cases = ["home", "projects", "writing", "now",
      ...(process.env.FULL ? articles : ["writing/agent-fundamentals","writing/lagrange-duality"]),
      ...(stack === "next" ? ["sign-in","sign-up","reset-password"] : [])];
    for (const [width,height] of [...screens,[360,640],[1024,600],[720,900]]) {
      const page = await browser.newPage({ ...screen(width,height), reducedMotion:"reduce" });
      for (const name of cases) {
        await page.goto(root + route(name,stack));
        if (name === "home") await page.locator(".night-motion-toggle").waitFor();
        if (name === "projects") await page.locator("main details").evaluateAll(items => items.forEach(e=>e.open=true));
        await page.locator(".account-menu").evaluate(e => e.open=true);
        await page.evaluate(() => document.fonts.ready);
        for (const scale of [100,200]) {
          await page.evaluate(async n => {
            document.documentElement.style.fontSize = n + "%";
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          },scale);
          const errors = await page.evaluate(inspect);
          if (errors.length) {
            failures.push([stack,name,width,scale,errors]);
            console.error("CHECK",JSON.stringify(failures.at(-1)));
          }
          count++;
        }
      }
      await page.close();
    }
    console.log(stack, count, "cumulative", failures.length, "flagged");
  }
  console.log(ENGINE,browser.version(),count,"reflow checks",failures.length,"flagged");
  assert.equal(failures.length,0);
} finally { await browser.close(); }
