import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useAutosave } from "@/hooks/use-autosave";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("editor saves", () => {
  it("saves a newer draft after the slow older save, never at the same time", async () => {
    const first = deferred();
    const saves: string[] = [];
    const save = vi.fn(async (text: string) => {
      saves.push(text);
      if (text === "first") await first.promise;
    });
    const { result } = renderHook(() => useAutosave<string>("", save));
    act(() => {
      result.current.change("first");
      void result.current.flush();
    });
    await waitFor(() => expect(saves).toEqual(["first"]));
    act(() => {
      result.current.change("latest");
      void result.current.flush();
    });
    expect(saves).toEqual(["first"]);
    await act(async () => {
      first.resolve();
      await first.promise;
    });
    await waitFor(() => expect(saves).toEqual(["first", "latest"]));
    expect(result.current.status).toBe("saved");
  });

  it("keeps the draft when its owner stays mounted while Private view hides the UI", async () => {
    const first = deferred();
    const save = vi.fn(async () => first.promise);
    const { result, rerender } = renderHook(
      ({ hidden }) => ({ hidden, autosave: useAutosave("older saved notes", save) }),
      { initialProps: { hidden: false } },
    );
    act(() => {
      result.current.autosave.change("new notes");
      void result.current.autosave.flush();
    });
    rerender({ hidden: true });
    rerender({ hidden: false });
    await act(async () => {
      first.resolve();
      await first.promise;
    });
    await waitFor(() => expect(result.current.autosave.status).toBe("saved"));
    expect(save).toHaveBeenCalledExactlyOnceWith("new notes");
  });

  it("flushes the last change when the page closes", async () => {
    const save = vi.fn(async (_text: string) => {});
    const { result, unmount } = renderHook(() => useAutosave<string>("", save));
    act(() => result.current.change("the last sentence"));
    unmount();
    await waitFor(() => expect(save).toHaveBeenCalledExactlyOnceWith("the last sentence"));
  });
});
