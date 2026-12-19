import { NextResponse } from "next/server";
import { z } from "zod";
import { forbidFrontDesk, resolveScope } from "@/lib/access";
import { updateAlertStatus } from "@/lib/repository";

export const dynamic = "force-dynamic";

const patchAlertSchema = z.object({
  status: z.enum(["open", "resolved"]),
  resolutionNote: z.string().trim().max(3000).nullable().optional(),
  resolvedBy: z.string().trim().max(120).nullable().optional(),
  draftReply: z.string().max(4000).nullable().optional(),
});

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
    const parsed = patchAlertSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid alert update." },
        { status: 400 }
      );
    }

    if (
      parsed.data.status === "resolved" &&
      (!parsed.data.resolutionNote || parsed.data.resolutionNote.trim().length < 3)
    ) {
      return NextResponse.json(
        { error: "Please enter a brief note describing how this alert was acted on." },
        { status: 400 }
      );
    }

    const updated = await updateAlertStatus(scope, id, parsed.data);
    if (!updated) {
      return NextResponse.json({ error: "Alert not found." }, { status: 404 });
    }
    return NextResponse.json(updated);
  } catch (err) {
    if (err instanceof Error && err.message === "FORBIDDEN") {
      return NextResponse.json({ error: "You can only update alerts in your branch." }, { status: 403 });
    }
    console.error("PATCH /api/alerts/[id] error:", err);
    return NextResponse.json({ error: "Failed to update alert." }, { status: 500 });
  }
}
