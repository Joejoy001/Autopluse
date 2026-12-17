import { NextResponse } from "next/server";
import type { SessionContext, UserRole } from "./types";

const VALID_ROLES = new Set<UserRole>(["head_office", "branch_manager", "front_desk"]);
const VALID_BRANCH_IDS = new Set<string>(["br_ikeja", "br_lekki", "br_surulere"]);

export const DEFAULT_BRANCH_ID = "br_ikeja";

export interface ResolvedScope {
  role: UserRole;
  /** The effective branch filter: null means all branches (Head Office only). */
  branchId: string | null;
  /** The user's assigned branch for role=branch_manager|front_desk. */
  assignedBranchId: string | null;
}

export function parseSessionFromRequest(req: Request): SessionContext {
  const headerRole = req.headers.get("x-demo-role");
  const headerBranch = req.headers.get("x-demo-branch");

  const url = new URL(req.url);
  const queryRole = url.searchParams.get("role");
  const queryBranch = url.searchParams.get("sessionBranch");

  const rawRole = (headerRole ?? queryRole ?? "head_office") as UserRole;
  const role: UserRole = VALID_ROLES.has(rawRole) ? rawRole : "head_office";

  const rawBranch = headerBranch ?? queryBranch ?? (role === "head_office" ? "all" : DEFAULT_BRANCH_ID);

  if (role === "head_office") {
    const branchId = rawBranch === "all" || VALID_BRANCH_IDS.has(rawBranch) ? rawBranch : "all";
    return { role, branchId };
  }

  const branchId = VALID_BRANCH_IDS.has(rawBranch) ? rawBranch : DEFAULT_BRANCH_ID;
  return { role, branchId };
}

export function resolveScope(req: Request, requestedBranchFilter?: string | null): ResolvedScope {
  const session = parseSessionFromRequest(req);

  if (session.role === "head_office") {
    const candidate = requestedBranchFilter ?? session.branchId;
    if (!candidate || candidate === "all") {
      return { role: "head_office", branchId: null, assignedBranchId: null };
    }
    return {
      role: "head_office",
      branchId: VALID_BRANCH_IDS.has(candidate) ? candidate : null,
      assignedBranchId: null,
    };
  }

  return {
    role: session.role,
    branchId: session.branchId,
    assignedBranchId: session.branchId,
  };
}

export function forbidFrontDesk(scope: ResolvedScope): NextResponse | null {
  if (scope.role === "front_desk") {
    return NextResponse.json(
      { error: "Front desk access is restricted to completing jobs and viewing recent branch jobs." },
      { status: 403 }
    );
  }
  return null;
}

export function canAccessBranch(scope: ResolvedScope, recordBranchId: string): boolean {
  if (scope.role === "head_office") return true;
  return scope.assignedBranchId === recordBranchId;
}
