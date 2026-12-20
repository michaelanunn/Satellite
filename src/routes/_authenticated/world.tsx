import { Link, createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { Maximize, Minus, Paintbrush, Plus, Undo2, X } from "lucide-react";
import { toast } from "sonner";
import { useOpenPerson } from "@/components/person-panel";
import { PageHeader, RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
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
import { addGoalPerson, removeGoalPerson } from "@/lib/api/goals";
import { addConnection, removeConnection, setPersonGroup, setPersonSize } from "@/lib/api/groups";
import { addStroke, clearTerrain, removeStroke } from "@/lib/api/terrain";
import type { Person } from "@/lib/core/types";
import {
  ORBIT_NAME,
  TERRAIN_WIDTHS,
  blobDiameter,
  clusterLayout,
  encodeStroke,
  nextBlobSize,
  strokePath,
  zoomAround,
  type Connection,
  type Goal,
  type Group,
  type Point,
  type WorldView,
} from "@/lib/core/world";
import { BLOB_BG, NOTE_BG_SOFT, TERRAIN_BG, TERRAIN_STROKE, pick } from "@/lib/group-colors";
import {
  allPeopleQuery,
  connectionsQuery,
  goalsQuery,
  groupsQuery,
  terrainQuery,
} from "@/lib/queries";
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
      context.queryClient.ensureQueryData(terrainQuery()),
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

interface Brush {
  color: number;
  width: number;
}

interface PendingStroke extends Brush {
  key: number;
  points: string;
}

const NEUTRAL_BLOB = "bg-muted-foreground";
/** The world is laid out at this width; zooming out shows more of it at once. */
const WORLD_WIDTH = 1600;
const WHEEL_INTENSITY = 0.0015;
const DEFAULT_BRUSH: Brush = { color: 0, width: TERRAIN_WIDTHS[1] };

function WorldPage() {
  const { data: people } = useSuspenseQuery(allPeopleQuery());
  const { data: groups } = useSuspenseQuery(groupsQuery());
  const { data: connections } = useSuspenseQuery(connectionsQuery());
  const { data: goals } = useSuspenseQuery(goalsQuery());
  const { data: terrain } = useSuspenseQuery(terrainQuery());
  const queryClient = useQueryClient();
  const redact = useRedact();
  const [openId, setOpenId] = useState<string | null>(null);
  const [dropId, setDropId] = useState<string | null>(null);

  const groupById = new Map(groups.map((g) => [g.id, g]));
  const personById = new Map(people.map((p) => [p.id, p]));
  const blobColor = (p: Person) => {
    const g = p.group_id ? groupById.get(p.group_id) : undefined;
    return g ? pick(BLOB_BG, g.color, NEUTRAL_BLOB) : NEUTRAL_BLOB;
  };
  const homeOf = (p: Person) => (p.group_id && groupById.has(p.group_id) ? p.group_id : null);
  const loose = people.filter((p) => homeOf(p) === null);
  const onError = (e: unknown) => toast.error(e instanceof Error ? e.message : "That didn't save");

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

  // Dropping a blob on a project puts that person on it; on an ecosystem, moves them there.
  const joinGoal = useMutation({
    mutationFn: (v: { goalId: string; personId: string }) =>
      addGoalPerson(supabase, v.goalId, v.personId),
    onMutate: (v) => {
      queryClient.setQueryData(goalsQuery().queryKey, (old) =>
        old?.map((g) =>
          g.id === v.goalId && !g.person_ids.includes(v.personId)
            ? { ...g, person_ids: [...g.person_ids, v.personId] }
            : g,
        ),
      );
    },
    onSuccess: (_d, v) => {
      const person = personById.get(v.personId);
      const goal = goals.find((g) => g.id === v.goalId);
      if (person && goal)
        toast.success(`${redact.name(person.id, person.name)} joined ${goal.title}`);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["goals"] }),
    onError,
  });
  const moveHome = useMutation({
    mutationFn: (v: { personId: string; groupId: string | null }) =>
      setPersonGroup(supabase, v.personId, v.groupId),
    onMutate: (v) => {
      queryClient.setQueryData(allPeopleQuery().queryKey, (old) =>
        old?.map((p) => (p.id === v.personId ? { ...p, group_id: v.groupId } : p)),
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["people"] }),
    onError,
  });

  const dropTargetAt = (x: number, y: number, dragged: HTMLElement): string | null => {
    for (const el of document.elementsFromPoint(x, y)) {
      if (dragged.contains(el)) continue;
      const target = el.closest<HTMLElement>("[data-drop]");
      if (target) return target.dataset["drop"] ?? null;
    }
    return null;
  };
  const dragOver = (x: number, y: number, dragged: HTMLElement) =>
    setDropId(dropTargetAt(x, y, dragged));
  const drop = (p: Person, x: number, y: number, dragged: HTMLElement) => {
    const target = dropTargetAt(x, y, dragged);
    setDropId(null);
    if (!target) return;
    const at = target.indexOf(":");
    const kind = target.slice(0, at);
    const id = target.slice(at + 1);
    if (kind === "goal") {
      const goal = goals.find((g) => g.id === id);
      if (!goal || goal.person_ids.includes(p.id)) return;
      joinGoal.mutate({ goalId: goal.id, personId: p.id });
    } else if (kind === "group") {
      const groupId = id || null;
      if (homeOf(p) !== groupId) moveHome.mutate({ personId: p.id, groupId });
    }
  };

  // --- Zoom and pan -------------------------------------------------------------------------
  const viewportRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<WorldView>({ zoom: 1, x: 0, y: 0 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const empty = people.length === 0 && goals.length === 0;

  const fit = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const zoom = Math.min(1, el.clientWidth / WORLD_WIDTH);
    setView(zoomAround({ zoom: 1, x: 0, y: 0 }, 0, 0, zoom));
  }, []);
  useLayoutEffect(fit, [fit, empty]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    // Native listener: React's wheel handler is passive and could not stop the page scrolling.
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
      const rect = el.getBoundingClientRect();
      setView((v) =>
        zoomAround(
          v,
          e.clientX - rect.left,
          e.clientY - rect.top,
          v.zoom * Math.exp(-dy * WHEEL_INTENSITY),
        ),
      );
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [empty]);

  const zoomBy = (factor: number) => {
    const el = viewportRef.current;
    if (!el) return;
    setView((v) => zoomAround(v, el.clientWidth / 2, el.clientHeight / 2, v.zoom * factor));
  };

  // --- Terrain ------------------------------------------------------------------------------
  const [brush, setBrush] = useState<Brush | null>(null);
  const [draft, setDraft] = useState<Point[] | null>(null);
  const draftRef = useRef<Point[]>([]);
  const [pending, setPending] = useState<PendingStroke[]>([]);
  const [confirmClear, setConfirmClear] = useState(false);
  const strokeKey = useRef(0);

  const paintStroke = useMutation({
    mutationFn: (v: PendingStroke) =>
      addStroke(supabase, { color: v.color, width: v.width, points: v.points }),
    onSuccess: (stroke) => {
      queryClient.setQueryData(terrainQuery().queryKey, (old) => [...(old ?? []), stroke]);
    },
    onSettled: (_d, _e, v) => setPending((list) => list.filter((s) => s.key !== v.key)),
    onError,
  });
  const undoStroke = useMutation({
    mutationFn: (id: string) => removeStroke(supabase, id),
    onMutate: (id) => {
      queryClient.setQueryData(terrainQuery().queryKey, (old) => old?.filter((s) => s.id !== id));
    },
    onError: (e) => {
      onError(e);
      void queryClient.invalidateQueries({ queryKey: ["terrain"] });
    },
  });
  const wipe = useMutation({
    mutationFn: () => clearTerrain(supabase),
    onSuccess: () => queryClient.setQueryData(terrainQuery().queryKey, []),
    onSettled: () => setConfirmClear(false),
    onError,
  });
  const lastStroke = terrain[terrain.length - 1];

  // --- Pointer gestures on the background: pan, pinch, or paint -----------------------------
  const pointers = useRef(new Map<number, Point>());
  const gesture = useRef<"pan" | "pinch" | "paint" | null>(null);
  const toWorld = (clientX: number, clientY: number): Point => {
    const rect = viewportRef.current?.getBoundingClientRect();
    const v = viewRef.current;
    return {
      x: (clientX - (rect?.left ?? 0) - v.x) / v.zoom,
      y: (clientY - (rect?.top ?? 0) - v.y) / v.zoom,
    };
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size >= 2) {
      // A second finger turns the gesture into a pinch; a half-drawn stroke is dropped.
      gesture.current = "pinch";
      draftRef.current = [];
      setDraft(null);
    } else if (brush) {
      gesture.current = "paint";
      draftRef.current = [toWorld(e.clientX, e.clientY)];
      setDraft(draftRef.current);
    } else {
      gesture.current = "pan";
    }
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const cur = { x: e.clientX, y: e.clientY };
    pointers.current.set(e.pointerId, cur);
    if (gesture.current === "pinch") {
      const other = [...pointers.current.entries()].find(([id]) => id !== e.pointerId)?.[1];
      if (!other) return;
      const before = Math.hypot(prev.x - other.x, prev.y - other.y);
      const after = Math.hypot(cur.x - other.x, cur.y - other.y);
      if (before < 1 || after < 1) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const midX = (cur.x + other.x) / 2 - rect.left;
      const midY = (cur.y + other.y) / 2 - rect.top;
      setView((v) => {
        const z = zoomAround(v, midX, midY, (v.zoom * after) / before);
        return { ...z, x: z.x + (cur.x - prev.x) / 2, y: z.y + (cur.y - prev.y) / 2 };
      });
    } else if (gesture.current === "pan") {
      setView((v) => ({ ...v, x: v.x + cur.x - prev.x, y: v.y + cur.y - prev.y }));
    } else if (gesture.current === "paint") {
      const at = toWorld(cur.x, cur.y);
      const last = draftRef.current[draftRef.current.length - 1];
      if (last && Math.hypot(at.x - last.x, at.y - last.y) < 4) return;
      draftRef.current = [...draftRef.current, at];
      setDraft(draftRef.current);
    }
  };
  const onPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(e.pointerId)) return;
    if (gesture.current === "paint" && brush && draftRef.current.length > 0) {
      const stroke = {
        key: ++strokeKey.current,
        color: brush.color,
        width: brush.width,
        points: encodeStroke(draftRef.current),
      };
      setPending((list) => [...list, stroke]);
      paintStroke.mutate(stroke);
    }
    draftRef.current = [];
    setDraft(null);
    gesture.current = pointers.current.size === 1 ? "pan" : null;
  };

  // --- Lines between people who know each other, measured from where their blobs sit --------
  const blobEls = useRef(new Map<string, HTMLElement>());
  const [lines, setLines] = useState<Line[]>([]);
  const measure = useCallback(() => {
    const content = contentRef.current;
    if (!content) return;
    const box = content.getBoundingClientRect();
    const zoom = viewRef.current.zoom;
    const centre = (id: string) => {
      const el = blobEls.current.get(id);
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: (r.left - box.left) / zoom, y: (r.top - box.top) / zoom };
    };
    const next: Line[] = [];
    for (const c of connections) {
      const a = centre(c.a);
      const b = centre(c.b);
      if (a && b) next.push({ id: c.id, x1: a.x, y1: a.y, x2: b.x, y2: b.y });
    }
    setLines(next);
  }, [connections]);
  const layoutKey =
    people.map((p) => `${p.id}:${p.group_id ?? ""}`).join("|") +
    groups.length +
    goals.map((g) => g.person_ids.length).join(",");
  useLayoutEffect(() => {
    measure();
    const content = contentRef.current;
    if (!content) return;
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    return () => observer.disconnect();
  }, [measure, layoutKey]);

  const register = (id: string) => (el: HTMLElement | null) => {
    if (el) blobEls.current.set(id, el);
    else blobEls.current.delete(id);
  };

  const open = openId ? personById.get(openId) : undefined;
  const blobProps = {
    blobColor,
    getZoom: () => viewRef.current.zoom,
    onTap: tap,
    onHold: (p: Person) => setOpenId(p.id),
    onDragOver: dragOver,
    onDrop: drop,
  };

  return (
    <>
      <PageHeader
        title="World"
        lead="Tap someone to grow them, hold to see who they know, drag them into a project."
      />

      {empty ? (
        <p className="text-sm text-muted-foreground">
          No one here yet. Add names on the{" "}
          <Link to="/relationships" className="text-foreground underline underline-offset-2">
            Relationships
          </Link>{" "}
          page and they will appear as clusters.
        </p>
      ) : (
        <>
          <div className="mb-2 flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1" role="group" aria-label="Zoom">
              <Button
                variant="outline"
                size="icon"
                className="size-8"
                aria-label="Zoom out"
                onClick={() => zoomBy(1 / 1.3)}
              >
                <Minus />
              </Button>
              <span className="w-12 text-center font-mono text-xs text-muted-foreground">
                {Math.round(view.zoom * 100)}%
              </span>
              <Button
                variant="outline"
                size="icon"
                className="size-8"
                aria-label="Zoom in"
                onClick={() => zoomBy(1.3)}
              >
                <Plus />
              </Button>
              <Button
                variant="outline"
                size="icon"
                className="size-8"
                aria-label="Fit the world"
                title="Fit the world"
                onClick={fit}
              >
                <Maximize />
              </Button>
            </div>
            <Button
              variant={brush ? "default" : "outline"}
              size="sm"
              className="h-8"
              aria-pressed={brush !== null}
              onClick={() => {
                setBrush((b) => (b ? null : DEFAULT_BRUSH));
                setConfirmClear(false);
              }}
            >
              <Paintbrush />
              {brush ? "Done painting" : "Paint terrain"}
            </Button>
            {brush && (
              <>
                <div className="flex items-center gap-1" role="radiogroup" aria-label="Colour">
                  {TERRAIN_BG.map((bg, i) => (
                    <button
                      key={bg}
                      type="button"
                      role="radio"
                      aria-checked={brush.color === i}
                      aria-label={`Colour ${i + 1}`}
                      onClick={() => setBrush({ ...brush, color: i })}
                      className={cn(
                        "size-6 rounded-full border-2",
                        bg,
                        brush.color === i ? "border-foreground" : "border-transparent",
                      )}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1" role="radiogroup" aria-label="Brush size">
                  {TERRAIN_WIDTHS.map((w, i) => (
                    <button
                      key={w}
                      type="button"
                      role="radio"
                      aria-checked={brush.width === w}
                      aria-label={["Small brush", "Medium brush", "Large brush"][i]}
                      onClick={() => setBrush({ ...brush, width: w })}
                      className={cn(
                        "flex size-8 items-center justify-center rounded-sm border",
                        brush.width === w ? "border-ring bg-accent" : "border-transparent",
                      )}
                    >
                      <span
                        className="rounded-full bg-foreground"
                        style={{ width: 6 + i * 6, height: 6 + i * 6 }}
                      />
                    </button>
                  ))}
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8"
                  disabled={!lastStroke || pending.length > 0 || undoStroke.isPending}
                  onClick={() => lastStroke && undoStroke.mutate(lastStroke.id)}
                >
                  <Undo2 />
                  Undo
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8"
                  disabled={terrain.length === 0 || pending.length > 0 || wipe.isPending}
                  onClick={() => (confirmClear ? wipe.mutate() : setConfirmClear(true))}
                >
                  {confirmClear ? "Really clear all?" : "Clear"}
                </Button>
              </>
            )}
          </div>

          <div
            ref={viewportRef}
            data-testid="world-viewport"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerEnd}
            onPointerCancel={onPointerEnd}
            className={cn(
              "relative h-[calc(100vh-15rem)] min-h-[26rem] touch-none overflow-hidden rounded-md border border-border bg-card/40 select-none",
              brush ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing",
            )}
          >
            <div
              ref={contentRef}
              className="absolute top-0 left-0 origin-top-left"
              style={{
                width: WORLD_WIDTH,
                minHeight: 900,
                transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
              }}
            >
              <svg
                data-testid="terrain"
                className="pointer-events-none absolute inset-0 size-full overflow-visible opacity-45 blur-[3px]"
                aria-hidden="true"
                fill="none"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {terrain.map((s) => (
                  <path
                    key={s.id}
                    d={strokePath(s.points)}
                    strokeWidth={s.width}
                    className={pick(TERRAIN_STROKE, s.color, "stroke-terrain-0")}
                  />
                ))}
                {pending.map((s) => (
                  <path
                    key={`pending-${s.key}`}
                    d={strokePath(s.points)}
                    strokeWidth={s.width}
                    className={pick(TERRAIN_STROKE, s.color, "stroke-terrain-0")}
                  />
                ))}
                {draft && brush && (
                  <path
                    d={strokePath(encodeStroke(draft))}
                    strokeWidth={brush.width}
                    className={pick(TERRAIN_STROKE, brush.color, "stroke-terrain-0")}
                  />
                )}
              </svg>
              <svg
                className="pointer-events-none absolute inset-0 size-full overflow-visible"
                aria-hidden="true"
              >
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
              <div
                className={cn(
                  "relative flex flex-wrap items-start justify-center gap-x-10 gap-y-12 p-16",
                  brush && "pointer-events-none",
                )}
              >
                {goals.map((g) => (
                  <Cluster
                    key={`goal-${g.id}`}
                    dropKey={`goal:${g.id}`}
                    active={dropId === `goal:${g.id}`}
                    label={g.title}
                    icon={g.icon}
                    tone="border border-dashed border-input bg-background/40"
                    people={g.person_ids.flatMap((id) => {
                      const p = personById.get(id);
                      return p ? [p] : [];
                    })}
                    {...blobProps}
                  />
                ))}
                {groups.map((g) => (
                  <Cluster
                    key={g.id}
                    dropKey={`group:${g.id}`}
                    active={dropId === `group:${g.id}`}
                    label={g.name}
                    tone={pick(NOTE_BG_SOFT, g.color, "bg-secondary/60")}
                    people={people.filter((p) => p.group_id === g.id)}
                    register={register}
                    {...blobProps}
                  />
                ))}
                <Cluster
                  dropKey="group:"
                  active={dropId === "group:"}
                  label={ORBIT_NAME}
                  tone="bg-secondary/60"
                  people={loose}
                  register={register}
                  {...blobProps}
                />
              </div>
            </div>
          </div>
        </>
      )}

      <PersonSheet
        person={open}
        people={people}
        groups={groups}
        goals={goals}
        connections={connections}
        onClose={() => setOpenId(null)}
      />
    </>
  );
}

interface BlobHandlers {
  blobColor: (p: Person) => string;
  getZoom: () => number;
  onTap: (p: Person) => void;
  onHold: (p: Person) => void;
  onDragOver: (x: number, y: number, dragged: HTMLElement) => void;
  onDrop: (p: Person, x: number, y: number, dragged: HTMLElement) => void;
}

interface ClusterProps extends BlobHandlers {
  /** What a blob dropped here joins: "goal:<id>", "group:<id>" or "group:" for the orbit. */
  dropKey: string;
  active: boolean;
  label: string;
  icon?: string;
  tone: string;
  people: Person[];
  register?: (id: string) => (el: HTMLElement | null) => void;
}

function Cluster({
  dropKey,
  active,
  label,
  icon,
  tone,
  people,
  register,
  blobColor,
  ...handlers
}: ClusterProps) {
  const { size, points } = clusterLayout(people.length, Boolean(icon));
  return (
    <section aria-label={label} className="flex flex-col items-center gap-1.5">
      <h2 className="max-w-48 truncate font-mono text-[11px] uppercase tracking-wide text-muted-foreground">
        {label}
      </h2>
      <div data-drop={dropKey} className="relative shrink-0" style={{ width: size, height: size }}>
        <div
          className={cn(
            "absolute inset-0 rounded-full transition-shadow",
            tone,
            active && "ring-2 ring-ring",
          )}
        />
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
              index={i}
              x={at.x}
              y={at.y}
              color={blobColor(p)}
              {...(register ? { blobRef: register(p.id) } : {})}
              {...handlers}
            />
          );
        })}
      </div>
    </section>
  );
}

