import { createFileRoute, useBlocker } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { CardFilter } from "@/components/card-filter";
import { GoalThoughtWall } from "@/components/goal-thought-wall";
import { EmojiField } from "@/components/emoji-field";
import { GoalIcon } from "@/components/goal-icon";
import { emptyPerson } from "@/components/person-fields";
import { PersonName } from "@/components/person-panel";
import { PageHeader, RouteError, RouteNotFound } from "@/components/route-states";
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
import { supabase } from "@/integrations/supabase/client";
import { createGoal, deleteGoal, setGoalImage, updateGoal } from "@/lib/api/goals";
import { saveSettings } from "@/lib/api/settings";
import { setHidden } from "@/lib/core/home";
import { createPerson } from "@/lib/api/people";
import type { Person } from "@/lib/core/types";
import {
  GOAL_ICON_DEFAULT,
  GOAL_NOTES_MAX,
  GOAL_ONE_LINER_MAX,
  formatGoalSpan,
  formatMonth,
  goalSpanProblem,
  monthMatches,
  splitNames,
  timelineMonths,
  type Goal,
} from "@/lib/core/world";
import { squareImage } from "@/lib/image";
import { allPeopleQuery, goalsQuery, goalThoughtsQuery, settingsQuery } from "@/lib/queries";
import { useRedact } from "@/hooks/use-redact";

