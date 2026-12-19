import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { TagInput } from "@/components/tag-input";
import {
  LANES,
  LANE_LABELS,
  STATUSES,
  STATUS_LABELS,
  isLane,
  isStatus,
  type PersonInput,
} from "@/lib/core/types";

export function emptyPerson(name = ""): PersonInput {
  return { name, handle: "", city: "", lane: "social", status: "prospect", tags: [] };
}

interface Props {
  idPrefix: string;
  value: PersonInput;
  onChange: (next: PersonInput) => void;
  showName?: boolean;
}

export function PersonFields({ idPrefix, value, onChange, showName = true }: Props) {
  const set = <K extends keyof PersonInput>(key: K, v: PersonInput[K]) =>
    onChange({ ...value, [key]: v });

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {showName && (
        <input
          id={`${idPrefix}-name`}
          aria-label="Name"
          required
          autoFocus
          autoComplete="off"
          maxLength={200}
          value={value.name}
          placeholder="Name"
          onChange={(e) => set("name", e.target.value)}
          className="w-full border-0 border-b border-border bg-transparent pb-1 font-display text-2xl outline-hidden placeholder:text-muted-foreground/60 focus-visible:border-ring sm:col-span-2"
        />
      )}
      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-handle`}>Handle / alias</Label>
        <Input
          id={`${idPrefix}-handle`}
          maxLength={200}
          value={value.handle}
          onChange={(e) => set("handle", e.target.value)}
          className="bg-card"
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-city`}>City / origin</Label>
        <Input
          id={`${idPrefix}-city`}
          maxLength={200}
          value={value.city}
          onChange={(e) => set("city", e.target.value)}
          className="bg-card"
        />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-lane`}>Primary lane</Label>
        <Select value={value.lane} onValueChange={(v) => isLane(v) && set("lane", v)}>
          <SelectTrigger id={`${idPrefix}-lane`} className="bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {LANES.map((l) => (
              <SelectItem key={l} value={l}>
                {LANE_LABELS[l]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor={`${idPrefix}-status`}>Status</Label>
        <Select value={value.status} onValueChange={(v) => isStatus(v) && set("status", v)}>
          <SelectTrigger id={`${idPrefix}-status`} className="bg-card">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUSES.map((s) => (
              <SelectItem key={s} value={s}>
                {STATUS_LABELS[s]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5 sm:col-span-2">
        <Label htmlFor={`${idPrefix}-tags`}>Tags</Label>
        <TagInput
          id={`${idPrefix}-tags`}
          value={value.tags}
          onChange={(tags) => set("tags", tags)}
          placeholder="Type a tag, press Enter"
        />
      </div>
    </div>
  );
}
