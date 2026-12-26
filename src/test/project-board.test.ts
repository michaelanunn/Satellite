import { describe, expect, it } from "vitest";
import { deleteProjectGroup, type ProjectBoard } from "@/lib/project-board";

describe("project groups", () => {
  it("deletes a group and keeps its projects in the first remaining group", () => {
    const board: ProjectBoard = {
      groups: ["Projects", "Launch"],
      rows: {
        a: { status: "todo", hours: null, group: "Launch", editedAt: "2026-12-25T00:00:00.000Z" },
        b: { status: "doing", hours: 2, group: "Projects", editedAt: "2026-12-25T00:00:00.000Z" },
      },
    };
    expect(deleteProjectGroup(board, "Launch")).toEqual({
      groups: ["Projects"],
      rows: {
        a: { status: "todo", hours: null, group: "Projects", editedAt: "2026-12-25T00:00:00.000Z" },
        b: { status: "doing", hours: 2, group: "Projects", editedAt: "2026-12-25T00:00:00.000Z" },
      },
    });
  });

  it("keeps a Projects group when the last group is deleted", () => {
    const board: ProjectBoard = {
      groups: ["Launch"],
      rows: {
        a: { status: "todo", hours: null, group: "Launch", editedAt: "2026-12-25T00:00:00.000Z" },
      },
    };
    expect(deleteProjectGroup(board, "Launch").groups).toEqual(["Projects"]);
    expect(deleteProjectGroup(board, "Launch").rows["a"]?.group).toBe("Projects");
  });
});
