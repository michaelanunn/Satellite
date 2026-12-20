// Groups ("ecosystems"), goals, connections and the blob rules of the World page. No DOM or React here.

export const BLOB_MIN = 1;
export const BLOB_MAX = 10;
/** Everyone starts neutral. */
export const BLOB_START = 5;
export const GROUP_COLORS = 6;
/** What people outside every group are called. */
export const ORBIT_NAME = "Orbit of support";

export interface Group {
  id: string;
  name: string;
  color: number;
}

export interface Connection {
  id: string;
  a: string;
  b: string;
}

export interface Goal {
  id: string;
  title: string;
  icon: string;
  notes: string;
  /** Timeline as "YYYY-MM" months; either end may be open. */
  start_month: string | null;
  end_month: string | null;
  person_ids: string[];
}

export interface GoalInput {
  title: string;
  icon: string;
  notes: string;
  start_month: string | null;
  end_month: string | null;
  person_ids: string[];
}

/** A new goal's icon until another emoji is picked. */
export const GOAL_ICON_DEFAULT = "✨";
export const GOAL_NOTES_MAX = 20000;

export function clampBlobSize(n: number): number {
  if (!Number.isFinite(n)) return BLOB_START;
  return Math.max(BLOB_MIN, Math.min(BLOB_MAX, Math.round(n)));
}

/** One tap grows a blob by one; a tap at the largest size shrinks it back to the smallest. */
export function nextBlobSize(size: number): number {
  const s = clampBlobSize(size);
  return s >= BLOB_MAX ? BLOB_MIN : s + 1;
}

export function blobDiameter(size: number): number {
  return 14 + clampBlobSize(size) * 4;
}

export interface Point {
  x: number;
  y: number;
}

const SPACING = 46;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

/** Sunflower packing: `count` spots around a centre, with the box that holds them. */
export function clusterLayout(
  count: number,
  reserveCentre = false,
): { size: number; points: Point[] } {
  const offset = reserveCentre ? 1.6 : 0;
  const radius = SPACING * Math.sqrt(Math.max(1, count) + offset) + 44;
  const size = Math.round(radius * 2);
  const points: Point[] = [];
  for (let i = 0; i < count; i++) {
    const r = count === 1 && !reserveCentre ? 0 : SPACING * Math.sqrt(i + 0.5 + offset);
    const a = i * GOLDEN;
    points.push({ x: size / 2 + r * Math.cos(a), y: size / 2 + r * Math.sin(a) });
  }
  return { size, points };
}

/** Friction in a debrief has two exits: resolve the problem, or the incompatible pile. */
export type FrictionOutcome = "none" | "resolve" | "incompatible";

export function frictionProblem(outcome: FrictionOutcome, nextAction: string): string | null {
  if (outcome === "resolve" && !nextAction.trim())
    return "Write the action that resolves the friction, or move them to the incompatible pile.";
  return null;
}

