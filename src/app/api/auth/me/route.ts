import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/access";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = getSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: "Not authenticated." }, { status: 401 });
  }
  return NextResponse.json({
    user: {
      userId: user.userId,
      name: user.name,
      email: user.email,
      role: user.role,
      branchId: user.branchId,
    },
  });
}
