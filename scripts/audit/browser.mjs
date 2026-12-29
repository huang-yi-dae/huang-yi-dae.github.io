import { chromium, firefox, webkit } from "playwright";

export const { ENGINE = "chromium", OUT, NEXT_URL, PAGES_URL, CHROMIUM_PATH, SOFTWARE_GL, AUDIT_PROXY } = process.env;
export const launch = () => ({ chromium, firefox, webkit })[ENGINE].launch({
  ...(ENGINE === "chromium" ? {
    executablePath: CHROMIUM_PATH,
    args: SOFTWARE_GL ? ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : []
  } : ENGINE === "webkit" ? { executablePath: webkit.executablePath() } : {}),
  ...(AUDIT_PROXY ? { proxy: { server: AUDIT_PROXY } } : {})
});
export const origins = { next: NEXT_URL || "http://127.0.0.1:4211", static: PAGES_URL || "http://127.0.0.1:4210" };
export const screens = [[1440,900],[390,844],[320,568],[768,1024],[1024,768],[1366,620],[844,390],[1280,720]];
export function screen(width, height) {
  const touch = width < 430 || width === 844;
  return {
    viewport: { width, height }, locale: "zh-CN", deviceScaleFactor: 1, hasTouch: touch,
    ...(ENGINE === "firefox" ? {} : { isMobile: touch }), ignoreHTTPSErrors: !!AUDIT_PROXY
  };
}
export function route(name, stack) {
  if (name === "home") return "/";
  if (["projects", "writing", "now"].includes(name)) return "/" + name + (stack === "static" ? "/" : "");
  if (name.startsWith("writing/")) return "/" + name + (stack === "static" ? ".html" : "");
  return "/" + name;
}
