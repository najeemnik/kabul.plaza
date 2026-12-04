import { NextRequest } from "next/server";
import { z } from "zod";
import { isValidDateOnly } from "@/lib/admin/dates";
import { guardApi } from "@/lib/admin/guard";
import { INQUIRY_TYPES, inquirySummary, listInquiries } from "@/lib/admin/inquiries";
import { errorResponse, okResponse } from "@/lib/security";

const QuerySchema = z.object({
  type: z.enum(INQUIRY_TYPES).optional(),
  status: z.enum(["new", "contacted", "in_progress", "completed", "rejected"]).optional(),
  projectId: z.coerce.number().int().positive().optional(),
  assignedTo: z.coerce.number().int().positive().optional(),
  from: z.string().refine(isValidDateOnly, "Invalid calendar date").optional(),
  to: z.string().refine(isValidDateOnly, "Invalid calendar date").optional(),
  q: z.string().trim().max(120).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});

export async function GET(request: NextRequest) {
  const guard = await guardApi(request, "inquiries:read");
  if (!guard.ok) return guard.response;
  const parsed = QuerySchema.safeParse(
    Object.fromEntries(request.nextUrl.searchParams),
  );
  if (!parsed.success) return errorResponse("Invalid filters", 400);
  if (
    parsed.data.from &&
    parsed.data.to &&
    parsed.data.from > parsed.data.to
  ) {
    return errorResponse("The start date must precede the end date", 400);
  }

  try {
    const [result, summary] = await Promise.all([
      listInquiries(parsed.data),
      inquirySummary(),
    ]);
    return okResponse({
      inquiries: result.inquiries,
      pagination: {
        total: result.total,
        limit: parsed.data.limit,
        offset: parsed.data.offset,
      },
      summary,
    });
  } catch {
    return errorResponse("Unable to load inquiries", 500);
  }
}