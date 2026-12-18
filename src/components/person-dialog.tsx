import { useEffect, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PersonFields, emptyPerson } from "@/components/person-fields";
import { StatusBadge } from "@/components/badges";
import { supabase } from "@/integrations/supabase/client";
import { createPerson, updatePerson } from "@/lib/api/people";
import { DUPLICATE_SCORE, type Person, type PersonInput } from "@/lib/core/types";
import { peopleSearchQuery } from "@/lib/queries";
import { useDebounced } from "@/hooks/use-debounced";
import { useRedact } from "@/hooks/use-redact";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Existing card to edit; omit to create a new one. */
  person?: Person;
  onSaved?: (person: Person) => void;
}

export function PersonDialog({ open, onOpenChange, person, onSaved }: Props) {
  const queryClient = useQueryClient();
  const redact = useRedact();
  const [draft, setDraft] = useState<PersonInput>(emptyPerson());

  useEffect(() => {
    if (!open) return;
    setDraft(
      person
        ? {
            name: person.name,
            handle: person.handle,
            city: person.city,
            lane: person.lane,
            status: person.status,
            tags: person.tags,
          }
        : emptyPerson(),
    );
  }, [open, person]);

  const nameQuery = useDebounced(draft.name.trim(), 250);
  const matches = useQuery({
    ...peopleSearchQuery(nameQuery),
    enabled: open && !person && nameQuery.length >= 2,
  });
  const duplicates = (matches.data ?? []).filter((m) => m.score >= DUPLICATE_SCORE);

  const save = useMutation({
    mutationFn: (input: PersonInput) =>
      person ? updatePerson(supabase, person.id, input) : createPerson(supabase, input),
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries();
      toast.success(person ? "Card saved" : "Card created");
      onOpenChange(false);
      onSaved?.(saved);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Could not save the card"),
  });

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) return;
    save.mutate(draft);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <form onSubmit={onSubmit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">
              {person ? "Edit card" : "New card"}
            </DialogTitle>
            <DialogDescription>
              {person
                ? "Changing the status is recorded in this card's history."
                : "Existing cards with a similar name show up as you type."}
            </DialogDescription>
          </DialogHeader>
          <PersonFields idPrefix="person-dialog" value={draft} onChange={setDraft} />
          {duplicates.length > 0 && (
            <div className="rounded-sm border-l-4 border-caution bg-caution-soft px-3 py-2 text-sm text-caution">
              <p className="font-medium">Possible duplicate — you may already have this card:</p>
              <ul className="mt-1.5 grid gap-1">
                {duplicates.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center gap-2">
                    <Link
                      to="/cards/$personId"
                      params={{ personId: m.id }}
                      onClick={() => onOpenChange(false)}
                      className="font-medium underline underline-offset-2"
                    >
                      {redact.name(m.id, m.name)}
                    </Link>
                    <StatusBadge status={m.status} />
                    {m.fired_count > 0 && <span className="text-xs">fired ×{m.fired_count}</span>}
                  </li>
                ))}
              </ul>
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending || !draft.name.trim()}>
              {save.isPending
                ? "Saving…"
                : person
                  ? "Save card"
                  : duplicates.length > 0
                    ? "Create anyway"
                    : "Create card"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
