import { NextResponse } from "next/server";
import { z } from "zod";
import { forbidFrontDesk, resolveScope } from "@/lib/access";
import { createUser, listUsers } from "@/lib/users";

export const dynamic = "force-dynamic";

const createUserSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(120),
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
  role: z.enum(["head_office", "branch_manager", "front_desk"]),
  branchId: z.string().trim().min(1).nullable().optional(),
});

export async function GET(req: Request) {
  try {
    const scope = resolveScope(req);
    if (!scope) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    const denied = forbidFrontDesk(scope);
    if (denied) return denied;

    const data = await listUsers(scope);
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/users error:", err);
    return NextResponse.json({ error: "Failed to load users." }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const scope = resolveScope(req);
    if (!scope) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    const denied = forbidFrontDesk(scope);
    if (denied) return denied;

    const body = await req.json();
    const parsed = createUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid account details." },
        { status: 400 }
      );
    }

    const created = await createUser(scope, parsed.data);
    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create account.";
    if (msg.includes("not allowed") || msg.includes("can create") || msg.includes("can only")) {
      return NextResponse.json({ error: msg }, { status: 403 });
    }
    console.error("POST /api/users error:", err);
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
