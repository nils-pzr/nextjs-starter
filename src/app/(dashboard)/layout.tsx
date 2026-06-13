import { requireSession } from "@/lib/auth/server-session";
import { DashboardShell } from "@/components/dashboard-shell";

/**
 * Single protected boundary for the authenticated app. `requireSession()`
 * redirects to `/login` when there is no session, so every page below can
 * assume a signed-in user. The shell renders the topbar, sidebar, and account
 * menu; pages render into its `children`.
 */
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireSession();

  return (
    <DashboardShell
      user={{
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        image: session.user.image,
        emailVerified: session.user.emailVerified,
      }}
    >
      {children}
    </DashboardShell>
  );
}
