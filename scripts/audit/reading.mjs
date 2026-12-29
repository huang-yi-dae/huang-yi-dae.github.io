import { strict as assert } from "node:assert";
import { readFileSync, mkdirSync } from "node:fs";
import { ENGINE, OUT, origins, launch, screen } from "./browser.mjs";

const browser = await launch();
const posts = JSON.parse(readFileSync("content/posts.json", "utf8"));
const sizes = JSON.parse(readFileSync("content/figure-sizes.json", "utf8"));
if (OUT) mkdirSync(OUT, { recursive: true });

async function walk(root, backup, width) {
  const compact = width < 1080;
  const name = (backup ? "static-" : "next-") + width;
  const page = await browser.newPage(screen(width, compact ? 844 : 900));
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("response", r => { if (r.status() >= 400) errors.push([r.status(),r.url()]); });
  page.setDefaultTimeout(6500);
  const snap = suffix => OUT && page.screenshot({ path: `${OUT}/${name}-${suffix}.png` });
  const ext = backup ? ".html" : "";
  const url = slug => root + "/writing/" + slug + ext;
  const toc = page.locator(compact ? ".toc-compact" : ".toc-desktop");
  const summary = toc.locator("summary");
  const current = hash => page.waitForFunction(hash => {
    const active = [...document.querySelectorAll('.article-toc a[aria-current="location"]')];
    return active.length === 2 && active.every(a => a.hash === hash);
  }, hash);
  const open = async () => {
    if (compact && !await toc.evaluate(el => el.open)) await summary.tap();
  };
  const select = async (n, key = false) => {
    await open();
    const link = toc.locator("a").nth(n - 1);
    if (key) { await link.focus(); await page.keyboard.press("Enter"); }
    else if (compact) await link.tap();
    else await link.click();
    const hash = "#section-" + n;
    await page.waitForURL("**/" + "agent-fundamentals" + ext + hash);
    await current(hash);
    const top = await page.locator(hash).evaluate(el => el.getBoundingClientRect().top);
    assert.ok(Math.abs(top - 64) < 3, "Unexpected heading offset " + top);
    assert.equal(await page.locator(".toc-compact").evaluate(el => el.open), false);
  };

  try {
    await page.goto(root + (backup ? "/writing/" : "/writing"));
    const links = await page.locator(".scene-article-row").evaluateAll(els => els.map(e => e.href));
    assert.deepEqual(links.sort(), posts.map(p => url(p.slug)).sort());
    await page.locator('.scene-article-row[href*="agent-fundamentals"]').click();
    await current("#section-1");
    if (compact) {
      await summary.focus();
      await page.keyboard.press("Space");
      await page.keyboard.press("Tab");
      await page.keyboard.press("Escape");
      assert.equal(await summary.evaluate(el => el === document.activeElement), true);
      assert.equal(await toc.evaluate(el => el.open), false);
    }
    await select(14, !compact);
    await snap("anchor");
    await select(5);
    await page.goBack();
    await current("#section-14");
    await page.goForward();
    await current("#section-5");
    await page.goto(url("agent-fundamentals") + "#section-19");
    await current("#section-19");
    // WebKit can focus the right heading and then restore scrollY to zero.
    // Check the stable *visual* landing, not only the URL or the current link.
    for (let i = 0; i < (compact ? 3 : 1); i++) {
      await page.reload();
      await current("#section-19");
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      const top = await page.locator("#section-19").evaluate(el => el.getBoundingClientRect().top);
      assert.ok(Math.abs(top - 64) < 3, "Reload lost heading, offset " + top);
    }

    const positions = await page.evaluate(async () => {
      const headings = [...document.querySelectorAll(".article-content [id^=section-]")];
      const counts = { inspected: 0, mismatches: [] };
      for (const heading of headings) {
        const top = heading.getBoundingClientRect().top + scrollY - 36;
        if (top >= document.documentElement.scrollHeight - innerHeight - 3) continue;
        window.scrollTo(0, top);
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        counts.inspected++;
        const link = document.querySelector(".toc-desktop a[aria-current]");
        const list = document.querySelector(".toc-desktop ul");
        const box = link.getBoundingClientRect(), outer = list.getBoundingClientRect();
        if (link.hash !== "#" + heading.id || (list.clientHeight && (box.top < outer.top - 2 || box.bottom > outer.bottom + 2))) {
          counts.mismatches.push([heading.id,link.hash,box.top,box.bottom,outer.top,outer.bottom]);
        }
      }
      window.scrollTo(0, document.documentElement.scrollHeight);
      return counts;
    });
    assert.deepEqual(positions.mismatches, []);
    await current("#section-28");
    if (compact) {
      await open();
      await page.waitForTimeout(120);
      assert.ok(await toc.locator("[aria-current]").evaluate(el => {
        const panel = el.closest("nav").getBoundingClientRect(), b = el.getBoundingClientRect();
        return b.top >= panel.top - 2 && b.bottom <= panel.bottom + 2;
      }));
      await snap("directory");
      await page.keyboard.press("Escape");
    }
    await page.locator(".related-card").first().click();
    await page.waitForFunction(() => !location.pathname.includes("agent-fundamentals"));
    await page.locator(".back-link").click();
    await page.locator(".scene-article-row").first().waitFor();

    await page.goto(url("step-5-preview-indexer"));
    const pictures = page.locator(".article-figure img");
    assert.equal(await pictures.count(), 10);
    const before = await pictures.evaluateAll(items => items.map(img => img.getBoundingClientRect().height));
    const fetched = await pictures.evaluateAll(items => items.filter(img => img.naturalWidth > 0).length);
    assert.ok(before.every(h => h > 10));
    for (const image of await pictures.all()) {
      await image.scrollIntoViewIfNeeded();
      // Firefox may queue the first lazy request after the scroll, before decode() is legal.
      await page.waitForFunction(img => img.complete && img.naturalWidth > 0, await image.elementHandle());
      const [path,w,h] = await image.evaluate(async img => {
        await img.decode();
        return [new URL(img.src).pathname, img.naturalWidth, img.naturalHeight];
      });
      assert.deepEqual(sizes[path], { width: w, height: h });
    }
    const after = await pictures.evaluateAll(items => items.map(img => img.getBoundingClientRect().height));
    // Gecko's subpixel coordinates may round differently far down the document.
    assert.ok(after.every((height, i) => Math.abs(height - before[i]) < .05), "Figure height changed");
    await snap("figure");

    await page.goto(url("lagrange-duality"));
    await page.locator(".article-math").nth(3).scrollIntoViewIfNeeded();
    await snap("math");
    assert.equal(await page.locator(".article-content > .article-math math").count(), 34);
    assert.equal(await page.locator(".article-content > .article-table").count(), 2);
    await page.goto(url("agent-fundamentals"));
    await current("#section-1");
    const areas = await page.locator(".article-content > pre, .article-math, .article-table").evaluateAll(items =>
      items.filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.tabIndex));
    assert.ok(areas.every(i => i === 0));
    if (compact) assert.ok(areas.length > 0);
    assert.deepEqual(errors, []);
    console.log("PASS", ENGINE, name, positions.inspected, "scroll marks,", fetched, "of 10 images initially decoded,", areas.length, "wide regions");
  } finally { await page.close(); }
}

try {
  for (const [stack, url] of Object.entries(origins)) {
    for (const width of [1440,390]) await walk(url, stack === "static", width);
  }
} finally { await browser.close(); }
