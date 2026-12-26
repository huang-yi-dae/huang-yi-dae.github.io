// Walk the site from links and browser history. Do not submit forms or follow external links.
import { strict as assert } from "node:assert";
import { readFileSync } from "node:fs";
import { ENGINE, launch, origins, route, screen } from "./browser.mjs";

const data = name => JSON.parse(readFileSync("content/" + name + ".json","utf8"));
const about = data("about"), projects = data("projects"), posts = data("posts");
const browser = await launch();
const production = "https://baobaodae.dpdns.org";
const canonical = path => production + path;
async function verify(stack, root, width) {
  const touch = width === 390;
  const page = await browser.newPage(screen(width, touch ? 844 : 900));
  const errors = [], path = name => root + route(name,stack);
  const requestLog = [];
  page.setDefaultTimeout(root.startsWith("https") ? 30000 : 9000);
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", r => requestLog.push(new URL(r.url()).pathname));
  page.on("response", r => { if (r.status() >= 400 && r.request().resourceType() !== "document") errors.push([r.status(), r.url()]); });
  const menu = page.locator(".account-menu"), summary = menu.locator("summary");
  const activate = async locator => {
    if (touch) await locator.tap();
    else { await locator.focus(); await page.keyboard.press("Enter"); }
  };
  const open = async () => {
    await activate(summary);
    await menu.locator("a").first().waitFor();
    await page.waitForFunction(() => document.querySelector(".account-popover").getAttribute("aria-busy") !== "true");
  };
  const focusIs = selector => page.waitForFunction(s=>document.activeElement.matches(s),selector);
  const verifyPage = async (name) => {
    await page.waitForURL(path(name));
    await page.locator(name === "home" ? ".night-home" : ".room-" + name).waitFor();
    const current = page.locator("header [aria-current=page]");
    if (name === "home") {
      await page.locator(".night-motion-toggle").waitFor();
      assert.equal(await current.count(),0);
    } else {
      await page.waitForFunction(name=>document.querySelector("header [aria-current=page]")?.href.endsWith(name),route(name,stack));
      assert.equal(await current.count(),1);
      assert.equal(await page.locator("canvas").count(),0);
    }
  };
  const navigate = async name => {
    await activate(page.locator("header nav > a").filter({hasText: new RegExp(name,"i")}));
    await verifyPage(name);
  };
  try {
    await page.goto(root);
    await verifyPage("home");
    assert.equal(requestLog.filter(s=>s.includes("/api/")).length,0);
    const links = await page.locator("footer a").evaluateAll(els=>els.map(el=>el.href));
    for (const href of ["mailto:" + about.contactEmail,"https://github.com/huang-yi-dae","https://afdian.com/a/baobaodae"]) assert.ok(links.includes(href));
    if (!touch) {
      await page.keyboard.press("Tab");
      await focusIs(".skip-link");
      await page.keyboard.press("Enter");
      await focusIs("#main");
      await page.keyboard.press("Tab");
      await focusIs(".night-destinations a");
      await page.keyboard.press("Shift+Tab");
      await focusIs(".account-menu summary");
      const dest = page.locator(".night-destinations a").first();
      await dest.hover();
      assert.ok(await dest.evaluate(a=>a.matches(":hover")));
      await page.goto(root + "/");
      await verifyPage("home");
    }
    await open();
    assert.deepEqual(await menu.locator("a").evaluateAll(els=>els.map(e=>e.href)), ["/sign-in","/sign-up"].map(s=>(stack==="next"?root:production)+s));
    await page.keyboard.press("Tab");
    await page.keyboard.press("Escape");
    await focusIs(".account-menu summary");
    assert.ok(!await menu.evaluate(el=>el.open));
    await open();
    await page.locator(".night-home h1").click();
    assert.ok(!await menu.evaluate(el=>el.open));
    await activate(page.locator(".night-destinations a").first());
    await verifyPage("projects");
    await activate(page.locator(".scene-lab > summary"));
    await page.locator(".scene-lab .scene-project-row").last().waitFor();
    const rows = page.locator(".scene-project-row");
    assert.equal(await rows.count(), projects.length);
    for (const row of await rows.all()) {
      await activate(row.locator("summary"));
      const name = await row.locator("h2").innerText();
      const project = projects.find(item=>item.name===name);
      assert.ok(project && await row.locator("details p").isVisible());
      assert.equal(await row.locator("details p").textContent(),project.detail);
      assert.deepEqual(await row.locator("a").evaluateAll(els=>els.map(e=>e.getAttribute("href"))),[project.repo,project.live || project.repo + "#readme"]);
      await activate(row.locator("summary"));
    }
    await navigate("now");
    assert.deepEqual(await page.locator(".scene-now-list h2").allTextContents(), about.now.map(item=>item.title));
    await page.goBack();
    await verifyPage("projects");
    await page.goForward();
    await verifyPage("now");
    await navigate("writing");
    const entries = page.locator(".scene-article-row");
    assert.equal(await entries.count(),posts.length);
    const last = entries.last();
    await last.scrollIntoViewIfNeeded();
    const dest = await last.evaluate(el=>el.href);
    await activate(last);
    await page.waitForURL(dest);
    await page.locator(".article h1").waitFor();
    assert.equal(await page.locator(".back-link").evaluate(el=>el.href),path("writing"));
    await page.goBack();
    await verifyPage("writing");
    const restored = await last.evaluate(e => {
      const r = e.getBoundingClientRect();
      return r.bottom > 0 && r.top < innerHeight;
    });
    await activate(page.locator(".wordmark"));
    await verifyPage("home");
    for (const [hash, name] of [["projects","projects"],["writing","writing"],["about","now"]]) {
      await page.goto(root + "/#" + hash, {waitUntil:"commit"});
      await verifyPage(name);
      await page.reload();
      await verifyPage(name);
    }
    assert.deepEqual(errors,[]);
    console.log("PASS",ENGINE,stack,width,"keyboard/touch, menu, 8 projects, history and legacy links. Last row visible on back:",restored);
  } finally { await page.close(); }
}
async function inventory(stack,root) {
  const page = await browser.newPage({...screen(390,844),javaScriptEnabled:false});
  let n = 0, links = 0;
  try {
    for (const post of posts) {
      const target = root + route("writing/" + post.slug,stack);
      const res = await page.goto(target);
      assert.equal(res.status(),200);
      assert.equal(await page.locator(".article h1").textContent(),post.title);
      assert.equal(await page.locator("link[rel=canonical]").getAttribute("href"),canonical("/writing/"+post.slug));
      const article = page.locator(".article-content");
      const content = readFileSync(`content/writing/${post.slug}.md`,"utf8");
      const sourceLinks = Array.from(content.matchAll(/!?\[[^\]\n]+\]\(([^)]+)\)/g),m=>m[1]);
      const actual = await article.locator("a:not([href^='#'])").evaluateAll(els=>els.map(e=>e.href));
      const expected = sourceLinks.map(s=>s.startsWith("/writing/")? root+route(s.slice(1),stack):new URL(s,root).href);
      assert.deepEqual(actual.sort(),expected.sort());
      const anchors = await article.locator(".toc-desktop a").evaluateAll(els=>els.map(el=>el.hash.slice(1)));
      assert.deepEqual(anchors,await article.locator("[id^=section-]").evaluateAll(els=>els.map(el=>el.id)));
      const targets = await page.locator(".related-card").evaluateAll(els=>els.map(el=>el.href));
      assert.ok(targets.length > 0 && targets.every(url => url!==target && posts.some(p=>url===root+route("writing/"+p.slug,stack))));
      n+=anchors.length;
      links+=actual.length;
    }
    for(const [name,selector,expected] of [["rss.xml","item",posts.length],["sitemap.xml","url",posts.length+4]]) {
      const response = await page.goto(root+"/"+name);
      assert.equal(response.status(),200);
      const xml = await response.text();
      assert.ok(posts.every(p=>xml.includes(canonical("/writing/"+p.slug))));
      const info = await page.evaluate(({xml,selector})=>{
        const doc = new DOMParser().parseFromString(xml,"application/xml");
        return [doc.querySelectorAll("parsererror").length,doc.querySelectorAll(selector).length];
      },{xml,selector});
      assert.deepEqual(info,[0,expected]);
    }
    assert.equal((await page.goto(root+"/robots.txt")).status(),200);
    const missing = await page.goto(root+"/writing/missing-article-for-site-test");
    assert.equal(missing.status(),404);
    assert.equal(await page.locator("main a").first().evaluate(a=>a.href),root+"/");
    assert.equal(await page.locator("header .wordmark").evaluate(a=>a.href),root+"/");
    console.log("PASS",ENGINE,stack,"without JS",posts.length,"articles",n,"sections",links,"source links, RSS, sitemap, robots, 404");
  } finally { await page.close(); }
}
try {
  for(const [stack,root] of Object.entries(origins)) {
    for(const width of [1440,390]) await verify(stack,root,width);
    await inventory(stack,root);
  }
} finally { await browser.close(); }
