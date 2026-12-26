import { describe, expect, it } from "vitest";
import { auditScore, auditVerdict, laneRollup, type AuditRow } from "@/lib/core/audit";
import { cardsToMarkdown, parseCardsMarkdown, type CardExport } from "@/lib/core/markdown";
import { buildWarnings } from "@/lib/core/patterns";
import { aliasFor, maskText } from "@/lib/core/redact";
import { clampEnergy, normalizeTags } from "@/lib/core/types";
import { shiftDay, shiftWeek, weekDates } from "@/lib/core/quantified-self";

describe("pattern warnings", () => {
  const base = {
    status: "active" as const,
    fired_count: 0,
    rehire_count: 0,
    friction: [],
    self_betrayal_count: 0,
  };

  it("stays quiet for a card with no history", () => {
    expect(buildWarnings(base)).toEqual([]);
  });

  it("warns about prior firings and re-entries", () => {
    const codes = buildWarnings({ ...base, fired_count: 2, rehire_count: 2 }).map((w) => w.code);
    expect(codes).toEqual(["prior_firing", "re_entry"]);
  });

  it("flags friction tags only once they recur", () => {
    const warnings = buildWarnings({
      ...base,
      friction: [
        { tag: "coldness", occurrences: 1, last_seen: null },
        { tag: "dishonesty", occurrences: 3, last_seen: null },
        { tag: "poor boundaries", occurrences: 2, last_seen: null },
      ],
    });
    expect(warnings.map((w) => w.code)).toEqual([
      "friction:dishonesty",
      "friction:poor boundaries",
    ]);
    expect(warnings[0]?.level).toBe("danger");
  });

  it("flags repeated self-betrayal and pending closure", () => {
    const codes = buildWarnings({
      ...base,
      status: "closure_pending",
      self_betrayal_count: 2,
    }).map((w) => w.code);
    expect(codes).toEqual(["closure_pending", "self_betrayal"]);
  });
});

describe("energy audit", () => {
  const row = (over: Partial<AuditRow>): AuditRow => ({
    person_id: "p",
    name: "N",
    handle: "",
    lane: "social",
    status: "active",
    interaction_count: 3,
    energy_total: 0,
    weighted_energy: 0,
    self_betrayal_count: 0,
    last_interaction_on: null,
    ...over,
  });

  it("weights energy by lane", () => {
    expect(auditScore(row({ weighted_energy: 2, lane: "family" }))).toBe(3);
    expect(auditScore(row({ weighted_energy: 2, lane: "sales" }))).toBe(1.5);
  });

  it("calls out a draining inner-circle card and a strong candidate", () => {
    expect(auditVerdict(row({ weighted_energy: -1, status: "inner_circle" }))).toBe(
      "inner_circle_drain",
    );
    expect(auditVerdict(row({ weighted_energy: 3 }))).toBe("promote_candidate");
    expect(auditVerdict(row({ weighted_energy: 3, interaction_count: 1 }))).toBe("charge");
    expect(auditVerdict(row({ weighted_energy: -1 }))).toBe("drain");
  });

  it("rolls scores up per lane", () => {
    const rollup = laneRollup([
      row({ lane: "dating", weighted_energy: 2 }),
      row({ lane: "dating", weighted_energy: -4 }),
    ]);
    expect(rollup.find((l) => l.lane === "dating")).toMatchObject({ score: -2.5, people: 2 });
  });
});

describe("markdown export and import", () => {
  const cards: CardExport[] = [
    {
      name: "Jane Doe",
      handle: "jd",
      city: "Austin",
      lane: "sales",
      status: "fired_blocked",
      tags: ["vip", "old friend"],
      fired_count: 2,
      rehire_count: 1,
      notes: "Met at Oxford.\n### Notes\n## not a person\n\nLikes long games.",
      entries: [
        {
          occurred_on: "2026-12-01",
          kind: "call",
          energy_delta: -2,
          self_betrayal_flag: true,
          friction_tags: ["dishonesty", "coldness"],
          next_action: "Send closure note",
          raw_notes: "First line\n# not a heading\n\n- next: looks like meta",
        },
        {
          occurred_on: "2026-12-05",
          kind: "encounter",
          energy_delta: 1,
          self_betrayal_flag: false,
          friction_tags: [],
          next_action: "",
          raw_notes: "",
        },
      ],
    },
  ];

  it("round-trips cards and entries", () => {
    const parsed = parseCardsMarkdown(cardsToMarkdown(cards, "2026-12-18"));
    expect(parsed.warnings).toEqual([]);
    expect(parsed.cards).toEqual(cards);
  });

  it("still reads a file exported before people had notes", () => {
    const parsed = parseCardsMarkdown(
      "## Sam\n- handle: s\n\n### 2026-12-01 | call | energy +1\n- next: x\n\nhello\n",
    );
    expect(parsed.cards[0]).toMatchObject({ name: "Sam", notes: "" });
    expect(parsed.cards[0]?.entries[0]?.raw_notes).toBe("hello");
  });

  it("falls back and warns on unknown lane, status and dates", () => {
    const parsed = parseCardsMarkdown(
      "## Sam\n- lane: enemies\n- status: gone\n\n### yesterday | call\nnotes\n",
    );
    expect(parsed.cards[0]).toMatchObject({ lane: "social", status: "prospect", entries: [] });
    expect(parsed.warnings).toHaveLength(3);
  });
});

