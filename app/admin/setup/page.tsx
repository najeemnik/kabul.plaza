import type { Metadata } from "next";
import SetupForm from "./setup-form";

export const metadata: Metadata = { title: "راه‌اندازی مدیر", robots: { index: false, follow: false } };
export default function SetupPage() { return <SetupForm />; }
