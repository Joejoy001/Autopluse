import { NextResponse } from "next/server";
import { z } from "zod";
import { forbidFrontDesk, resolveScope } from "@/lib/access";
import { updateUser } from "@/lib/users";

export const dynamic = "force-dynamic";

const patchUserSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  email: z.string().trim().email().optional(),
  password: z.string().min(8).max(200).optional(),
  role: z.enum(["head_office", "branch_manager", "front_desk"]).optional(),
  branchId: z.string().trim().min(1).nullable().optional(),
  disabled: z.boolean().optional(),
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
    const parsed = patchUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid update." },
        { status: 400 }
      );
    }

    const updated = await updateUser(scope, id, parsed.data);
    return NextResponse.json(updated);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to update account.";
    if (msg.includes("Only Head Office") || msg.includes("only manage") || msg.includes("Not allowed")) {
      return NextResponse.json({ error: msg }, { status: 403 });
    }
    if (msg === "User not found.") {
      return NextResponse.json({ error: msg }, { status: 404 });
    }
    console.error("PATCH /api/users/[id] error:", err);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
