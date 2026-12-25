import { Outlet, createFileRoute, redirect } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";
import { PersonPanelProvider } from "@/components/person-panel";
import { supabase } from "@/integrations/supabase/client";

// Everything under this folder needs a signed-in user. The session lives in the
// browser, so this subtree renders on the client only.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    // getSession waits for client init, including the OAuth PKCE code exchange.
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData.session) throw redirect({ to: "/auth" });
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
    return { user: { id: data.user.id, email: data.user.email ?? "" } };
  },
  component: AuthenticatedLayout,
});

function AuthenticatedLayout() {
  const { user } = Route.useRouteContext();
  return (
    <PersonPanelProvider>
      <AppShell email={user.email}>
        <Outlet />
      </AppShell>
    </PersonPanelProvider>
  );
}
