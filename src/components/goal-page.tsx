import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { EmojiField } from "@/components/emoji-field";
import { GoalIcon } from "@/components/goal-icon";
import { ProjectDateRange } from "@/components/project-date-picker";
import { emptyPerson } from "@/components/person-fields";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { SheetTitle } from "@/components/ui/sheet";
import { SidePage } from "@/components/side-page";
import { useAutosave } from "@/hooks/use-autosave";
import { useRedact } from "@/hooks/use-redact";
import { supabase } from "@/integrations/supabase/client";
import { createGoal, setGoalImage, updateGoal } from "@/lib/api/goals";
import { projectSpanProblem } from "@/lib/core/project-dates";
import { createProject, updateProject } from "@/lib/projects-local";
import { createPerson } from "@/lib/api/people";
import type { Person } from "@/lib/core/types";
import {
  GOAL_ICON_DEFAULT,
  GOAL_NOTES_MAX,
  GOAL_ONE_LINER_MAX,
  formatMonth,
  goalSpanProblem,
  monthMatches,
  splitNames,
  timelineMonths,
  type Goal,
} from "@/lib/core/world";
import { squareImage } from "@/lib/image";

type Draft = {
  title: string;
  icon: string;
  oneLiner: string;
  notes: string;
  withNames: string;
  start: string | null;
  end: string | null;
};