describe("helpers", () => {
  it("keeps energy between -2 and +2", () => {
    expect(clampEnergy(5)).toBe(2);
    expect(clampEnergy(-9)).toBe(-2);
    expect(clampEnergy(Number.NaN)).toBe(0);
  });

  it("normalises and de-duplicates tags", () => {
    expect(normalizeTags([" Coldness ", "coldness", "Poor  Boundaries", ""])).toEqual([
      "coldness",
      "poor boundaries",
    ]);
  });

  it("redacts names to a stable alias and hides text", () => {
    expect(aliasFor("abc")).toBe(aliasFor("abc"));
    expect(aliasFor("abc")).not.toContain("abc");
    expect(maskText("Hi there")).toBe("•• •••••");
  });
});

import { frictionProblem, nextBlobSize, splitNames, BLOB_START } from "@/lib/core/world";
import { formatDay } from "@/lib/format";

describe("world blobs", () => {
  it("starts everyone at 5 and grows one step per tap", () => {
    expect(BLOB_START).toBe(5);
    expect(nextBlobSize(5)).toBe(6);
    expect(nextBlobSize(9)).toBe(10);
  });

  it("shrinks back to 1 after reaching 10", () => {
    expect(nextBlobSize(10)).toBe(1);
  });
});

describe("debrief friction", () => {
  it("needs a resolving action unless the person goes to the incompatible pile", () => {
    expect(frictionProblem("resolve", "  ")).not.toBeNull();
    expect(frictionProblem("resolve", "Call and clear it up")).toBeNull();
    expect(frictionProblem("incompatible", "")).toBeNull();
    expect(frictionProblem("none", "")).toBeNull();
  });
});

describe("dates and names", () => {
  it("writes dates as two-digit year, month name, day", () => {
    expect(formatDay("2025-12-18")).toBe("'25 December 18");
  });

  it("splits a comma list of names without repeats", () => {
    expect(splitNames("Carl Perry,  ana , carl perry")).toEqual(["Carl Perry", "ana"]);
  });
});

import {
  encodeStroke,
  formatGoalSpan,
  formatMonth,
  goalSpanProblem,
  strokePath,
  zoomAround,
} from "@/lib/core/world";

describe("goal timeline", () => {
  it("reads like '26 December – '27 May", () => {
    expect(formatMonth("2026-12")).toBe("'26 December");
    expect(formatGoalSpan("2026-12", "2027-05")).toBe("'26 December – '27 May");
  });
  it("allows an open start or end", () => {
    expect(formatGoalSpan("2026-12", null)).toBe("from '26 December");
    expect(formatGoalSpan(null, "2027-05")).toBe("until '27 May");
    expect(formatGoalSpan(null, null)).toBe("");
  });
  it("refuses a timeline that ends before it starts", () => {
    expect(goalSpanProblem("2027-05", "2026-12")).not.toBeNull();
    expect(goalSpanProblem("2026-12", "2027-05")).toBeNull();
    expect(goalSpanProblem("2026-12", null)).toBeNull();
  });
});

describe("world zoom and terrain", () => {
  it("keeps the point under the cursor still while zooming out", () => {
    const before = { zoom: 1, x: 40, y: -20 };
    const after = zoomAround(before, 300, 200, 0.5);
    expect(after.zoom).toBe(0.5);
    // The world point under (300, 200) is the same before and after.
    expect((300 - after.x) / after.zoom).toBeCloseTo((300 - before.x) / before.zoom);
    expect((200 - after.y) / after.zoom).toBeCloseTo((200 - before.y) / before.zoom);
  });
  it("stops zooming out at the limit", () => {
    expect(zoomAround({ zoom: 1, x: 0, y: 0 }, 0, 0, 0.01).zoom).toBe(0.25);
  });
  it("stores strokes as whole points and draws a single point as a dot", () => {
    expect(
      encodeStroke([
        { x: 1.4, y: 2.6 },
        { x: 10, y: -3 },
      ]),
    ).toBe("1,3 10,-3");
    expect(strokePath("1,3 10,-3")).toBe("M1,3 L10,-3");
    expect(strokePath("5,5")).toBe("M5,5 L5,5");
  });
});

