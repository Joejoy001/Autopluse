import { NextResponse } from "next/server";
import { z } from "zod";
import { applyExternalAiScore } from "@/lib/repository";

export const dynamic = "force-dynamic";

/**
 * Webhook target for external n8n AI-scoring workflow.
 * Accepts structured numeric AI scoring fields (never performs keyword matching).
 * Set N8N_WEBHOOK_SECRET in .env to require `x-webhook-secret` authentication.
 */
const scorePayloadSchema = z.object({
  feedbackId: z.string().trim().min(1),
  sentimentScore: z.number().int().min(-100).max(100),
  severity: z.number().int().min(1).max(5),
  confidence: z.number().int().min(0).max(100),
  reason: z
    .enum(["delay", "botched_job", "staff_attitude", "price", "customer_service"])
    .nullable()
    .optional(),
  draftReply: z.string().max(4000).nullable().optional(),
  aiNotes: z.string().max(2000).nullable().optional(),
});

export async function POST(req: Request) {
  try {
    const expectedSecret = process.env.N8N_WEBHOOK_SECRET;
    if (expectedSecret) {
      const supplied = req.headers.get("x-webhook-secret");
      if (supplied !== expectedSecret) {
        return NextResponse.json({ error: "Unauthorized webhook caller." }, { status: 401 });
      }
    }

    const body = await req.json();
    const parsed = scorePayloadSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid AI score payload." },
        { status: 400 }
      );
    }

    const result = await applyExternalAiScore({
      ...parsed.data,
      reason: parsed.data.reason ?? null,
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "Feedback record not found." }, { status: 404 });
    }
    console.error("POST /api/webhooks/n8n/score error:", err);
    return NextResponse.json({ error: "Failed to apply AI score." }, { status: 500 });
  }
}
