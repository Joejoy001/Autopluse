import { NextResponse } from "next/server";
import { forbidFrontDesk, resolveScope } from "@/lib/access";
import { getOverviewData } from "@/lib/repository";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const scope = resolveScope(req, url.searchParams.get("branchId"));
    if (!scope) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    const denied = forbidFrontDesk(scope);
    if (denied) return denied;

    const daysParam = Number(url.searchParams.get("days") ?? "30");
    const data = await getOverviewData(scope, Number.isNaN(daysParam) ? 30 : daysParam);
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/overview error:", err);
    return NextResponse.json({ error: "Failed to load overview metrics." }, { status: 500 });
  }
}
