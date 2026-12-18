import { describe, expect, it } from "vitest";
import { auditScore, auditVerdict, laneRollup, type AuditRow } from "@/lib/core/audit";
import { cardsToMarkdown, parseCardsMarkdown, type CardExport } from "@/lib/core/markdown";
import { buildWarnings } from "@/lib/core/patterns";
import { aliasFor, maskText } from "@/lib/core/redact";
import { clampEnergy, normalizeTags } from "@/lib/core/types";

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
