import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { title: "Home — Satellite" },
      { name: "description", content: "The principles you keep in view." },
      { property: "og:title", content: "Home — Satellite" },
      { property: "og:description", content: "The principles you keep in view." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: HomePage,
});

const QUOTES: readonly { text: string; by?: string }[] = [
  {
    text: "Bill Clinton logged all people's names, contact details, backgrounds, and notes from conversations.",
  },
  {
    text: "I am only interested in playing long term games with long term people.",
    by: "Naval Ravikant",
  },
  {
    text: "If you have to question if he likes you, he doesn't even get to go on the list.",
    by: "Dating advice",
  },
  {
    text: "Integrity, Intelligence and Energy. But do not hire if they lack the first one.",
    by: "Warren Buffett's advice for finding a business partner",
  },
  { text: "Kinds of intimacy: physical, emotional, intellectual." },
  {
    text: "Mission: to get together as a team and put capable people together and make some money.",
  },
  {
    text: "Finding a business partner → find the best possible → don't go and marry the first person you see.",
  },
  { text: "People like you when you like them." },
];

function HomePage() {
  return (
    <div className="mx-auto max-w-2xl py-6 sm:py-12">
      <h1 className="sr-only">Home</h1>
      <ul className="grid gap-10 sm:gap-14">
        {QUOTES.map((q) => (
          <li key={q.text}>
            <figure className="border-l-2 border-border pl-5">
              <blockquote className="font-display text-2xl leading-snug tracking-tight text-balance sm:text-3xl">
                {q.text}
              </blockquote>
              {q.by && (
                <figcaption className="mt-3 font-mono text-xs uppercase tracking-wide text-muted-foreground">
                  — {q.by}
                </figcaption>
              )}
            </figure>
          </li>
        ))}
      </ul>
    </div>
  );
}
