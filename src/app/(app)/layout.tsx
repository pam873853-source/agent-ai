import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { getSystemStatus, getSetting } from "@/lib/settings";
import { AppShell } from "@/components/shell/AppShell";
import { MaintenanceScreen } from "@/components/shell/Realtime";
import { MaintenanceWatcher } from "@/components/shell/MaintenanceWatcher";

export const dynamic = "force-dynamic";

/** Layout area pengguna: validasi sesi di server, paksa ganti password, & gerbang maintenance. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const s = await getSession();
  if (!s) redirect("/login");
  if (s.user.mustChangePassword) redirect("/change-password");
  const status = await getSystemStatus();
  if (status !== "ONLINE" && s.user.role !== "ADMIN") {
    // render layar maintenance; client SSE akan memuat ulang saat sistem kembali ONLINE
    return <MaintenanceGate status={status} message={await getSetting("maintenance_message")} role={s.user.role} />;
  }
  const u = s.user;
  return (
    <AppShell user={{ username: u.username, name: u.name, email: u.email, role: u.role }} initialStatus={status}>
      {children}
    </AppShell>
  );
}

function MaintenanceGate({ status, message, role }: { status: string; message: string; role: string }) {
  return (
    <>
      <MaintenanceScreen status={status} message={message} />
      <MaintenanceWatcher role={role} />
    </>
  );
}

