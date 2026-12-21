import type { Metadata, Viewport } from "next";
import "./styles.css";
import SiteHeader from "@/components/site-header";
import { SITE } from "@/lib/site";
const DESC = "中国矿业大学大三，方向 Agent infra。作品：Gradus、agents-radar、agent-search。正在学习 SGLang，寻找 2027 春/夏实习。";
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "黄毅（Dae）· Agent infra 开发者", template: "%s · 黄毅 Dae" },
  description: DESC,
  alternates: { canonical: "/", types: { "application/rss+xml": "/rss.xml" } },
  openGraph: { type: "website", locale: "zh_CN", url: SITE, siteName: "黄毅 · Dae", title: "黄毅（Dae）· Agent infra 开发者", description: DESC },
  twitter: { card: "summary_large_image" },
};
export const viewport: Viewport = { themeColor: "#f1f0e9", colorScheme: "light dark" };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        <a className="skip-link" href="#main">跳到正文</a>
        <SiteHeader />
        <div id="main" tabIndex={-1}>{children}</div>
        <footer className="site-footer">
          <a href="mailto:dae201459@gmail.com">dae201459@gmail.com</a>
          <a href="https://github.com/huang-yi-dae" rel="me noopener noreferrer">GitHub</a>
          <a href="/rss.xml">RSS</a>
          <a href="https://afdian.com/a/baobaodae" rel="noopener noreferrer">数字工具包 · 爱发电</a>
          <a className="only-mobile" href="/sign-in">登录 / 注册</a>
        </footer>
      </body>
    </html>
  );
}
