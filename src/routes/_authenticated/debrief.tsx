import { Link, createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Plus, X } from "lucide-react";
import { toast } from "sonner";
import { LaneBadge, StatusBadge } from "@/components/badges";
import { EntryFields, emptyEntry } from "@/components/entry-fields";
import { LogEntry } from "@/components/log-entry";
import { PatternWarnings } from "@/components/pattern-warnings";
import { PersonFields, emptyPerson } from "@/components/person-fields";
import { PageHeader, RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { appendInteraction } from "@/lib/api/interactions";
import { createPerson } from "@/lib/api/people";
import { DUPLICATE_SCORE, type PersonInput, type PersonMatch } from "@/lib/core/types";
import { peopleSearchQuery, personLogQuery, recentLogQuery } from "@/lib/queries";
import { useDebounced } from "@/hooks/use-debounced";
import { useRedact } from "@/hooks/use-redact";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/debrief")({
  head: () => ({
    meta: [
      { title: "Debrief — Index Cards" },
      {
        name: "description",
        content: "Capture a call, date, interview or chance encounter in seconds.",
      },
      { property: "og:title", content: "Debrief — Index Cards" },
      {
        property: "og:description",
        content: "Capture a call, date, interview or chance encounter in seconds.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(recentLogQuery()),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: DebriefPage,
});

type Picked = Pick<PersonMatch, "id" | "name" | "lane" | "status" | "fired_count" | "rehire_count">;

function DebriefPage() {
  const queryClient = useQueryClient();
  const redact = useRedact();
  const nameRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<Picked | null>(null);
  const [newCard, setNewCard] = useState<PersonInput | null>(null);
  const [listOpen, setListOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [entry, setEntry] = useState(emptyEntry);

  const q = useDebounced(text.trim(), 180);
  const search = useQuery({ ...peopleSearchQuery(q), enabled: q.length >= 2 && !picked });
  const matches = search.data ?? [];
  const duplicates = newCard ? matches.filter((m) => m.score >= DUPLICATE_SCORE) : [];
  const showList = listOpen && !picked && !newCard && text.trim().length >= 2;
  const optionCount = matches.length + 1;

  const pick = (m: Picked) => {
    setPicked(m);
    setNewCard(null);
    setText("");
    setListOpen(false);
  };
  const startNew = () => {
    setNewCard(emptyPerson(text.trim()));
    setListOpen(false);
  };
  const clearPerson = () => {
    setPicked(null);
    setNewCard(null);
    setText("");
    setActive(0);
    requestAnimationFrame(() => nameRef.current?.focus());
  };

  const onNameKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      clearPerson();
      return;
    }
    if (!showList) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % optionCount);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a - 1 + optionCount) % optionCount);
    } else if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      const match = matches[Math.min(active, optionCount - 1)];
      if (match) pick(match);
      else startNew();
    }
  };

  const save = useMutation({
    mutationFn: async () => {
      let person: { id: string; name: string };
      if (picked) person = picked;
      else if (newCard) person = await createPerson(supabase, { ...newCard, name: text });
      else throw new Error("Pick a card or create a new one first.");
      await appendInteraction(supabase, { person_id: person.id, ...entry });
      return person;
    },
    onSuccess: async (person) => {
      await queryClient.invalidateQueries();
      toast.success(`Logged for ${redact.name(person.id, person.name)}`);
      setEntry(emptyEntry());
      clearPerson();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save the entry"),
  });

  const submit = () => {
    if (save.isPending) return;
    if (!picked && !(newCard && text.trim())) {
      toast.error("Pick a card or create a new one first.");
      nameRef.current?.focus();
      return;
    }
    save.mutate();
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    submit();
  };
  const onFormKeyDown = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <>
      <PageHeader
        title="Debrief"
        lead="Who was it, how did it leave you, what happened. Save with ⌘ or Ctrl + Enter."
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <form
          onSubmit={onSubmit}
          onKeyDown={onFormKeyDown}
          className="index-card grid gap-5 p-5 sm:p-6"
        >
          <div className="grid gap-1.5">
            <Label htmlFor="debrief-person">Person</Label>
            {picked ? (
              <div className="flex flex-wrap items-center gap-2 rounded-md border border-input bg-card px-3 py-2">
                <span className="min-w-0 truncate font-display text-lg">
                  {redact.name(picked.id, picked.name)}
                </span>
                <StatusBadge status={picked.status} />
                <LaneBadge lane={picked.lane} />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="ml-auto"
                  onClick={clearPerson}
                >
                  <X />
                  Change
                </Button>
              </div>
            ) : (
              <div className="relative">
                <Input
                  id="debrief-person"
                  ref={nameRef}
                  autoFocus
                  autoComplete="off"
                  role="combobox"
                  aria-expanded={showList}
                  aria-controls="debrief-person-list"
                  aria-autocomplete="list"
                  value={text}
                  maxLength={200}
                  placeholder="Start typing a name or handle"
                  onChange={(e) => {
                    setText(e.target.value);
                    setActive(0);
                    setListOpen(true);
                  }}
                  onFocus={() => setListOpen(true)}
                  onBlur={() => setListOpen(false)}
                  onKeyDown={onNameKeyDown}
                  className="h-11 bg-card font-display text-lg"
                />
                {showList && (
                  <ul
                    id="debrief-person-list"
                    role="listbox"
                    className="absolute top-full right-0 left-0 z-20 mt-1 overflow-hidden rounded-md border border-border bg-popover shadow-card"
                  >
                    {matches.map((m, i) => (
                      <li
                        key={m.id}
                        role="option"
                        aria-selected={i === active}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          pick(m);
                        }}
                        onMouseEnter={() => setActive(i)}
                        className={cn(
                          "flex cursor-pointer flex-wrap items-center gap-2 px-3 py-2 text-sm",
                          i === active && "bg-accent",
                        )}
                      >
                        <span className="font-medium">{redact.name(m.id, m.name)}</span>
                        {m.handle && (
                          <span className="text-muted-foreground">{redact.text(m.handle)}</span>
                        )}
                        <StatusBadge status={m.status} />
                        {m.fired_count > 0 && (
                          <span className="text-xs text-danger">fired ×{m.fired_count}</span>
                        )}
                      </li>
                    ))}
                    <li
                      role="option"
                      aria-selected={active === matches.length}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        startNew();
                      }}
                      onMouseEnter={() => setActive(matches.length)}
                      className={cn(
                        "flex cursor-pointer items-center gap-2 border-t border-border px-3 py-2 text-sm",
                        active === matches.length && "bg-accent",
                      )}
                    >
                      <Plus className="size-4" />
                      Create a new card for “{text.trim()}”
                    </li>
                  </ul>
                )}
              </div>
            )}
          </div>

          {newCard && !picked && (
            <div className="grid gap-4 rounded-md border border-dashed border-input p-4">
              <p className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
                New card
              </p>
              {duplicates.length > 0 && (
                <div className="rounded-sm border-l-4 border-caution bg-caution-soft px-3 py-2 text-sm text-caution">
                  <p className="font-medium">Possible duplicate — is this one of these?</p>
                  <ul className="mt-1.5 grid gap-1.5">
                    {duplicates.map((m) => (
                      <li key={m.id} className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{redact.name(m.id, m.name)}</span>
                        <StatusBadge status={m.status} />
                        <Button type="button" size="sm" variant="outline" onClick={() => pick(m)}>
                          Use this card
                        </Button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <PersonFields
                idPrefix="debrief-new"
                value={newCard}
                onChange={setNewCard}
                showName={false}
              />
            </div>
          )}

          <EntryFields idPrefix="debrief" value={entry} onChange={setEntry} />

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <p className="font-mono text-xs text-muted-foreground">
              ↑↓ choose · Enter pick · Esc clear person · ⌘/Ctrl + Enter save
            </p>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save entry"}
            </Button>
          </div>
        </form>

        <aside className="grid content-start gap-6">
          {picked ? <OnFile person={picked} /> : <RecentEntries />}
        </aside>
      </div>
    </>
  );
}

function OnFile({ person }: { person: Picked }) {
  const log = useQuery(personLogQuery(person.id));
  const latest = (log.data?.rows ?? []).slice(0, 3);
  return (
    <section className="index-card p-4">
      <h2 className="font-display text-xl">On file</h2>
      <PatternWarnings person={person} className="mt-3" />
      <h3 className="mt-5 font-mono text-xs uppercase tracking-wide text-muted-foreground">
        Latest entries
      </h3>
      {latest.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          {log.isPending ? "Loading…" : "Nothing logged yet."}
        </p>
      ) : (
        latest.map((e) => <LogEntry key={e.id} entry={e} />)
      )}
      <Link
        to="/cards/$personId"
        params={{ personId: person.id }}
        className="mt-3 inline-block text-sm underline underline-offset-2"
      >
        Open the full card
      </Link>
    </section>
  );
}

function RecentEntries() {
  const { data } = useSuspenseQuery(recentLogQuery());
  const redact = useRedact();
  return (
    <section className="index-card p-4">
      <h2 className="font-display text-xl">Recent debriefs</h2>
      {data.length === 0 ? (
        <p className="mt-2 text-sm text-muted-foreground">
          Nothing logged yet. Type a name on the left to start your first card.
        </p>
      ) : (
        data.map((e) => (
          <LogEntry key={e.id} entry={e} heading={redact.name(e.person_id, e.person_name)} />
        ))
      )}
    </section>
  );
}
