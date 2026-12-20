import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

/**
 * Serialises saves for one open editor. A slow older save cannot replace a newer one.
 * A changed value is kept on blur/close too; a failed save stays dirty for the next try.
 */
export function useAutosave<T>(initial: T, save: (value: T) => Promise<void>) {
  const latest = useRef(initial);
  const saved = useRef(JSON.stringify(initial));
  const saveRef = useRef(save);
  saveRef.current = save;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const running = useRef(false);
  const mounted = useRef(true);
  const [status, setStatus] = useState<"idle" | "saving" | "saved">("idle");

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (running.current) return;
    running.current = true;
    try {
      while (saved.current !== JSON.stringify(latest.current)) {
        const value = latest.current;
        const encoded = JSON.stringify(value);
        if (mounted.current) setStatus("saving");
        await saveRef.current(value);
        saved.current = encoded;
      }
      if (mounted.current) setStatus("saved");
    } catch (e) {
      if (mounted.current) setStatus("idle");
      toast.error(e instanceof Error ? e.message : "Could not save the notes");
    } finally {
      running.current = false;
    }
  }, []);

  const change = useCallback(
    (value: T) => {
      latest.current = value;
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), 600);
    },
    [flush],
  );

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
      void flush();
    };
  }, [flush]);

  return { change, flush, status };
}
