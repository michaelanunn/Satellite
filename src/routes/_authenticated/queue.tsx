import { Link, createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { LaneBadge, StatusBadge } from "@/components/badges";
import { PageHeader, RouteError, RouteNotFound } from "@/components/route-states";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { QUEUE_PAGE_SIZE, updatePerson } from "@/lib/api/people";
import {
  ATTENTION_STATUSES,
  STATUSES,
  STATUS_LABELS,
  isStatus,
  type Person,
  type Status,
} from "@/lib/core/types";
import { formatDay } from "@/lib/format";
import { queueQuery, statusCountsQuery } from "@/lib/queries";
import { useRedact } from "@/hooks/use-redact";
import { cn } from "@/lib/utils";

const parseStatus = (v: string | undefined): Status | null => (isStatus(v) ? v : null);

export const Route = createFileRoute("/_authenticated/queue")({
  validateSearch: (s: Record<string, unknown>): { status?: string } => {
    const status = s["status"];
    return typeof status === "string" && status ? { status } : {};
  },
  loaderDeps: ({ search }) => ({ status: parseStatus(search.status) }),
  head: () => ({
    meta: [
      { title: "Triage & closure queue — Index Cards" },
      {
        name: "description",
        content:
          "Everyone waiting on closure or already fired, with every other status one click away.",
      },
      { property: "og:title", content: "Triage & closure queue — Index Cards" },
      {
        property: "og:description",
        content:
          "Everyone waiting on closure or already fired, with every other status one click away.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, deps }) =>
    Promise.all([
      context.queryClient.ensureQueryData(queueQuery(deps.status)),
      context.queryClient.ensureQueryData(statusCountsQuery()),
    ]),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: QueuePage,
});

const FILTER_ORDER: Status[] = [
  ...ATTENTION_STATUSES,
  ...STATUSES.filter((s) => !ATTENTION_STATUSES.includes(s)),
];

function QueuePage() {
  const status = parseStatus(Route.useSearch().status);
  const { data: queue } = useSuspenseQuery(queueQuery(status));
  const { data: counts } = useSuspenseQuery(statusCountsQuery());
  const total = STATUSES.reduce((sum, s) => sum + counts[s], 0);

  const chip = (selected: boolean, attention: boolean) =>
    cn(
      "inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-1 text-sm transition-colors",
      selected
        ? "border-primary bg-primary text-primary-foreground"
        : attention
          ? "border-caution bg-caution-soft text-caution hover:bg-caution-soft/70"
          : "border-input bg-card hover:bg-accent",
    );

  return (
    <>
      <PageHeader
        title="Triage & closure queue"
        lead="Closure pending and fired / blocked come first. Change a status right here; it's recorded on the card."
      />
      <div className="mb-4 flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
        <Link
          to="/queue"
          search={{}}
          className={chip(status === null, false)}
          aria-current={status === null ? "true" : undefined}
        >
          All <span className="font-mono text-xs opacity-80">{total}</span>
        </Link>
        {FILTER_ORDER.map((s) => (
          <Link
            key={s}
            to="/queue"
            search={{ status: s }}
            className={chip(status === s, ATTENTION_STATUSES.includes(s) && counts[s] > 0)}
            aria-current={status === s ? "true" : undefined}
          >
            {STATUS_LABELS[s]} <span className="font-mono text-xs opacity-80">{counts[s]}</span>
          </Link>
        ))}
      </div>

      {queue.rows.length === 0 ? (
        <div className="index-card p-8 text-center text-sm text-muted-foreground">
          {status
            ? `No cards are ${STATUS_LABELS[status].toLowerCase()} right now.`
            : "No cards yet. Start with a debrief."}
        </div>
      ) : (
        <ul className="index-card divide-y divide-border overflow-hidden">
          {queue.rows.map((p) => (
            <QueueRow key={p.id} person={p} />
          ))}
        </ul>
      )}
      {queue.total > queue.rows.length && (
        <p className="mt-3 text-sm text-muted-foreground">
          Showing the {QUEUE_PAGE_SIZE} most recently updated cards per group, out of {queue.total}.
          Pick a status above to narrow the list.
        </p>
      )}
    </>
  );
}

function QueueRow({ person }: { person: Person }) {
  const redact = useRedact();
  const queryClient = useQueryClient();
  const change = useMutation({
    mutationFn: (status: Status) => updatePerson(supabase, person.id, { status }),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries();
      toast.success(
        `${redact.name(saved.id, saved.name)} is now ${STATUS_LABELS[saved.status].toLowerCase()}`,
      );
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not change the status"),
  });

  const tone =
    person.status === "closure_pending"
      ? "border-l-caution bg-caution-soft/50"
      : person.status === "fired_blocked"
        ? "border-l-danger bg-danger-soft/50"
        : "border-l-transparent";

  return (
    <li
      className={cn(
        "grid gap-3 border-l-4 px-4 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center",
        tone,
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/cards/$personId"
            params={{ personId: person.id }}
            className="min-w-0 truncate font-display text-lg hover:underline"
          >
            {redact.name(person.id, person.name)}
          </Link>
          <StatusBadge status={person.status} />
          <LaneBadge lane={person.lane} />
        </div>
        <p className="mt-1 flex flex-wrap gap-x-4 font-mono text-xs text-muted-foreground">
          <span>Last entry {formatDay(person.last_interaction_on)}</span>
          {person.fired_count > 0 && (
            <span className="text-danger">Fired ×{person.fired_count}</span>
          )}
          {person.rehire_count > 0 && (
            <span className="text-caution">Let back in ×{person.rehire_count}</span>
          )}
        </p>
      </div>
      <Select
        value={person.status}
        onValueChange={(v) => isStatus(v) && v !== person.status && change.mutate(v)}
        disabled={change.isPending}
      >
        <SelectTrigger
          className="w-44 bg-card"
          aria-label={`Status for ${redact.name(person.id, person.name)}`}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {STATUSES.map((s) => (
            <SelectItem key={s} value={s}>
              {STATUS_LABELS[s]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </li>
  );
}
