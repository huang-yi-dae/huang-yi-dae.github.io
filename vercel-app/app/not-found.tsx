import Link from "next/link";
export default function NotFound() {
  return <main className="shell"><h1>这一页还不存在</h1><p><Link href="/">回到首页</Link></p></main>;
}
