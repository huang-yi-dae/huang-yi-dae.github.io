import { mkdirSync } from "node:fs";
const { chromium } = await import("playwright");
const urls = ["https://baobaodae.dpdns.org/", "https://baobaodae.dpdns.org/writing/why-binding-a-folder-is-not-a-sandbox"];
const widths = [360, 390, 430];
mkdirSync("shots", { recursive: true });
const browser = await chromium.launch();
for (const u of urls) {
  for (const w of widths) {
    const page = await browser.newPage({ viewport: { width: w, height: 800 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    await page.goto(u, { waitUntil: "networkidle" });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    const small = await page.evaluate(() => [...document.querySelectorAll("a,button,summary")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && r.height && (r.height < 40 || r.width < 40); }).map((e) => (e.textContent || "").trim().slice(0, 20)));
    console.log(w, u, "| 横向溢出px:", overflow, "| 过小触控目标:", small.length, small.slice(0, 6));
    await page.screenshot({ path: "shots/" + w + "-" + (u.split("/").pop() || "home") + ".png", fullPage: true });
    await page.close();
  }
}
await browser.close();
