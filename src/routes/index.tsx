import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { BrandMark } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Index Cards — a private card file for the people in your life" },
      {
        name: "description",
        content:
          "Keep one index card per person. Debrief every call, date or interview in seconds and see the patterns before you let someone back in.",
      },
      {
        property: "og:title",
        content: "Index Cards — a private card file for the people in your life",
      },
      {
        property: "og:description",
        content:
          "Keep one index card per person. Debrief every call, date or interview in seconds and see the patterns before you let someone back in.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Landing,
});

const POINTS = [
  [
    "Debrief in seconds",
    "Type a name, rate the energy, dump the notes. The keyboard does the rest.",
  ],
  [
    "See the pattern first",
    "Prior firings, re-entries and recurring friction show up the moment you open a card.",
  ],
  [
    "Close the loops",
    "A queue for everyone still waiting on closure, and an audit of who gives and who drains.",
  ],
] as const;

function Landing() {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSignedIn(Boolean(data.session)));
  }, []);

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col justify-center px-4 py-16">
      <div className="index-card p-8 sm:p-12">
        <div className="flex items-center gap-3">
          <BrandMark className="size-9" />
          <span className="font-mono text-xs uppercase tracking-widest text-muted-foreground">
            Index Cards
          </span>
        </div>
        <h1 className="mt-6 font-display text-4xl leading-tight tracking-tight sm:text-5xl">
          One card per person. Every encounter on the record.
        </h1>
        <p className="mt-4 max-w-xl text-muted-foreground">
          A private card file for cofounders, clients, dates, friends and family — built for the two
          minutes right after a conversation, and for the moment before you say yes again.
        </p>
        <div className="mt-8">
          {signedIn ? (
            <Button asChild size="lg">
              <Link to="/debrief">Open your cards</Link>
            </Button>
          ) : (
            <Button asChild size="lg">
              <Link to="/auth">Sign in</Link>
            </Button>
          )}
        </div>
        <dl className="ruled mt-10 grid gap-x-8 sm:grid-cols-3">
          {POINTS.map(([title, body]) => (
            <div key={title} className="pb-7">
              <dt className="font-medium">{title}</dt>
              <dd className="text-sm text-muted-foreground">{body}</dd>
            </div>
          ))}
        </dl>
      </div>
    </main>
  );
}
