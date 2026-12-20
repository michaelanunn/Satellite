import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { EmojiField } from "@/components/emoji-field";
import { emptyPerson } from "@/components/person-fields";
import { PersonName } from "@/components/person-panel";
import { PageHeader, RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { createGoal, deleteGoal, updateGoal } from "@/lib/api/goals";
import { createPerson } from "@/lib/api/people";
import type { Person } from "@/lib/core/types";
import {
  GOAL_ICONS,
  formatGoalSpan,
  formatMonth,
  goalSpanProblem,
  monthOptions,
  splitNames,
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

  const remove = useMutation({
    mutationFn: (id: string) => deleteGoal(supabase, id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["goals"] }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not delete the goal"),
  });

  return (
    <>
      <PageHeader title="Goals" lead="Dreams I have, and who I'm building them with.">
        <Button onClick={() => setEditing("new")}>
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
                  <h2 className="font-display text-xl leading-tight break-words">{g.title}</h2>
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
                    <p className="mt-2 text-sm whitespace-pre-wrap break-words text-muted-foreground">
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
                    onClick={() => setEditing(g)}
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

      <GoalDialog target={editing} people={people} onClose={() => setEditing(null)} />
    </>
  );
}

function GoalDialog({
  target,
  people,
  onClose,
}: {
  target: Goal | "new" | null;
  people: Person[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const redact = useRedact();
  const goal = target === "new" || target === null ? null : target;
  const [title, setTitle] = useState("");
  const [icon, setIcon] = useState<string>(GOAL_ICONS[0]);
  const [notes, setNotes] = useState("");
  const [withNames, setWithNames] = useState("");
  const [start, setStart] = useState<string | null>(null);
  const [end, setEnd] = useState<string | null>(null);
  const spanProblem = goalSpanProblem(start, end);

  useEffect(() => {
    if (target === null) return;
    setTitle(goal?.title ?? "");
    setIcon(goal?.icon ?? GOAL_ICONS[0]);
    setNotes(goal?.notes ?? "");
    setStart(goal?.start_month ?? null);
    setEnd(goal?.end_month ?? null);
    const names = (goal?.person_ids ?? []).flatMap((id) => {
      const p = people.find((x) => x.id === id);
      return p ? [p.name] : [];
    });
    setWithNames(names.join(", "));
    // Prefill only when the dialog opens.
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
      onClose();
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save the goal"),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (title.trim() && !spanProblem && !save.isPending) save.mutate();
  };

  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <form onSubmit={onSubmit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">
              {goal ? "Edit goal" : "New goal"}
            </DialogTitle>
            <DialogDescription className="sr-only">
              A dream, its icon and the people you are working on it with.
            </DialogDescription>
          </DialogHeader>
          <EmojiField value={icon} onChange={setIcon} quick={GOAL_ICONS} />
          <div className="grid gap-1.5">
            <Label htmlFor="goal-title">Goal</Label>
            <Input
              id="goal-title"
              required
              autoFocus
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Musie app"
              className="bg-card"
            />
          </div>
          <div className="grid gap-1.5">
            <span className="text-sm font-medium">Timeline</span>
            <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
              <MonthSelect label="Starts" value={start} onChange={setStart} />
              <span className="text-muted-foreground">–</span>
              <MonthSelect label="Ends" value={end} onChange={setEnd} />
            </div>
            {spanProblem && <p className="text-xs text-danger">{spanProblem}</p>}
          </div>
          {!redact.on && (
            <div className="grid gap-1.5">
              <Label htmlFor="goal-with">Working on it with</Label>
              <Input
                id="goal-with"
                value={withNames}
                onChange={(e) => setWithNames(e.target.value)}
                placeholder="Carl Perry"
                autoComplete="off"
                className="bg-card"
              />
              <p className="text-xs text-muted-foreground">
                Separate names with commas. A name you don't have yet gets its own card.
              </p>
            </div>
          )}
          {!redact.on && (
            <div className="grid gap-1.5">
              <Label htmlFor="goal-notes">Notes</Label>
              <Textarea
                id="goal-notes"
                rows={3}
                maxLength={4000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="bg-card text-sm"
              />
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={save.isPending || !title.trim() || Boolean(spanProblem)}
            >
              {save.isPending ? "Saving…" : goal ? "Save goal" : "Add goal"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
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
  const months = monthOptions(new Date().getFullYear(), 1, 10);
  // A month saved outside the offered years still has to show.
  const options = value && !months.includes(value) ? [value, ...months].sort() : months;
  return (
    <Select value={value ?? NO_MONTH} onValueChange={(v) => onChange(v === NO_MONTH ? null : v)}>
      <SelectTrigger aria-label={label} className="bg-card">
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
