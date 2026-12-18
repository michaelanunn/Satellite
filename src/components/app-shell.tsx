import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { EyeOff, LogOut } from "lucide-react";
import type { ReactNode } from "react";
import { BrandMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { supabase } from "@/integrations/supabase/client";
import { useRedact } from "@/hooks/use-redact";

const NAV = [
  { to: "/debrief", label: "Debrief" },
  { to: "/queue", label: "Queue" },
  { to: "/audit", label: "Audit" },
  { to: "/cards", label: "Cards" },
] as const;

export function AppShell({ email, children }: { email: string; children: ReactNode }) {
  const redact = useRedact();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const signOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  };

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2.5">
          <Link to="/debrief" className="flex shrink-0 items-center gap-2">
            <BrandMark className="size-7" />
            <span className="font-display text-lg leading-none tracking-tight">Index Cards</span>
          </Link>
          <nav aria-label="Main" className="order-3 flex w-full gap-1 sm:order-none sm:w-auto">
            {NAV.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                className="rounded-sm px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                activeProps={{
                  className:
                    "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground",
                }}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <div className="flex items-center gap-2">
              <Switch id="private-view" checked={redact.on} onCheckedChange={redact.toggle} />
              <Label htmlFor="private-view" className="flex items-center gap-1 text-sm font-normal">
                <EyeOff className="size-3.5" />
                Private view
              </Label>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={signOut}
              title={redact.on ? undefined : email}
            >
              <LogOut />
              Sign out
            </Button>
          </div>
        </div>
        {redact.on && (
          <p className="bg-primary px-4 py-1 text-center font-mono text-xs text-primary-foreground">
            Private view is on — names, notes, places and tags are hidden.
          </p>
        )}
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
    </div>
  );
}
