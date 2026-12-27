import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const runs = Number(process.env.RUNS || 3);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: process.env.SOFTWARE_GL ? ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []
});
const target = process.env.NEXT_URL || 'http://127.0.0.1:4211';
const output = process.env.RESULTS || 'motion.json';
const summary = { browser: browser.version(), target, samples: [] };

// Count WebGL draw submissions, not presentation frames or timings on a physical GPU.
function probe() {
  const stats = window.drawStats = { calls: [], contexts: 0, callbacks: 0 };
  const request = window.requestAnimationFrame;
  window.requestAnimationFrame = function(fn) {
    return request.call(window, time => { stats.callbacks++; fn(time); });
  };
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function(...args) {
    const ctx = get.apply(this, args);
    if (ctx && String(args[0]).includes('webgl') && !ctx.recorded) {
      ctx.recorded = true;
      stats.contexts++;
      const draw = ctx.drawArrays;
      ctx.drawArrays = (...params) => {
        stats.calls.push([performance.now(), this.className, this.width, this.height]);
        return draw.apply(ctx, params);
      };
    }
    return ctx;
  };
}

async function profile(width, height, index) {
  const mobile = width < 701;
  const context = await browser.newContext({
    viewport: {width, height}, hasTouch: mobile, isMobile: mobile, deviceScaleFactor: mobile ? 2 : 1
  });
  const page = await context.newPage();
  await page.addInitScript(probe);
  await page.goto(target);
  await page.waitForFunction(() => window.drawStats.calls.length > 1, null, { timeout: 10000 });
  await page.waitForTimeout(600);
  const start = await page.evaluate(() => {
    window.drawStats.calls = [];
    window.drawStats.callbacks = 0;
    return performance.now();
  });
  await page.waitForTimeout(4000);
  const data = await page.evaluate(start => {
    const {calls,contexts,callbacks} = window.drawStats;
    const duration = (performance.now() - start) / 1000;
    const streams = {};
    for (const name of new Set(calls.map(c => c[1]))) {
      const frames = calls.filter(c => c[1] === name);
      const gaps = frames.slice(1).map((c,i) => c[0] - frames[i][0]).sort((a,b) => a-b);
      streams[name] = { count: frames.length, width: frames[0][2], height: frames[0][3],
        fps: +(frames.length / duration).toFixed(1), p95Interval: Math.round(gaps[Math.floor(.95*gaps.length)]) };
    }
    return { duration, contexts, callbacks, streams, pixels: Object.values(streams).reduce((n,s)=>n+s.width*s.height,0) };
  }, start);
  await page.locator('.account-menu summary').click();
  await page.locator('#reduce-motion').check();
  await page.waitForTimeout(300);
  const first = await page.evaluate(() => [window.drawStats.calls.length, window.drawStats.callbacks]);
  await page.waitForTimeout(750);
  const paused = await page.evaluate(([n, c]) => ({
    extraDraws: window.drawStats.calls.length - n, extraCallbacks: window.drawStats.callbacks - c,
    checked: document.querySelector('#reduce-motion').checked
  }), first);
  await context.close();
  return { width, height, index, ...data, paused };
}
try {
  for (let i = 1; i <= runs; i++) {
    for (const [w,h] of [[1440,900],[390,844]]) {
      const sample = await profile(w, h, i);
      summary.samples.push(sample);
      console.log(i, w, sample.streams, sample.paused);
      writeFileSync(output, JSON.stringify(summary,null,2));
    }
  }
} finally { await browser.close(); }
