// Literal class names so Tailwind sees them; index = a group's colour (0-17).
export const NOTE_BG = [
  "bg-note-0",
  "bg-note-1",
  "bg-note-2",
  "bg-note-3",
  "bg-note-4",
  "bg-note-5",
  "bg-note-6",
  "bg-note-7",
  "bg-note-8",
  "bg-note-9",
  "bg-note-10",
  "bg-note-11",
  "bg-note-12",
  "bg-note-13",
  "bg-note-14",
  "bg-note-15",
  "bg-note-16",
  "bg-note-17",
] as const;

export const NOTE_BG_SOFT = [
  "bg-note-0/40",
  "bg-note-1/40",
  "bg-note-2/40",
  "bg-note-3/40",
  "bg-note-4/40",
  "bg-note-5/40",
  "bg-note-6/40",
  "bg-note-7/40",
  "bg-note-8/40",
  "bg-note-9/40",
  "bg-note-10/40",
  "bg-note-11/40",
  "bg-note-12/40",
  "bg-note-13/40",
  "bg-note-14/40",
  "bg-note-15/40",
  "bg-note-16/40",
  "bg-note-17/40",
] as const;

export const BLOB_BG = [
  "bg-blob-0",
  "bg-blob-1",
  "bg-blob-2",
  "bg-blob-3",
  "bg-blob-4",
  "bg-blob-5",
  "bg-blob-6",
  "bg-blob-7",
  "bg-blob-8",
  "bg-blob-9",
  "bg-blob-10",
  "bg-blob-11",
  "bg-blob-12",
  "bg-blob-13",
  "bg-blob-14",
  "bg-blob-15",
  "bg-blob-16",
  "bg-blob-17",
] as const;

export const TERRAIN_STROKE = [
  "stroke-terrain-0",
  "stroke-terrain-1",
  "stroke-terrain-2",
  "stroke-terrain-3",
  "stroke-terrain-4",
  "stroke-terrain-5",
] as const;

export const TERRAIN_BG = [
  "bg-terrain-0",
  "bg-terrain-1",
  "bg-terrain-2",
  "bg-terrain-3",
  "bg-terrain-4",
  "bg-terrain-5",
] as const;

export function pick<T>(list: readonly T[], index: number | null | undefined, fallback: T): T {
  if (index === null || index === undefined) return fallback;
  return list[index] ?? fallback;
}

/** The pastel row is light, so a note in one of those colours needs dark writing. */
export function noteInk(color: number | null | undefined): string {
  return color !== null && color !== undefined && color >= 6 && color <= 11 ? "note-light" : "";
}

/** Decorative rings; index = the ring a circle or a person wears (0 is none). */
export const WORLD_RING = [
  "",
  "world-ring-1",
  "world-ring-2",
  "world-ring-3",
  "world-ring-4",
  "world-ring-5",
] as const;
