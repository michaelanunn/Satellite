import { Checkbox } from "@/components/ui/checkbox";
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
import { todayIso } from "@/lib/format";

export interface EntryDraft {
  occurred_on: string;
  kind: Kind;
  energy_delta: number;
  self_betrayal_flag: boolean;
  next_action: string;
  raw_notes: string;
  friction_tags: string[];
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
  };
}

const KIND_OPTIONS = KINDS.map((k) => ({ value: k, label: KIND_LABELS[k] }));
const ENERGY_OPTIONS = ENERGY_VALUES.map((v) => ({
  value: v as number,
  label: formatEnergy(v),
  ...(v > 0 ? { tone: "positive" as const } : v < 0 ? { tone: "danger" as const } : {}),
}));

interface Props {
  idPrefix: string;
  value: EntryDraft;
  onChange: (next: EntryDraft) => void;
}

export function EntryFields({ idPrefix, value, onChange }: Props) {
  const set = <K extends keyof EntryDraft>(key: K, v: EntryDraft[K]) =>
    onChange({ ...value, [key]: v });

  return (
    <div className="grid gap-4">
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
        <div className="grid gap-1.5">
          <Label>Energy</Label>
          <Segmented
            label="Energy"
            value={value.energy_delta}
            options={ENERGY_OPTIONS}
            onChange={(v) => set("energy_delta", v)}
          />
        </div>
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-notes`}>Raw debrief</Label>
        <Textarea
          id={`${idPrefix}-notes`}
          value={value.raw_notes}
          onChange={(e) => set("raw_notes", e.target.value)}
          rows={6}
          placeholder="What happened, unedited."
          className="ruled bg-card py-0 font-sans text-sm"
        />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-friction`}>Friction tags</Label>
        <TagInput
          id={`${idPrefix}-friction`}
          value={value.friction_tags}
          onChange={(tags) => set("friction_tags", tags)}
          suggestions={SUGGESTED_FRICTION_TAGS}
          placeholder="Type a tag, press Enter"
          tone="friction"
        />
      </div>

      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-next`}>Next action</Label>
        <Input
          id={`${idPrefix}-next`}
          value={value.next_action}
          onChange={(e) => set("next_action", e.target.value)}
          placeholder="What you'll do next, if anything"
          className="bg-card"
        />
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
    </div>
  );
}
