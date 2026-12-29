// Real browser measurements. Requires a production build and a clean Playwright context per sample.
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';

const executablePath = process.env.CHROMIUM_PATH;
const args = process.env.SOFTWARE_GL ? [
  '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'
] : [];
const browser = await chromium.launch({ executablePath, args });
const runs = Number(process.env.RUNS || 5);
const urls = {
  next: process.env.NEXT_URL || 'http://127.0.0.1:4211',
  static: process.env.PAGES_URL || 'http://127.0.0.1:4210'
};
const output = process.env.RESULTS || 'measurements.json';
const routes = {
  home: '/',
  writing: '/writing',
  article: '/writing/why-binding-a-folder-is-not-a-sandbox'
};
const results = { browser: browser.version(), runs, urls, samples: [] };

function collect() {
  const m = window.labMetrics = { lcp: 0, element: '', shifts: [], tasks: [] };
  for (const type of ['largest-contentful-paint', 'layout-shift', 'longtask']) {
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        if (type === 'largest-contentful-paint') {
          m.lcp = Math.round(entry.startTime);
          m.element = entry.element?.className || entry.element?.tagName || entry.url.split('/').at(-1);
        } else if (type === 'layout-shift' && !entry.hadRecentInput) {
          m.shifts.push([entry.startTime, entry.value]);
        } else if (type === 'longtask') {
          m.tasks.push([entry.startTime, entry.duration]);
        }
      }
    }).observe({type, buffered: true});
  }
}

async function sample(stack, name, mobile, run) {
  const url = urls[stack] + routes[name] + (stack !== 'static' || name === 'home' ? '' : name === 'writing' ? '/' : '.html');
  const viewport = mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 };
  const context = await browser.newContext({ viewport, deviceScaleFactor: mobile ? 2 : 1,
    isMobile: mobile, hasTouch: mobile, locale: 'zh-CN' });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push([r.status(), r.url()]); });
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(collect);
  const cdp = await context.newCDPSession(page);
  if (mobile) {
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false, latency: 150, downloadThroughput: 200000, uploadThroughput: 93750,
      connectionType: 'cellular4g'
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  await page.waitForTimeout(3000);
  const data = await page.evaluate(() => {
    const { lcp, element, shifts, tasks } = window.labMetrics;
    const nav = performance.getEntriesByType('navigation')[0];
    const fcp = performance.getEntriesByName('first-contentful-paint')[0]?.startTime;
    let start = -5000, prev = -1000, score = 0, cls = 0;
    for (const [time, value] of shifts) {
      if (time - start >= 5000 || time - prev >= 1000) {
        score = 0;
        start = time;
      }
      score += value;
      cls = Math.max(cls, score);
      prev = time;
    }
    const resources = [nav, ...performance.getEntriesByType('resource')].map(e => {
      const u = new URL(e.name);
      return { path: u.pathname + (u.searchParams.has('_rsc') ? '?_rsc' : ''), type: e.initiatorType,
        bytes: e.encodedBodySize, decoded: e.decodedBodySize, transfer: e.transferSize,
        start: Math.round(e.startTime), end: Math.round(e.responseEnd) };
    });
    const bytes = re => resources.reduce((n, r) => n + (re.test(r.path) && r.transfer > 0 ? r.bytes : 0), 0);
    return {
      fcp: Math.round(fcp), lcp, element, cls: Number(cls.toFixed(5)), dom: Math.round(nav.domContentLoadedEventEnd),
      ttfb: Math.round(nav.responseStart), loaded: Math.round(nav.loadEventEnd), cutoff: Math.round(performance.now()),
      longTasks: tasks.length, longest: Math.max(0, ...tasks.map(t => t[1])),
      blocking: tasks.reduce((s, [t, d]) => s + (t >= fcp ? Math.max(0, d - 50) : 0), 0),
      requests: resources.filter(r => r.transfer > 0).length,
      bytes: bytes(/./), script: bytes(/\.m?js$/), styles: bytes(/\.css$/), images: bytes(/\.(webp|png|svg)$/),
      rsc: bytes(/\?_rsc$/), motion: [...document.querySelectorAll('canvas')].map(c => [c.width, c.height, {...c.dataset}]),
      resources
    };
  });
  await context.close();
  return { stack, name, mobile, run, errors, ...data };
}

try {
  for (let run = 1; run <= runs; run++) {
    for (const mobile of [false, true]) {
      for (const stack of Object.keys(urls)) {
        for (const name of (process.env.ROUTES || 'home,writing,article').split(',')) {
          const s = await sample(stack, name, mobile, run);
          results.samples.push(s);
          console.log(s.run, stack, name, mobile ? 'mobile' : 'desktop', s.fcp, s.lcp, s.cls, s.blocking, s.requests, s.bytes, s.errors.length);
          writeFileSync(output, JSON.stringify(results, null, 2));
          if (!s.lcp || !s.fcp || s.errors.length) throw new Error('Missing paint or failed request. Inspect ' + output);
        }
      }
    }
  }
} finally {
  await browser.close();
}
