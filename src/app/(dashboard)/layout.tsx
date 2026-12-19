import type { ReactNode } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { verifySessionToken } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";

export default async function DashboardLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const user = verifySessionToken(cookieStore.get("autopulse_session")?.value);
  if (!user) {
    redirect("/login");
  }
  return <AppShell>{children}</AppShell>;
}
