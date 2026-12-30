// Functional checks for a local production build with hardware WebGL or SwiftShader.
import assert from "node:assert/strict";
import { chromium } from "playwright";

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: process.env.SOFTWARE_GL ? ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : []
});
const sites = [process.env.NEXT_URL || "http://127.0.0.1:4211", process.env.PAGES_URL || "http://127.0.0.1:4210"];

function probe(mode) {
  const stats = window.testMotion = { contexts: 0, draws: 0, detached: 0 };
  if (mode === "stored" && sessionStorage.getItem("dae-motion-paused") === null) {
    sessionStorage.setItem("dae-motion-paused", "1");
  }
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function(type, ...args) {
    if (!type.startsWith("webgl")) return get.call(this, type, ...args);
    if (mode === "no-gl") return null;
    const gl = get.call(this, type, ...args);
    if (gl && !gl.observed) {
      stats.contexts++;
      gl.observed = true;
      const draw = gl.drawArrays;
      gl.drawArrays = (...values) => {
        stats.draws++;
        if (!this.isConnected) stats.detached++;
        return draw.call(gl, ...values);
      };
    }
    return gl;
  };
}

async function verify(root, mode) {
  const mobile = mode === "touch";
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 },
    isMobile: mobile, hasTouch: mobile,
    reducedMotion: mode === "reduce" ? "reduce" : "no-preference",
    javaScriptEnabled: mode !== "no-js"
  });
  page.setDefaultTimeout(9000);
  const errors = [], requests = [];
  page.on("pageerror", e => errors.push(e.message));
  page.on("request", r => requests.push(new URL(r.url()).pathname));
  await page.addInitScript(probe, mode);
  if (mode === "no-blink") await page.route("**/blink-eye.png", route => route.abort());
  if (mode === "no-portrait") await page.route("**/night.webp", route => route.abort());
  const toggle = page.locator("#reduce-motion");
  const menu = page.locator(".account-menu");
  const open = async () => { if (!await menu.evaluate(el=>el.open)) await menu.locator("summary").click(); };
  const close = async () => { if (await menu.evaluate(el=>el.open)) await menu.locator("summary").click(); };
  const change = async () => { await open(); await toggle.click(); await close(); };
  const started = () => page.waitForSelector("[data-motion-running] canvas[data-character-motion]");
  const stopped = async () => {
    await page.waitForFunction(() => !document.querySelector("[data-motion-running]"));
    const n = await page.evaluate(() => window.testMotion.draws);
    await page.waitForTimeout(260);
    assert.equal(await page.evaluate(() => window.testMotion.draws), n);
    assert.equal(await page.evaluate(() => document.getAnimations().filter(a => a.playState === "running" && a.animationName).length), 0);
  };
  try {
    await page.goto(root);
    assert.equal(await page.locator(".night-destinations a").count(), 3);
    assert.equal(await page.locator(".pet-head,.pet-feedback").count(),0);
    assert.ok(await page.locator("h1").isVisible());
    if (mode === "no-js") {
      assert.ok(await toggle.isHidden());
      await page.locator(".account-menu summary").click();
      assert.ok(await page.locator('.account-menu a[href$="/sign-in"]').isVisible());
    } else if (["no-gl", "no-portrait"].includes(mode)) {
      await page.locator(".night-home[data-motion-paused=true]").waitFor({state:"attached"});
      await stopped();
      assert.ok(await toggle.isDisabled());
      if (mode === "no-gl") assert.ok(!requests.includes("/scene-assets/blink-eye.png"));
    } else {
      if (mode === "reduce" || mode === "stored") {
        await page.locator(".night-home[data-motion-paused=true]").waitFor({state:"attached"});
        await stopped();
        assert.equal(await page.evaluate(() => window.testMotion.contexts), 0);
        assert.ok(!requests.includes("/scene-assets/blink-eye.png"));
        if (mode === "reduce") await page.emulateMedia({ reducedMotion: "no-preference" });
        else await change();
      }
      await started();
      assert.equal(await page.evaluate(() => window.testMotion.contexts), 1);
      if (mode !== "stored") assert.ok(!requests.includes("/api/auth/me"));
      const art = page.locator(".night-image");
      const before = await art.evaluate(el => ({ transform: getComputedStyle(el).transform, style: el.style.cssText }));
      if (mobile) await page.touchscreen.tap(300,155);
      else { await page.mouse.move(1100,250); await page.mouse.move(1200,280); }
      await page.waitForTimeout(160);
      const after = await art.evaluate(el => ({ transform: getComputedStyle(el).transform, style: el.style.cssText }));
      assert.deepEqual(after,before);
      await started();
      if (mode === "normal") {
        await page.emulateMedia({ reducedMotion: "reduce" });
        await stopped();
        await page.emulateMedia({ reducedMotion: "no-preference" });
        await started();
        await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })));
        await stopped();
        await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
        await started();
        await page.locator(".night-image").evaluate(art => { art.style.transform = "translateY(180vh)"; });
        await stopped();
        await page.locator(".night-image").evaluate(art => { art.style.transform = ""; });
        await started();
        const supported = await page.evaluate(() => {
          const gl = document.querySelector(".character-motion").getContext("webgl");
          window.loss = gl.getExtension("WEBGL_lose_context");
          window.loss?.loseContext();
          return !!window.loss;
        });
        if (supported) {
          await stopped();
          await page.evaluate(() => window.loss.restoreContext());
          await started();
        } else console.log("Skipped context restoration on this renderer");
      }
      await open();
      await toggle.focus();
      await page.keyboard.press("Space");
      await close();
      await stopped();
      await page.reload();
      await page.locator(".night-home[data-motion-paused=true]").waitFor({state:"attached"});
      await stopped();
      assert.equal(await page.evaluate(() => window.testMotion.contexts), 0);
      await change();
      await started();
      await page.locator("header nav > a").first().click();
      await page.locator(".room-projects").waitFor();
      await page.waitForTimeout(200);
      assert.equal(await page.evaluate(() => window.testMotion.detached), 0);
      await page.goBack();
      await started();
    }
    assert.ok(!requests.includes("/scene-assets/blink-eye.png"), "unused eyelid texture must not load");
    assert.deepEqual(errors, []);
    console.log("PASS", root, mode);
  } finally {
    await page.close();
  }
}

try {
  for (const root of sites) {
    for (const mode of ["normal", "touch", "reduce", "stored", "no-gl", "no-blink", "no-portrait", "no-js"]) {
      await verify(root, mode);
    }
  }
} finally { await browser.close(); }
