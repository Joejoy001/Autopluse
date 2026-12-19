import { NextResponse } from "next/server";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { branches } from "@/db/schema";
import { resolveScope } from "@/lib/access";

export const dynamic = "force-dynamic";

const patchBranchSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  address: z.string().trim().min(3).max(200).optional(),
  phone: z.string().trim().min(6).max(40).optional(),
  managerName: z.string().trim().min(2).max(120).optional(),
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

    const { id } = await context.params;
    // Branch managers may edit only their own branch.
    if (scope.role === "branch_manager" && scope.assignedBranchId !== id) {
      return NextResponse.json({ error: "You can only edit your own branch." }, { status: 403 });
    }
    if (scope.role === "front_desk") {
      return NextResponse.json({ error: "Front desk cannot edit branches." }, { status: 403 });
    }

    const body = await req.json();
    const parsed = patchBranchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid branch update." },
        { status: 400 }
      );
    }

    const updated = await db
      .update(branches)
      .set(parsed.data)
      .where(eq(branches.id, id))
      .returning();
    if (!updated.length) {
      return NextResponse.json({ error: "Branch not found." }, { status: 404 });
    }
    const b = updated[0];
    return NextResponse.json({
      id: b.id,
      slug: b.slug,
      name: b.name,
      address: b.address,
      phone: b.phone,
      managerName: b.managerName,
      createdAt: b.createdAt.toISOString(),
    });
  } catch (err) {
    console.error("PATCH /api/branches/[id] error:", err);
    return NextResponse.json({ error: "Failed to update branch." }, { status: 500 });
  }
}
