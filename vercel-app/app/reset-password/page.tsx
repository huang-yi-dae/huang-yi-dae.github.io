import type { Metadata } from "next";
import ResetPasswordForm from "@/components/reset-password-form";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({ title: "重置密码", path: "/reset-password" });

export default function ResetPasswordPage() {
  return <ResetPasswordForm />;
}
