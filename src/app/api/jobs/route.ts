import { NextResponse } from "next/server";
import { z } from "zod";
import { hasWebhookSecret, machineScope, resolveScope } from "@/lib/access";
import { createJob, listRecentJobs } from "@/lib/repository";
import { ROLE_LABELS } from "@/lib/types";

export const dynamic = "force-dynamic";

const createJobSchema = z.object({
  customerName: z.string().trim().min(2, "Customer name is required").max(120),
  customerPhone: z.string().trim().min(7, "Phone number is required").max(40),
  customerEmail: z
    .string()
    .trim()
    .email("Enter a valid email address")
    .optional()
    .or(z.literal("")),
  plateNumber: z
    .string()
    .trim()
    .min(3, "Car plate number is required (e.g. KJA-482-EP)")
    .max(24, "Plate number is too long"),
  serviceDone: z.string().trim().min(2, "Service / work description is required").max(240),
  branchId: z.string().trim().min(1, "Branch is required"),
});

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    let scope = resolveScope(req, url.searchParams.get("branchId"));
    if (!scope && hasWebhookSecret(req)) {
      scope = machineScope();
    }
    if (!scope) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    const search = url.searchParams.get("search") ?? undefined;
    const jobStatus = url.searchParams.get("jobStatus") ?? undefined;
    const requestStatus = url.searchParams.get("requestStatus") ?? undefined;
    const limitParam = Number(url.searchParams.get("limit") ?? "80");

    const data = await listRecentJobs(scope, {
      search,
      jobStatus,
      requestStatus,
      limit: Number.isNaN(limitParam) ? 80 : limitParam,
    });
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/jobs error:", err);
    return NextResponse.json({ error: "Failed to load jobs." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const scope = resolveScope(req);
    if (!scope) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    const body = await req.json();
    const parsed = createJobSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid job details." },
        { status: 400 }
      );
    }

    const created = await createJob(scope, {
      ...parsed.data,
      customerEmail: parsed.data.customerEmail || null,
      checkedInBy: ROLE_LABELS[scope.role],
    });
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    console.error("POST /api/jobs error:", err);
    const msg = err instanceof Error ? err.message : "Failed to record new job.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
