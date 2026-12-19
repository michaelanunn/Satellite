// Groups ("ecosystems"), goals, connections and the blob rules of the World page. No DOM or React here.

export const BLOB_MIN = 1;
export const BLOB_MAX = 10;
/** Everyone starts neutral. */
export const BLOB_START = 5;
export const GROUP_COLORS = 6;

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
  person_ids: string[];
}

export interface GoalInput {
  title: string;
  icon: string;
  notes: string;
  person_ids: string[];
}

export const GOAL_ICONS = ["✨", "🎵", "🚀", "💰", "📚", "🏠", "❤️", "🌍", "💪", "🎨"] as const;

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

/** Ids of everyone connected to `personId`. */
export function connectedIds(connections: readonly Connection[], personId: string): string[] {
  const out: string[] = [];
  for (const c of connections) {
    if (c.a === personId) out.push(c.b);
    else if (c.b === personId) out.push(c.a);
  }
  return out;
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
