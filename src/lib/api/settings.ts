import { DEFAULT_SETTINGS, WORLD_RINGS, type Settings } from "@/lib/core/world";
import { fail, type Db } from "./client";

export async function getSettings(db: Db): Promise<Settings> {
  const { data, error } = await db
    .from("user_settings")
    .select("orbit_name,orbit_ring,note_order")
    .maybeSingle();
  if (error) fail("Could not load your settings", error);
  return data ?? DEFAULT_SETTINGS;
}

/** Saves only what is given; the first save creates the owner's settings. */
export async function saveSettings(db: Db, patch: Partial<Settings>): Promise<void> {
  const row: Partial<Settings> = {};
  if (patch.orbit_name !== undefined) {
    const name = patch.orbit_name.replace(/\s+/g, " ").trim().slice(0, 80);
    if (!name) throw new Error("That needs a name.");
    row.orbit_name = name;
  }
  if (patch.orbit_ring !== undefined)
    row.orbit_ring = Math.max(0, Math.min(WORLD_RINGS - 1, Math.round(patch.orbit_ring) || 0));
  if (patch.note_order !== undefined) row.note_order = patch.note_order.slice(0, 600);
  const { error } = await db
    .from("user_settings")
    .upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) fail("Could not save that", error);
}
