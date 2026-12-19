import { NextResponse } from "next/server";
import { z } from "zod";
import { hasWebhookSecret, resolveScope, type ResolvedScope } from "@/lib/access";
import { updateJob } from "@/lib/repository";
import { ROLE_LABELS } from "@/lib/types";

export const dynamic = "force-dynamic";

const patchJobSchema = z
  .object({
    jobStatus: z.enum(["in_progress", "completed"]).optional(),
    feedbackRequestStatus: z.enum(["pending", "sent"]).optional(),
    plateNumber: z.string().trim().min(3, "Plate number is too short").max(24).optional(),
    serviceDone: z.string().trim().min(2, "Service description is required").max(240).optional(),
  })
  .refine(
    (data) =>
      data.jobStatus !== undefined ||
      data.feedbackRequestStatus !== undefined ||
      data.plateNumber !== undefined ||
      data.serviceDone !== undefined,
    { message: "Provide at least one field to update." }
  );

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    let scope = resolveScope(req);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchJobSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid job update." },
        { status: 400 }
      );
    }

    // Machine path: n8n "Mark Request Sent" — webhook secret may update ONLY
    // feedbackRequestStatus. Everything else requires a logged-in session.
    if (!scope) {
      const onlyMarkSent =
        parsed.data.feedbackRequestStatus !== undefined &&
        parsed.data.jobStatus === undefined &&
        parsed.data.plateNumber === undefined &&
        parsed.data.serviceDone === undefined;
      if (onlyMarkSent && hasWebhookSecret(req)) {
        scope = {
          role: "head_office",
          branchId: null,
          assignedBranchId: null,
          user: {
            userId: "system",
            name: "Automation",
            email: "automation@autopulse.local",
            role: "head_office",
            branchId: null,
            exp: Date.now() + 60_000,
          },
        } satisfies ResolvedScope;
      } else {
        return NextResponse.json({ error: "Authentication required." }, { status: 401 });
      }
    }

    const updated = await updateJob(scope, id, {
      ...parsed.data,
      actorLabel: ROLE_LABELS[scope.role],
    });
    if (!updated) {
      return NextResponse.json({ error: "Job not found." }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof Error) {
      if (err.message === "FORBIDDEN") {
        return NextResponse.json(
          { error: "You can only update jobs in your branch." },
          { status: 403 }
        );
      }
      if (err.message === "JOB_NOT_COMPLETED") {
        return NextResponse.json(
          { error: "Mark the job as complete before sending a feedback request." },
          { status: 400 }
        );
      }
      if (err.message === "HAS_FEEDBACK") {
        return NextResponse.json(
          { error: "Cannot reopen a job after the customer has submitted feedback." },
          { status: 400 }
        );
      }
      if (err.message === "INVALID_PLATE") {
        return NextResponse.json(
          { error: "Please enter a valid vehicle plate number." },
          { status: 400 }
        );
      }
      if (err.message === "INVALID_SERVICE") {
        return NextResponse.json(
          { error: "Please describe the service to perform." },
          { status: 400 }
        );
      }
    }
    console.error("PATCH /api/jobs/[id] error:", err);
    return NextResponse.json({ error: "Failed to update job." }, { status: 500 });
  }
}
