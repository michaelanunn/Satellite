import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { BrandMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Satellite — the people in your orbit" },
      {
        name: "description",
        content:
          "A private place for the people in your life: compact groups, shared goals, quick debriefs and the ecosystems they form.",
      },
      {
        property: "og:title",
        content: "Satellite — the people in your orbit",
      },
      {
        property: "og:description",
        content:
          "A private place for the people in your life: compact groups, shared goals, quick debriefs and the ecosystems they form.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Landing,
});

function Landing() {
  const navigate = useNavigate();

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/home", replace: true });
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) navigate({ to: "/home", replace: true });
    });
    return () => data.subscription.unsubscribe();
  }, [navigate]);

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-4 py-16">
      <div className="flex items-center gap-3">
        <BrandMark className="size-10" />
        <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
          Satellite
        </span>
      </div>
      <h1 className="mt-6 font-display text-4xl leading-tight tracking-tight sm:text-5xl">
        Keep the people in your orbit in view.
      </h1>
      <p className="mt-4 text-muted-foreground">
        A private place for the people in your life: compact groups, the goals you share, quick
        debriefs, and the ecosystems they form.
      </p>
      <div className="mt-8">
        <Button asChild size="lg">
          <Link to="/auth">Sign in</Link>
        </Button>
      </div>
    </main>
  );
}
