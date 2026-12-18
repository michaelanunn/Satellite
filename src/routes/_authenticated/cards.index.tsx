import { Link, createFileRoute, useRouter } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Download, Plus, Upload } from "lucide-react";
import { toast } from "sonner";
import { LaneBadge, StatusBadge, TagChip } from "@/components/badges";
import { PersonDialog } from "@/components/person-dialog";
import { PageHeader, RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import type { PeopleFilter } from "@/lib/api/people";
import { exportMarkdown, importCards } from "@/lib/api/transfer";
import { parseCardsMarkdown, type ParsedMarkdown } from "@/lib/core/markdown";
import {
  LANES,
  LANE_LABELS,
  STATUSES,
  STATUS_LABELS,
  isLane,
  isStatus,
  type Person,
} from "@/lib/core/types";
import { downloadText, formatDay, todayIso } from "@/lib/format";
import { peopleListQuery } from "@/lib/queries";
import { useDebounced } from "@/hooks/use-debounced";
import { useRedact } from "@/hooks/use-redact";

interface CardsSearch {
  q?: string;
  lane?: string;
  status?: string;
  page?: number;
}

const PAGE_SIZE = 48;

function toFilter(s: CardsSearch): PeopleFilter {
  return {
    q: s.q ?? "",
    lane: isLane(s.lane) ? s.lane : null,
    statuses: isStatus(s.status) ? [s.status] : null,
    page: Math.max(1, Math.floor(s.page ?? 1)),
    pageSize: PAGE_SIZE,
  };
}

function buildSearch(n: { q: string; lane: string; status: string; page: number }): CardsSearch {
  const s: CardsSearch = {};
  if (n.q) s.q = n.q;
  if (n.lane) s.lane = n.lane;
  if (n.status) s.status = n.status;
  if (n.page > 1) s.page = n.page;
  return s;
}

export const Route = createFileRoute("/_authenticated/cards/")({
  validateSearch: (s: Record<string, unknown>): CardsSearch => {
    const str = (k: string) => {
      const v = s[k];
      return typeof v === "string" ? v.slice(0, 80) : "";
    };
    const page = Number(s["page"]);
    return buildSearch({
      q: str("q"),
      lane: str("lane"),
      status: str("status"),
      page: Number.isFinite(page) ? page : 1,
    });
  },
  loaderDeps: ({ search }) => ({ filter: toFilter(search) }),
  head: () => ({
    meta: [
      { title: "All cards — Index Cards" },
      {
        name: "description",
        content:
          "Search every index card by name, handle, city or tag, and export or import them as Markdown.",
      },
      { property: "og:title", content: "All cards — Index Cards" },
      {
        property: "og:description",
        content:
          "Search every index card by name, handle, city or tag, and export or import them as Markdown.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(peopleListQuery(deps.filter)),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: CardsPage,
});

const ANY = "any";

function CardsPage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const router = useRouter();
  const queryClient = useQueryClient();
  const filter = toFilter(search);
  const { data } = useSuspenseQuery(peopleListQuery(filter));
  const [text, setText] = useState(search.q ?? "");
  const [creating, setCreating] = useState(false);
  const [pendingImport, setPendingImport] = useState<ParsedMarkdown | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const current = {
    q: search.q ?? "",
    lane: search.lane ?? "",
    status: search.status ?? "",
    page: filter.page,
  };
  const go = (patch: Partial<typeof current>) =>
    navigate({ to: ".", search: buildSearch({ ...current, page: 1, ...patch }), replace: true });

  const debounced = useDebounced(text.trim(), 250);
  useEffect(() => {
    // Skip when the user has already clicked through to another page.
    if (router.latestLocation.pathname !== "/cards") return;
    if (debounced !== (search.q ?? "")) {
      navigate({
        to: ".",
        search: buildSearch({
          q: debounced,
          lane: search.lane ?? "",
          status: search.status ?? "",
          page: 1,
        }),
        replace: true,
      });
    }
    // Only react to the typed text settling.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const exportAll = useMutation({
    mutationFn: () => exportMarkdown(supabase, todayIso()),
    onSuccess: (md) => {
      downloadText(md, `index-cards-${todayIso()}.md`, "text/markdown;charset=utf-8");
      toast.success("Export downloaded");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Export failed"),
  });

  const runImport = useMutation({
    mutationFn: (parsed: ParsedMarkdown) => importCards(supabase, parsed.cards),
    onSuccess: async (s) => {
      await queryClient.invalidateQueries();
      setPendingImport(null);
      toast.success(
        `Imported ${s.cardsCreated} new cards and ${s.entriesAdded} entries` +
          (s.cardsMatched || s.entriesSkipped
            ? ` (${s.cardsMatched} cards already existed, ${s.entriesSkipped} entries skipped as duplicates)`
            : ""),
      );
    },
    onError: async (e) => {
      await queryClient.invalidateQueries();
      toast.error(e instanceof Error ? e.message : "Import failed");
    },
  });

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5_000_000)
      return void toast.error("That file is too large to import (5 MB limit).");
    const parsed = parseCardsMarkdown(await file.text());
    if (parsed.cards.length === 0) {
      return void toast.error("No cards found. The file needs one “## Name” heading per card.");
    }
    setPendingImport(parsed);
  };

  const pages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const importEntries = pendingImport?.cards.reduce((n, c) => n + c.entries.length, 0) ?? 0;

  return (
    <>
      <PageHeader title="All cards" lead="Search by name, handle, city or tag.">
        <Button variant="outline" onClick={() => fileRef.current?.click()}>
          <Upload />
          Import Markdown
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".md,.markdown,.txt,text/markdown,text/plain"
          className="sr-only"
          onChange={onFile}
          aria-label="Markdown file to import"
          tabIndex={-1}
        />
        <Button variant="outline" onClick={() => exportAll.mutate()} disabled={exportAll.isPending}>
          <Download />
          {exportAll.isPending ? "Exporting…" : "Export Markdown"}
        </Button>
        <Button onClick={() => setCreating(true)}>
          <Plus />
          New card
        </Button>
      </PageHeader>

      <div className="mb-5 grid gap-2 sm:grid-cols-[minmax(0,1fr)_11rem_12rem]">
        <Input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search cards"
          aria-label="Search cards"
          className="bg-card"
        />
        <Select value={current.lane || ANY} onValueChange={(v) => go({ lane: v === ANY ? "" : v })}>
          <SelectTrigger className="bg-card" aria-label="Lane">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>Any lane</SelectItem>
            {LANES.map((l) => (
              <SelectItem key={l} value={l}>
                {LANE_LABELS[l]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={current.status || ANY}
          onValueChange={(v) => go({ status: v === ANY ? "" : v })}
        >
          <SelectTrigger className="bg-card" aria-label="Status">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>Any status</SelectItem>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {STATUS_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {data.rows.length === 0 ? (
        <div className="index-card p-8 text-center text-sm text-muted-foreground">
          {current.q || current.lane || current.status
            ? "No cards match that search."
            : "No cards yet. Create one here, or log a debrief to start a card as you go."}
        </div>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data.rows.map((p) => (
            <CardTile key={p.id} person={p} />
          ))}
        </ul>
      )}

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
        <span>
          {data.total} {data.total === 1 ? "card" : "cards"}
        </span>
        {pages > 1 && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={filter.page <= 1}
              onClick={() => go({ page: filter.page - 1 })}
            >
              Previous
            </Button>
            <span className="font-mono text-xs">
              Page {filter.page} of {pages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={filter.page >= pages}
              onClick={() => go({ page: filter.page + 1 })}
            >
              Next
            </Button>
          </div>
        )}
      </div>

      <PersonDialog open={creating} onOpenChange={setCreating} />

      <Dialog
        open={pendingImport !== null}
        onOpenChange={(o) => !o && !runImport.isPending && setPendingImport(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Import these cards?</DialogTitle>
            <DialogDescription>
              The file holds {pendingImport?.cards.length ?? 0} cards and {importEntries} log
              entries. Cards you already have (same name and handle) are reused, and entries already
              in their log are skipped.
            </DialogDescription>
          </DialogHeader>
          {pendingImport && pendingImport.warnings.length > 0 && (
            <ul className="max-h-40 list-disc overflow-y-auto rounded-sm bg-caution-soft py-2 pr-3 pl-7 text-sm text-caution">
              {pendingImport.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setPendingImport(null)}
              disabled={runImport.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={() => pendingImport && runImport.mutate(pendingImport)}
              disabled={runImport.isPending}
            >
              {runImport.isPending ? "Importing…" : "Import"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

function CardTile({ person }: { person: Person }) {
  const redact = useRedact();
  const meta = [person.handle, person.city].filter(Boolean).map((v) => redact.text(v));
  return (
    <li>
      <Link
        to="/cards/$personId"
        params={{ personId: person.id }}
        className="index-card flex h-full flex-col gap-2 p-4 transition-transform hover:-translate-y-0.5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="truncate font-display text-xl leading-tight">
          {redact.name(person.id, person.name)}
        </span>
        {meta.length > 0 && (
          <span className="truncate text-sm text-muted-foreground">{meta.join(" · ")}</span>
        )}
        <span className="flex flex-wrap gap-1">
          <StatusBadge status={person.status} />
          <LaneBadge lane={person.lane} />
        </span>
        {person.tags.length > 0 && (
          <span className="flex flex-wrap gap-1">
            {person.tags.slice(0, 6).map((t) => (
              <TagChip key={t}>{redact.text(t)}</TagChip>
            ))}
          </span>
        )}
        <span className="mt-auto flex flex-wrap gap-x-3 pt-1 font-mono text-xs text-muted-foreground">
          <span>Last {formatDay(person.last_interaction_on)}</span>
          {person.fired_count > 0 && (
            <span className="text-danger">Fired ×{person.fired_count}</span>
          )}
          {person.rehire_count > 0 && (
            <span className="text-caution">Back ×{person.rehire_count}</span>
          )}
        </span>
      </Link>
    </li>
  );
}
