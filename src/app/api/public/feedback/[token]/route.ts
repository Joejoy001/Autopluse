import { NextResponse } from "next/server";
import { z } from "zod";
import { getPublicFeedbackJob, submitPublicFeedback } from "@/lib/repository";

export const dynamic = "force-dynamic";

const submitSchema = z.object({
  message: z
    .string()
    .trim()
    .min(3, "Please share a few words about your visit.")
    .max(4000, "Your feedback is too long (max 4,000 characters)."),
  channel: z.enum(["form", "email"]).optional(),
});

export async function GET(
  _req: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const job = await getPublicFeedbackJob(token);
    if (!job) {
      return NextResponse.json({ error: "Feedback link not found or expired." }, { status: 404 });
    }
    return NextResponse.json(job);
  } catch (err) {
    console.error("GET /api/public/feedback/[token] error:", err);
    return NextResponse.json({ error: "Unable to load feedback form." }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const body = await req.json();
    const parsed = submitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Please enter your feedback." },
        { status: 400 }
      );
    }

    const result = await submitPublicFeedback(
      token,
      parsed.data.message,
      parsed.data.channel ?? "form"
    );
    return NextResponse.json(result, { status: result.alreadySubmitted ? 200 : 201 });
  } catch (err) {
    if (err instanceof Error && err.message === "NOT_FOUND") {
      return NextResponse.json({ error: "Feedback link not found." }, { status: 404 });
    }
    console.error("POST /api/public/feedback/[token] error:", err);
    return NextResponse.json({ error: "Unable to submit feedback." }, { status: 500 });
  }
}
