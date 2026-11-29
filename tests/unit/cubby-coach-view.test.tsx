import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { InspectionCoach } from "@/components/cubby/inspection-coach";
import { DEFAULT_SETTINGS } from "@/lib/companion/settings";
import { useCompanionStore } from "@/stores/companion-store";
import { useTimerStore } from "@/stores/timer-store";

describe("InspectionCoach", () => {
  afterEach(() => {
    vi.useRealTimers();
    act(() => useTimerStore.setState({ phase: "idle", inspectionStartedAt: null }));
  });

  it("counts from the timer's own clock (performance.now), so it starts at the first hint", () => {
    vi.useFakeTimers();
    act(() => useCompanionStore.getState().hydrate({ settings: { ...DEFAULT_SETTINGS, inspectionCoach: true }, tours: {} }));
    render(<InspectionCoach />);
    act(() => useTimerStore.setState({ phase: "inspecting", inspectionStartedAt: performance.now() }));
    act(() => vi.advanceTimersByTime(300));
    expect(screen.getByRole("status").textContent).toContain("Find your cross");
    act(() => vi.advanceTimersByTime(8000));
    expect(screen.getByRole("status").textContent).toContain("8 seconds");
    act(() => useTimerStore.setState({ phase: "running", inspectionStartedAt: null }));
    expect(screen.queryByRole("status")).toBeNull();
  });
});