const HOLD_MS = 450;
/** A press that travels further than this is a drag, not a tap or a hold. */
const DRAG_START_PX = 6;

interface BlobProps extends Omit<BlobHandlers, "blobColor"> {
  person: Person;
  index: number;
  x: number;
  y: number;
  color: string;
  blobRef?: (el: HTMLElement | null) => void;
}

function Blob({
  person,
  index,
  x,
  y,
  color,
  blobRef,
  getZoom,
  onTap,
  onHold,
  onDragOver,
  onDrop,
}: BlobProps) {
  const redact = useRedact();
  const wrap = useRef<HTMLDivElement | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useRef<Point | null>(null);
  const dragging = useRef(false);
  /** Set when a press ended as a hold or a drag, so the click that follows is not a tap. */
  const consumed = useRef(false);
  const d = blobDiameter(person.size);
  const name = redact.name(person.id, person.name);
  const short = redact.on ? name : (person.name.trim().split(/\s+/)[0] ?? person.name);

  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const hold = () => {
    cancel();
    if (consumed.current || dragging.current) return;
    consumed.current = true;
    start.current = null;
    onHold(person);
  };
  const settle = () => {
    const el = wrap.current;
    if (!el) return;
    el.style.transform = "";
    el.style.zIndex = "";
  };

  return (
    <div
      ref={(el) => {
        wrap.current = el;
        blobRef?.(el);
      }}
      className="absolute size-0"
      style={{ left: x, top: y }}
    >
      <div
        className="animate-drift"
        style={
          {
            "--drift-time": `${6 + (index % 5)}s`,
            "--drift-delay": `${-((index * 1.7) % 6)}s`,
          } as CSSProperties
        }
      >
        <button
          type="button"
          aria-label={`${name}, size ${person.size}`}
          title={`${name} — tap to grow, hold to see who they know, drag into a project`}
          onPointerDown={(e) => {
            if (e.pointerType === "mouse" && e.button !== 0) return;
            // The blob takes the press, so the world behind it does not pan.
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            consumed.current = false;
            dragging.current = false;
            start.current = { x: e.clientX, y: e.clientY };
            cancel();
            timer.current = setTimeout(hold, HOLD_MS);
          }}
          onPointerMove={(e) => {
            const from = start.current;
            const el = wrap.current;
            if (!from || !el) return;
            const dx = e.clientX - from.x;
            const dy = e.clientY - from.y;
            if (!dragging.current) {
              if (Math.hypot(dx, dy) < DRAG_START_PX) return;
              dragging.current = true;
              cancel();
            }
            const zoom = getZoom();
            el.style.transform = `translate(${dx / zoom}px, ${dy / zoom}px)`;
            el.style.zIndex = "20";
            onDragOver(e.clientX, e.clientY, el);
          }}
          onPointerUp={(e) => {
            cancel();
            const el = wrap.current;
            const wasDragging = dragging.current;
            start.current = null;
            dragging.current = false;
            if (!wasDragging || !el) return;
            consumed.current = true;
            settle();
            onDrop(person, e.clientX, e.clientY, el);
          }}
          onPointerCancel={() => {
            cancel();
            start.current = null;
            dragging.current = false;
            settle();
          }}
          onContextMenu={(e) => {
            e.preventDefault();
            hold();
          }}
          onClick={() => {
            if (consumed.current) {
              consumed.current = false;
              return;
            }
            onTap(person);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && e.shiftKey) {
              e.preventDefault();
              onHold(person);
            }
          }}
          style={{ width: d, height: d }}
          className={cn(
            "absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2 cursor-pointer touch-none rounded-full shadow-card transition-[width,height] duration-200 select-none focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background",
            color,
          )}
        />
        <span
          aria-hidden="true"
          style={{ top: d / 2 + 1 }}
          className="pointer-events-none absolute left-0 max-w-20 -translate-x-1/2 truncate text-[10px] leading-tight whitespace-nowrap text-foreground/80"
        >
          {short}
        </span>
      </div>
    </div>
  );
}

