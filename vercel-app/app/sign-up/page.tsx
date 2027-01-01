import AuthForm from "@/components/sign-in-form";
import { pageMetadata } from "@/lib/site";

export const metadata = pageMetadata("注册", "/sign-up");

export default function SignUpPage() {
  return <AuthForm mode="register" />;
}
