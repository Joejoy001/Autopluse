import { NextResponse } from "next/server";
import type { SessionContext, UserRole } from "./types";
import { readSessionCookie, type SessionUser } from "./auth";

export const DEFAULT_BRANCH_ID = "br_ikeja";

export interface ResolvedScope {
  role: UserRole;
  /** The effective branch filter: null means all branches (Head Office only). */
  branchId: string | null;
  /** The user's assigned branch for role=branch_manager|front_desk. */
  assignedBranchId: string | null;
  /** Authenticated user (from session cookie). */
  user: SessionUser;
}

/** Returns the signed session user from the request cookie, or null. */
export function getSessionUser(req: Request): SessionUser | null {
  return readSessionCookie(req.headers.get("cookie"));
}

export function requireSessionUser(req: Request): SessionUser | NextResponse {
  const user = getSessionUser(req);
  if (!user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  return user;
}

/**
 * Resolve the request scope from the session cookie.
 * The optional requestedBranchFilter (query param) narrows Head Office views;
 * branch_manager / front_desk are always clamped to their assigned branch.
 * Returns null when unauthenticated — routes should respond 401.
 */
export function resolveScope(req: Request, requestedBranchFilter?: string | null): ResolvedScope | null {
  const user = getSessionUser(req);
  if (!user) return null;

  if (user.role === "head_office") {
    const candidate = requestedBranchFilter ?? undefined;
    if (!candidate || candidate === "all") {
      return { role: "head_office", branchId: null, assignedBranchId: null, user };
    }
    return {
      role: "head_office",
      branchId: candidate,
      assignedBranchId: null,
      user,
    };
  }

  return {
    role: user.role,
    branchId: user.branchId,
    assignedBranchId: user.branchId,
    user,
  };
}

/** Legacy shape used by data-service contexts. */
export function toSessionContext(scope: ResolvedScope): SessionContext {
  return {
    role: scope.role,
    branchId: scope.branchId ?? scope.assignedBranchId ?? "all",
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

/** Machine auth: n8n-style shared-secret header (used for automated job updates). */
export function hasWebhookSecret(req: Request): boolean {
  const expected = process.env.N8N_WEBHOOK_SECRET;
  if (!expected) return false;
  const got = req.headers.get("x-webhook-secret");
  return Boolean(got) && got === expected;
}

/** Synthetic scope for trusted machine callers (automation polling/pushing). */
export function machineScope(): ResolvedScope {
  return {
    role: "head_office",
    branchId: null,
    assignedBranchId: null,
    user: {
      userId: "system",
      name: "Automation",
      email: "automation@autopulse.local",
      role: "head_office",
      branchId: null,
      exp: Date.now() + 60_000,
    },
  };
}
