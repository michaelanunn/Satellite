import {
  GOAL_ICON_DEFAULT,
  GOAL_NOTES_MAX,
  GOAL_ONE_LINER_MAX,
  WORLD_RINGS,
  goalSpanProblem,
  isMonth,
  type Goal,
  type GoalInput,
} from "@/lib/core/world";
import { fail, type Db } from "./client";

const GOAL_IMAGES = "goal-images";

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
    one_liner: input.one_liner.replace(/\s+/g, " ").trim().slice(0, GOAL_ONE_LINER_MAX),
    notes: input.notes.trim().slice(0, GOAL_NOTES_MAX),
  };
}

export async function listGoals(db: Db): Promise<Goal[]> {
  const { data, error } = await db
    .from("goals")
    .select(
      "id,title,icon,one_liner,notes,start_month,end_month,ring,image_path,created_at,goal_people(person_id)",
    )
    .order("created_at")
    .order("id")
    .limit(500);
  if (error) fail("Could not load goals", error);
  // Pictures are private, so each one is read through a link that only works for a while.
  const paths = (data ?? []).flatMap((g) => (g.image_path ? [g.image_path] : []));
  const urls = new Map<string, string>();
  if (paths.length > 0) {
    const signed = await db.storage.from(GOAL_IMAGES).createSignedUrls(paths, 60 * 60 * 24 * 7);
    for (const s of signed.data ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }
  return (data ?? []).map((g) => ({
    ring: g.ring,
    image_path: g.image_path,
    image_url: (g.image_path && urls.get(g.image_path)) || null,
    id: g.id,
    title: g.title,
    icon: g.icon,
    one_liner: g.one_liner,
    notes: g.notes,
    start_month: g.start_month,
    end_month: g.end_month,
    person_ids: g.goal_people.map((p) => p.person_id),
    created_at: g.created_at,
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
  const { data } = await db.from("goals").select("image_path").eq("id", id).maybeSingle();
  const { error } = await db.from("goals").delete().eq("id", id);
  if (error) fail("Could not delete the goal", error);
  if (data?.image_path) await db.storage.from(GOAL_IMAGES).remove([data.image_path]);
}

export async function setGoalRing(db: Db, id: string, ring: number): Promise<void> {
  const clean = Math.max(0, Math.min(WORLD_RINGS - 1, Math.round(ring) || 0));
  const { error } = await db.from("goals").update({ ring: clean }).eq("id", id);
  if (error) fail("Could not change the ring", error);
}

const IMAGE_EXT: Record<string, string> = {
  "image/webp": "webp",
  "image/png": "png",
  "image/jpeg": "jpg",
};

/** Gives the goal its own picture, or with `null` goes back to the emoji. */
export async function setGoalImage(db: Db, id: string, image: Blob | null): Promise<void> {
  const { data: auth } = await db.auth.getUser();
  if (!auth.user) throw new Error("Sign in again to change the picture.");
  const before = await db.from("goals").select("image_path").eq("id", id).maybeSingle();
  if (before.error || !before.data) fail("Could not find the goal", before.error);
  let image_path: string | null = null;
  if (image) {
    const ext = IMAGE_EXT[image.type];
    if (!ext) throw new Error("That picture type is not supported. Use a PNG, JPEG or WebP.");
    image_path = `${auth.user.id}/${id}-${Date.now()}.${ext}`;
    const up = await db.storage
      .from(GOAL_IMAGES)
      .upload(image_path, image, { contentType: image.type, cacheControl: "31536000" });
    if (up.error) fail("Could not upload the picture", up.error);
  }
  const { error } = await db.from("goals").update({ image_path }).eq("id", id);
  if (error) {
    if (image_path) await db.storage.from(GOAL_IMAGES).remove([image_path]);
    fail("Could not save the picture", error);
  }
  if (before.data.image_path) await db.storage.from(GOAL_IMAGES).remove([before.data.image_path]);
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
