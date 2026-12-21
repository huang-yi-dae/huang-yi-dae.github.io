import type { Metadata } from "next";
import SignUpForm from "@/components/sign-up-form";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({ title: "注册", path: "/sign-up" });

export default function SignUpPage() {
  return <SignUpForm />;
}
