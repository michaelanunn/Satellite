import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState, type ChangeEvent } from "react";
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
import { supabase } from "@/integrations/supabase/client";
import { exportMarkdown, importCards } from "@/lib/api/transfer";
import { parseCardsMarkdown, type ParsedMarkdown } from "@/lib/core/markdown";
import { downloadText, todayIso } from "@/lib/format";

const link = "text-muted-foreground underline-offset-2 hover:text-foreground hover:underline";

/** Export everything to a Markdown file, or bring such a file back in. */
export function TransferLinks() {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<ParsedMarkdown | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const exportAll = useMutation({
    mutationFn: () => exportMarkdown(supabase, todayIso()),
    onSuccess: (md) => {
      downloadText(md, `satellite-${todayIso()}.md`, "text/markdown;charset=utf-8");
      toast.success("Export downloaded");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Export failed"),
  });

  const runImport = useMutation({
    mutationFn: (parsed: ParsedMarkdown) => importCards(supabase, parsed.cards),
    onSuccess: async (s) => {
      await queryClient.invalidateQueries();
      setPending(null);
      toast.success(
        `Imported ${s.cardsCreated} new people and ${s.entriesAdded} entries` +
          (s.cardsMatched || s.entriesSkipped
            ? ` (${s.cardsMatched} already existed, ${s.entriesSkipped} entries skipped as duplicates)`
            : ""),
      );
    },
    onError: async (e) => {
      await queryClient.invalidateQueries();
      toast.error(e instanceof Error ? e.message : "Import failed");
    },
  });

  const onFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 5_000_000)
      return void toast.error("That file is too large to import (5 MB limit).");
    const parsed = parseCardsMarkdown(await file.text());
    if (parsed.cards.length === 0)
      return void toast.error("No people found. The file needs one “## Name” heading per person.");
    setPending(parsed);
  };

  const entries = pending?.cards.reduce((n, c) => n + c.entries.length, 0) ?? 0;

  return (
    <>
      <button type="button" className={link} onClick={() => fileRef.current?.click()}>
        Import
      </button>
      <input
        ref={fileRef}
        type="file"
        accept=".md,.markdown,.txt,text/markdown,text/plain"
        className="sr-only"
        onChange={onFile}
        aria-label="Markdown file to import"
        tabIndex={-1}
      />
      <button
        type="button"
        className={link}
        onClick={() => exportAll.mutate()}
        disabled={exportAll.isPending}
      >
        {exportAll.isPending ? "Exporting…" : "Export"}
      </button>

      <Dialog
        open={pending !== null}
        onOpenChange={(o) => !o && !runImport.isPending && setPending(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Import these people?</DialogTitle>
            <DialogDescription>
              The file holds {pending?.cards.length ?? 0} people and {entries} log entries. People
              you already have (same name and handle) are reused, and entries already in their log
              are skipped.
            </DialogDescription>
          </DialogHeader>
          {pending && pending.warnings.length > 0 && (
            <ul className="max-h-40 list-disc overflow-y-auto rounded-sm bg-caution-soft py-2 pr-3 pl-7 text-sm text-caution">
              {pending.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setPending(null)}
              disabled={runImport.isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={() => pending && runImport.mutate(pending)}
              disabled={runImport.isPending}
            >
              {runImport.isPending ? "Importing…" : "Import"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
