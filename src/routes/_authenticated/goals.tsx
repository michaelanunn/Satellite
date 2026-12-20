import { createFileRoute, useBlocker } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type FormEvent, type RefObject } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmojiField } from "@/components/emoji-field";
import { emptyPerson } from "@/components/person-fields";
import { PersonName } from "@/components/person-panel";
import { PageHeader, RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SheetTitle } from "@/components/ui/sheet";
import { SidePage } from "@/components/side-page";
import { supabase } from "@/integrations/supabase/client";
import { createGoal, deleteGoal, updateGoal } from "@/lib/api/goals";
import { createPerson } from "@/lib/api/people";
import type { Person } from "@/lib/core/types";
import {
  GOAL_ICON_DEFAULT,
  GOAL_NOTES_MAX,
  formatGoalSpan,
  formatMonth,
  goalSpanProblem,
  splitNames,
  timelineMonths,
  type Goal,
} from "@/lib/core/world";
import { allPeopleQuery, goalsQuery } from "@/lib/queries";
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
    ]),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: GoalsPage,
});

function GoalsPage() {
  const { data: goals } = useSuspenseQuery(goalsQuery());
  const { data: people } = useSuspenseQuery(allPeopleQuery());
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

  return (
    <>
      <PageHeader title="Goals" lead="Dreams I have, and who I'm building them with.">
        <Button onClick={() => edit("new")}>
          <Plus />
          New goal
        </Button>
      </PageHeader>

      {goals.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nothing here yet. Add your first dream — for example “Musie app”, with Carl Perry.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {goals.map((g) => {
            const withPeople = g.person_ids.flatMap((id) => {
              const p = byId.get(id);
              return p ? [p] : [];
            });
            return (
              <li key={g.id} className="index-card flex gap-3 p-4">
                <span className="text-3xl leading-none" aria-hidden="true">
                  {g.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="font-display text-xl leading-tight break-words">
                    <button
                      type="button"
                      onClick={() => edit(g)}
                      className="cursor-pointer text-left underline-offset-4 hover:underline"
                    >
                      {g.title}
                    </button>
                  </h2>
                  {(g.start_month || g.end_month) && (
                    <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                      {formatGoalSpan(g.start_month, g.end_month)}
                    </p>
                  )}
                  {withPeople.length > 0 && (
                    <p className="mt-1 text-sm text-muted-foreground">
                      with{" "}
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
                    aria-label={`Edit ${g.title}`}
                    onClick={() => edit(g)}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    aria-label={`Delete ${g.title}`}
                    onClick={() => remove.mutate(g.id)}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <GoalPage
        target={editing}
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
  const [notes, setNotes] = useState("");
  const [withNames, setWithNames] = useState("");
  const [start, setStart] = useState<string | null>(null);
  const [end, setEnd] = useState<string | null>(null);
  const spanProblem = goalSpanProblem(start, end);
  const [opened, setOpened] = useState("");
  const current = JSON.stringify([title, icon, notes, withNames, start, end]);
  dirty.current = target !== null && opened !== "" && opened !== current;

  useEffect(() => {
    if (target === null) return;
    setTitle(goal?.title ?? "");
    setIcon(goal?.icon ?? GOAL_ICON_DEFAULT);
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
        goal?.notes ?? "",
        names.join(", "),
        goal?.start_month ?? null,
        goal?.end_month ?? null,
      ]),
    );
    // Prefill only when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target]);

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
      const input = { title, icon, notes, person_ids, start_month: start, end_month: end };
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
        <EmojiField value={icon} onChange={setIcon} />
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
          <span className="text-muted-foreground">Timeline</span>
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
            <MonthSelect label="Starts" value={start} onChange={setStart} />
            <span className="text-muted-foreground">–</span>
            <MonthSelect label="Ends" value={end} onChange={setEnd} />
          </div>
          {spanProblem && <p className="col-start-2 text-xs text-danger">{spanProblem}</p>}
          {!redact.on && (
            <>
              <label htmlFor="goal-with" className="text-muted-foreground">
                With
              </label>
              <input
                id="goal-with"
                value={withNames}
                onChange={(e) => setWithNames(e.target.value)}
                placeholder="Carl Perry, …"
                title="Separate names with commas. A new name gets its own page."
                autoComplete="off"
                className="h-9 w-full rounded-sm border-0 bg-transparent px-1 outline-hidden placeholder:text-muted-foreground/60 hover:bg-accent/50 focus-visible:bg-accent/50"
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

const NO_MONTH = "none";

function MonthSelect({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | null;
  onChange: (month: string | null) => void;
}) {
  const now = new Date();
  // Six months back from today, then the years ahead.
  const months = timelineMonths(now.getFullYear(), now.getMonth() + 1);
  // A month saved outside the offered range still has to show.
  const options = value && !months.includes(value) ? [value, ...months].sort() : months;
  return (
    <Select value={value ?? NO_MONTH} onValueChange={(v) => onChange(v === NO_MONTH ? null : v)}>
      <SelectTrigger aria-label={label} className="h-9 bg-card">
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-72">
        <SelectItem value={NO_MONTH}>{label}: not set</SelectItem>
        {options.map((m) => (
          <SelectItem key={m} value={m}>
            {formatMonth(m)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
