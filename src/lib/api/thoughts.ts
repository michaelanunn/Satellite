import { THOUGHT_MAX, type Thought } from "@/lib/core/home";
import { fail, type Db } from "./client";

/** Every thought still waiting for its next conversation, oldest first. */
export async function listThoughts(db: Db): Promise<Thought[]> {
  const { data, error } = await db
    .from("person_thoughts")
    .select("id,person_id,body,created_at")
    .order("created_at")
    .order("id")
    .limit(1000);
  if (error) fail("Could not load your thoughts", error);
  return data ?? [];
}

export async function addThought(db: Db, personId: string, body: string): Promise<void> {
  const clean = body.trim().slice(0, THOUGHT_MAX);
  if (!clean) throw new Error("Write the thought first.");
  const { error } = await db.from("person_thoughts").insert({ person_id: personId, body: clean });
  if (error) fail("Could not keep the thought", error);
}

export async function removeThought(db: Db, id: string): Promise<void> {
  const { error } = await db.from("person_thoughts").delete().eq("id", id);
  if (error) fail("Could not remove the thought", error);
}