export const Route = createFileRoute("/_authenticated/goals")({
  head: () => ({
    meta: [
      { title: "Goals — Satellite" },
      { name: "description", content: "The dreams you have and the people you build them with." },
      { property: "og:title", content: "Goals — Satellite" },
      {
        property: "og:description",
        content: "The dreams you have and the people you build them with.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(goalsQuery()),
      context.queryClient.ensureQueryData(allPeopleQuery()),
      context.queryClient.ensureQueryData(settingsQuery()),
      context.queryClient.ensureQueryData(goalThoughtsQuery()),
    ]),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: GoalsPage,
});

function GoalsPage() {
  const { data: goals } = useSuspenseQuery(goalsQuery());
  const { data: people } = useSuspenseQuery(allPeopleQuery());
  const { data: settings } = useSuspenseQuery(settingsQuery());
  const queryClient = useQueryClient();
  const redact = useRedact();
  const [editing, setEditing] = useState<Goal | "new" | null>(null);
  const byId = new Map(people.map((p) => [p.id, p]));
  // The goal page does not block the rest of the screen, so leaving it with unsaved
  // changes asks first instead of dropping them.
  const dirty = useRef(false);
  const keepEdits = () =>
    dirty.current && !window.confirm("This goal has changes you haven't saved. Discard them?");
  const edit = (next: Goal | "new" | null) => {
    if (next !== editing && keepEdits()) return;
    dirty.current = false;
    setEditing(next);
  };
  useBlocker({ shouldBlockFn: keepEdits, enableBeforeUnload: () => dirty.current });

  const remove = useMutation({
    mutationFn: (id: string) => deleteGoal(supabase, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["goals"] }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not delete the goal"),
  });

  const visibility = useMutation({
    mutationKey: ["goal-visibility"],
    scope: { id: "goal-visibility" },
    mutationFn: (hidden_goals: string[]) => saveSettings(supabase, { hidden_goals }),
    onMutate: (hidden_goals) =>
      queryClient.setQueryData(settingsQuery().queryKey, (old) =>
        old ? { ...old, hidden_goals } : old,
      ),
    // Do not refetch an older selection over a newer optimistic one in the queue.
    onSettled: () =>
      queryClient.isMutating({ mutationKey: ["goal-visibility"] }) === 1
        ? queryClient.invalidateQueries({ queryKey: ["settings"] })
        : undefined,
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save the filter"),
  });

  return (
    <>
      <PageHeader title="Goals" lead="">
        <CardFilter
          label="Filter goal cards"
          items={goals.map((g) => ({ id: g.id, name: g.title }))}
          hidden={settings.hidden_goals}
          onChange={(id, show) =>
            visibility.mutate(
              setHidden(
                settings.hidden_goals,
                id,
                !show,
                goals.map((g) => g.id),
              ),
            )
          }
        />
        <Button onClick={() => edit("new")}>
          <Plus />
          New goal
        </Button>
      </PageHeader>

      {goals.length === 0 ? (
        <p className="text-sm text-muted-foreground">No goals yet.</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {goals
            .filter((g) => !settings.hidden_goals.includes(g.id))
            .map((g) => {
              const withPeople = g.person_ids.flatMap((id) => {
                const p = byId.get(id);
                return p ? [p] : [];
              });
              return (
                // The whole card opens the goal; the title is the same thing for the keyboard.
                <li
                  key={g.id}
                  onClick={() => edit(g)}
                  className="index-card flex cursor-pointer gap-3 p-4 transition-colors hover:bg-accent/40"
                >
                  <GoalIcon icon={g.icon} imageUrl={g.image_url} className="size-9 text-3xl" />
                  <div className="min-w-0 flex-1">
                    <h2 className="font-display text-xl leading-tight break-words">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          edit(g);
                        }}
                        className="cursor-pointer text-left underline-offset-4 hover:underline"
                      >
                        {g.title}
                      </button>
                    </h2>
                    {g.one_liner && (
                      <p className="mt-1 overflow-x-auto whitespace-nowrap text-sm text-muted-foreground">
                        {redact.text(g.one_liner)}
                      </p>
                    )}
                    {(g.start_month || g.end_month) && (
                      <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                        {formatGoalSpan(g.start_month, g.end_month)}
                      </p>
                    )}
                    {withPeople.length > 0 && (
                      <p
                        className="mt-1 text-sm text-muted-foreground"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {" "}
                        {withPeople.map((p, i) => (
                          <span key={p.id}>
                            {i > 0 && ", "}
                            <PersonName
                              id={p.id}
                              name={p.name}
                              className="text-foreground underline-offset-2 hover:underline"
                            />
                          </span>
                        ))}
                      </p>
                    )}
                    {g.notes && (
                      <p className="mt-2 line-clamp-3 text-sm whitespace-pre-wrap break-words text-muted-foreground">
                        {redact.text(g.notes)}
                      </p>
                    )}
                  </div>
                  <div className="flex shrink-0 flex-col gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-7"
                      aria-label={`Delete ${g.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        remove.mutate(g.id);
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </li>
              );
            })}
        </ul>
      )}

      <GoalThoughtWall />

      <GoalPage
        // The open goal follows the list, so a new picture shows straight away.
        target={
          editing === null || editing === "new"
            ? editing
            : (goals.find((g) => g.id === editing.id) ?? editing)
        }
        people={people}
        dirty={dirty}
        onClose={() => edit(null)}
        onSaved={() => {
          dirty.current = false;
          setEditing(null);
        }}
      />
    </>
  );
}

function GoalPage({
  target,
  people,
  dirty,
  onClose,
  onSaved,
}: {
  target: Goal | "new" | null;
  people: Person[];
  /** Kept true while the page holds changes that are not saved. */
  dirty: RefObject<boolean>;
  onClose: () => void;
  onSaved: () => void;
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
  const spanProblem = goalSpanProblem(start, end);
  const [opened, setOpened] = useState("");
  const current = JSON.stringify([title, icon, oneLiner, notes, withNames, start, end]);
  dirty.current = target !== null && opened !== "" && opened !== current;

  useEffect(() => {
    if (target === null) return;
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
    setOpened(
      JSON.stringify([
        goal?.title ?? "",
        goal?.icon ?? GOAL_ICON_DEFAULT,
        goal?.one_liner ?? "",
        goal?.notes ?? "",
        names.join(", "),
        goal?.start_month ?? null,
        goal?.end_month ?? null,
      ]),
    );
    // Prefill only when the page opens, not each time the list behind it refreshes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target === null ? null : target === "new" ? "new" : target.id]);

  const picture = useMutation({
    mutationFn: async (file: File | null) => {
      if (!goal) return;
      await setGoalImage(supabase, goal.id, file ? await squareImage(file) : null);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["goals"] }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save the picture"),
  });
  const fileRef = useRef<HTMLInputElement>(null);

  const save = useMutation({
    mutationFn: async () => {
      let person_ids = goal?.person_ids ?? [];
      // Names are hidden in the private view, so the people stay as they were.
      if (!redact.on) {
        // People already on the goal keep their own card while their name is still in the
        // field; only what is left over is read as a comma list of other names.
        let rest = withNames;
        const kept: string[] = [];
        for (const id of person_ids) {
          const name = people.find((p) => p.id === id)?.name.trim();
          const at = name ? rest.toLowerCase().indexOf(name.toLowerCase()) : -1;
          if (!name || at === -1) continue;
          kept.push(id);
          rest = `${rest.slice(0, at)},${rest.slice(at + name.length)}`;
        }
        person_ids = kept;
        for (const name of splitNames(rest)) {
          const existing = people.find((p) => p.name.trim().toLowerCase() === name.toLowerCase());
          const id = existing ? existing.id : (await createPerson(supabase, emptyPerson(name))).id;
          if (!person_ids.includes(id)) person_ids.push(id);
        }
      }
      const input = {
        title,
        icon,
        one_liner: oneLiner,
        notes,
        person_ids,
        start_month: start,
        end_month: end,
      };
      if (goal) await updateGoal(supabase, goal.id, input);
      else await createGoal(supabase, input);
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["goals"] }),
        queryClient.invalidateQueries({ queryKey: ["people"] }),
      ]);
      toast.success(goal ? "Goal saved" : "Goal added");
      onSaved();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save the goal"),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (title.trim() && !spanProblem && !save.isPending) save.mutate();
  };

  return (
    <SidePage open={target !== null} onClose={onClose}>
      <form onSubmit={onSubmit} className="flex min-h-full flex-col px-8 pt-12 sm:px-14">
        <SheetTitle className="sr-only">{goal ? "Edit goal" : "New goal"}</SheetTitle>
        {goal?.image_url ? (
          <GoalIcon icon={icon} imageUrl={goal.image_url} className="size-14" />
        ) : (
          <EmojiField value={icon} onChange={setIcon} />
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
              aria-label="Picture for this goal"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) picture.mutate(file);
              }}
            />
          </div>
        )}
        <input
          aria-label="Goal"
          required
          autoFocus
          maxLength={200}
          autoComplete="off"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Untitled goal"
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
            onChange={(e) => setOneLiner(e.target.value)}
            className="h-8 min-w-0 w-full rounded-sm border-0 bg-transparent px-1 outline-hidden hover:bg-accent/50 focus-visible:bg-accent/50"
          />
          <span className="text-muted-foreground">Timeline</span>
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
            <MonthPicker label="Starts" value={start} onChange={setStart} />
            <span className="text-muted-foreground">–</span>
            <MonthPicker label="Ends" value={end} onChange={setEnd} />
          </div>
          {spanProblem && <p className="col-start-2 text-xs text-danger">{spanProblem}</p>}
          {!redact.on && (
            <>
              <label htmlFor="goal-with" className="text-muted-foreground">
                With
              </label>
              <NamesField value={withNames} onChange={setWithNames} people={people} />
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
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Write anything about this goal…"
            className="mt-6 min-h-[50vh] w-full flex-1 resize-none border-0 bg-transparent text-[15px] leading-7 outline-hidden placeholder:text-muted-foreground/60"
          />
        )}
        <div className="sticky bottom-0 -mx-8 flex justify-end gap-2 border-t border-border bg-background px-8 py-3 sm:-mx-14 sm:px-14">
          <Button type="button" variant="ghost" onClick={onClose}>
            Close
          </Button>
          <Button type="submit" disabled={save.isPending || !title.trim() || Boolean(spanProblem)}>
            {save.isPending ? "Saving…" : goal ? "Save goal" : "Add goal"}
          </Button>
        </div>
      </form>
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
