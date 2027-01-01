import AuthForm from "@/components/sign-in-form";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata("登录", "/sign-in");

export default function SignInPage() {
  return <AuthForm mode="login" />;
}
