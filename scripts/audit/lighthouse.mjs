import { chromium } from "playwright";
import { writeFileSync } from "node:fs";
import lighthouse from "lighthouse";

const port = Number(process.env.LH_PORT || 9234);
const file = process.env.RESULTS || "lighthouse.json";
const data = [];
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: [
    "--use-gl=angle",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    "--remote-debugging-port=" + port,
    "--remote-debugging-address=127.0.0.1",
  ],
});

try {
  for (let round = 1; round <= Number(process.env.RUNS || 3); round++) {
    for (const name of (process.env.ROUTES || "home,article").split(",")) {
      const root = process.env.NEXT_URL || "http://127.0.0.1:4211";
      const url = root + (name === "home" ? "/" : "/writing/why-binding-a-folder-is-not-a-sandbox");
      const r = await lighthouse(url, {
        port,
        hostname: "127.0.0.1",
        logLevel: "error",
        output: "json",
        onlyCategories: ["performance", "accessibility"],
        locale: "en-US",
      });
      if (!r?.lhr || r.lhr.runtimeError) throw Error(r?.lhr?.runtimeError?.message || "missing");
      const {
        lighthouseVersion: version,
        configSettings: cfg,
        categories: cats,
        audits: a,
        runWarnings,
      } = r.lhr;
      const sample = {
        round,
        name,
        version,
        throttlingMethod: cfg.throttlingMethod,
        throttling: cfg.throttling,
        formFactor: cfg.formFactor,
        screen: cfg.screenEmulation,
        runWarnings,
        performance: cats.performance.score,
        accessibility: cats.accessibility.score,
        resources: a["resource-summary"]?.details.items,
        issues: cats.accessibility.auditRefs.filter((x) => a[x.id]?.score === 0).map((x) => x.id),
        metrics: Object.fromEntries(
          [
            "first-contentful-paint",
            "largest-contentful-paint",
            "total-blocking-time",
            "cumulative-layout-shift",
            "speed-index",
            "total-byte-weight",
          ].map((k) => [k, a[k]?.numericValue]),
        ),
      };
      if (process.env.TRACE) {
        const pass = r.artifacts.Trace;
        writeFileSync(file + "." + name + "." + round + ".trace", JSON.stringify(pass));
        sample.longTasks = a["long-tasks"].details?.items;
        sample.observed = a.metrics.details?.items?.[0];
        sample.breakdown = a["mainthread-work-breakdown"].details?.items;
      }
      data.push(sample);
      console.log(round, name, sample.performance, sample.accessibility, sample.metrics);
      writeFileSync(file, JSON.stringify(data, null, 2));
    }
  }
} finally {
  await browser.close();
}
