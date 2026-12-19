import { ChevronDown } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Segmented } from "@/components/segmented";
import { TagInput } from "@/components/tag-input";
import {
  ENERGY_VALUES,
  KINDS,
  KIND_LABELS,
  SUGGESTED_FRICTION_TAGS,
  formatEnergy,
  type Kind,
} from "@/lib/core/types";
import type { FrictionOutcome } from "@/lib/core/world";
import { todayIso } from "@/lib/format";

export interface EntryDraft {
  occurred_on: string;
  kind: Kind;
  energy_delta: number;
  self_betrayal_flag: boolean;
  next_action: string;
  raw_notes: string;
  friction_tags: string[];
  /** Friction has two exits: resolve it, or the incompatible pile. */
  friction: FrictionOutcome;
}

export function emptyEntry(): EntryDraft {
  return {
    occurred_on: todayIso(),
    kind: "call",
    energy_delta: 0,
    self_betrayal_flag: false,
    next_action: "",
    raw_notes: "",
    friction_tags: [],
    friction: "none",
  };
}

const KIND_OPTIONS = KINDS.map((k) => ({ value: k, label: KIND_LABELS[k] }));
const ENERGY_OPTIONS = ENERGY_VALUES.map((v) => ({
  value: v as number,
  label: formatEnergy(v),
  ...(v > 0 ? { tone: "positive" as const } : v < 0 ? { tone: "danger" as const } : {}),
}));
const FRICTION_OPTIONS: { value: FrictionOutcome; label: string; tone?: "danger" }[] = [
  { value: "none", label: "No friction" },
  { value: "resolve", label: "Resolve it" },
  { value: "incompatible", label: "Incompatible", tone: "danger" },
];

interface Props {
  idPrefix: string;
  value: EntryDraft;
  onChange: (next: EntryDraft) => void;
}

export function EntryFields({ idPrefix, value, onChange }: Props) {
  const set = <K extends keyof EntryDraft>(key: K, v: EntryDraft[K]) =>
    onChange({ ...value, [key]: v });
  const resolving = value.friction === "resolve";

  return (
    <div className="grid gap-5">
      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-next`} className="font-display text-lg font-normal">
          {resolving ? "The action that resolves it" : "Good next action"}
        </Label>
        <Input
          id={`${idPrefix}-next`}
          value={value.next_action}
          onChange={(e) => set("next_action", e.target.value)}
          placeholder={
            resolving ? "What you'll say or do to fix it" : "The one good thing to do next"
          }
          className="h-11 bg-card text-base"
        />
      </div>

      <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
        <div className="grid gap-1.5">
          <Label>Energy</Label>
          <Segmented
            label="Energy"
            value={value.energy_delta}
            options={ENERGY_OPTIONS}
            onChange={(v) => set("energy_delta", v)}
          />
        </div>
        <div className="grid gap-1.5">
          <Label>Friction</Label>
          <Segmented
            label="Friction"
            value={value.friction}
            options={FRICTION_OPTIONS}
            onChange={(v) =>
              onChange({ ...value, friction: v, ...(v === "none" ? { friction_tags: [] } : {}) })
            }
          />
        </div>
      </div>

      {value.friction !== "none" && (
        <div className="grid gap-1.5">
          <Label htmlFor={`${idPrefix}-friction`}>What was the friction?</Label>
          <TagInput
            id={`${idPrefix}-friction`}
            value={value.friction_tags}
            onChange={(tags) => set("friction_tags", tags)}
            suggestions={SUGGESTED_FRICTION_TAGS}
            placeholder="Type a tag, press Enter"
            tone="friction"
          />
          {value.friction === "incompatible" && (
            <p className="text-sm text-danger">Saving moves them to the incompatible pile.</p>
          )}
        </div>
      )}

      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-notes`}>Notes</Label>
        <Textarea
          id={`${idPrefix}-notes`}
          value={value.raw_notes}
          onChange={(e) => set("raw_notes", e.target.value)}
          rows={3}
          placeholder="What happened, unedited. Optional."
          className="bg-card text-sm"
        />
      </div>

      <Collapsible>
        <CollapsibleTrigger className="group flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
          <ChevronDown className="size-4 transition-transform group-data-[state=open]:rotate-180" />
          More details
        </CollapsibleTrigger>
        <CollapsibleContent className="mt-4 grid gap-4">
          <div className="flex flex-wrap items-end gap-x-6 gap-y-4">
            <div className="grid gap-1.5">
              <Label htmlFor={`${idPrefix}-date`}>Date</Label>
              <Input
                id={`${idPrefix}-date`}
                type="date"
                required
                value={value.occurred_on}
                onChange={(e) => set("occurred_on", e.target.value)}
                className="w-40 bg-card font-mono"
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Type</Label>
              <Segmented
                label="Type"
                value={value.kind}
                options={KIND_OPTIONS}
                onChange={(v) => set("kind", v)}
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id={`${idPrefix}-betrayal`}
              checked={value.self_betrayal_flag}
              onCheckedChange={(c) => set("self_betrayal_flag", c === true)}
            />
            <Label htmlFor={`${idPrefix}-betrayal`} className="font-normal">
              Self-betrayal — I agreed when I didn't want to
            </Label>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
