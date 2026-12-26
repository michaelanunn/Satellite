import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProjectDateField, ProjectDateRange } from "@/components/project-date-picker";

afterEach(() => cleanup());

describe("project date calendar", () => {
  it("opens a calendar from an empty start date and saves the picked day", () => {
    const onChange = vi.fn();
    render(<ProjectDateField label="Start date" value={null} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Start date" }));
    expect(screen.getByRole("button", { name: "Today" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Today" }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]?.[0]).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("opens a Notion-style range calendar with an end date switch", () => {
    const onChange = vi.fn();
    render(<ProjectDateRange start="2026-12-25" end={null} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: "Project dates" }));
    expect(screen.getByText("End date")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("switch"));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Due date" })).toBeInTheDocument();
  });
});
