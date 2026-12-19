import { Link, createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { PageHeader, RouteError, RouteNotFound } from "@/components/route-states";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { addConnection, removeConnection, setPersonGroup, setPersonSize } from "@/lib/api/groups";
import type { Person } from "@/lib/core/types";
import {
  blobDiameter,
  clusterLayout,
  nextBlobSize,
  type Connection,
  type Group,
} from "@/lib/core/world";
import { BLOB_BG, NOTE_BG_SOFT, pick } from "@/lib/group-colors";
import { allPeopleQuery, connectionsQuery, goalsQuery, groupsQuery } from "@/lib/queries";
import { useRedact } from "@/hooks/use-redact";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/world")({
  head: () => ({
    meta: [
      { title: "World — Satellite" },
      {
        name: "description",
        content: "The ecosystems of people you know, and how they connect.",
      },
      { property: "og:title", content: "World — Satellite" },
      {
        property: "og:description",
        content: "The ecosystems of people you know, and how they connect.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(allPeopleQuery()),
      context.queryClient.ensureQueryData(groupsQuery()),
      context.queryClient.ensureQueryData(connectionsQuery()),
      context.queryClient.ensureQueryData(goalsQuery()),
    ]),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: WorldPage,
});

interface Line {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const NEUTRAL_BLOB = "bg-muted-foreground";

function WorldPage() {
  const { data: people } = useSuspenseQuery(allPeopleQuery());
  const { data: groups } = useSuspenseQuery(groupsQuery());
  const { data: connections } = useSuspenseQuery(connectionsQuery());
  const { data: goals } = useSuspenseQuery(goalsQuery());
  const queryClient = useQueryClient();
  const [openId, setOpenId] = useState<string | null>(null);

  const groupById = new Map(groups.map((g) => [g.id, g]));
  const personById = new Map(people.map((p) => [p.id, p]));
  const blobColor = (p: Person) => {
    const g = p.group_id ? groupById.get(p.group_id) : undefined;
    return g ? pick(BLOB_BG, g.color, NEUTRAL_BLOB) : NEUTRAL_BLOB;
  };
  const loose = people.filter((p) => !p.group_id || !groupById.has(p.group_id));

  const grow = useMutation({
    // One at a time, so quick taps are saved in the order they were made.
    scope: { id: "blob-size" },
    mutationFn: (v: { id: string; size: number }) => setPersonSize(supabase, v.id, v.size),
    onError: (e) => {
      toast.error(e instanceof Error ? e.message : "Could not save the size");
      void queryClient.invalidateQueries({ queryKey: ["people"] });
    },
  });
  const tap = (p: Person) => {
    const key = allPeopleQuery().queryKey;
    const current = queryClient.getQueryData(key)?.find((x) => x.id === p.id) ?? p;
    const size = nextBlobSize(current.size);
    queryClient.setQueryData(key, (old) => old?.map((x) => (x.id === p.id ? { ...x, size } : x)));
    grow.mutate({ id: p.id, size });
  };

  // Lines between people who know each other, measured from where their blobs actually sit.
  const fieldRef = useRef<HTMLDivElement>(null);
  const blobEls = useRef(new Map<string, HTMLElement>());
  const [lines, setLines] = useState<Line[]>([]);
  const measure = useCallback(() => {
    const field = fieldRef.current;
    if (!field) return;
    const box = field.getBoundingClientRect();
    const centre = (id: string) => {
      const el = blobEls.current.get(id);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top };
    };
    const next: Line[] = [];
    for (const c of connections) {
      const a = centre(c.a);
      const b = centre(c.b);
      if (a && b) next.push({ id: c.id, x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    }
    setLines(next);
  }, [connections]);
  const layoutKey = people.map((p) => `${p.id}:${p.group_id ?? ""}`).join("|") + groups.length;
  useLayoutEffect(() => {
    measure();
    const field = fieldRef.current;
    if (!field) return;
    const observer = new ResizeObserver(measure);
    observer.observe(field);
    return () => observer.disconnect();
  }, [measure, layoutKey]);

  const register = (id: string) => (el: HTMLElement | null) => {
    if (el) blobEls.current.set(id, el);
    else blobEls.current.delete(id);
  };

  const open = openId ? personById.get(openId) : undefined;
  const empty = people.length === 0;

  return (
    <>
      <PageHeader title="World" lead="Tap someone to grow them. Hold to see who they know." />

      {empty ? (
        <p className="text-sm text-muted-foreground">
          No one here yet. Add names on the{" "}
          <Link to="/relationships" className="text-foreground underline underline-offset-2">
            Relationships
          </Link>{" "}
          page and they will appear as clusters.
        </p>
      ) : (
        <div ref={fieldRef} className="relative">
          <svg className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
            {lines.map((l) => (
              <line
                key={l.id}
                x1={l.x1}
                y1={l.y1}
                x2={l.x2}
                y2={l.y2}
                className="stroke-foreground/35"
                strokeWidth="1"
              />
            ))}
          </svg>
          <div className="relative flex flex-wrap items-start justify-center gap-x-8 gap-y-10">
            {goals.map((g) => (
              <Cluster
                key={`goal-${g.id}`}
                label={g.title}
                icon={g.icon}
                tone="border border-dashed border-input"
                people={g.person_ids.flatMap((id) => {
                  const p = personById.get(id);
                  return p ? [p] : [];
                })}
                blobColor={blobColor}
                onTap={tap}
                onHold={(p) => setOpenId(p.id)}
              />
            ))}
            {groups.map((g) => (
              <Cluster
                key={g.id}
                label={g.name}
                tone={pick(NOTE_BG_SOFT, g.color, "bg-secondary/60")}
                people={people.filter((p) => p.group_id === g.id)}
                blobColor={blobColor}
                register={register}
                onTap={tap}
                onHold={(p) => setOpenId(p.id)}
              />
            ))}
            {loose.length > 0 && (
              <Cluster
                label="Ungrouped"
                tone="bg-secondary/60"
                people={loose}
                blobColor={blobColor}
                register={register}
                onTap={tap}
                onHold={(p) => setOpenId(p.id)}
              />
            )}
          </div>
        </div>
      )}

      <PersonSheet
        person={open}
        people={people}
        groups={groups}
        connections={connections}
        onClose={() => setOpenId(null)}
      />
    </>
  );
}

interface ClusterProps {
  label: string;
  icon?: string;
  tone: string;
  people: Person[];
  blobColor: (p: Person) => string;
  register?: (id: string) => (el: HTMLElement | null) => void;
  onTap: (p: Person) => void;
  onHold: (p: Person) => void;
}

function Cluster({ label, icon, tone, people, blobColor, register, onTap, onHold }: ClusterProps) {
  const { size, points } = clusterLayout(people.length, Boolean(icon));
  return (
    <section aria-label={label} className="flex flex-col items-center gap-1.5">
      <h2 className="max-w-48 truncate font-mono text-[11px] uppercase tracking-wide text-muted-foreground">
        {label}
      </h2>
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <div className={cn("absolute inset-0 rounded-full", tone)} />
        {icon && (
          <span
            aria-hidden="true"
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-4xl leading-none"
          >
            {icon}
          </span>
        )}
        {people.map((p, i) => {
          const at = points[i];
          if (!at) return null;
          return (
            <Blob
              key={p.id}
              person={p}
              x={at.x}
              y={at.y}
              color={blobColor(p)}
              {...(register ? { blobRef: register(p.id) } : {})}
              onTap={() => onTap(p)}
              onHold={() => onHold(p)}
            />
          );
        })}
      </div>
    </section>
  );
}

const HOLD_MS = 450;

interface BlobProps {
  person: Person;
  x: number;
  y: number;
  color: string;
  blobRef?: (el: HTMLElement | null) => void;
  onTap: () => void;
  onHold: () => void;
}

function Blob({ person, x, y, color, blobRef, onTap, onHold }: BlobProps) {
  const redact = useRedact();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  const d = blobDiameter(person.size);
  const name = redact.name(person.id, person.name);
  const short = redact.on ? name : (person.name.trim().split(/\s+/)[0] ?? person.name);

  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const hold = () => {
    cancel();
    if (held.current) return;
    held.current = true;
    onHold();
  };

  return (
    <>
      <button
        ref={blobRef}
        type="button"
        aria-label={`${name}, size ${person.size}`}
        title={`${name} — tap to grow, hold to see who they know`}
        onPointerDown={() => {
          held.current = false;
          cancel();
          timer.current = setTimeout(hold, HOLD_MS);
        }}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onContextMenu={(e) => {
          e.preventDefault();
          hold();
        }}
        onClick={() => {
          if (held.current) {
            held.current = false;
            return;
          }
          onTap();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && e.shiftKey) {
            e.preventDefault();
            onHold();
          }
        }}
        style={{ left: x, top: y, width: d, height: d }}
        className={cn(
          "absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer touch-manipulation rounded-full shadow-card transition-[width,height] duration-200 select-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
          color,
        )}
      />
      <span
        aria-hidden="true"
        style={{ left: x, top: y + d / 2 + 1 }}
        className="pointer-events-none absolute max-w-20 -translate-x-1/2 truncate text-[10px] leading-tight text-foreground/80"
      >
        {short}
      </span>
    </>
  );
}

const NO_GROUP = "none";

function PersonSheet({
  person,
  people,
  groups,
  connections,
  onClose,
}: {
  person: Person | undefined;
  people: Person[];
  groups: Group[];
  connections: Connection[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const redact = useRedact();
  const [pickKey, setPickKey] = useState(0);

  const onError = (e: unknown) => toast.error(e instanceof Error ? e.message : "That didn't save");
  const move = useMutation({
    mutationFn: (v: { id: string; groupId: string | null }) =>
      setPersonGroup(supabase, v.id, v.groupId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["people"] }),
    onError,
  });
  const link = useMutation({
    mutationFn: (v: { a: string; b: string }) => addConnection(supabase, v.a, v.b),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["connections"] }),
    onError,
  });
  const unlink = useMutation({
    mutationFn: (id: string) => removeConnection(supabase, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["connections"] }),
    onError,
  });

  const knows = person
    ? connections.flatMap((c) => {
        const otherId = c.a === person.id ? c.b : c.b === person.id ? c.a : null;
        const other = otherId ? people.find((p) => p.id === otherId) : undefined;
        return other ? [{ connectionId: c.id, other }] : [];
      })
    : [];
  const knownIds = new Set(knows.map((k) => k.other.id));
  const candidates = person ? people.filter((p) => p.id !== person.id && !knownIds.has(p.id)) : [];
  const name = person ? redact.name(person.id, person.name) : "";

  return (
    <Dialog open={Boolean(person)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        {person && (
          <div className="grid gap-4">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl">{name}</DialogTitle>
              <DialogDescription>
                {person.city ? `${redact.text(person.city)} · ` : ""}size {person.size} ·{" "}
                <Link
                  to="/cards/$personId"
                  params={{ personId: person.id }}
                  className="underline underline-offset-2"
                >
                  Open card
                </Link>
              </DialogDescription>
            </DialogHeader>

            <div className="grid gap-1.5">
              <span id="sheet-group-label" className="text-sm font-medium">
                Ecosystem
              </span>
              <Select
                value={person.group_id ?? NO_GROUP}
                onValueChange={(v) =>
                  move.mutate({ id: person.id, groupId: v === NO_GROUP ? null : v })
                }
              >
                <SelectTrigger aria-labelledby="sheet-group-label" className="bg-card">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_GROUP}>Ungrouped</SelectItem>
                  {groups.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <h3 className="text-sm font-medium">People they may know</h3>
              {knows.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nobody logged yet.</p>
              ) : (
                <ul className="grid gap-0.5">
                  {knows.map((k) => {
                    const other = redact.name(k.other.id, k.other.name);
                    return (
                      <li key={k.connectionId} className="flex items-center gap-2 text-sm">
                        <span className="min-w-0 flex-1 truncate">{other}</span>
                        <button
                          type="button"
                          aria-label={`Remove ${other}`}
                          onClick={() => unlink.mutate(k.connectionId)}
                          className="rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                        >
                          <X className="size-3.5" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
              {candidates.length > 0 && (
                <Select
                  key={pickKey}
                  onValueChange={(v) => {
                    link.mutate({ a: person.id, b: v });
                    setPickKey((k) => k + 1);
                  }}
                >
                  <SelectTrigger aria-label="Log someone they know" className="bg-card">
                    <SelectValue placeholder="Log someone they know…" />
                  </SelectTrigger>
                  <SelectContent>
                    {candidates.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {redact.name(p.id, p.name)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
