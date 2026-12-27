import { strict as assert } from "node:assert";
import { launch, origins, route, screen } from "./browser.mjs";
import { readFileSync } from "node:fs";
const about = JSON.parse(readFileSync("content/about.json","utf8"));
const labels = ["作品","写作","近况"];
const titles = { projects:"作品", writing:"思考与笔记", now:"正在做的事" };
const browser = await launch();
let count = 0;
try {
  for (const [stack, root] of Object.entries(origins)) {
    for (const [width,height] of [[1440,900],[390,844],[320,568]]) {
      const page = await browser.newPage({...screen(width,height),reducedMotion:"reduce"});
      for (const name of ["home","projects","writing","now","writing/agent-fundamentals"]) {
        await page.goto(root + route(name,stack));
        assert.equal(await page.locator(".wordmark").innerText(),"Dae");
        assert.deepEqual(await page.locator("header nav > a").allTextContents(),labels);
        assert.deepEqual(await page.locator("footer a").evaluateAll(els => els.map(e=>e.href)),["mailto:"+about.contactEmail,"https://github.com/huang-yi-dae"]);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
        if (name === "home") {
          assert.deepEqual(await page.locator(".night-destinations a").allTextContents(),labels);
          const count = [...(await page.locator(".night-copy").innerText()).replace(/\s/g,"")].length;
          assert.ok(count<=50,"Homepage copy: " + count);
          assert.ok(await page.locator(".night-destinations a").evaluateAll(els=>els.every(e=>e.getBoundingClientRect().height>=44)));
          if (process.env.SHOTS) await page.screenshot({path:`/tmp/minimal-${stack}-${width}.png`});
        } else if (titles[name]) {
          assert.equal(await page.locator("h1").innerText(),titles[name]);
          assert.equal(await page.locator(".room-copy .scene-kicker,.room-label").count(),0);
        }
        count++;
      }
      await page.close();
    }
  }
  console.log(count+" minimal-labels page checks passed");
} finally { await browser.close(); }
