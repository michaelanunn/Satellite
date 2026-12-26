import { describe, expect, it } from "vitest";
import {
  formatProjectDate,
  isProjectDate,
  projectDateBound,
  projectSpanProblem,
} from "@/lib/core/project-dates";

describe("project dates", () => {
  it("accepts month and day values", () => {
    expect(isProjectDate("2026-12")).toBe(true);
    expect(isProjectDate("2026-12-25")).toBe(true);
    expect(isProjectDate("2026-02-31")).toBe(false);
  });

  it("reads a day like the rest of Satellite", () => {
    expect(formatProjectDate("2026-12-25")).toBe("'26 December 25");
    expect(formatProjectDate("2026-12")).toBe("'26 December");
  });

  it("lets a month start sit before a later day in that month", () => {
    expect(projectDateBound("2026-12", "start")).toBe("2026-12-01");
    expect(projectDateBound("2026-12", "end")).toBe("2026-12-31");
    expect(projectSpanProblem("2026-12", "2026-12-25")).toBeNull();
    expect(projectSpanProblem("2027-01-01", "2026-12")).not.toBeNull();
  });
});