/** Split "Carl Perry, Ana" into clean, unique names. */
export function splitNames(raw: string): string[] {
  const out: string[] = [];
  for (const part of raw.split(/[,\n]/)) {
    const name = part.replace(/\s+/g, " ").trim().slice(0, 200);
    if (name && !out.some((n) => n.toLowerCase() === name.toLowerCase())) out.push(name);
  }
  return out;
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;
const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isMonth(v: unknown): v is string {
  return typeof v === "string" && MONTH_RE.test(v);
}

/** "2026-12" reads as '26 December. */
export function formatMonth(month: string): string {
  const m = MONTH_RE.exec(month);
  if (!m) return month;
  return `'${(m[1] ?? "").slice(2)} ${MONTH_NAMES[Number(m[2]) - 1] ?? ""}`;
}

/** A goal's timeline, e.g. '26 December – '27 May. Empty when no month is set. */
export function formatGoalSpan(start: string | null, end: string | null): string {
  if (start && end)
    return start === end ? formatMonth(start) : `${formatMonth(start)} – ${formatMonth(end)}`;
  if (start) return `from ${formatMonth(start)}`;
  if (end) return `until ${formatMonth(end)}`;
  return "";
}

export function goalSpanProblem(start: string | null, end: string | null): string | null {
  if (start && end && end < start) return "The timeline can't end before it starts.";
  return null;
}

/** Every month of the years around `year`, oldest first, for a month picker. */
export function monthOptions(year: number, back = 3, ahead = 10): string[] {
  const out: string[] = [];
  for (let y = year - back; y <= year + ahead; y++)
    for (let m = 1; m <= 12; m++) out.push(`${y}-${String(m).padStart(2, "0")}`);
  return out;
}

/** Months offered for a goal's timeline: from `back` months before the given month, onwards. */
export function timelineMonths(year: number, month: number, back = 6, count = 126): string[] {
  const out: string[] = [];
  const first = year * 12 + (month - 1) - back;
  for (let i = 0; i < count; i++) {
    const n = first + i;
    out.push(`${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`);
  }
  return out;
}

// Terrain: brush strokes painted under the World's clusters, in world coordinates.
export const TERRAIN_COLORS = 6;
export const TERRAIN_WIDTHS = [24, 56, 110] as const;
export const TERRAIN_MAX_POINTS = 2500;

export interface TerrainStroke {
  id: string;
  color: number;
  width: number;
  /** "x,y x,y …" in whole world units. */
  points: string;
}

/** Packs a stroke's points for storage, thinning very long strokes evenly. */
export function encodeStroke(points: readonly Point[]): string {
  const step = Math.max(1, Math.ceil(points.length / TERRAIN_MAX_POINTS));
  const out: string[] = [];
  points.forEach((p, i) => {
    if (i % step === 0 || i === points.length - 1)
      out.push(`${Math.round(p.x)},${Math.round(p.y)}`);
  });
  return out.join(" ");
}

/** SVG path for a stored stroke; a single point becomes a dot. */
export function strokePath(points: string): string {
  const parts = points.split(" ");
  const first = parts[0] ?? "0,0";
  return parts.length === 1 ? `M${first} L${first}` : `M${parts.join(" L")}`;
}

export const WORLD_ZOOM_MIN = 0.25;
export const WORLD_ZOOM_MAX = 2.5;

export interface WorldView {
  zoom: number;
  x: number;
  y: number;
}

/** Zooms to `zoom` while the point (px, py) of the viewport stays where it is. */
export function zoomAround(view: WorldView, px: number, py: number, zoom: number): WorldView {
  const next = Math.max(WORLD_ZOOM_MIN, Math.min(WORLD_ZOOM_MAX, zoom));
  const k = next / view.zoom;
  return { zoom: next, x: px - (px - view.x) * k, y: py - (py - view.y) * k };
}

/** The World is laid out at this width before anything is dragged. */
export const WORLD_WIDTH = 1600;
/** Room above each circle for its name (and a project's timeline). */
export const CLUSTER_LABEL = 40;

export interface Spot {
  key: string;
  x: number;
  y: number;
}

/** Everyone who is on at least one project; in the World they sit there, not in their circle. */
export function peopleOnProjects(goals: readonly Goal[]): Set<string> {
  return new Set(goals.flatMap((g) => g.person_ids));
}

/**
 * Where each circle sits (top-left of its box). A circle the user dragged stays where it was
 * left; the others are laid out in rows.
 */
export function placeClusters(
  items: readonly { key: string; size: number }[],
  saved: ReadonlyMap<string, Point>,
  width = WORLD_WIDTH,
  gap = 48,
): Map<string, Point> {
  const out = new Map<string, Point>();
  let x = gap;
  let y = gap;
  let rowHeight = 0;
  for (const item of items) {
    const kept = saved.get(item.key);
    if (kept) {
      out.set(item.key, kept);
      continue;
    }
    if (x > gap && x + item.size > width - gap) {
      x = gap;
      y += rowHeight + CLUSTER_LABEL + gap;
      rowHeight = 0;
    }
    out.set(item.key, { x, y });
    x += item.size + gap;
    rowHeight = Math.max(rowHeight, item.size);
  }
  return out;
}
