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
import { Circle, Maximize, Minus, Paintbrush, Plus, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { CardFilter } from "@/components/card-filter";
import { GoalIcon } from "@/components/goal-icon";
import { useOpenPerson } from "@/components/person-panel";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { addGoalPerson, removeGoalPerson, setGoalImage, setGoalRing } from "@/lib/api/goals";
import { setGroupRing, setPersonGroup, setPersonRing, setPersonSize } from "@/lib/api/groups";
import { saveSettings } from "@/lib/api/settings";
import { setSpot } from "@/lib/api/spots";
import { addStroke, clearTerrain, removeStroke } from "@/lib/api/terrain";
import type { Person } from "@/lib/core/types";
import {
  CLUSTER_LABEL,
  DEFAULT_SETTINGS,
  TERRAIN_WIDTHS,
  WORLD_WIDTH,
  WORLD_ZOOM_DEFAULT,
  WORLD_ZOOM_MIN,
  blobDiameter,
  clusterLayout,
  encodeStroke,
  formatGoalSpan,
  nextBlobSize,
  nextRing,
  peopleOnProjects,
  placeClusters,
  strokePath,
  zoomAround,
  type Point,
  type WorldView,
} from "@/lib/core/world";
import {
  BLOB_BG,
  NOTE_BG_SOFT,
  TERRAIN_BG,
  TERRAIN_STROKE,
  WORLD_RING,
  pick,
} from "@/lib/group-colors";
import { squareImage } from "@/lib/image";
import {
  allPeopleQuery,
  connectionsQuery,
  goalsQuery,
  groupsQuery,
  settingsQuery,
  spotsQuery,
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
      context.queryClient.ensureQueryData(spotsQuery()),
      context.queryClient.ensureQueryData(settingsQuery()),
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
/** How strongly a pinch (or Ctrl + scroll) zooms. */
const PINCH_INTENSITY = 0.012;
const ZOOM_STEP = 1.6;
const DEFAULT_BRUSH: Brush = { color: 0, width: TERRAIN_WIDTHS[1] };
const WORLD_HIDDEN_KEY = "satellite-world-hidden-v1";

function readWorldHidden(): string[] {
  try {
    const raw = localStorage.getItem(WORLD_HIDDEN_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function WorldPage() {
  const { data: people } = useSuspenseQuery(allPeopleQuery());
  const { data: groups } = useSuspenseQuery(groupsQuery());
  const { data: connections } = useSuspenseQuery(connectionsQuery());
  const { data: goals } = useSuspenseQuery(goalsQuery());
  const { data: terrain } = useSuspenseQuery(terrainQuery());
  const { data: spots } = useSuspenseQuery(spotsQuery());
  const { data: settings } = useSuspenseQuery(settingsQuery());
  const queryClient = useQueryClient();
  const redact = useRedact();
  const openPerson = useOpenPerson();
  const [dropId, setDropId] = useState<string | null>(null);
  const [hidden, setHidden] = useState<string[]>(() =>
    typeof localStorage === "undefined" ? [] : readWorldHidden(),
  );
  const setClusterHidden = (key: string, show: boolean) => {
    setHidden((prev) => {
      const next = show ? prev.filter((item) => item !== key) : [...new Set([...prev, key])];
      localStorage.setItem(WORLD_HIDDEN_KEY, JSON.stringify(next));
      return next;
    });
  };

  const groupById = new Map(groups.map((g) => [g.id, g]));
  const personById = new Map(people.map((p) => [p.id, p]));
  const blobColor = (p: Person) => {
    const g = p.group_id ? groupById.get(p.group_id) : undefined;
    return g ? pick(BLOB_BG, g.color, NEUTRAL_BLOB) : NEUTRAL_BLOB;
  };
  const homeOf = (p: Person) => (p.group_id && groupById.has(p.group_id) ? p.group_id : null);
  // Someone on a project sits in that project, not in the circle they came from.
  const onProject = peopleOnProjects(goals);
  const loose = people.filter((p) => homeOf(p) === null && !onProject.has(p.id));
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

  // --- Decorative rings: in ring mode a tap on a circle or a person moves to the next ring ---
  const [decorating, setDecorating] = useState(false);
  const saveRing = useMutation({
    scope: { id: "ring" },
    mutationFn: (v: { kind: string; id: string; ring: number }) =>
      v.kind === "person"
        ? setPersonRing(supabase, v.id, v.ring)
        : v.kind === "goal"
          ? setGoalRing(supabase, v.id, v.ring)
          : v.id
            ? setGroupRing(supabase, v.id, v.ring)
            : saveSettings(supabase, { orbit_ring: v.ring }),
    onError: (e) => {
      onError(e);
      void queryClient.invalidateQueries();
    },
  });
  /** `key` is "person:<id>", "goal:<id>", "group:<id>", or "group:" for the orbit. */
  const cycleRing = (key: string) => {
    const at = key.indexOf(":");
    const kind = key.slice(0, at);
    const id = key.slice(at + 1);
    let ring = 0;
    if (kind === "person") {
      const k = allPeopleQuery().queryKey;
      ring = nextRing(queryClient.getQueryData(k)?.find((p) => p.id === id)?.ring ?? 0);
      queryClient.setQueryData(k, (old) => old?.map((p) => (p.id === id ? { ...p, ring } : p)));
    } else if (kind === "goal") {
      const k = goalsQuery().queryKey;
      ring = nextRing(queryClient.getQueryData(k)?.find((g) => g.id === id)?.ring ?? 0);
      queryClient.setQueryData(k, (old) => old?.map((g) => (g.id === id ? { ...g, ring } : g)));
    } else if (id) {
      const k = groupsQuery().queryKey;
      ring = nextRing(queryClient.getQueryData(k)?.find((g) => g.id === id)?.ring ?? 0);
      queryClient.setQueryData(k, (old) => old?.map((g) => (g.id === id ? { ...g, ring } : g)));
    } else {
      const k = settingsQuery().queryKey;
      ring = nextRing(queryClient.getQueryData(k)?.orbit_ring ?? 0);
      queryClient.setQueryData(k, (old) => ({ ...(old ?? DEFAULT_SETTINGS), orbit_ring: ring }));
    }
    saveRing.mutate({ kind, id, ring });
  };

  // --- A project's own picture, chosen by holding its emoji ---------------------------------
  const pictureInput = useRef<HTMLInputElement>(null);
  const pictureFor = useRef<string | null>(null);
  const picture = useMutation({
    mutationFn: async (v: { goalId: string; file: File }) =>
      setGoalImage(supabase, v.goalId, await squareImage(v.file)),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["goals"] });
      toast.success("Picture added");
    },
    onError,
  });
  const askPicture = (goalId: string) => {
    pictureFor.current = goalId;
    pictureInput.current?.click();
  };

  // Dropping a blob on a project puts that person on it; dragging them out takes them off.
  const changeProjects = useMutation({
    mutationFn: async (v: { personId: string; join?: string; leave?: string }) => {
      if (v.join) await addGoalPerson(supabase, v.join, v.personId);
      if (v.leave) await removeGoalPerson(supabase, v.leave, v.personId);
    },
    onMutate: (v) => {
      queryClient.setQueryData(goalsQuery().queryKey, (old) =>
        old?.map((g) => {
          if (g.id === v.join && !g.person_ids.includes(v.personId))
            return { ...g, person_ids: [...g.person_ids, v.personId] };
          if (g.id === v.leave)
            return { ...g, person_ids: g.person_ids.filter((id) => id !== v.personId) };
          return g;
        }),
      );
    },
    onSuccess: (_d, v) => {
      const person = personById.get(v.personId);
      const goal = goals.find((g) => g.id === v.join);
      if (person && goal)
        toast.success(`${redact.name(person.id, person.name)} joined ${redact.title(goal.title)}`);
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
  const drop = (p: Person, x: number, y: number, dragged: HTMLElement, from: string) => {
    const target = dropTargetAt(x, y, dragged);
    setDropId(null);
    if (!target || target === from) return;
    const split = (key: string) => {
      const at = key.indexOf(":");
      return { kind: key.slice(0, at), id: key.slice(at + 1) };
    };
    const to = split(target);
    const source = split(from);
    const leave = source.kind === "goal" ? source.id : undefined;
    if (to.kind === "goal") {
      const goal = goals.find((g) => g.id === to.id);
      if (!goal) return;
      const join = goal.person_ids.includes(p.id) ? undefined : goal.id;
      if (join || leave)
        changeProjects.mutate({
          personId: p.id,
          ...(join ? { join } : {}),
          ...(leave ? { leave } : {}),
        });
    } else if (to.kind === "group") {
      const groupId = to.id || null;
      if (leave) changeProjects.mutate({ personId: p.id, leave });
      if (homeOf(p) !== groupId) moveHome.mutate({ personId: p.id, groupId });
    }
  };

  // --- Circles: where each one sits, and dragging them around -------------------------------
  const allClusters = [
    ...goals.map((g) => ({
      key: `goal:${g.id}`,
      label: redact.title(g.title),
      icon: g.icon,
      imageUrl: g.image_url,
      goalId: g.id,
      ring: g.ring,
      span: formatGoalSpan(g.start_month, g.end_month),
      tone: "border border-dashed border-input bg-background/40",
      members: g.person_ids.flatMap((id) => {
        const p = personById.get(id);
        return p ? [p] : [];
      }),
    })),
    ...groups.map((g) => ({
      key: `group:${g.id}`,
      label: redact.title(g.name),
      icon: undefined,
      imageUrl: null,
      goalId: undefined,
      ring: g.ring,
      span: "",
      tone: pick(NOTE_BG_SOFT, g.color, "bg-secondary/60"),
      members: people.filter((p) => p.group_id === g.id && !onProject.has(p.id)),
    })),
    // The orbit is there only while someone is outside every group and project.
    ...(loose.length > 0
      ? [
          {
            key: "group:",
            label: redact.title(settings.orbit_name),
            icon: undefined,
            imageUrl: null,
            goalId: undefined,
            ring: settings.orbit_ring,
            span: "",
            tone: "bg-secondary/60",
            members: loose,
          },
        ]
      : []),
  ];
  const clusters = allClusters
    .filter((c) => !hidden.includes(c.key))
    .map((c) => ({ ...c, size: clusterLayout(c.members.length, Boolean(c.icon)).size }));
  const placed = placeClusters(
    clusters,
    new Map(spots.map((sp) => [sp.key, { x: sp.x, y: sp.y }])),
  );
  const moveCluster = useMutation({
    mutationFn: (v: { key: string; x: number; y: number }) => setSpot(supabase, v),
    onMutate: (v) => {
      queryClient.setQueryData(spotsQuery().queryKey, (old) => [
        ...(old ?? []).filter((sp) => sp.key !== v.key),
        v,
      ]);
    },
    onError: (e) => {
      onError(e);
      void queryClient.invalidateQueries({ queryKey: ["spots"] });
    },
  });
  const bounds = useRef<{ minX: number; minY: number; maxX: number; maxY: number } | null>(null);
  bounds.current = clusters.reduce<typeof bounds.current>((b, c) => {
    const at = placed.get(c.key);
    if (!at) return b;
    const right = at.x + c.size;
    const bottom = at.y + CLUSTER_LABEL + c.size;
    return b
      ? {
          minX: Math.min(b.minX, at.x),
          minY: Math.min(b.minY, at.y),
          maxX: Math.max(b.maxX, right),
          maxY: Math.max(b.maxY, bottom),
        }
      : { minX: at.x, minY: at.y, maxX: right, maxY: bottom };
  }, null);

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
    const b = bounds.current;
    if (!b) return;
    // Everything in view, with room for the tools at the top.
    const pad = 48;
    const top = 56;
    const width = b.maxX - b.minX + pad * 2;
    const height = b.maxY - b.minY + pad * 2;
    const zoom = Math.max(
      WORLD_ZOOM_MIN,
      Math.min(1, el.clientWidth / width, (el.clientHeight - top) / height),
    );
    setView({
      zoom,
      x: (el.clientWidth - (b.minX + b.maxX) * zoom) / 2,
      y: top + (el.clientHeight - top - (b.minY + b.maxY) * zoom) / 2,
    });
  }, []);
  // The World opens at its usual zoom, centred when it fits and from its top-left when not.
  const home = useCallback(() => {
    const el = viewportRef.current;
    const b = bounds.current;
    if (!el || !b) return;
    const zoom = WORLD_ZOOM_DEFAULT;
    const top = 56;
    const fitsWide = (b.maxX - b.minX) * zoom <= el.clientWidth - 48;
    const fitsTall = (b.maxY - b.minY) * zoom <= el.clientHeight - top - 24;
    setView({
      zoom,
      x: fitsWide ? (el.clientWidth - (b.minX + b.maxX) * zoom) / 2 : 24 - b.minX * zoom,
      y: fitsTall
        ? top + (el.clientHeight - top - (b.minY + b.maxY) * zoom) / 2
        : top + 12 - b.minY * zoom,
    });
  }, []);
  useLayoutEffect(home, [home, empty]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    // Native listener: React's wheel handler is passive and could not stop the page scrolling.
    // Two fingers on a trackpad (or the wheel) move the World; a pinch, or Ctrl + scroll, zooms.
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1;
      if (!e.ctrlKey && !e.metaKey) {
        setView((v) => ({ ...v, x: v.x - e.deltaX * unit, y: v.y - e.deltaY * unit }));
        return;
      }
      const dy = Math.max(-40, Math.min(40, e.deltaY * unit));
      const rect = el.getBoundingClientRect();
      setView((v) =>
        zoomAround(
          v,
          e.clientX - rect.left,
          e.clientY - rect.top,
          v.zoom * Math.exp(-dy * PINCH_INTENSITY),
        ),
      );
    };
    // Safari reports a trackpad pinch as its own gesture events rather than as a wheel.
    let pinchFrom = 1;
    const onGestureStart = (e: Event) => {
      e.preventDefault();
      pinchFrom = viewRef.current.zoom;
    };
    const onGestureChange = (e: Event) => {
      e.preventDefault();
      const g = e as Event & { scale?: number; clientX?: number; clientY?: number };
      if (!g.scale) return;
      const scale = g.scale;
      const rect = el.getBoundingClientRect();
      const px = g.clientX === undefined ? rect.width / 2 : g.clientX - rect.left;
      const py = g.clientY === undefined ? rect.height / 2 : g.clientY - rect.top;
      setView((v) => zoomAround(v, px, py, pinchFrom * scale));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("gesturestart", onGestureStart);
    el.addEventListener("gesturechange", onGestureChange);
    return () => {
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("gesturestart", onGestureStart);
      el.removeEventListener("gesturechange", onGestureChange);
    };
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
  const canUndo = Boolean(lastStroke) && pending.length === 0 && !undoStroke.isPending;
  const undoLast = () => {
    if (lastStroke && canUndo) undoStroke.mutate(lastStroke.id);
  };
  const undoRef = useRef(undoLast);
  undoRef.current = undoLast;
  const toolOn = useRef(false);
  toolOn.current = brush !== null || decorating;
  // Ctrl+Z (Cmd+Z on a Mac) takes back the last brush stroke and Enter finishes painting or
  // ring mode, unless a text field has the keys.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target instanceof HTMLElement ? e.target : null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      // Enter on a person's dot or inside an open page keeps its usual meaning there.
      const ownEnter = el?.closest('[role="dialog"], [data-testid="world-viewport"] button');
      if (
        e.key === "Enter" &&
        toolOn.current &&
        !ownEnter &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey
      ) {
        e.preventDefault();
        setBrush(null);
        setDecorating(false);
        setConfirmClear(false);
        return;
      }
      if (e.key.toLowerCase() !== "z" || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey)
        return;
      e.preventDefault();
      undoRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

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
  const blobEls = useRef(new Map<string, Set<HTMLElement>>());
  const [lines, setLines] = useState<Line[]>([]);
  const measure = useCallback(() => {
    const content = contentRef.current;
    if (!content) return;
    const box = content.getBoundingClientRect();
    const zoom = viewRef.current.zoom;
    const centre = (id: string) => {
      const el = blobEls.current.get(id)?.values().next().value;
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
    goals.map((g) => g.person_ids.join(".")).join(",") +
    spots.map((sp) => `${sp.key}@${sp.x},${sp.y}`).join("|");
  useLayoutEffect(() => {
    measure();
    const content = contentRef.current;
    if (!content) return;
    const observer = new ResizeObserver(measure);
    observer.observe(content);
    return () => observer.disconnect();
  }, [measure, layoutKey]);

  const register = (id: string) => (el: HTMLElement) => {
    const set = blobEls.current.get(id) ?? new Set<HTMLElement>();
    set.add(el);
    blobEls.current.set(id, set);
    return () => {
      set.delete(el);
    };
  };

  const blobProps = {
    blobColor,
    getZoom: () => viewRef.current.zoom,
    onTap: decorating ? (p: Person) => cycleRing(`person:${p.id}`) : tap,
    onHold: (p: Person) => openPerson(p.id),
    onDragOver: dragOver,
    onDrop: drop,
  };

  const painted = terrain.length > 0 || pending.length > 0 || (draft !== null && brush !== null);

  if (empty)
    return (
      <p className="p-8 text-sm text-muted-foreground">
        No one here yet. Add names on the{" "}
        <Link to="/relationships" className="text-foreground underline underline-offset-2">
          Relationships
        </Link>{" "}
        page and they will appear as clusters.
      </p>
    );

  return (
    <div className="relative h-[calc(100dvh-var(--shell-top,3.5rem))] min-h-[26rem]">
      <div className="absolute top-3 left-3 z-10 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-2 rounded-md bg-background/80 p-1.5 backdrop-blur-sm">
        <div className="flex items-center gap-1" role="group" aria-label="Zoom">
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            aria-label="Zoom out"
            onClick={() => zoomBy(1 / ZOOM_STEP)}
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
            onClick={() => zoomBy(ZOOM_STEP)}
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
          size="icon"
          className="size-8"
          aria-pressed={brush !== null}
          aria-label={brush ? "Done painting" : "Paint terrain"}
          title={brush ? "Done painting" : "Paint terrain"}
          onClick={() => {
            setBrush((b) => (b ? null : DEFAULT_BRUSH));
            setDecorating(false);
            setConfirmClear(false);
          }}
        >
          <Paintbrush />
        </Button>
        <Button
          variant={decorating ? "default" : "outline"}
          size="icon"
          className="size-8"
          aria-pressed={decorating}
          aria-label={decorating ? "Done with rings" : "Rings"}
          title="Tap a circle or a person to change its ring"
          onClick={() => {
            setDecorating((d) => !d);
            setBrush(null);
            setConfirmClear(false);
          }}
        >
          <Circle />
        </Button>
        <div className="flex size-8 items-center justify-center rounded-md border border-input bg-background">
          <CardFilter
            label="Filter world circles"
            items={allClusters.map((cluster) => ({ id: cluster.key, name: cluster.label }))}
            hidden={hidden}
            onChange={setClusterHidden}
          />
        </div>
        {decorating && (
          <span className="px-1 text-xs text-muted-foreground">
            Tap a circle or a person to change its ring
          </span>
        )}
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
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              onClick={undoLast}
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

      <input
        ref={pictureInput}
        type="file"
        accept="image/*"
        className="sr-only"
        tabIndex={-1}
        aria-label="Picture for a project"
        onChange={(e) => {
          const file = e.target.files?.[0];
          const goalId = pictureFor.current;
          e.target.value = "";
          if (file && goalId) picture.mutate({ goalId, file });
        }}
      />
      <div
        ref={viewportRef}
        data-testid="world-viewport"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        className={cn(
          "absolute inset-0 touch-none overflow-hidden select-none",
          brush ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing",
        )}
      >
        <div
          ref={contentRef}
          className="absolute top-0 left-0 origin-top-left"
          style={{
            width: WORLD_WIDTH,
            height: 900,
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
          }}
        >
          {/* Not drawn at all when there is no paint, so nothing of it can linger after a clear. */}
          {painted && (
            <svg
              key={terrain.length === 0 ? "fresh" : "painted"}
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
          )}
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
          <div className={cn(brush && "pointer-events-none")}>
            {clusters.map((c) => {
              const at = placed.get(c.key);
              if (!at) return null;
              return (
                <Cluster
                  key={c.key}
                  dropKey={c.key}
                  active={dropId === c.key}
                  label={c.label}
                  span={c.span}
                  {...(c.icon ? { icon: c.icon } : {})}
                  imageUrl={c.imageUrl}
                  ring={c.ring}
                  {...(decorating ? { onRing: () => cycleRing(c.key) } : {})}
                  {...(c.goalId ? { onPicture: () => askPicture(c.goalId) } : {})}
                  tone={c.tone}
                  people={c.members}
                  x={at.x}
                  y={at.y}
                  onMove={(x, y) => moveCluster.mutate({ key: c.key, x, y })}
                  register={register}
                  {...blobProps}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

interface BlobHandlers {
  blobColor: (p: Person) => string;
  getZoom: () => number;
  onTap: (p: Person) => void;
  onHold: (p: Person) => void;
  onDragOver: (x: number, y: number, dragged: HTMLElement) => void;
  onDrop: (p: Person, x: number, y: number, dragged: HTMLElement, from: string) => void;
}

interface ClusterProps extends BlobHandlers {
  /** What a blob dropped here joins: "goal:<id>", "group:<id>" or "group:" for the orbit. */
  dropKey: string;
  active: boolean;
  label: string;
  /** A project's timeline, shown above its name. */
  span: string;
  icon?: string;
  /** A project's own picture, shown in place of its emoji. */
  imageUrl: string | null;
  /** The decorative ring the circle wears; 0 for none. */
  ring: number;
  /** Set while rings are being changed: a tap on the circle moves to the next ring. */
  onRing?: () => void;
  /** Projects only: holding the emoji asks for a picture to use instead. */
  onPicture?: () => void;
  tone: string;
  people: Person[];
  /** Top-left of the circle's box, in world units. */
  x: number;
  y: number;
  onMove: (x: number, y: number) => void;
  register: (id: string) => (el: HTMLElement) => () => void;
}

function Cluster({
  dropKey,
  active,
  label,
  span,
  icon,
  imageUrl,
  ring,
  onRing,
  onPicture,
  tone,
  people,
  x,
  y,
  onMove,
  register,
  blobColor,
  ...handlers
}: ClusterProps) {
  const { size, points } = clusterLayout(people.length, Boolean(icon));
  const box = useRef<HTMLElement>(null);
  const start = useRef<Point | null>(null);
  const moved = useRef(false);
  /** When the press began on the project's emoji, and at what time. */
  const iconDown = useRef<number | null>(null);
  const armTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [armed, setArmed] = useState(false);
  const disarm = () => {
    if (armTimer.current) clearTimeout(armTimer.current);
    armTimer.current = null;
    setArmed(false);
  };
  const settle = () => {
    const el = box.current;
    if (!el) return;
    el.style.transform = "";
    el.style.zIndex = "";
  };
  // The drag offset is dropped only once the new place has been rendered, so nothing jumps.
  useLayoutEffect(settle, [x, y]);

  return (
    <section
      ref={box}
      aria-label={label}
      className="absolute cursor-move touch-none"
      style={{ left: x, top: y, width: size }}
      onPointerDown={(e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        // The circle takes the press, so the world behind it does not pan.
        e.stopPropagation();
        e.currentTarget.setPointerCapture(e.pointerId);
        start.current = { x: e.clientX, y: e.clientY };
        moved.current = false;
        const onIcon =
          onPicture && e.target instanceof Element && e.target.closest("[data-goal-icon]");
        iconDown.current = onIcon ? performance.now() : null;
        disarm();
        // Shows that the hold has been long enough; letting go then asks for the picture.
        if (onIcon) armTimer.current = setTimeout(() => setArmed(true), HOLD_MS);
      }}
      onPointerMove={(e) => {
        const from = start.current;
        if (!from) return;
        const dx = e.clientX - from.x;
        const dy = e.clientY - from.y;
        if (!moved.current && Math.hypot(dx, dy) < DRAG_START_PX) return;
        moved.current = true;
        disarm();
        const zoom = handlers.getZoom();
        e.currentTarget.style.transform = `translate(${dx / zoom}px, ${dy / zoom}px)`;
        e.currentTarget.style.zIndex = "10";
      }}
      onPointerUp={(e) => {
        const from = start.current;
        start.current = null;
        const heldSince = iconDown.current;
        iconDown.current = null;
        disarm();
        if (!from) return;
        if (!moved.current) {
          // Opened while the finger lifts, so the browser accepts it as the user's own action.
          if (heldSince !== null && performance.now() - heldSince >= HOLD_MS) onPicture?.();
          else onRing?.();
          return;
        }
        const zoom = handlers.getZoom();
        const nx = Math.round(x + (e.clientX - from.x) / zoom);
        const ny = Math.round(y + (e.clientY - from.y) / zoom);
        if (nx === x && ny === y) settle();
        else onMove(nx, ny);
      }}
      onPointerCancel={() => {
        start.current = null;
        iconDown.current = null;
        disarm();
        settle();
      }}
    >
      <div
        className="flex flex-col items-center justify-end pb-1.5 text-center"
        style={{ height: CLUSTER_LABEL }}
      >
        {span && (
          <p className="max-w-full truncate font-mono text-xs leading-4 whitespace-nowrap text-muted-foreground">
            {span}
          </p>
        )}
        <h2 className="max-w-full truncate font-mono text-[13px] leading-5 uppercase tracking-wide whitespace-nowrap text-muted-foreground">
          {label}
        </h2>
      </div>
      <div data-drop={dropKey} className="relative" style={{ width: size, height: size }}>
        <div
          className={cn(
            "absolute inset-0 rounded-full transition-shadow",
            tone,
            active && "ring-2 ring-ring",
          )}
        />
        {ring > 0 && (
          <div
            aria-hidden="true"
            data-ring={ring}
            className={cn("pointer-events-none absolute rounded-full", WORLD_RING[ring])}
            style={{ inset: -7 }}
          />
        )}
        {icon && (
          <div
            data-goal-icon=""
            title={onPicture ? "Hold to use your own picture" : undefined}
            onContextMenu={(e) => {
              if (!onPicture) return;
              e.preventDefault();
              onPicture();
            }}
            className={cn(
              "absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full transition-shadow",
              armed && "ring-2 ring-ring ring-offset-2 ring-offset-background",
            )}
          >
            <GoalIcon icon={icon} imageUrl={imageUrl} className="size-14 text-4xl" />
          </div>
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
              from={dropKey}
              blobRef={register(p.id)}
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
  /** The circle this blob sits in. */
  from: string;
  blobRef: (el: HTMLElement) => () => void;
}

function Blob({
  person,
  index,
  x,
  y,
  color,
  from,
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
        const forget = el ? blobRef(el) : undefined;
        return () => {
          wrap.current = null;
          forget?.();
        };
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
          title={name}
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
            onDrop(person, e.clientX, e.clientY, el, from);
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
        {person.ring > 0 && (
          <span
            aria-hidden="true"
            data-ring={person.ring}
            style={{ width: d + 10, height: d + 10 }}
            className={cn(
              "pointer-events-none absolute top-0 left-0 -translate-x-1/2 -translate-y-1/2 rounded-full",
              WORLD_RING[person.ring],
            )}
          />
        )}
        <span
          aria-hidden="true"
          style={{ top: d / 2 + (person.ring > 0 ? 7 : 1) }}
          className="pointer-events-none absolute left-0 max-w-24 -translate-x-1/2 truncate text-xs leading-tight whitespace-nowrap text-foreground/80"
        >
          {short}
        </span>
      </div>
    </div>
  );
}
