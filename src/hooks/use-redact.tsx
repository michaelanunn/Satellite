import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { maskText } from "@/lib/core/redact";

interface RedactState {
  on: boolean;
  toggle: () => void;
  /** A person's name. Private view keeps names visible. */
  name: (id: string, real: string) => string;
  /** Free text (notes, handles, cities, tags), masked while the private view is on. */
  text: (real: string) => string;
  /** A relationship group title, shown as dots while the private view is on. */
  title: (real: string) => string;
}

const RedactContext = createContext<RedactState | null>(null);
const KEY = "index-cards:private-view";

export function RedactProvider({ children }: { children: ReactNode }) {
  const [on, setOn] = useState(false);

  useEffect(() => {
    setOn(window.localStorage.getItem(KEY) === "1");
  }, []);

  const toggle = useCallback(() => {
    setOn((prev) => {
      window.localStorage.setItem(KEY, prev ? "0" : "1");
      return !prev;
    });
  }, []);

  const value = useMemo<RedactState>(
    () => ({
      on,
      toggle,
      name: (_id, real) => real,
      text: (real) => (on ? maskText(real) : real),
      title: (real) => (on ? "••••" : real),
    }),
    [on, toggle],
  );

  return <RedactContext.Provider value={value}>{children}</RedactContext.Provider>;
}

export function useRedact(): RedactState {
  const ctx = useContext(RedactContext);
  if (!ctx) throw new Error("useRedact must be used inside RedactProvider");
  return ctx;
}
