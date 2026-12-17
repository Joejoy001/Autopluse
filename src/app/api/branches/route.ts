import { NextResponse } from "next/server";
import { listBranches } from "@/lib/repository";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const data = await listBranches();
    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/branches error:", err);
    return NextResponse.json({ error: "Failed to load branches." }, { status: 500 });
  }
}