const NO_GROUP = "none";

function PersonSheet({
  person,
  people,
  groups,
  goals,
  connections,
  onClose,
}: {
  person: Person | undefined;
  people: Person[];
  groups: Group[];
  goals: Goal[];
  connections: Connection[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const redact = useRedact();
  const openPerson = useOpenPerson();
  const [pickKey, setPickKey] = useState(0);

  const onError = (e: unknown) => toast.error(e instanceof Error ? e.message : "That didn't save");
  const move = useMutation({
    mutationFn: (v: { id: string; groupId: string | null }) =>
      setPersonGroup(supabase, v.id, v.groupId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["people"] }),
    onError,
  });
  const leaveGoal = useMutation({
    mutationFn: (v: { goalId: string; personId: string }) =>
      removeGoalPerson(supabase, v.goalId, v.personId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["goals"] }),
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
  const projects = person ? goals.filter((g) => g.person_ids.includes(person.id)) : [];

  return (
    <Dialog open={Boolean(person)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-sm">
        {person && (
          <div className="grid gap-4">
            <DialogHeader>
              <DialogTitle className="font-display text-2xl">{name}</DialogTitle>
              <DialogDescription>
                {person.city ? `${redact.text(person.city)} · ` : ""}size {person.size} ·{" "}
                <button
                  type="button"
                  className="cursor-pointer underline underline-offset-2"
                  onClick={() => {
                    onClose();
                    openPerson(person.id);
                  }}
                >
                  Open notes
                </button>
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
                  <SelectItem value={NO_GROUP}>{ORBIT_NAME}</SelectItem>
                  {groups.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {projects.length > 0 && (
              <div className="grid gap-1.5">
                <h3 className="text-sm font-medium">Projects</h3>
                <ul className="grid gap-0.5">
                  {projects.map((g) => (
                    <li key={g.id} className="flex items-center gap-2 text-sm">
                      <span className="min-w-0 flex-1 truncate">
                        {g.icon} {g.title}
                      </span>
                      <button
                        type="button"
                        aria-label={`Take ${name} off ${g.title}`}
                        onClick={() => leaveGoal.mutate({ goalId: g.id, personId: person.id })}
                        className="rounded-sm p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                      >
                        <X className="size-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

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