export function GoalPage({
  target,
  people,
  noun = "project",
  kind = noun,
  onClose,
}: {
  target: Goal | "new" | null;
  people: Person[];
  noun?: "goal" | "project";
  kind?: "goal" | "project";
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const redact = useRedact();
  const goal = target === "new" || target === null ? null : target;
  const [title, setTitle] = useState("");
  const [icon, setIcon] = useState<string>(GOAL_ICON_DEFAULT);
  const [oneLiner, setOneLiner] = useState("");
  const [notes, setNotes] = useState("");
  const [withNames, setWithNames] = useState("");
  const [start, setStart] = useState<string | null>(null);
  const [end, setEnd] = useState<string | null>(null);
  const spanProblem =
    kind === "project" ? projectSpanProblem(start, end) : goalSpanProblem(start, end);
  const idRef = useRef<string | null>(null);
  const peopleRef = useRef(people);
  peopleRef.current = people;
  const redactRef = useRef(redact.on);
  redactRef.current = redact.on;
  const goalRef = useRef(goal);
  goalRef.current = goal;
  const draft: Draft = { title, icon, oneLiner, notes, withNames, start, end };
  const label = noun === "goal" ? "Goal" : "Project";

  useEffect(() => {
    if (target === null) return;
    idRef.current = goal?.id ?? null;
    setTitle(goal?.title ?? "");
    setIcon(goal?.icon ?? GOAL_ICON_DEFAULT);
    setOneLiner(goal?.one_liner ?? "");
    setNotes(goal?.notes ?? "");
    setStart(goal?.start_month ?? null);
    setEnd(goal?.end_month ?? null);
    const names = (goal?.person_ids ?? []).flatMap((id) => {
      const p = people.find((x) => x.id === id);
      return p ? [p.name] : [];
    });
    setWithNames(names.join(", "));
    // Prefill only when the page opens, not each time the list behind it refreshes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target === null ? null : target === "new" ? "new" : target.id]);

  const persist = async (value: Draft) => {
    if (
      !value.title.trim() ||
      (kind === "project"
        ? projectSpanProblem(value.start, value.end)
        : goalSpanProblem(value.start, value.end))
    )
      return;
    let person_ids = goalRef.current?.person_ids ?? [];
    if (!redactRef.current) {
      let rest = value.withNames;
      const kept: string[] = [];
      for (const id of person_ids) {
        const name = peopleRef.current.find((p) => p.id === id)?.name.trim();
        const at = name ? rest.toLowerCase().indexOf(name.toLowerCase()) : -1;
        if (!name || at === -1) continue;
        kept.push(id);
        rest = `${rest.slice(0, at)},${rest.slice(at + name.length)}`;
      }
      person_ids = kept;
      for (const name of splitNames(rest)) {
        const existing = peopleRef.current.find(
          (p) => p.name.trim().toLowerCase() === name.toLowerCase(),
        );
        const id = existing ? existing.id : (await createPerson(supabase, emptyPerson(name))).id;
        if (!person_ids.includes(id)) person_ids.push(id);
      }
    }
    const input = {
      title: value.title,
      icon: value.icon,
      one_liner: value.oneLiner,
      notes: value.notes,
      person_ids,
      start_month: value.start,
      end_month: value.end,
    };
    if (kind === "project") {
      if (idRef.current) updateProject(idRef.current, input);
      else idRef.current = createProject(input).id;
      window.dispatchEvent(new Event("satellite-projects"));
    } else {
      if (idRef.current) await updateGoal(supabase, idRef.current, input);
      else idRef.current = await createGoal(supabase, input);
      await queryClient.invalidateQueries({ queryKey: ["goals"] });
    }
    await queryClient.invalidateQueries({ queryKey: ["people"] });
  };

  const { change, flush, status } = useAutosave(draft, persist);
  const queue = (next: Draft) => change(next);

  const picture = useMutation({
    mutationFn: async (file: File | null) => {
      if (!idRef.current || kind === "project") return;
      await setGoalImage(supabase, idRef.current, file ? await squareImage(file) : null);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["goals"] }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save the picture"),
  });
  const fileRef = useRef<HTMLInputElement>(null);

  const close = () => {
    void flush().then(onClose);
  };

  return (
    <SidePage open={target !== null} onClose={close}>
      <div className="flex min-h-full flex-col px-8 pt-12 sm:px-14">
        <SheetTitle className="sr-only">{goal ? `Edit ${noun}` : `New ${noun}`}</SheetTitle>
        {goal?.image_url ? (
          <GoalIcon icon={icon} imageUrl={goal.image_url} className="size-14" />
        ) : (
          <EmojiField
            value={icon}
            onChange={(next) => {
              setIcon(next);
              const value = { ...draft, icon: next };
              queue(value);
              void flush();
            }}
          />
        )}
        {goal && (
          <div className="mt-1 flex gap-3 text-xs text-muted-foreground">
            <button
              type="button"
              disabled={picture.isPending}
              onClick={() => fileRef.current?.click()}
              className="underline-offset-2 hover:text-foreground hover:underline"
            >
              {picture.isPending
                ? "Saving picture…"
                : goal.image_url
                  ? "Change picture"
                  : "Use your own picture"}
            </button>
            {goal.image_url && !picture.isPending && (
              <button
                type="button"
                onClick={() => picture.mutate(null)}
                className="underline-offset-2 hover:text-foreground hover:underline"
              >
                Back to the emoji
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="sr-only"
              tabIndex={-1}
              aria-label={`Picture for this ${noun}`}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) picture.mutate(file);
              }}
            />
          </div>
        )}
        <input
          aria-label={label}
          required
          autoFocus
          maxLength={200}
          autoComplete="off"
          value={redact.on ? redact.title(title) : title}
          disabled={redact.on}
          onChange={(e) => {
            setTitle(e.target.value);
            queue({ ...draft, title: e.target.value });
          }}
          placeholder={`Untitled ${noun}`}
          className="mt-3 w-full border-0 bg-transparent font-display text-4xl tracking-tight outline-hidden placeholder:text-muted-foreground/60"
        />
        <div className="mt-5 grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 text-sm">
          <label htmlFor="goal-one-liner" className="text-muted-foreground">
            One liner
          </label>
          <input
            id="goal-one-liner"
            value={redact.on ? redact.text(oneLiner) : oneLiner}
            disabled={redact.on}
            maxLength={GOAL_ONE_LINER_MAX}
            onChange={(e) => {
              setOneLiner(e.target.value);
              queue({ ...draft, oneLiner: e.target.value });
            }}
            className="h-8 min-w-0 w-full rounded-sm border-0 bg-transparent px-1 outline-hidden hover:bg-accent/50 focus-visible:bg-accent/50"
          />
          <span className="text-muted-foreground">Timeline</span>
          {kind === "project" ? (
            <ProjectDateRange
              start={start}
              end={end}
              disabled={redact.on}
              onChange={(next) => {
                setStart(next.start);
                setEnd(next.end);
                queue({ ...draft, start: next.start, end: next.end });
              }}
            />
          ) : (
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
              <MonthPicker
                label="Starts"
                value={start}
                onChange={(month) => {
                  setStart(month);
                  queue({ ...draft, start: month });
                }}
              />
              <span className="text-muted-foreground">–</span>
              <MonthPicker
                label="Ends"
                value={end}
                onChange={(month) => {
                  setEnd(month);
                  queue({ ...draft, end: month });
                }}
              />
            </div>
          )}
          {spanProblem && <p className="col-start-2 text-xs text-danger">{spanProblem}</p>}
          {!redact.on && (
            <>
              <label htmlFor="goal-with" className="text-muted-foreground">
                With
              </label>
              <NamesField
                value={withNames}
                onChange={(next) => {
                  setWithNames(next);
                  queue({ ...draft, withNames: next });
                }}
                people={people}
              />
            </>
          )}
        </div>
        {redact.on ? (
          <p className="mt-6 flex-1 text-sm text-muted-foreground">
            Notes and names are hidden in the private view.
          </p>
        ) : (
          <textarea
            aria-label="Notes"
            maxLength={GOAL_NOTES_MAX}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              queue({ ...draft, notes: e.target.value });
            }}
            placeholder={`Write anything about this ${noun}…`}
            className="mt-6 min-h-[50vh] w-full flex-1 resize-none border-0 bg-transparent text-[15px] leading-7 outline-hidden placeholder:text-muted-foreground/60"
          />
        )}
        <div className="sticky bottom-0 -mx-8 flex items-center justify-between gap-2 border-t border-border bg-background px-8 py-3 sm:-mx-14 sm:px-14">
          <span aria-live="polite" className="text-xs text-muted-foreground">
            {status === "saving" ? "Saving…" : status === "saved" ? "Saved" : ""}
          </span>
          <Button type="button" variant="ghost" onClick={close}>
            Close
          </Button>
        </div>
      </div>
    </SidePage>
  );
}

