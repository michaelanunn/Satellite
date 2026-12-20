import type { Spot } from "@/lib/core/world";
import { fail, type Db } from "./client";

/** Where the user left each circle on the World page. */
export async function listSpots(db: Db): Promise<Spot[]> {
  const { data, error } = await db.from("world_spots").select("key,x,y").order("key").limit(1000);
  if (error) fail("Could not load the World layout", error);
  return data ?? [];
}

export async function setSpot(db: Db, spot: Spot): Promise<void> {
  const { error } = await db.from("world_spots").upsert(
    {
      key: spot.key.slice(0, 60),
      x: Math.round(spot.x),
      y: Math.round(spot.y),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "user_id,key" },
  );
  if (error) fail("Could not save where the circle sits", error);
}
