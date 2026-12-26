import {
  cleanAmount,
  cleanSource,
  type EconomyEntry,
  type EconomyEntryInput,
  type EconomyKind,
  type EconomyProfile,
  type EconomySpan,
} from "@/lib/core/economics";
import { EMPTY_PROFILE } from "@/lib/core/economics";
import { isMonth } from "@/lib/core/world";
import { fail, type Db } from "./client";

function missingTable(error: { message?: string; code?: string } | null): boolean {
  const message = error?.message ?? "";
  return (
    error?.code === "42P01" ||
    error?.code === "PGRST205" ||
    /economy_(entries|spans|profile)/i.test(message) ||
    /schema cache/i.test(message)
  );
}

export class EconomicsTablesMissing extends Error {
  constructor() {
    super("Economics tables are not in the database yet.");
    this.name = "EconomicsTablesMissing";
  }
}

function asKind(value: string): EconomyKind {
  return value === "expense" ? "expense" : "income";
}

export async function listEconomyEntries(db: Db): Promise<EconomyEntry[]> {
  const { data, error } = await db
    .from("economy_entries")
    .select("id,month,kind,amount,source,goal_id,note,created_at")
    .order("created_at", { ascending: false })
    .limit(2000);
  if (error) {
    if (missingTable(error)) throw new EconomicsTablesMissing();
    fail("Could not load money entries", error);
  }
  return (data ?? []).map((row) => ({
    id: row.id,
    month: row.month,
    kind: asKind(row.kind),
    amount: Number(row.amount),
    source: row.source,
    goal_id: row.goal_id,
    note: row.note,
    created_at: row.created_at,
  }));
}

export async function addEconomyEntry(db: Db, input: EconomyEntryInput): Promise<EconomyEntry> {
  if (!isMonth(input.month)) throw new Error("Pick a month for that entry.");
  const amount = cleanAmount(input.amount);
  if (amount <= 0) throw new Error("Enter an amount greater than zero.");
  const { data, error } = await db
    .from("economy_entries")
    .insert({
      month: input.month,
      kind: input.kind,
      amount,
      source: cleanSource(input.source),
      goal_id: input.goal_id,
      note: input.note.trim().slice(0, 400),
    })
    .select("id,month,kind,amount,source,goal_id,note,created_at")
    .single();
  if (error || !data) {
    if (missingTable(error)) throw new EconomicsTablesMissing();
    fail("Could not save that money entry", error);
  }
  return {
    id: data.id,
    month: data.month,
    kind: asKind(data.kind),
    amount: Number(data.amount),
    source: data.source,
    goal_id: data.goal_id,
    note: data.note,
    created_at: data.created_at,
  };
}

export async function removeEconomyEntry(db: Db, id: string): Promise<void> {
  const { error } = await db.from("economy_entries").delete().eq("id", id);
  if (error) {
    if (missingTable(error)) throw new EconomicsTablesMissing();
    fail("Could not delete that money entry", error);
  }
}

export async function listEconomySpans(db: Db): Promise<EconomySpan[]> {
  const { data, error } = await db
    .from("economy_spans")
    .select("id,goal_id,person_id,start_month,end_month,layer,color")
    .order("layer")
    .limit(500);
  if (error) {
    if (missingTable(error)) throw new EconomicsTablesMissing();
    fail("Could not load project spans", error);
  }
  return (data ?? []).map((row) => ({
    id: row.id,
    goal_id: row.goal_id,
    person_id: row.person_id ?? null,
    start_month: row.start_month,
    end_month: row.end_month,
    layer: row.layer,
    color: row.color,
  }));
}

export async function saveEconomySpan(
  db: Db,
  span: Omit<EconomySpan, "id"> & { id?: string },
): Promise<EconomySpan> {
  if (!isMonth(span.start_month) || !isMonth(span.end_month) || span.end_month < span.start_month) {
    throw new Error("A project span needs a start month and an end month.");
  }
  const row = {
    goal_id: span.goal_id,
    person_id: span.person_id,
    start_month: span.start_month,
    end_month: span.end_month,
    layer: span.layer,
    color: Math.max(0, Math.min(17, Math.round(span.color))),
  };
  let existingQuery = db.from("economy_spans").select("id");
  existingQuery = span.person_id
    ? existingQuery.eq("person_id", span.person_id)
    : existingQuery.eq("goal_id", span.goal_id ?? "");
  const existing = await existingQuery.maybeSingle();
  if (existing.error) {
    if (missingTable(existing.error)) throw new EconomicsTablesMissing();
    fail("Could not save that project span", existing.error);
  }
  const written = existing.data
    ? await db
        .from("economy_spans")
        .update(row)
        .eq("id", existing.data.id)
        .select("id,goal_id,person_id,start_month,end_month,layer,color")
        .single()
    : await db
        .from("economy_spans")
        .insert(row)
        .select("id,goal_id,person_id,start_month,end_month,layer,color")
        .single();
  if (written.error || !written.data) {
    if (missingTable(written.error)) throw new EconomicsTablesMissing();
    fail("Could not save that project span", written.error);
  }
  return {
    id: written.data.id,
    goal_id: written.data.goal_id,
    person_id: written.data.person_id ?? null,
    start_month: written.data.start_month,
    end_month: written.data.end_month,
    layer: written.data.layer,
    color: written.data.color,
  };
}

export async function removeEconomySpan(db: Db, key: string): Promise<void> {
  const person = key.startsWith("person:");
  const id = key.includes(":") ? key.slice(key.indexOf(":") + 1) : key;
  const query = db.from("economy_spans").delete();
  const { error } = person ? await query.eq("person_id", id) : await query.eq("goal_id", id);
  if (error) {
    if (missingTable(error)) throw new EconomicsTablesMissing();
    fail("Could not remove that project span", error);
  }
}

export async function getEconomyProfile(db: Db): Promise<EconomyProfile> {
  const { data, error } = await db
    .from("economy_profile")
    .select("first_year,age,starting_cash,past_notes,setup_done")
    .maybeSingle();
  if (error) {
    if (missingTable(error)) throw new EconomicsTablesMissing();
    fail("Could not load economics setup", error);
  }
  if (!data) return { ...EMPTY_PROFILE };
  return {
    first_year: data.first_year,
    age: data.age,
    starting_cash: Number(data.starting_cash),
    past_notes: data.past_notes,
    setup_done: data.setup_done,
  };
}

export async function saveEconomyProfile(db: Db, profile: EconomyProfile): Promise<EconomyProfile> {
  const row = {
    first_year: profile.first_year,
    age: Math.max(0, Math.min(120, Math.round(profile.age))),
    starting_cash: cleanAmount(profile.starting_cash),
    past_notes: profile.past_notes.trim().slice(0, 4000),
    setup_done: profile.setup_done,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await db
    .from("economy_profile")
    .upsert(row, { onConflict: "user_id" })
    .select("first_year,age,starting_cash,past_notes,setup_done")
    .single();
  if (error || !data) {
    if (missingTable(error)) throw new EconomicsTablesMissing();
    fail("Could not save economics setup", error);
  }
  return {
    first_year: data.first_year,
    age: data.age,
    starting_cash: Number(data.starting_cash),
    past_notes: data.past_notes,
    setup_done: data.setup_done,
  };
}
