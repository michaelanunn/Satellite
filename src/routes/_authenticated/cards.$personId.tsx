import { Link, createFileRoute, notFound } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent, type KeyboardEvent } from "react";
import { ArrowLeft, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { LaneBadge, StatusBadge, TagChip } from "@/components/badges";
import { EntryFields, emptyEntry } from "@/components/entry-fields";
import { LogEntry } from "@/components/log-entry";
import { PatternWarnings } from "@/components/pattern-warnings";
import { PersonDialog } from "@/components/person-dialog";
import { RouteError, RouteNotFound } from "@/components/route-states";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { logDebrief } from "@/lib/api/interactions";
import { deletePerson } from "@/lib/api/people";
import { STATUS_LABELS, formatEnergy } from "@/lib/core/types";
import { frictionProblem } from "@/lib/core/world";
import { formatDay } from "@/lib/format";
import { personHistoryQuery, personLogQuery, personQuery } from "@/lib/queries";
import { useRedact } from "@/hooks/use-redact";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const Route = createFileRoute("/_authenticated/cards/$personId")({
  head: () => ({
    meta: [
      { title: "Card — Satellite" },
      {
        name: "description",
        content: "One person's index card: history, pattern warnings and the full interaction log.",
      },
      { property: "og:title", content: "Card — Satellite" },
      {
        property: "og:description",
        content: "One person's index card: history, pattern warnings and the full interaction log.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  loader: async ({ context, params }) => {
    if (!UUID.test(params.personId)) throw notFound();
    const [person] = await Promise.all([
      context.queryClient.ensureQueryData(personQuery(params.personId)),
      context.queryClient.ensureQueryData(personLogQuery(params.personId)),
      context.queryClient.ensureQueryData(personHistoryQuery(params.personId)),
    ]);
    if (!person) throw notFound();
  },
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: CardPage,
});

function CardPage() {
  const { personId } = Route.useParams();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const redact = useRedact();
  const { data: person } = useSuspenseQuery(personQuery(personId));
  const { data: log } = useSuspenseQuery(personLogQuery(personId));
  const { data: history } = useSuspenseQuery(personHistoryQuery(personId));
  const [editing, setEditing] = useState(false);
  const [entry, setEntry] = useState(emptyEntry);

  const add = useMutation({
    mutationFn: () => {
      const problem = frictionProblem(entry.friction, entry.next_action);
      if (problem) throw new Error(problem);
      return logDebrief(
        supabase,
        { person_id: personId, ...entry },
        entry.friction === "incompatible",
      );
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries();
      setEntry(emptyEntry());
      toast.success("Entry added to the log");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save the entry"),
  });

  const remove = useMutation({
    mutationFn: () => deletePerson(supabase, personId),
    onSuccess: async () => {
      toast.success("Card deleted");
      await navigate({ to: "/cards" });
      queryClient.removeQueries({ queryKey: ["people", "one", personId] });
      await queryClient.invalidateQueries();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not delete the card"),
  });

  if (!person) return <RouteNotFound />;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!add.isPending) add.mutate();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLFormElement>) => {
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      if (!add.isPending) add.mutate();
    }
  };

  const displayName = redact.name(person.id, person.name);
  const meta = [person.handle, person.city].filter(Boolean).map((v) => redact.text(v));
  const facts: [string, string][] = [
    ["Entries", String(history.stats.interaction_count)],
    ["Net energy", formatEnergy(history.stats.energy_total)],
    ["Incompatible", `×${person.fired_count}`],
    ["Let back in", `×${person.rehire_count}`],
    ["Self-betrayals", String(history.stats.self_betrayal_count)],
    ["Last entry", formatDay(person.last_interaction_on)],
  ];

  return (
    <div className="grid gap-6">
      <Link
        to="/relationships"
        className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Relationships
      </Link>

      <section className="index-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="font-display text-3xl tracking-tight break-words">{displayName}</h1>
            {meta.length > 0 && <p className="mt-1 text-muted-foreground">{meta.join(" · ")}</p>}
            <div className="mt-3 flex flex-wrap gap-1.5">
              <StatusBadge status={person.status} />
              <LaneBadge lane={person.lane} />
              {person.tags.map((t) => (
                <TagChip key={t}>{redact.text(t)}</TagChip>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              <Pencil />
              Edit
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" size="sm">
                  <Trash2 />
                  Delete
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete this card?</AlertDialogTitle>
                  <AlertDialogDescription>
                    {displayName}'s card, its whole log and its status history will be removed for
                    good. Export first if you want a copy.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep the card</AlertDialogCancel>
                  <AlertDialogAction onClick={() => remove.mutate()}>Delete card</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-border pt-4 sm:grid-cols-3 lg:grid-cols-6">
          {facts.map(([label, value]) => (
            <div key={label}>
              <dt className="font-mono text-xs uppercase tracking-wide text-muted-foreground">
                {label}
              </dt>
              <dd className="font-mono text-lg">{value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="grid content-start gap-6">
          <form
            onSubmit={onSubmit}
            onKeyDown={onKeyDown}
            className="index-card grid gap-5 p-5 sm:p-6"
          >
            <h2 className="font-display text-xl">Add to the log</h2>
            <EntryFields idPrefix="card-entry" value={entry} onChange={setEntry} />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <p className="font-mono text-xs text-muted-foreground">⌘/Ctrl + Enter to save</p>
              <Button type="submit" disabled={add.isPending}>
                {add.isPending ? "Saving…" : "Save entry"}
              </Button>
            </div>
          </form>

          <section className="index-card p-5 sm:p-6">
            <h2 className="font-display text-xl">Interaction log</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Append-only: entries are never edited or removed.
              {log.total > log.rows.length &&
                ` Showing the latest ${log.rows.length} of ${log.total}.`}
            </p>
            {log.rows.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">Nothing logged yet.</p>
            ) : (
              <div className="mt-2">
                {log.rows.map((e) => (
                  <LogEntry key={e.id} entry={e} />
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="grid content-start gap-6">
          <section className="index-card p-4">
            <h2 className="font-display text-xl">History & patterns</h2>
            <PatternWarnings person={person} className="mt-3" />
            {history.friction.length > 0 && (
              <>
                <h3 className="mt-5 font-mono text-xs uppercase tracking-wide text-muted-foreground">
                  Friction on record
                </h3>
                <ul className="mt-2 flex flex-wrap gap-1.5">
                  {history.friction.map((f) => (
                    <li key={f.tag}>
                      <TagChip tone="friction">{`${redact.text(f.tag)} ×${f.occurrences}`}</TagChip>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="index-card p-4">
            <h2 className="font-display text-xl">Status history</h2>
            <ol className="mt-3 grid gap-2">
              {history.events.map((ev) => (
                <li key={ev.id} className="text-sm">
                  <span className="font-mono text-xs text-muted-foreground">
                    {formatDay(ev.created_at.slice(0, 10))}
                  </span>
                  <span className="block">
                    {ev.from_status ? `${STATUS_LABELS[ev.from_status]} → ` : "Card created as "}
                    <span className="font-medium">{STATUS_LABELS[ev.to_status]}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>

      <PersonDialog open={editing} onOpenChange={setEditing} person={person} />
    </div>
  );
}
