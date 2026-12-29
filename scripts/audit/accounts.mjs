// Self-contained and local only. Never uses a running server, external database or mail service.
import { spawn } from "node:child_process";
import { strict as assert } from "node:assert";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline";
import { chromium } from "playwright";

const require = createRequire(import.meta.url);
const id = () => randomBytes(24).toString("hex");
const email = "flow-" + id().slice(0,8) + "@example.invalid";
const password = id(), nextPassword = id();
const host = "127.0.0.1", port = 4222, url = `http://${host}:${port}`;
const child = spawn(process.execPath, [require.resolve("next/dist/bin/next"), "start", "-H", host, "-p", String(port)], {
  cwd: "vercel-app", stdio: ["ignore","pipe","pipe"],
  env: {
    PATH: process.env.PATH, NODE_ENV: "production", NEXT_TELEMETRY_DISABLED: "1",
    DATABASE_URL: "", QQ_EMAIL_USER: "", QQ_EMAIL_PASS: "", SMTP_HOST: "", SMTP_PORT: "",
    AUTH_JWT_SECRET: id(), AUTH_CODE_SECRET: id()
  }
});
const lines = createInterface({ input: child.stdout });
const codes = new Map();
let ready = false;
lines.on("line", line => {
  if (line.includes("Ready in")) ready = true;
  if (line.includes(email)) {
    const match = line.match(/\((register|reset_password)\) is: (\d{6})/);
    if (match) codes.set(match[1], match[2]);
  }
});
child.stderr.resume();
let browser, page;
const checks = [];
const step = message => { console.log("PASS",message); checks.push(message); };
try {
  for (let n=0; n<100 && !ready && child.exitCode === null; n++) await new Promise(resolve => setTimeout(resolve, 100));
  assert.ok(ready && child.exitCode === null, "Isolated Next server unavailable");
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  page = await browser.newPage({
    viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, locale: "zh-CN",
    reducedMotion: "reduce"
  });
  const errors = [], counts = {};
  page.setDefaultTimeout(8000);
  page.on("pageerror", error => errors.push(error.name));
  page.on("request", r => {
    const path = new URL(r.url()).pathname;
    if (r.method() === "POST") counts[path] = (counts[path] || 0) + 1;
  });
  await page.route("**/*", route => new URL(route.request().url()).origin === url ? route.continue() : route.abort());

  const input = name => page.locator(`input[name="${name}"]`);
  const button = name => page.locator("main").getByRole("button", {name, exact:true});
  const click = name => button(name).tap();
  const path = value => page.waitForURL(url + value);
  const alert = page.locator("main [role=alert]");
  const status = page.locator("main [role=status]");
  const expectNotice = async (element, text) => {
    await element.filter({hasText: text}).waitFor();
  };
  const scan = async () => {
    await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    const result = await page.evaluate(async () => {
      const runOnly = { type: "tag", values: ["wcag2a","wcag2aa","wcag21a","wcag21aa","wcag22aa"] };
      const { violations } = await window.axe.run(document, {runOnly});
      return violations.map(v => v.id);
    });
    assert.deepEqual(result, [], "axe " + result.join(", "));
  };

  async function verify(purpose) {
    await input("email").fill(email);
    await click("获取验证码");
    await expectNotice(status, "已发送");
    assert.ok(codes.has(purpose), "Local transport did not issue a code");
    await input("code").fill(codes.get(purpose));
    codes.delete(purpose);
  }

  await page.goto(url + "/sign-up");
  await click("获取验证码");
  assert.equal(await input("email").evaluate(e => e.validity.valueMissing),true);
  assert.equal(counts["/api/auth/send-code"],undefined);
  assert.equal(await page.locator("main form").getAttribute("method"),"post");
  await page.route("**/api/auth/send-code", route => route.abort("failed"), { times: 1 });
  await input("email").fill(email);
  await click("获取验证码");
  await expectNotice(alert,"检查网络");
  assert.ok(await button("获取验证码").isEnabled());
  step("empty field, failed request and retry");
  await verify("register");
  await input("password").fill(password);
  await input("nickname").fill("雨");
  await page.route("**/api/auth/register", async route => {
    await new Promise(resolve => setTimeout(resolve, 200));
    await route.continue();
  }, { times: 1 });
  await click("注册");
  await button("正在提交…").waitFor();
  assert.ok(await button("正在提交…").isDisabled());
  await path("/account");
  assert.equal(counts["/api/auth/register"],1);
  await page.getByRole("heading",{name:"雨"}).waitFor();
  await scan();
  step("registration, duplicate submission guard and signed-in account");

  await page.locator("main a[href='/account/settings']").tap();
  await input("lastName").fill("黄");
  await input("nickname").fill("夜空");
  await input("handle").fill("-bad");
  assert.ok(await input("handle").evaluate(e => e.validity.patternMismatch));
  await input("handle").fill("Sky-3");
  await click("保存设置");
  await expectNotice(status,"已保存");
  assert.equal(await input("handle").inputValue(),"sky-3");
  await scan();
  await input("handle").fill("sky-4");
  await click("保存设置");
  await expectNotice(alert,"自然月");
  await page.locator("main a[href='/account']").tap();
  await page.getByRole("heading",{name:"夜空"}).waitFor();
  step("profile, valid handle, monthly feedback and refreshed display");

  const article = "/writing/agent-fundamentals";
  const target = article + "#section-14";
  const favorite = "/api/articles/agent-fundamentals/favorite";
  await page.goto(url + article);
  await button("收藏文章").waitFor();
  await page.route("**" + favorite, route => route.abort("failed"), {times: 1});
  await click("收藏文章");
  await expectNotice(status,"未能确认");
  await click("重试读取");
  await click("收藏文章");
  await button("取消收藏").waitFor();
  await page.reload();
  await button("取消收藏").waitFor();
  const title = await page.locator("main h1").innerText();
  await page.locator(".account-menu summary").tap();
  await page.locator(".popover-user-name").filter({hasText:"夜空"}).waitFor();
  await page.locator(".account-menu a[href='/account']").tap();
  await path("/account");
  const saved = page.locator(`main li a[href="${article}"]`);
  assert.equal(await saved.innerText(), title);
  await saved.tap();
  await button("取消收藏").waitFor();
  step("favorite failure recovery, toggle, reload, account list and link");
  await page.goto(url + "/account");
  await click("退出登录");
  await path("/");
  await page.goto(url + target);
  await click("登录后收藏");
  await page.waitForURL("**/sign-in?next=**");
  assert.equal(new URL(page.url()).searchParams.get("next"),target);
  await input("email").fill(email);
  await input("password").fill(password);
  await input("password").press("Enter");
  await path(target);
  await click("取消收藏");
  await button("收藏文章").waitFor();
  await page.goto(url + "/account");
  await page.getByText("还没有收藏", {exact:false}).waitFor();
  await click("退出登录");
  await path("/");
  step("logout, sign-in with Enter, resume at heading, remove favorite");

  await page.goto(url + "/account/settings");
  await page.waitForURL("**/sign-in?next=**");
  await page.locator("main a[href*='reset-password?next=']").tap();
  await page.waitForURL("**/reset-password?next=**");
  await verify("reset_password");
  await input("password").fill(nextPassword);
  await click("重置密码");
  await path("/account/settings");
  assert.equal(await input("handle").inputValue(), "sky-3");
  await page.locator(".account-menu summary").tap();
  await page.locator(".account-menu button").tap();
  await path("/");
  await page.goto(url + "/sign-in");
  await input("email").fill(email);
  await input("password").fill(nextPassword);
  await click("登录");
  await path("/account");
  await page.getByRole("heading",{name:"夜空"}).waitFor();
  await page.locator(".wordmark").tap();
  await path("/");
  await page.locator(".night-home[data-motion-paused]").waitFor({state:"attached"});
  await page.locator(".account-menu summary").tap();
  await page.locator(".popover-user-name").filter({hasText:"夜空"}).waitFor();
  await page.locator(".account-menu a[href='/account/settings']").tap();
  await path("/account/settings");
  await page.goto(url + "/projects");
  await page.locator(".account-menu summary").tap();
  await page.locator(".account-menu button").tap();
  await path("/");
  await page.locator(".account-menu summary").tap();
  await page.locator(".account-menu a[href='/sign-up']").waitFor();
  assert.equal(await page.locator(".account-menu button").count(),0);
  step("session on the public home, profile from the menu, logout in the project room");
  assert.deepEqual(errors,[]);
  step("private page redirect, reset, menu logout, new sign-in, no page errors");
} catch (error) {
  const details = page && await page.evaluate(() => ({
    path: location.pathname,
    notices: [...document.querySelectorAll("main [role=alert],main [role=status]")].map(e=>e.textContent).filter(Boolean),
    buttons: [...document.querySelectorAll("main button")].map(e=>e.textContent)
  })).catch(() => null);
  console.error("FAILED after",checks.length,"steps",String(error).split("\n")[0].slice(0,140),details);
  process.exitCode = 1;
} finally {
  child.kill();
  await browser?.close();
}
