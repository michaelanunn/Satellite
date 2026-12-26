import { GOAL_THOUGHT_MAX, type GoalThought } from "@/lib/core/home";
import { GROUP_COLORS } from "@/lib/core/world";
import { fail, type Db } from "./client";

const COLS = "id,body,color,position";

/** The sticky notes under the goals, in the order they were arranged. */
export async function listGoalThoughts(db: Db): Promise<GoalThought[]> {
  const { data, error } = await db
    .from("goal_thoughts")
    .select(COLS)
    .order("position")
    .order("id")
    .limit(500);
  if (error) fail("Could not load the sticky notes", error);
  return data ?? [];
}

export async function createGoalThought(
  db: Db,
  color: number,
  position: number,
): Promise<GoalThought> {
  const { data, error } = await db
    .from("goal_thoughts")
    .insert({
      color: ((Math.round(color) % GROUP_COLORS) + GROUP_COLORS) % GROUP_COLORS,
      position: Number.isFinite(position) ? position : 0,
    })
    .select(COLS)
    .single();
  if (error || !data) fail("Could not add the sticky note", error);
  return data;
}

export async function setGoalThoughtBody(db: Db, id: string, body: string): Promise<void> {
  const { error } = await db
    .from("goal_thoughts")
    .update({ body: body.slice(0, GOAL_THOUGHT_MAX) })
    .eq("id", id);
  if (error) fail("Could not save the sticky note", error);
}

export async function setGoalThoughtColor(db: Db, id: string, color: number): Promise<void> {
  const clean = ((Math.round(color) % GROUP_COLORS) + GROUP_COLORS) % GROUP_COLORS;
  const { error } = await db.from("goal_thoughts").update({ color: clean }).eq("id", id);
  if (error) fail("Could not change the sticky note colour", error);
}

export async function moveGoalThought(db: Db, id: string, position: number): Promise<void> {
  if (!Number.isFinite(position)) throw new Error("That place is not valid.");
  const { error } = await db.from("goal_thoughts").update({ position }).eq("id", id);
  if (error) fail("Could not move the sticky note", error);
}

export async function deleteGoalThought(db: Db, id: string): Promise<void> {
  const { error } = await db.from("goal_thoughts").delete().eq("id", id);
  if (error) fail("Could not remove the sticky note", error);
}
