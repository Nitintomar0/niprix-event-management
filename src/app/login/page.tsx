import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Sign in to your NIPRIX Event Management organizer workspace.",
};

interface LoginPageProps {
  searchParams: Promise<{ error?: string }>;
}

async function LoginFormWithParams({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const resolved = await searchParams;
  return <LoginForm initialErrorCode={resolved.error} />;
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <AuthLayout variant="login">
      <Suspense fallback={<LoginForm />}>
        <LoginFormWithParams searchParams={searchParams} />
      </Suspense>
    </AuthLayout>
  );
}
