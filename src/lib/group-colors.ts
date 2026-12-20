// Literal class names so Tailwind sees them; index = a group's colour (0-5).
export const NOTE_BG = [
  "bg-note-0",
  "bg-note-1",
  "bg-note-2",
  "bg-note-3",
  "bg-note-4",
  "bg-note-5",
] as const;

export const NOTE_BG_SOFT = [
  "bg-note-0/40",
  "bg-note-1/40",
  "bg-note-2/40",
  "bg-note-3/40",
  "bg-note-4/40",
  "bg-note-5/40",
] as const;

export const BLOB_BG = [
  "bg-blob-0",
  "bg-blob-1",
  "bg-blob-2",
  "bg-blob-3",
  "bg-blob-4",
  "bg-blob-5",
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
