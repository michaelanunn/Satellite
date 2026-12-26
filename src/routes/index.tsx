import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { BrandMark } from "@/components/brand";
import {
  EconomicsPreview,
  HomePreview,
  ImageryPreview,
  ProjectsPreview,
  QuantifiedPreview,
  RelationshipsPreview,
  WorldPreview,
} from "@/components/landing-previews";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Satellite — the people in your orbit" },
      {
        name: "description",
        content:
          "A private place for the people you keep, the work you share, a year of time and money, daily habits, and the memories worth holding.",
      },
      {
        property: "og:title",
        content: "Satellite — the people in your orbit",
      },
      {
        property: "og:description",
        content:
          "A private place for the people you keep, the work you share, a year of time and money, daily habits, and the memories worth holding.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Landing,
});

const FEATURES = [
  { href: "#world", label: "World" },
  { href: "#relationships", label: "Relationships" },
  { href: "#projects", label: "Projects" },
  { href: "#economics", label: "Economics" },
  { href: "#quantified-self", label: "Quantified Self" },
  { href: "#imagery", label: "Imagery" },
] as const;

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
    <div className="landing relative min-h-screen overflow-x-hidden bg-background text-foreground">
      <div className="landing-stars pointer-events-none absolute inset-0 z-0" />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:text-primary-foreground"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 border-b border-white/10 bg-background/70 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-5 py-4">
          <Link to="/" className="flex items-center gap-2">
            <BrandMark className="size-7" />
            <span className="font-display text-lg leading-none tracking-tight">Satellite</span>
          </Link>
          <nav aria-label="Landing" className="ml-6 hidden items-center gap-1 lg:flex">
            {FEATURES.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-sm px-2.5 py-1 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                {item.label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Button asChild variant="ghost">
              <Link to="/auth">Sign in</Link>
            </Button>
            <Button asChild className="hidden sm:inline-flex">
              <Link to="/auth">Get started</Link>
            </Button>
          </div>
        </div>
      </header>

      <main id="main" className="relative z-10">
        <section className="relative overflow-hidden">
          <div className="landing-orbit pointer-events-none absolute inset-0" />
          <div className="relative mx-auto max-w-5xl px-5 pt-20 pb-12 text-center sm:pt-28">
            <h1 className="font-display text-5xl leading-[0.95] tracking-tight sm:text-7xl lg:text-8xl">
              Keep the people in your orbit.
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg leading-8 text-muted-foreground sm:text-xl">
              Relationships, work, years, habits, and memories, in one private map.
            </p>
            <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
              <Button asChild size="lg" className="h-12 px-8 text-base">
                <Link to="/auth">Get started</Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="h-12 px-8 text-base">
                <a href="#world">See the product</a>
              </Button>
            </div>
          </div>
          <div id="world" className="relative mx-auto max-w-7xl scroll-mt-24 px-4 pb-20 sm:px-6">
            <WorldPreview tall />
          </div>
        </section>

        <Feature
          id="relationships"
          kicker="Relationships"
          title="Everyone you know, on cards you can rearrange."
          copy="Groups, names, and the notes that belong to them."
          preview={<RelationshipsPreview />}
        />
        <Feature
          id="projects"
          kicker="Projects"
          title="Goals on cards. Work in a table."
          copy="Long-term aims stay visible. Active work stays accountable."
          preview={<ProjectsPreview />}
        />
        <Feature
          id="economics"
          kicker="Economics"
          title="A year as a ring."
          copy="Stack the years. Stretch a project or a person across the months."
          preview={<EconomicsPreview />}
        />
        <Feature
          id="quantified-self"
          kicker="Quantified Self"
          title="The week, then the day."
          copy="Food, actions, milestones, sleep, and mood, at a glance."
          preview={<QuantifiedPreview />}
        />
        <Feature
          id="imagery"
          kicker="Imagery"
          title="Memories, line by line."
          copy="A vivid line, a group, and the rest of the scene when you want it."
          preview={<ImageryPreview />}
        />
        <Feature
          id="home"
          kicker="Home"
          title="One person. The thoughts still open."
          copy="Start the day with someone to think of, and the conversations still unfinished."
          preview={<HomePreview />}
        />
      </main>

      <footer className="relative z-10 border-t border-white/10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-8 text-sm text-muted-foreground">
          <div className="flex items-center gap-2">
            <BrandMark className="size-5" />
            <span className="font-display text-foreground">Satellite</span>
          </div>
          <Link to="/auth" className="hover:text-foreground">
            Sign in
          </Link>
        </div>
      </footer>
    </div>
  );
}

function Feature({
  id,
  kicker,
  title,
  copy,
  preview,
}: {
  id: string;
  kicker: string;
  title: string;
  copy: string;
  preview: ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-border">
      <div className="mx-auto max-w-7xl px-5 py-20 sm:py-28">
        <p className="font-mono text-xs tracking-[0.24em] text-muted-foreground uppercase">
          {kicker}
        </p>
        <h2 className="mt-4 max-w-4xl font-display text-4xl tracking-tight sm:text-6xl">{title}</h2>
        <p className="mt-4 max-w-2xl text-lg leading-8 text-muted-foreground">{copy}</p>
        <div className="mt-12">{preview}</div>
      </div>
    </section>
  );
}
