import type { Metadata, Viewport } from "next";
import "./styles.css";
import SiteHeader from "@/components/site-header";
import FooterAccountLink from "@/components/footer-account-link";
import { RSS_ALTERNATE, SITE, SITE_DESC, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: "黄毅（Dae）· Agent infra 开发者", template: "%s · 黄毅 Dae" },
  description: SITE_DESC,
  alternates: { types: RSS_ALTERNATE },
  openGraph: { type: "website", locale: "zh_CN", url: SITE, siteName: SITE_NAME, title: "黄毅（Dae）· Agent infra 开发者", description: SITE_DESC },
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
          <FooterAccountLink />
        </footer>
      </body>
    </html>
  );
}
