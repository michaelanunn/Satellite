import {
  GOAL_ICON_DEFAULT,
  GOAL_NOTES_MAX,
  goalSpanProblem,
  isMonth,
  type Goal,
  type GoalInput,
} from "@/lib/core/world";
import { fail, type Db } from "./client";

function clean(input: GoalInput) {
  const title = input.title.replace(/\s+/g, " ").trim().slice(0, 200);
  if (!title) throw new Error("A goal needs a title.");
  const start_month = isMonth(input.start_month) ? input.start_month : null;
  const end_month = isMonth(input.end_month) ? input.end_month : null;
  const problem = goalSpanProblem(start_month, end_month);
  if (problem) throw new Error(problem);
  return {
    title,
    start_month,
    end_month,
    icon: input.icon.trim().slice(0, 16) || GOAL_ICON_DEFAULT,
    notes: input.notes.trim().slice(0, GOAL_NOTES_MAX),
  };
}

export async function listGoals(db: Db): Promise<Goal[]> {
  const { data, error } = await db
    .from("goals")
    .select("id,title,icon,notes,start_month,end_month,goal_people(person_id)")
    .order("created_at")
    .order("id")
    .limit(500);
  if (error) fail("Could not load goals", error);
  return (data ?? []).map((g) => ({
    id: g.id,
    title: g.title,
    icon: g.icon,
    notes: g.notes,
    start_month: g.start_month,
    end_month: g.end_month,
    person_ids: g.goal_people.map((p) => p.person_id),
  }));
}

async function setGoalPeople(db: Db, goalId: string, personIds: readonly string[]): Promise<void> {
  const wanted = [...new Set(personIds)];
  const { data, error } = await db.from("goal_people").select("person_id").eq("goal_id", goalId);
  if (error) fail("Could not load the goal's people", error);
  const current = (data ?? []).map((r) => r.person_id);
  const remove = current.filter((id) => !wanted.includes(id));
  const add = wanted.filter((id) => !current.includes(id));
  if (remove.length > 0) {
    const del = await db.from("goal_people").delete().eq("goal_id", goalId).in("person_id", remove);
    if (del.error) fail("Could not update the goal's people", del.error);
  }
  if (add.length > 0) {
    const ins = await db
      .from("goal_people")
      .insert(add.map((person_id) => ({ goal_id: goalId, person_id })));
    if (ins.error) fail("Could not update the goal's people", ins.error);
  }
}

export async function createGoal(db: Db, input: GoalInput): Promise<string> {
  const { data, error } = await db.from("goals").insert(clean(input)).select("id").single();
  if (error || !data) fail("Could not create the goal", error);
  await setGoalPeople(db, data.id, input.person_ids);
  return data.id;
}

export async function updateGoal(db: Db, id: string, input: GoalInput): Promise<void> {
  const { error } = await db.from("goals").update(clean(input)).eq("id", id);
  if (error) fail("Could not save the goal", error);
  await setGoalPeople(db, id, input.person_ids);
}

export async function deleteGoal(db: Db, id: string): Promise<void> {
  const { error } = await db.from("goals").delete().eq("id", id);
  if (error) fail("Could not delete the goal", error);
}

/** Puts one person on a goal. Adding someone who is already there is a no-op. */
export async function addGoalPerson(db: Db, goalId: string, personId: string): Promise<void> {
  const { error } = await db
    .from("goal_people")
    .upsert(
      { goal_id: goalId, person_id: personId },
      { onConflict: "goal_id,person_id", ignoreDuplicates: true },
    );
  if (error) fail("Could not add them to the goal", error);
}

export async function removeGoalPerson(db: Db, goalId: string, personId: string): Promise<void> {
  const { error } = await db
    .from("goal_people")
    .delete()
    .eq("goal_id", goalId)
    .eq("person_id", personId);
  if (error) fail("Could not take them off the goal", error);
}
