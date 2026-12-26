import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { PersonName, useOpenPerson } from "@/components/person-panel";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useRedact } from "@/hooks/use-redact";
import { useToday } from "@/hooks/use-today";
import { supabase } from "@/integrations/supabase/client";
import { addQuote, removeQuote } from "@/lib/api/quotes";
import { addThought } from "@/lib/api/thoughts";
import { openLoops, QUOTE_AUTHOR_MAX, QUOTE_MAX, THOUGHT_MAX } from "@/lib/core/home";
import { personOfDay } from "@/lib/core/world";
import { allPeopleQuery, quotesQuery, thoughtsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/home")({
  head: () => ({
    meta: [
      { title: "Home — Satellite" },
      {
        name: "description",
        content: "Unfinished conversations, someone to think of, and your quotes.",
      },
      { property: "og:title", content: "Home — Satellite" },
      {
        property: "og:description",
        content: "Unfinished conversations and the principles you keep in view.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(allPeopleQuery()),
      context.queryClient.ensureQueryData(thoughtsQuery()),
      context.queryClient.ensureQueryData(quotesQuery()),
    ]),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: HomePage,
});

function HomePage() {
  const { data: people } = useSuspenseQuery(allPeopleQuery());
  const { data: thoughts } = useSuspenseQuery(thoughtsQuery());
  const { data: quotes } = useSuspenseQuery(quotesQuery());
  const queryClient = useQueryClient();
  const redact = useRedact();
  const day = useToday();
  const today = personOfDay(people, day);
  const loops = openLoops(thoughts, people);
  const remove = useMutation({
    mutationFn: (id: string) => removeQuote(supabase, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["quotes"] }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not remove the quote"),
  });
  return (
    <div className="mx-auto max-w-2xl py-6 sm:py-10">
      <h1 className="sr-only">Home</h1>
      {today && (
        <section aria-label="Person of the day" className="index-card mb-8 px-5 py-4">
          <h2 className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
            Person of the day
          </h2>
          <PersonName
            id={today.id}
            name={today.name}
            className="mt-1 font-display text-3xl tracking-tight underline-offset-4 hover:underline sm:text-4xl"
          />
        </section>
      )}
      <section aria-label="Intentional thought tracker" className="mb-10">
        <h2 className="mb-3 text-xs font-medium text-muted-foreground">Thoughts for…</h2>
        {loops.length === 0 ? (
          <p className="text-sm text-muted-foreground/70">
            No unfinished conversations. Keep a thought on someone's page for next time.
          </p>
        ) : (
          <ul className="grid gap-2">
            {loops.map(({ person, thoughts: waiting }) => (
              <li key={person.id} className="flex items-center gap-2 text-sm">
                <span aria-hidden="true" className="size-1 rounded-full bg-primary" />
                <PersonName
                  id={person.id}
                  name={person.name}
                  className="underline-offset-4 hover:underline"
                />
                <span className="font-mono text-[11px] text-muted-foreground">
                  {waiting.length}
                </span>
              </li>
            ))}
          </ul>
        )}
        <AddThought people={people.map((person) => ({ id: person.id, name: person.name }))} />
      </section>
      {!redact.on && (
        <ul className="grid gap-10 sm:gap-14">
          {quotes.map((q) => (
            <li key={q.id} className="relative pr-5">
              <figure className="border-l-2 border-border pl-5">
                <blockquote className="font-display text-2xl leading-snug tracking-tight text-balance sm:text-3xl">
                  {q.body}
                </blockquote>
                {q.author && (
                  <figcaption className="mt-3 font-mono text-xs uppercase tracking-wide text-muted-foreground">
                    — {q.author}
                  </figcaption>
                )}
              </figure>
              <button
                type="button"
                aria-label={`Remove quote: ${q.body}`}
                title="Remove quote"
                disabled={remove.isPending}
                onClick={() => remove.mutate(q.id)}
                className="absolute top-0 right-0 rounded-sm p-1 text-muted-foreground/40 hover:bg-accent hover:text-foreground"
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {!redact.on && (
        <div className="mt-10 flex justify-start">
          <AddQuote />
        </div>
      )}
    </div>
  );
}

function AddThought({ people }: { people: { id: string; name: string }[] }) {
  const queryClient = useQueryClient();
  const openPerson = useOpenPerson();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<{ id: string; name: string } | null>(null);
  const [body, setBody] = useState("");
  const needle = query.replace(/\s+/g, " ").trim().toLowerCase();
  const matches = useMemo(
    () =>
      people.filter((person) => !needle || person.name.toLowerCase().includes(needle)).slice(0, 8),
    [people, needle],
  );
  const add = useMutation({
    mutationFn: () => addThought(supabase, picked!.id, body),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["thoughts"] });
      setOpen(false);
      setQuery("");
      setPicked(null);
      setBody("");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not keep the thought"),
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (picked && body.trim() && !add.isPending) add.mutate();
  };
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setQuery("");
          setPicked(null);
          setBody("");
        }
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Add a thought for someone"
          className="mt-3 flex size-7 items-center justify-center rounded-sm text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <Plus className="size-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(90vw,22rem)] p-3">
        {!picked ? (
          <div className="grid gap-2">
            <input
              autoFocus
              aria-label="Search a name"
              placeholder="Search a name"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="w-full bg-transparent text-sm outline-hidden placeholder:text-muted-foreground/60"
            />
            <ul className="grid max-h-48 gap-0.5 overflow-auto">
              {matches.map((person) => (
                <li key={person.id}>
                  <button
                    type="button"
                    onClick={() => setPicked(person)}
                    className="w-full rounded-sm px-2 py-1.5 text-left text-sm hover:bg-accent"
                  >
                    {person.name}
                  </button>
                </li>
              ))}
              {matches.length === 0 && (
                <li className="px-2 py-1.5 text-sm text-muted-foreground">No matching names.</li>
              )}
            </ul>
          </div>
        ) : (
          <form onSubmit={submit} className="grid gap-3">
            <button
              type="button"
              onClick={() => openPerson(picked.id)}
              className="text-left font-display text-lg tracking-tight underline-offset-4 hover:underline"
            >
              {picked.name}
            </button>
            <textarea
              autoFocus
              aria-label="New thought for next conversation"
              placeholder="Something to say next time…"
              value={body}
              maxLength={THOUGHT_MAX}
              onChange={(event) => setBody(event.target.value)}
              className="min-h-20 w-full resize-y bg-transparent text-sm outline-hidden placeholder:text-muted-foreground/60"
            />
            <div className="flex justify-end">
              <Button size="sm" type="submit" disabled={!body.trim() || add.isPending}>
                {add.isPending ? "Keeping…" : "Keep thought"}
              </Button>
            </div>
          </form>
        )}
      </PopoverContent>
    </Popover>
  );
}

function AddQuote() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [author, setAuthor] = useState("");
  const add = useMutation({
    mutationFn: () => addQuote(supabase, body, author),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["quotes"] });
      setOpen(false);
      setBody("");
      setAuthor("");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not add the quote"),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (body.trim() && !add.isPending) add.mutate();
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex items-center gap-1 rounded-sm px-2 py-1.5 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
        >
          <Plus className="size-3.5" /> Add quote
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(90vw,26rem)] p-5">
        <form onSubmit={submit} className="grid gap-4">
          <textarea
            autoFocus
            aria-label="Quote"
            placeholder="A quote to keep in view…"
            value={body}
            maxLength={QUOTE_MAX}
            onChange={(e) => setBody(e.target.value)}
            className="min-h-28 w-full resize-y bg-transparent font-display text-2xl leading-snug outline-hidden placeholder:text-muted-foreground/60"
          />
          <input
            aria-label="Author (optional)"
            placeholder="Author · optional"
            value={author}
            maxLength={QUOTE_AUTHOR_MAX}
            onChange={(e) => setAuthor(e.target.value)}
            className="w-full bg-transparent text-sm outline-hidden placeholder:text-muted-foreground/60"
          />
          <div className="flex justify-end">
            <Button size="sm" type="submit" disabled={!body.trim() || add.isPending}>
              {add.isPending ? "Adding…" : "Add quote"}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}
