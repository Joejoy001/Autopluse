import { NextResponse } from "next/server";
import { resolveScope } from "@/lib/access";
import { getNavCounts } from "@/lib/repository";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const scope = resolveScope(req, url.searchParams.get("branchId"));
    if (!scope) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    const counts = await getNavCounts(scope);
    return NextResponse.json(counts);
  } catch (err) {
    console.error("GET /api/counts error:", err);
    return NextResponse.json({ error: "Failed to load navigation counts." }, { status: 500 });
  }
}
