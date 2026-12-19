import {
  clampEnergy,
  isKind,
  normalizeTags,
  type Interaction,
  type InteractionInput,
} from "@/lib/core/types";
import { fail, type Db } from "./client";

const COLS =
  "id,person_id,occurred_on,kind,raw_notes,energy_delta,self_betrayal_flag,next_action,friction_tags,created_at";

interface InteractionRow {
  id: string;
  person_id: string;
  occurred_on: string;
  kind: string;
  raw_notes: string;
  energy_delta: number;
  self_betrayal_flag: boolean;
  next_action: string;
  friction_tags: string[];
  created_at: string;
}

const toInteraction = (r: InteractionRow): Interaction => ({
  ...r,
  kind: isKind(r.kind) ? r.kind : "other",
});

function cleanInput(input: InteractionInput) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.occurred_on)) throw new Error("Pick a date for the entry.");
  return {
    person_id: input.person_id,
    occurred_on: input.occurred_on,
    kind: input.kind,
    raw_notes: input.raw_notes.trim().slice(0, 20000),
    energy_delta: clampEnergy(input.energy_delta),
    self_betrayal_flag: input.self_betrayal_flag,
    next_action: input.next_action.trim().slice(0, 2000),
    friction_tags: normalizeTags(input.friction_tags),
  };
}

export const LOG_PAGE_SIZE = 200;

export async function listInteractionsForPerson(
  db: Db,
  personId: string,
  limit = LOG_PAGE_SIZE,
): Promise<{ rows: Interaction[]; total: number }> {
  const { data, error, count } = await db
    .from("interactions")
    .select(COLS, { count: "exact" })
    .eq("person_id", personId)
    .order("occurred_on", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id")
    .limit(limit);
  if (error) fail("Could not load the log", error);
  return { rows: (data ?? []).map(toInteraction), total: count ?? 0 };
}

export interface RecentInteraction extends Interaction {
  person_name: string;
}

export async function listRecentInteractions(db: Db, limit = 8): Promise<RecentInteraction[]> {
  const { data, error } = await db
    .from("interactions")
    .select(`${COLS},people(name)`)
    .order("created_at", { ascending: false })
    .order("id")
    .limit(limit);
  if (error) fail("Could not load recent entries", error);
  return (data ?? []).map((r) => ({ ...toInteraction(r), person_name: r.people?.name ?? "" }));
}

/** The log is append-only: entries can be added, never edited or removed. */
export async function appendInteraction(db: Db, input: InteractionInput): Promise<Interaction> {
  const { data, error } = await db
    .from("interactions")
    .insert(cleanInput(input))
    .select(COLS)
    .single();
  if (error || !data) fail("Could not save the entry", error);
  return toInteraction(data);
}

export async function appendInteractions(
  db: Db,
  inputs: readonly InteractionInput[],
): Promise<number> {
  let saved = 0;
  for (let i = 0; i < inputs.length; i += 200) {
    const chunk = inputs.slice(i, i + 200).map(cleanInput);
    const { error } = await db.from("interactions").insert(chunk);
    if (error) fail("Could not save entries", error);
    saved += chunk.length;
  }
  return saved;
}

/** Every entry, oldest first, read page by page. */
export async function listAllInteractions(db: Db): Promise<Interaction[]> {
  const out: Interaction[] = [];
  const size = 500;
  for (;;) {
    const { data, error } = await db
      .from("interactions")
      .select(COLS)
      .order("occurred_on")
      .order("created_at")
      .order("id")
      .range(out.length, out.length + size - 1);
    if (error) fail("Could not load the log", error);
    const rows = data ?? [];
    out.push(...rows.map(toInteraction));
    if (rows.length === 0 || rows.length < size) return out;
  }
}

/** Appends a debrief; when the friction could not be resolved, the person joins the incompatible pile. */
export async function logDebrief(
  db: Db,
  input: InteractionInput,
  incompatible: boolean,
): Promise<Interaction> {
  const row = await appendInteraction(db, input);
  if (incompatible) {
    const { error } = await db
      .from("people")
      .update({ status: "fired_blocked" })
      .eq("id", input.person_id);
    if (error) fail("Saved the entry, but could not move them to the incompatible pile", error);
  }
  return row;
}
