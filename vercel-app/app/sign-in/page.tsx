import { Suspense } from "react";
import type { Metadata } from "next";
import SignInForm from "@/components/sign-in-form";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({ title: "登录", path: "/sign-in" });

export default function SignInPage() {
  return <Suspense fallback={<main className="shell">正在加载登录页…</main>}><SignInForm /></Suspense>;
}
