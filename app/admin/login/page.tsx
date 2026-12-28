import { Suspense } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/admin/login-form";
import { getServerAdminSession } from "@/lib/auth";
import { adminLanding } from "@/lib/admin/page-guard";

export const metadata: Metadata = {
  title: "Admin sign in",
  robots: { index: false, follow: false },
};

export const instant = false;

export default async function AdminLoginPage() {
  const session = await getServerAdminSession();
  if (session) redirect(adminLanding(session.role));

  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <LoginForm />
    </Suspense>
  );
}