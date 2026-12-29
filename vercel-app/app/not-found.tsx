import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata("页面不存在", "/404");

export default function NotFound() {
  return <main className="shell"><h1>这一页还不存在</h1><p><a href="/">回到首页</a></p></main>;
}
