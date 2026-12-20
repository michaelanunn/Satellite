import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useToday } from "@/hooks/use-today";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("person of the day's local date", () => {
  it("changes while Home stays open across the local midnight", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 20, 23, 59, 50));
    const { result } = renderHook(() => useToday());
    expect(result.current).toBe("2026-12-20");
    act(() => vi.advanceTimersByTime(10_500));
    expect(result.current).toBe("2026-12-21");
  });

  it("catches up when a sleeping device's tab becomes visible", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 20, 22, 0, 0));
    const { result } = renderHook(() => useToday());
    vi.setSystemTime(new Date(2026, 11, 21, 9, 0, 0));
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    expect(result.current).toBe("2026-12-21");
  });
});
