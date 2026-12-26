import AuthForm from "@/components/sign-in-form";

export const metadata = { title: "重置密码", robots: { index: false } };

export default function ResetPasswordPage() {
  return <AuthForm mode="reset-password" />;
}
