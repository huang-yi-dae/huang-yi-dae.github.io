import "./styles.css";
import "./ritual.css";
import SiteHeader from "@/components/site-header";

export const metadata = { title: "huang-yi-dae", description: "Dae 的独立开发与 AI 产品作品集" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
