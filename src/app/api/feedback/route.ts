import { NextResponse } from "next/server";
import { forbidFrontDesk, hasWebhookSecret, machineScope, resolveScope } from "@/lib/access";
import { listFeedback } from "@/lib/repository";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    let scope = resolveScope(req, url.searchParams.get("branchId"));
    if (!scope && hasWebhookSecret(req)) {
      scope = machineScope();
    }
    if (!scope) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    const denied = forbidFrontDesk(scope);
    if (denied) return denied;

    const sortDirRaw = url.searchParams.get("sortDir");
    const data = await listFeedback(scope, {
      search: url.searchParams.get("search") ?? undefined,
      route: url.searchParams.get("route") ?? undefined,
      reason: url.searchParams.get("reason") ?? undefined,
      status: url.searchParams.get("status") ?? undefined,
      dateFrom: url.searchParams.get("dateFrom") ?? undefined,
      dateTo: url.searchParams.get("dateTo") ?? undefined,
      days: url.searchParams.get("days") ?? undefined,
      sortBy: url.searchParams.get("sortBy") ?? undefined,
      sortDir: sortDirRaw === "asc" ? "asc" : "desc",
    });

    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/feedback error:", err);
    return NextResponse.json({ error: "Failed to load feedback." }, { status: 500 });
  }
}