/** Names separated by commas; while typing, people already on file are offered. */
function NamesField({
  value,
  onChange,
  people,
}: {
  value: string;
  onChange: (next: string) => void;
  people: Person[];
}) {
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);
  // Only the name being typed, after the last comma, is searched for.
  const cut = value.lastIndexOf(",") + 1;
  const typed = value.slice(cut).trim().toLowerCase();
  const taken = new Set(splitNames(value.slice(0, cut)).map((n) => n.toLowerCase()));
  const options = focused
    ? splitNames(people.map((p) => p.name).join("\n"))
        .filter((n) => {
          const lower = n.toLowerCase();
          return lower.includes(typed) && lower !== typed && !taken.has(lower);
        })
        .slice(0, 7)
    : [];
  const choose = (name: string) => {
    const head = value.slice(0, cut).trimEnd();
    onChange(`${head}${head ? " " : ""}${name}, `);
    setActive(-1);
  };

  return (
    <div className="relative">
      <input
        id="goal-with"
        role="combobox"
        aria-expanded={options.length > 0}
        aria-controls="goal-with-options"
        aria-autocomplete="list"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setActive(-1);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onKeyDown={(e) => {
          if (options.length === 0) return;
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            const step = e.key === "ArrowDown" ? 1 : -1;
            setActive(
              (i) => (i + step + options.length + (i < 0 && step < 0 ? 1 : 0)) % options.length,
            );
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            const name = options[active];
            if (name) choose(name);
          } else if (e.key === "Escape") {
            // Only the suggestions close, not the goal page.
            e.stopPropagation();
            setFocused(false);
          }
        }}
        title="Separate names with commas. A new name gets its own page."
        autoComplete="off"
        className="h-9 w-full rounded-sm border-0 bg-transparent px-1 outline-hidden hover:bg-accent/50 focus-visible:bg-accent/50"
      />
      {options.length > 0 && (
        <ul
          id="goal-with-options"
          role="listbox"
          aria-label="People you know"
          className="absolute top-full left-0 z-10 mt-1 w-full overflow-hidden rounded-sm border border-border bg-popover py-1 shadow-card"
        >
          {options.map((name, i) => (
            <li key={name} role="option" aria-selected={i === active}>
              <button
                type="button"
                tabIndex={-1}
                // Keeps the typing field focused, so the list stays open for the click.
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(name)}
                className={
                  "block w-full truncate px-2 py-1.5 text-left hover:bg-accent" +
                  (i === active ? " bg-accent" : "")
                }
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** A month you can pick from the list or find by typing, e.g. "dec" for December. */
function MonthPicker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | null;
  onChange: (month: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const now = new Date();
  // Six months back from today, then the years ahead.
  const months = timelineMonths(now.getFullYear(), now.getMonth() + 1);
  // A month saved outside the offered range still has to show.
  const options = value && !months.includes(value) ? [value, ...months].sort() : months;
  const shown = options.filter((m) => monthMatches(m, query.trim()));
  const choose = (month: string | null) => {
    onChange(month);
    setOpen(false);
    setQuery("");
  };
  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={label}
          // Typing on the closed field starts the search straight away.
          onKeyDown={(e) => {
            if (e.key.length !== 1 || e.key === " " || e.ctrlKey || e.metaKey || e.altKey) return;
            e.preventDefault();
            setQuery(e.key);
            setOpen(true);
          }}
          className="flex h-8 w-full items-center justify-between gap-2 rounded-sm border-0 bg-transparent px-1 text-left text-sm outline-hidden hover:bg-accent/50 focus-visible:bg-accent/50"
        >
          <span className={value ? "truncate" : "truncate text-muted-foreground"}>
            {value ? formatMonth(value) : label}
          </span>
          <ChevronDown className="size-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-56 p-0">
        <Command shouldFilter={false} label={`${label}: type a month`}>
          <CommandInput value={query} onValueChange={setQuery} placeholder="Type a month" />
          <CommandList className="max-h-64">
            <CommandEmpty>No month found.</CommandEmpty>
            <CommandGroup>
              {!query.trim() && value && (
                <CommandItem value="none" onSelect={() => choose(null)}>
                  Not set
                </CommandItem>
              )}
              {shown.map((m) => (
                <CommandItem key={m} value={m} onSelect={() => choose(m)}>
                  {formatMonth(m)}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
