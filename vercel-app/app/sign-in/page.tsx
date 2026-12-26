import AuthForm from "@/components/sign-in-form";

export const metadata = { title: "登录", robots: { index: false } };

export default function SignInPage() {
  return <AuthForm mode="login" />;
}
