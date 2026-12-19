import { NextResponse } from "next/server";
import { z } from "zod";
import { forbidFrontDesk, resolveScope } from "@/lib/access";
import { getFeedbackById, updateFeedbackRecord } from "@/lib/repository";

export const dynamic = "force-dynamic";

const patchFeedbackSchema = z.object({
  status: z
    .enum(["waiting_for_score", "pending", "posted", "sent", "acted_on", "reviewed"])
    .optional(),
  draftReply: z.string().max(4000).nullable().optional(),
  route: z
    .enum(["waiting_for_score", "ready_to_post", "private_queue", "manager_alert", "needs_human_review"])
    .optional(),
  reason: z
    .enum(["delay", "botched_job", "staff_attitude", "price", "customer_service"])
    .nullable()
    .optional(),
  alertTriggers: z
    .array(z.enum(["high_severity", "botched_job", "repeat_complaint"]))
    .optional(),
  severity: z.number().int().min(1).max(5).nullable().optional(),
});

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const scope = resolveScope(req);
    if (!scope) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    const denied = forbidFrontDesk(scope);
    if (denied) return denied;

    const { id } = await context.params;
    const item = await getFeedbackById(scope, id);
    if (!item) {
      return NextResponse.json({ error: "Feedback not found." }, { status: 404 });
    }
    return NextResponse.json(item);
  } catch (err) {
    if (err instanceof Error && err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "You can only view feedback for your branch." }, { status: 403 });
    }
    console.error("GET /api/feedback/[id] error:", err);
    return NextResponse.json({ error: "Failed to load feedback item." }, { status: 500 });
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const scope = resolveScope(req);
    if (!scope) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    const denied = forbidFrontDesk(scope);
    if (denied) return denied;

    const { id } = await context.params;
    const body = await req.json();
    const parsed = patchFeedbackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
        { status: 400 }
      );
    }

    const updated = await updateFeedbackRecord(scope, id, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Feedback not found." }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof Error && err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "You can only update feedback in your branch." }, { status: 403 });
    }
    if (err instanceof Error && err.message === "NEGATIVE_CANNOT_POST") {
      return NextResponse.json(
        { error: "Negative feedback can never be moved to Ready to Post." },
        { status: 400 }
      );
    }
    console.error("PATCH /api/feedback/[id] error:", err);
    return NextResponse.json({ error: "Failed to update feedback." }, { status: 500 });
  }
}
