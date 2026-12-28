import { ShieldAlert } from "lucide-react";
import Link from "next/link";

export default function ForbiddenPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center text-center">
      <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFF1F2] text-[#BE123C]">
        <ShieldAlert className="h-7 w-7" aria-hidden />
      </span>
      <h1 className="mt-5 font-display text-2xl font-bold text-slate-brand">403</h1>
      <p className="mt-2 text-sm text-ink-secondary">Permission denied</p>
      <Link href="/admin" className="mt-6 inline-flex items-center justify-center rounded-xl border border-card-border bg-white px-4 py-2.5 text-sm font-semibold text-ink-secondary hover:border-sage-brand">
        Back to admin
      </Link>
    </div>
  );
}