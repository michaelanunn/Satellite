import { describe, expect, it } from "vitest";
import {
  addMonths,
  clampYear,
  lifeEndYear,
  monthMoney,
  nextLayer,
  slimeForMonth,
  visibleYears,
  yearTotals,
  type EconomyEntry,
  type EconomySpan,
} from "@/lib/core/economics";

const entries: EconomyEntry[] = [
  {
    id: "1",
    month: "2026-02",
    kind: "income",
    amount: 1200,
    source: "Studio",
    goal_id: null,
    note: "",
    created_at: "",
  },
  {
    id: "2",
    month: "2026-02",
    kind: "expense",
    amount: 200,
    source: "Rent",
    goal_id: null,
    note: "",
    created_at: "",
  },
];

const spans: EconomySpan[] = [
  {
    id: "a",
    goal_id: "g1",
    person_id: null,
    start_month: "2026-04",
    end_month: "2026-11",
    layer: 0,
    color: 0,
  },
  {
    id: "b",
    goal_id: "g2",
    person_id: null,
    start_month: "2026-05",
    end_month: "2026-12",
    layer: 1,
    color: 1,
  },
];

describe("economics", () => {
  it("adds income and expense for a hovered month", () => {
    expect(monthMoney(entries, "2026-02")).toEqual({
      month: "2026-02",
      income: 1200,
      expense: 200,
      net: 1000,
    });
  });

  it("rolls a year of cash flow", () => {
    expect(yearTotals(entries, 2026).net).toBe(1000);
  });

  it("stacks later project slime on overlapping months and leaves December at floor level", () => {
    expect(slimeForMonth(spans, "2026-04").map((span) => span.goal_id)).toEqual(["g1"]);
    expect(slimeForMonth(spans, "2026-05").map((span) => span.goal_id)).toEqual(["g1", "g2"]);
    expect(slimeForMonth(spans, "2026-12").map((span) => span.goal_id)).toEqual(["g2"]);
    expect(nextLayer(spans)).toBe(2);
  });

  it("walks months across a year boundary", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
  });

  it("caps a life at 90 years from the chosen first year", () => {
    expect(lifeEndYear(2000)).toBe(2089);
    expect(clampYear(1990, 2000)).toBe(2000);
    expect(clampYear(2100, 2000)).toBe(2089);
    expect(visibleYears(2000, 2000, 1)).toEqual([2000, 2001]);
  });
});
