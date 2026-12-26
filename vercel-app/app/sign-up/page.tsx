import AuthForm from "@/components/sign-in-form";

export const metadata = { title: "注册", robots: { index: false } };

export default function SignUpPage() {
  return <AuthForm mode="register" />;
}
