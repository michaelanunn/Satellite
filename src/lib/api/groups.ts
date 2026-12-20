import { GROUP_DESCRIPTION_MAX } from "@/lib/core/home";
import {
  GROUP_COLORS,
  WORLD_RINGS,
  clampBlobSize,
  type Connection,
  type Group,
} from "@/lib/core/world";
import { fail, type Db } from "./client";

export async function listGroups(db: Db): Promise<Group[]> {
  const { data, error } = await db
    .from("groups")
    .select("id,name,color,ring,description")
    .order("created_at")
    .order("id")
    .limit(500);
  if (error) fail("Could not load groups", error);
  return data ?? [];
}

export async function createGroup(db: Db, name: string, color: number): Promise<Group> {
  const clean = name.replace(/\s+/g, " ").trim().slice(0, 80);
  if (!clean) throw new Error("A group needs a name.");
  const { data, error } = await db
    .from("groups")
    .insert({
      name: clean,
      color: ((Math.round(color) % GROUP_COLORS) + GROUP_COLORS) % GROUP_COLORS,
    })
    .select("id,name,color,ring,description")
    .single();
  if (error || !data) fail("Could not create the group", error);
  return data;
}

export async function renameGroup(db: Db, id: string, name: string): Promise<void> {
  const clean = name.replace(/\s+/g, " ").trim().slice(0, 80);
  if (!clean) throw new Error("A group needs a name.");
  const { error } = await db.from("groups").update({ name: clean }).eq("id", id);
  if (error) fail("Could not rename the group", error);
}

export async function setGroupColor(db: Db, id: string, color: number): Promise<void> {
  const clean = ((Math.round(color) % GROUP_COLORS) + GROUP_COLORS) % GROUP_COLORS;
  const { error } = await db.from("groups").update({ color: clean }).eq("id", id);
  if (error) fail("Could not change the colour", error);
}

export async function setGroupDescription(db: Db, id: string, description: string): Promise<void> {
  const { error } = await db
    .from("groups")
    .update({ description: description.slice(0, GROUP_DESCRIPTION_MAX) })
    .eq("id", id);
  if (error) fail("Could not save the description", error);
}

const cleanRing = (ring: number) => Math.max(0, Math.min(WORLD_RINGS - 1, Math.round(ring) || 0));

export async function setGroupRing(db: Db, id: string, ring: number): Promise<void> {
  const { error } = await db
    .from("groups")
    .update({ ring: cleanRing(ring) })
    .eq("id", id);
  if (error) fail("Could not change the ring", error);
}

export async function setPersonRing(db: Db, personId: string, ring: number): Promise<void> {
  const { error } = await db
    .from("people")
    .update({ ring: cleanRing(ring) })
    .eq("id", personId);
  if (error) fail("Could not change the ring", error);
}

/** Deleting a group keeps its people; they go back to the orbit of support. */
export async function deleteGroup(db: Db, id: string): Promise<void> {
  const { error } = await db.from("groups").delete().eq("id", id);
  if (error) fail("Could not delete the group", error);
}

export async function setPersonGroup(
  db: Db,
  personId: string,
  groupId: string | null,
): Promise<void> {
  const { error } = await db.from("people").update({ group_id: groupId }).eq("id", personId);
  if (error) fail("Could not move the person", error);
}

export async function setPersonSize(db: Db, personId: string, size: number): Promise<void> {
  const { error } = await db
    .from("people")
    .update({ size: clampBlobSize(size) })
    .eq("id", personId);
  if (error) fail("Could not save the size", error);
}

export async function listConnections(db: Db): Promise<Connection[]> {
  const out: Connection[] = [];
  const size = 1000;
  for (;;) {
    const { data, error } = await db
      .from("connections")
      .select("id,person_a,person_b")
      .order("id")
      .range(out.length, out.length + size - 1);
    if (error) fail("Could not load connections", error);
    const rows = data ?? [];
    for (const r of rows) out.push({ id: r.id, a: r.person_a, b: r.person_b });
    if (rows.length === 0 || rows.length < size) return out;
  }
}

/** Records that two people know each other. Logging the same pair twice is a no-op. */
export async function addConnection(db: Db, x: string, y: string): Promise<void> {
  if (x === y) throw new Error("Pick someone else.");
  const [person_a, person_b] = x < y ? [x, y] : [y, x];
  const { error } = await db
    .from("connections")
    .upsert({ person_a, person_b }, { onConflict: "person_a,person_b", ignoreDuplicates: true });
  if (error) fail("Could not log the connection", error);
}

export async function removeConnection(db: Db, id: string): Promise<void> {
  const { error } = await db.from("connections").delete().eq("id", id);
  if (error) fail("Could not remove the connection", error);
}
