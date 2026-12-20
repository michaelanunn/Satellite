import { TERRAIN_COLORS, type TerrainStroke } from "@/lib/core/world";
import { fail, type Db } from "./client";

const COLS = "id,color,width,points";

/** Every brush stroke, oldest first, read page by page. */
export async function listTerrain(db: Db): Promise<TerrainStroke[]> {
  const out: TerrainStroke[] = [];
  const size = 500;
  for (;;) {
    const { data, error } = await db
      .from("terrain_strokes")
      .select(COLS)
      .order("created_at")
      .order("id")
      .range(out.length, out.length + size - 1);
    if (error) fail("Could not load the terrain", error);
    const rows = data ?? [];
    out.push(...rows);
    if (rows.length === 0 || rows.length < size) return out;
  }
}

export async function addStroke(
  db: Db,
  stroke: { color: number; width: number; points: string },
): Promise<TerrainStroke> {
  const { data, error } = await db
    .from("terrain_strokes")
    .insert({
      color: Math.max(0, Math.min(TERRAIN_COLORS - 1, Math.round(stroke.color))),
      width: Math.max(4, Math.min(200, Math.round(stroke.width))),
      points: stroke.points,
    })
    .select(COLS)
    .single();
  if (error || !data) fail("Could not save the brush stroke", error);
  return data;
}

export async function removeStroke(db: Db, id: string): Promise<void> {
  const { error } = await db.from("terrain_strokes").delete().eq("id", id);
  if (error) fail("Could not undo the brush stroke", error);
}

/** Wipes the caller's whole terrain (row-level security keeps it to their own strokes). */
export async function clearTerrain(db: Db): Promise<void> {
  const { error } = await db.from("terrain_strokes").delete().gte("created_at", "1970-01-01");
  if (error) fail("Could not clear the terrain", error);
}
