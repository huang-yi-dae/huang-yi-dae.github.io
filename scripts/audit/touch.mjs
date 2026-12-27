import { launch, screen, NEXT_URL } from "./browser.mjs";
import { strict as assert } from "node:assert";
import { writeFileSync } from "node:fs";
const browser = await launch(),
  values = [];
// Observe dispatch and two animation callbacks. These are not field INP.
try {
  for (let trial = 1; trial <= 3; trial++) {
    const page = await browser.newPage({ ...screen(390, 844), deviceScaleFactor: 2 });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 150,
      downloadThroughput: 200000,
      uploadThroughput: 93750,
      connectionType: "cellular4g",
    });
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.addInitScript(() => {
      const points = (window.observed = []);
      document.addEventListener(
        "click",
        (event) => {
          const name =
            event.target.closest(".pet-head,.night-motion-toggle,#account-menu-summary")?.className ||
            "menu";
          const t = event.timeStamp;
          const observed = performance.now();
          requestAnimationFrame(() =>
            requestAnimationFrame(() =>
              points.push({
                name,
                delay: Math.round(observed - t),
                twoFrames: Math.round(performance.now() - t),
              }),
            ),
          );
        },
        true,
      );
    });
    await page.goto((NEXT_URL || "http://127.0.0.1:4211") + "/", { waitUntil: "domcontentloaded" });
    await page.locator('[data-character-motion="active"]').waitFor({ state: "attached" });
    const pet = page.locator(".pet-head"),
      pause = page.locator(".night-motion-toggle"),
      menu = page.locator(".account-menu summary");
    const tap = async (el) => {
      const b = await el.boundingBox();
      assert.ok(b);
      await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
      await page.waitForTimeout(380);
    };
    await tap(pet);
    assert.ok(await pet.getAttribute("data-petting"));
    await tap(menu);
    assert.ok(await page.locator(".account-menu").evaluate((el) => el.open));
    await tap(menu);
    assert.ok(!(await page.locator(".account-menu").evaluate((el) => el.open)));
    await tap(pause);
    assert.equal(await page.locator(".night-home").getAttribute("data-motion-paused"), "true");
    await tap(pause);
    await page.locator('[data-character-motion="active"]').waitFor({ state: "attached" });
    await tap(pet);
    const timing = await page.evaluate(() => window.observed);
    assert.equal(timing.length, 6);
    values.push(...timing.map((r) => ({ trial, ...r })));
    console.log(trial, JSON.stringify(timing));
    writeFileSync(process.env.RESULTS || "touch-timing.json", JSON.stringify(values, null, 2));
    await page.close();
  }
} finally {
  await browser.close();
}
