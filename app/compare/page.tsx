import type { Metadata } from "next";
import { connection } from "next/server";
import { ComparePage } from "@/components/compare-page";
export const instant = false;
export const metadata: Metadata = { title: "Compare apartments", robots: { index: false, follow: true } };
export default async function Page({ searchParams }: { searchParams: Promise<{ ids?: string }> }) { await connection(); const query = await searchParams; return <ComparePage sharedIds={typeof query.ids === "string" ? query.ids : null} />; }
