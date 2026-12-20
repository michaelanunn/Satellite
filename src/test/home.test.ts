import { describe, expect, it } from "vitest";
import {
  msUntilTomorrow,
  openLoops,
  positionAfterDrop,
  setHidden,
  type Thought,
} from "@/lib/core/home";

const thought = (id: string, person_id: string, created_at: string): Thought => ({
  id,
  person_id,
  created_at,
  body: "Something to say next time",
});

describe("unfinished conversations", () => {
  it("lists each person only once, with all of their waiting thoughts", () => {
    const people = [{ id: "ana" }, { id: "carl" }];
    const loops = openLoops(
      [
        thought("new", "ana", "2026-12-20"),
        thought("old", "carl", "2026-12-18"),
        thought("next", "carl", "2026-12-19"),
      ],
      people,
    );
    expect(loops.map((l) => l.person.id)).toEqual(["carl", "ana"]);
    expect(loops[0]?.thoughts.map((t) => t.id)).toEqual(["old", "next"]);
  });
  it("removes a person's notification when their last thought is deleted", () => {
    const people = [{ id: "ana" }];
    const waiting = [thought("say", "ana", "2026-12-20")];
    expect(openLoops(waiting, people)).toHaveLength(1);
    expect(
      openLoops(
        waiting.filter((t) => t.id !== "say"),
        people,
      ),
    ).toEqual([]);
  });
  it("does not show a deleted person", () => {
    expect(openLoops([thought("say", "gone", "2026-12-20")], [{ id: "ana" }])).toEqual([]);
  });
});

describe("card visibility", () => {
  it("hides only the chosen card, then shows it again when checked", () => {
    const keys = ["a", "b", "c"];
    const hidden = setHidden([], "b", true, keys);
    expect(keys.filter((k) => !hidden.includes(k))).toEqual(["a", "c"]);
    expect(setHidden(hidden, "b", false, keys)).toEqual([]);
  });
  it("drops missing keys without hiding another card", () => {
    expect(setHidden(["gone", "a"], "b", true, ["a", "b"])).toEqual(["a", "b"]);
    expect(setHidden([], "gone", true, ["a"])).toEqual([]);
  });
});

describe("goal thought wall", () => {
  const notes = [
    { id: "a", position: 0 },
    { id: "b", position: 1 },
    { id: "c", position: 2 },
  ];
  it("puts the dragged sticky note in the position it was dropped on", () => {
    const position = positionAfterDrop(notes, "a", "c");
    expect(position).toBe(3);
    const moved = notes
      .map((n) => (n.id === "a" ? { ...n, position: position! } : n))
      .sort((a, b) => a.position - b.position);
    expect(moved.map((n) => n.id)).toEqual(["b", "c", "a"]);
    expect(positionAfterDrop(notes, "c", "a")).toBe(-1);
  });
  it("does nothing when dropped on itself or on a missing note", () => {
    expect(positionAfterDrop(notes, "a", "a")).toBeNull();
    expect(positionAfterDrop(notes, "a", "gone")).toBeNull();
  });
});

describe("the local day", () => {
  it("turns over at the next local midnight, not 24 hours after opening", () => {
    const now = new Date(2026, 11, 20, 23, 59, 50);
    expect(msUntilTomorrow(now)).toBe(10_000);
    expect(msUntilTomorrow(new Date(2026, 11, 20, 12, 0, 0))).toBe(12 * 60 * 60 * 1000);
  });
});
