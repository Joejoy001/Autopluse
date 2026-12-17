import { NextResponse } from "next/server";
import { resolveScope } from "@/lib/access";
import { getNavCounts } from "@/lib/repository";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const scope = resolveScope(req);
    const counts = await getNavCounts(scope);
    return NextResponse.json(counts);
  } catch (err) {
    console.error("GET /api/counts error:", err);
    return NextResponse.json({ error: "Failed to load navigation counts." }, { status: 500 });
  }
}