import { peopleOnProjects, placeClusters, timelineMonths } from "@/lib/core/world";

describe("goal timeline months", () => {
  it("starts six months in the past and leaves earlier years out", () => {
    const months = timelineMonths(2026, 12);
    expect(months[0]).toBe("2026-06");
    expect(months).toContain("2026-08");
    expect(months).toContain("2027-02");
    expect(months.some((m) => m.startsWith("2025"))).toBe(false);
  });

  it("crosses a year boundary going back", () => {
    expect(timelineMonths(2027, 2)[0]).toBe("2026-08");
  });
});

describe("world circles", () => {
  it("shows someone on a project in the project, not in their circle", () => {
    const goal = {
      id: "g",
      title: "Musie app",
      icon: "🎵",
      one_liner: "",
      notes: "",
      start_month: null,
      end_month: null,
      person_ids: ["carl"],
      ring: 0,
      image_path: null,
      image_url: null,
      created_at: "2026-01-01T00:00:00.000Z",
    };
    const on = peopleOnProjects([goal]);
    expect(on.has("carl")).toBe(true);
    expect(on.has("ana")).toBe(false);
  });

  it("keeps a dragged circle where it was left and lays out the rest in rows", () => {
    const placed = placeClusters(
      [
        { key: "a", size: 300 },
        { key: "b", size: 300 },
        { key: "c", size: 300 },
      ],
      new Map([["b", { x: -500, y: 900 }]]),
      800,
      50,
    );
    expect(placed.get("b")).toEqual({ x: -500, y: 900 });
    expect(placed.get("a")).toEqual({ x: 50, y: 50 });
    // "c" stays where it would be if "b" had never been dragged: the start of the next row.
    expect(placed.get("c")).toEqual({ x: 50, y: 448 });
  });
});

import {
  moveNote,
  monthMatches,
  nextRing,
  orderNotes,
  personOfDay,
  WORLD_RINGS,
} from "@/lib/core/world";

describe("sticky note order", () => {
  it("puts a dragged note in the place of the note it was dropped on", () => {
    expect(moveNote(["a", "b", "c", "d"], "d", "b")).toEqual(["a", "d", "b", "c"]);
    expect(moveNote(["a", "b", "c", "d"], "a", "c")).toEqual(["b", "c", "a", "d"]);
    expect(moveNote(["a", "b"], "a", "a")).toEqual(["a", "b"]);
  });

  it("keeps the arranged order and adds notes that were never arranged at the end", () => {
    expect(orderNotes(["a", "b", "c"], ["c", "gone", "a"])).toEqual(["c", "a", "b"]);
  });
});

describe("goal timeline quick typing", () => {
  it("filters for December when dec is typed", () => {
    const months = ["2026-08", "2026-12", "2027-02", "2027-12"];
    expect(months.filter((m) => monthMatches(m, "dec"))).toEqual(["2026-12", "2027-12"]);
    expect(months.filter((m) => monthMatches(m, "Dec 27"))).toEqual(["2027-12"]);
    expect(months.filter((m) => monthMatches(m, ""))).toEqual(months);
  });
});

describe("quantified self week", () => {
  it("starts the week on Monday and shifts by seven days", () => {
    expect(weekDates("2026-12-25")).toEqual([
      "2026-12-21",
      "2026-12-22",
      "2026-12-23",
      "2026-12-24",
      "2026-12-25",
      "2026-12-26",
      "2026-12-27",
    ]);
    expect(shiftWeek("2026-12-25", 1)).toBe("2027-01-01");
    expect(shiftDay("2026-12-25", 1)).toBe("2026-12-26");
    expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("decorative rings", () => {
  it("moves to the next ring and takes it off after the last one", () => {
    expect(nextRing(0)).toBe(1);
    expect(nextRing(WORLD_RINGS - 1)).toBe(0);
  });
});

describe("person of the day", () => {
  const people = ["a", "b", "c", "d", "e", "f", "g"].map((id) => ({ id }));

  it("is the same person all day, whatever order the list is in", () => {
    const first = personOfDay(people, "2026-12-19");
    expect(first).not.toBeNull();
    expect(personOfDay([...people].reverse(), "2026-12-19")).toBe(first);
  });

  it("changes from day to day and is nobody when there is no one", () => {
    const days = Array.from({ length: 14 }, (_, i) => `2026-12-${String(i + 1).padStart(2, "0")}`);
    expect(new Set(days.map((d) => personOfDay(people, d)?.id)).size).toBeGreaterThan(2);
    expect(personOfDay([], "2026-12-19")).toBeNull();
  });
});
