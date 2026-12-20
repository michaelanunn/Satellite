import type { Json } from "@/integrations/supabase/types";
import { GROUP_DESCRIPTION_MAX, NOTES_DOC_MAX } from "@/lib/core/home";
import { DEFAULT_SETTINGS, WORLD_RINGS, type Settings } from "@/lib/core/world";
import { fail, type Db } from "./client";

export async function getSettings(db: Db): Promise<Settings> {
  const { data, error } = await db
    .from("user_settings")
    .select("orbit_name,orbit_ring,note_order,orbit_description,hidden_notes,hidden_goals")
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
  if (patch.orbit_description !== undefined)
    row.orbit_description = patch.orbit_description.slice(0, GROUP_DESCRIPTION_MAX);
  if (patch.hidden_notes !== undefined) row.hidden_notes = patch.hidden_notes.slice(0, 600);
  if (patch.hidden_goals !== undefined) row.hidden_goals = patch.hidden_goals.slice(0, 600);
  const { error } = await db
    .from("user_settings")
    .upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) fail("Could not save that", error);
}

/** The single notes page, as the editor's document; null until something is written. */
export async function getNotesDoc(db: Db): Promise<unknown> {
  const { data, error } = await db.from("user_settings").select("notes_doc").maybeSingle();
  if (error) fail("Could not load your notes", error);
  return data?.notes_doc ?? null;
}

export async function saveNotesDoc(db: Db, doc: unknown): Promise<void> {
  if (JSON.stringify(doc ?? null).length > NOTES_DOC_MAX)
    throw new Error("The notes page is full. Remove something to keep writing.");
  const { error } = await db
    .from("user_settings")
    .upsert(
      { notes_doc: (doc ?? null) as Json, updated_at: new Date().toISOString() },
      { onConflict: "user_id" },
    );
  if (error) fail("Could not save your notes", error);
}
