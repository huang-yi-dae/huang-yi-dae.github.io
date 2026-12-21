import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = { ...pageMetadata({ title: "页面不存在", path: "/404" }), robots: { index: false, follow: false } };

export default function NotFound() {
  return <main className="shell"><h1>这一页还不存在</h1><p><Link href="/">回到首页</Link></p></main>;
}
