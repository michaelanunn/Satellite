import { ListFilter } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";

/** A discreet Notion-like visibility filter; a checked card is shown, not deleted. */
export function CardFilter({
  label,
  items,
  hidden,
  onChange,
}: {
  label: string;
  items: readonly { id: string; name: string }[];
  hidden: readonly string[];
  onChange: (id: string, show: boolean) => void;
}) {
  const active = items.some((i) => hidden.includes(i.id));
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          title="Choose cards to show"
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-sm hover:bg-accent",
            active ? "text-primary" : "text-muted-foreground",
          )}
        >
          <ListFilter className="size-3.5" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-60 p-3">
        <p className="mb-2 text-xs font-medium text-muted-foreground">Cards to show</p>
        <div className="grid max-h-72 gap-2 overflow-y-auto">
          {items.length === 0 && <p className="text-sm text-muted-foreground">No cards yet.</p>}
          {items.map((i) => (
            <label key={i.id} className="flex cursor-pointer items-start gap-2 text-sm">
              <Checkbox
                checked={!hidden.includes(i.id)}
                onCheckedChange={(v) => onChange(i.id, v === true)}
                aria-label={`Show ${i.name}`}
              />
              <span className="min-w-0 break-words">{i.name}</span>
            </label>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
