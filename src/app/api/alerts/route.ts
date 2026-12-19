import { NextResponse } from "next/server";
import { forbidFrontDesk, resolveScope } from "@/lib/access";
import { listAlerts } from "@/lib/repository";
import type { AlertStatus } from "@/lib/types";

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

    const rawStatus = url.searchParams.get("status");
    const status: AlertStatus | "all" =
      rawStatus === "open" || rawStatus === "resolved" ? rawStatus : "all";

    const data = await listAlerts(scope, status);
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/alerts error:", err);
    return NextResponse.json({ error: "Failed to load manager alerts." }, { status: 500 });
  }
}
