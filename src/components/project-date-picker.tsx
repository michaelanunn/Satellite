import { useState } from "react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import {
  formatProjectDate,
  parseProjectDate,
  projectSpanProblem,
  toProjectDay,
} from "@/lib/core/project-dates";
import { cn } from "@/lib/utils";

export function ProjectDateField({
  label,
  value,
  edge = "start",
  disabled,
  empty = "Empty",
  onChange,
}: {
  label: string;
  value: string | null;
  edge?: "start" | "end";
  disabled?: boolean;
  empty?: string;
  onChange: (next: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const selected = value ? parseProjectDate(value, edge) : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          disabled={disabled}
          className="flex min-h-7 w-full items-center rounded-sm px-1 text-left text-xs outline-hidden hover:bg-accent/60 focus-visible:bg-accent/60 disabled:opacity-60"
        >
          {value ? (
            formatProjectDate(value)
          ) : (
            <span className="text-muted-foreground">{empty}</span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <DateCalendar
          selected={selected}
          onPick={(day) => {
            onChange(day);
            setOpen(false);
          }}
          onClear={() => {
            onChange(null);
            setOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

export function ProjectDateRange({
  start,
  end,
  disabled,
  onChange,
}: {
  start: string | null;
  end: string | null;
  disabled?: boolean;
  onChange: (next: { start: string | null; end: string | null }) => void;
}) {
  const [open, setOpen] = useState(false);
  const [withEnd, setWithEnd] = useState(Boolean(end));
  const [picking, setPicking] = useState<"start" | "end">("start");
  const startDate = start ? parseProjectDate(start, "start") : undefined;
  const endDate = end ? parseProjectDate(end, "end") : undefined;
  const problem = projectSpanProblem(start, end);
  const label = rangeLabel(start, end);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next) {
          setWithEnd(Boolean(end));
          setPicking(start && !end ? "end" : "start");
        }
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label="Project dates"
          disabled={disabled}
          className="flex h-8 w-full items-center rounded-sm px-1 text-left text-sm outline-hidden hover:bg-accent/50 focus-visible:bg-accent/50 disabled:opacity-60"
        >
          <span className={cn("truncate", !start && !end && "text-muted-foreground")}>
            {label || "Empty"}
          </span>
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0">
        <div className="flex items-center justify-between gap-3 border-b border-border px-3 py-2 text-xs">
          <button
            type="button"
            onClick={() => setPicking("start")}
            className={cn(
              "rounded-sm px-1.5 py-0.5",
              picking === "start" ? "bg-accent text-foreground" : "text-muted-foreground",
            )}
          >
            {start ? formatProjectDate(start) : "Start date"}
          </button>
          {withEnd && (
            <>
              <span className="text-muted-foreground">→</span>
              <button
                type="button"
                onClick={() => setPicking("end")}
                className={cn(
                  "rounded-sm px-1.5 py-0.5",
                  picking === "end" ? "bg-accent text-foreground" : "text-muted-foreground",
                )}
              >
                {end ? formatProjectDate(end) : "Due date"}
              </button>
            </>
          )}
        </div>
        <DateCalendar
          selected={picking === "end" ? endDate : startDate}
          {...(withEnd && startDate ? { rangeStart: startDate } : {})}
          {...(withEnd && endDate ? { rangeEnd: endDate } : {})}
          onPick={(day) => {
            if (picking === "start") {
              const nextEnd = withEnd ? end : null;
              if (projectSpanProblem(day, nextEnd)) {
                onChange({ start: day, end: day });
              } else {
                onChange({ start: day, end: nextEnd });
              }
              if (withEnd) setPicking("end");
              else setOpen(false);
              return;
            }
            if (projectSpanProblem(start, day)) {
              onChange({ start: day, end: day });
            } else {
              onChange({ start, end: day });
            }
            setOpen(false);
          }}
          onClear={() => {
            onChange({ start: null, end: null });
            setOpen(false);
          }}
        />
        <div className="flex items-center justify-between border-t border-border px-3 py-2">
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <Switch
              checked={withEnd}
              onCheckedChange={(checked) => {
                setWithEnd(checked);
                if (!checked) {
                  onChange({ start, end: null });
                  setPicking("start");
                } else {
                  setPicking(start ? "end" : "start");
                }
              }}
            />
            End date
          </label>
          {problem && <span className="text-xs text-danger">{problem}</span>}
        </div>
      </PopoverContent>
    </Popover>
  );
}

function DateCalendar({
  selected,
  rangeStart,
  rangeEnd,
  onPick,
  onClear,
}: {
  selected: Date | undefined;
  rangeStart?: Date | undefined;
  rangeEnd?: Date | undefined;
  onPick: (day: string) => void;
  onClear: () => void;
}) {
  const today = new Date();
  return (
    <div>
      <Calendar
        mode="single"
        selected={selected}
        defaultMonth={selected ?? rangeStart ?? today}
        onSelect={(day) => {
          if (day) onPick(toProjectDay(day));
        }}
        modifiers={
          rangeStart && rangeEnd
            ? {
                range_start: rangeStart,
                range_end: rangeEnd,
                range_middle: { after: rangeStart, before: rangeEnd },
              }
            : undefined
        }
      />
      <div className="flex items-center justify-between border-t border-border px-3 py-2 text-xs">
        <button
          type="button"
          className="text-muted-foreground hover:text-foreground"
          onClick={() => onPick(toProjectDay(today))}
        >
          Today
        </button>
        <button
          type="button"
          className="text-muted-foreground hover:text-foreground"
          onClick={onClear}
        >
          Clear
        </button>
      </div>
    </div>
  );
}

function rangeLabel(start: string | null, end: string | null) {
  if (start && end) {
    return start === end
      ? formatProjectDate(start)
      : `${formatProjectDate(start)} → ${formatProjectDate(end)}`;
  }
  if (start) return formatProjectDate(start);
  if (end) return formatProjectDate(end);
  return "";
}
