/**
 * User management with account hierarchy:
 *   head_office  -> creates branch_manager / front_desk accounts
 *   branch_manager -> creates front_desk accounts (own branch only)
 */
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { branches, users } from "@/db/schema";
import { hashPassword, verifyPassword } from "./auth";
import type { ResolvedScope } from "./access";
import type { UserRole } from "./types";

export interface UserDTO {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  branchId: string | null;
  branchName: string | null;
  disabled: boolean;
  createdAt: string;
}

const VALID_ROLES: UserRole[] = ["head_office", "branch_manager", "front_desk"];

function toDTO(row: typeof users.$inferSelect, branchName: string | null): UserDTO {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role as UserRole,
    branchId: row.branchId,
    branchName,
    disabled: row.disabled,
    createdAt: row.createdAt.toISOString(),
  };
}

async function branchNameMap(): Promise<Map<string, string>> {
  const rows = await db.select().from(branches);
  return new Map(rows.map((b) => [b.id, b.name]));
}

export async function listUsers(scope: ResolvedScope): Promise<UserDTO[]> {
  const rows = await db.select().from(users);
  const names = await branchNameMap();
  const visible = rows.filter((u) => {
    if (scope.role === "head_office") return true;
    if (scope.role === "branch_manager") {
      return u.id === scope.user.userId || u.branchId === scope.assignedBranchId;
    }
    return u.id === scope.user.userId;
  });
  return visible
    .map((u) => toDTO(u, u.branchId ? names.get(u.branchId) ?? null : null))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function findUserByEmail(email: string) {
  const rows = await db.select().from(users).where(eq(users.email, email.toLowerCase()));
  return rows[0] ?? null;
}

function assertCreatableRole(creatorRole: UserRole, role: UserRole): void {
  if (creatorRole === "head_office") {
    if (role !== "branch_manager" && role !== "front_desk") {
      throw new Error("Head Office can create Branch Manager or Front Desk accounts.");
    }
    return;
  }
  if (creatorRole === "branch_manager") {
    if (role !== "front_desk") {
      throw new Error("Branch Managers can only create Front Desk accounts.");
    }
    return;
  }
  throw new Error("You are not allowed to create accounts.");
}

export async function createUser(
  scope: ResolvedScope,
  input: { name: string; email: string; password: string; role: UserRole; branchId?: string | null }
): Promise<UserDTO> {
  if (!VALID_ROLES.includes(input.role)) throw new Error("Invalid role.");
  assertCreatableRole(scope.role, input.role);

  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (name.length < 2) throw new Error("Name is required.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
  if (input.password.length < 8) throw new Error("Password must be at least 8 characters.");

  let branchId: string | null = input.branchId ?? null;
  if (input.role === "branch_manager" || input.role === "front_desk") {
    if (scope.role === "branch_manager") {
      branchId = scope.assignedBranchId; // forced to own branch
    }
    if (!branchId) throw new Error("Select a branch for this account.");
  } else {
    branchId = null;
  }

  const id = `usr_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  try {
    const inserted = await db
      .insert(users)
      .values({
        id,
        name,
        email,
        passwordHash: hashPassword(input.password),
        role: input.role,
        branchId,
      })
      .returning();
    const names = await branchNameMap();
    return toDTO(inserted[0], branchId ? names.get(branchId) ?? null : null);
  } catch (err) {
    if (err instanceof Error && /unique|duplicate/i.test(err.message)) {
      throw new Error("An account with that email already exists.");
    }
    throw err;
  }
}

export async function updateUser(
  scope: ResolvedScope,
  targetId: string,
  patch: {
    name?: string;
    email?: string;
    password?: string;
    role?: UserRole;
    branchId?: string | null;
    disabled?: boolean;
  }
): Promise<UserDTO> {
  const rows = await db.select().from(users).where(eq(users.id, targetId));
  const target = rows[0];
  if (!target) throw new Error("User not found.");

  const isSelf = target.id === scope.user.userId;
  const isHo = scope.role === "head_office";
  const isBm = scope.role === "branch_manager";
  const targetIsFd = target.role === "front_desk";
  const sameBranch = target.branchId === scope.assignedBranchId;

  if (!isSelf && !isHo && !(isBm && targetIsFd && sameBranch)) {
    throw new Error("You can only manage Front Desk accounts in your branch.");
  }

  const updates: Partial<typeof users.$inferInsert> = {};

  if (patch.name !== undefined) {
    if (!isSelf && !isHo && !(isBm && targetIsFd && sameBranch)) throw new Error("Not allowed.");
    updates.name = patch.name.trim();
  }
  if (patch.email !== undefined) {
    if (!isHo && !isSelf) throw new Error("Only Head Office can change emails.");
    updates.email = patch.email.trim().toLowerCase();
  }
  if (patch.password !== undefined) {
    // self password change OR manager reset
    if (!isSelf && !isHo && !(isBm && targetIsFd && sameBranch)) throw new Error("Not allowed.");
    if (patch.password.length < 8) throw new Error("Password must be at least 8 characters.");
    updates.passwordHash = hashPassword(patch.password);
  }
  if (patch.role !== undefined) {
    if (!isHo) throw new Error("Only Head Office can change roles.");
    if (!VALID_ROLES.includes(patch.role)) throw new Error("Invalid role.");
    updates.role = patch.role;
  }
  if (patch.branchId !== undefined) {
    if (!isHo) throw new Error("Only Head Office can reassign branches.");
    updates.branchId = patch.branchId;
  }
  if (patch.disabled !== undefined) {
    if (!isHo && !(isBm && targetIsFd && sameBranch && !isSelf)) {
      throw new Error("Only Head Office or the branch manager can disable accounts.");
    }
    updates.disabled = patch.disabled;
  }

  if (Object.keys(updates).length === 0) throw new Error("Nothing to update.");

  const inserted = await db.update(users).set(updates).where(eq(users.id, targetId)).returning();
  const names = await branchNameMap();
  const row = inserted[0];
  return toDTO(row, row.branchId ? names.get(row.branchId) ?? null : null);
}

export async function verifyCredentials(email: string, password: string) {
  const user = await findUserByEmail(email.trim().toLowerCase());
  if (!user || user.disabled) return null;
  if (!verifyPassword(password, user.passwordHash)) return null;
  return user;
}
