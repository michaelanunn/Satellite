import { Trash2 } from "lucide-react";
import { GoalIcon } from "@/components/goal-icon";
import { PersonName } from "@/components/person-panel";
import { Button } from "@/components/ui/button";
import { useRedact } from "@/hooks/use-redact";
import type { Person } from "@/lib/core/types";
import { formatGoalSpan, type Goal } from "@/lib/core/world";

export function GoalCards({
  goals,
  people,
  hidden,
  onOpen,
  onDelete,
}: {
  goals: Goal[];
  people: Person[];
  hidden: string[];
  onOpen: (goal: Goal) => void;
  onDelete: (id: string) => void;
}) {
  const redact = useRedact();
  const byId = new Map(people.map((person) => [person.id, person]));
  const shown = goals.filter((goal) => !hidden.includes(goal.id));

  if (goals.length === 0) {
    return <p className="text-sm text-muted-foreground">No goals yet.</p>;
  }

  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {shown.map((goal) => {
        const withPeople = goal.person_ids.flatMap((id) => {
          const person = byId.get(id);
          return person ? [person] : [];
        });
        const title = redact.title(goal.title);
        return (
          <li
            key={goal.id}
            onClick={() => onOpen(goal)}
            className="index-card flex cursor-pointer gap-3 p-4 transition-colors hover:bg-accent/40"
          >
            <GoalIcon icon={goal.icon} imageUrl={goal.image_url} className="size-9 text-3xl" />
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-xl leading-tight break-words">
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onOpen(goal);
                  }}
                  className="cursor-pointer text-left underline-offset-4 hover:underline"
                >
                  {title}
                </button>
              </h2>
              {goal.one_liner && (
                <p className="mt-1 overflow-x-auto whitespace-nowrap text-sm text-muted-foreground">
                  {redact.text(goal.one_liner)}
                </p>
              )}
              {(goal.start_month || goal.end_month) && (
                <p className="mt-0.5 font-mono text-xs text-muted-foreground">
                  {formatGoalSpan(goal.start_month, goal.end_month)}
                </p>
              )}
              {withPeople.length > 0 && (
                <p
                  className="mt-1 text-sm text-muted-foreground"
                  onClick={(event) => event.stopPropagation()}
                >
                  {withPeople.map((person, index) => (
                    <span key={person.id}>
                      {index > 0 && ", "}
                      <PersonName
                        id={person.id}
                        name={person.name}
                        className="text-foreground underline-offset-2 hover:underline"
                      />
                    </span>
                  ))}
                </p>
              )}
              {goal.notes && (
                <p className="mt-2 line-clamp-3 text-sm whitespace-pre-wrap break-words text-muted-foreground">
                  {redact.text(goal.notes)}
                </p>
              )}
            </div>
            <div className="flex shrink-0 flex-col gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                aria-label={`Delete ${title}`}
                onClick={(event) => {
                  event.stopPropagation();
                  onDelete(goal.id);
                }}
              >
                <Trash2 />
              </Button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
