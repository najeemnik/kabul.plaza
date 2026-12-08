import { connection, NextRequest } from "next/server";
import { getPublicProjects } from "@/lib/public-projects";
import {
  clientIp,
  errorResponse,
  okResponse,
  rateLimit,
  rateLimitResponse,
} from "@/lib/security";

export async function GET(request: NextRequest) {
  await connection();
  const limit = await rateLimit(`public-projects:${clientIp(request)}`, {
    max: 120,
    windowMs: 10 * 60 * 1000,
  });
  if (!limit.ok) return rateLimitResponse(limit);
  try {
    const projects = await getPublicProjects({ allowFallback: false });
    return okResponse({ projects, generatedAt: new Date().toISOString() });
  } catch {
    return errorResponse("Unable to load projects", 500);
  }
}