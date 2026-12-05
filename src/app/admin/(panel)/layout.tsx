import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getSystemStatus } from "@/lib/settings";
import { AppShell } from "@/components/shell/AppShell";

export const dynamic = "force-dynamic";

/** RBAC: hanya ADMIN. Pemeriksaan juga dilakukan di setiap API admin. */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  if (!s) redirect("/admin/login");
  if (s.user.mustChangePassword) redirect("/change-password");
  if (s.user.role !== "ADMIN") redirect("/dashboard");
  const u = s.user;
  return (
    <AppShell user={{ username: u.username, name: u.name, email: u.email, role: u.role }} initialStatus={await getSystemStatus()}>
      {children}
    </AppShell>
  );
}
