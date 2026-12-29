import AuthForm from "@/components/sign-in-form";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata("重置密码", "/reset-password");

export default function ResetPasswordPage() {
  return <AuthForm mode="reset-password" />;
}
