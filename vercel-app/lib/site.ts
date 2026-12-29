export const SITE = "https://baobaodae.dpdns.org";
export const SITE_NAME = "黄毅 · Dae";
export const SITE_DESC = "中国矿业大学大三，方向 Agent infra。作品：Gradus、agents-radar、agent-search。正在学习 SGLang，寻找 2027 春/夏实习。";
export const fmtDate = (iso: string) => iso.slice(0, 7).replace("-", ".");

export function pageMetadata(title: string, path: string) {
  return {
    title,
    robots: { index: false },
    alternates: { canonical: path, types: { "application/rss+xml": "/rss.xml" } },
    openGraph: {
      type: "website" as const,
      locale: "zh_CN",
      url: path,
      siteName: SITE_NAME,
      title,
      description: SITE_DESC,
    },
  };
}
