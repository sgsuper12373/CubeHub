import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { FeedbackDialog } from "@/components/layout/feedback-dialog";
import { sendFeedback } from "@/lib/feedback/actions";
import { cleanPage, feedbackProblem, senderHash } from "@/lib/feedback/validate";
import { staticCommands } from "@/lib/palette";
import { useFeedbackStore } from "@/stores/feedback-store";

vi.mock("@/lib/feedback/actions", () => ({ sendFeedback: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/timer",
  useRouter: () => ({ replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
const action = vi.mocked(sendFeedback);

describe("feedback rules", () => {
  it("needs a few words and at most 2,000 characters", () => {
    expect(feedbackProblem("   ")).toBe("Write a few words first.");
    expect(feedbackProblem(42)).toBe("Write a few words first.");
    expect(feedbackProblem("x".repeat(2001))).toMatch(/under 2,000/);
    expect(feedbackProblem("  The timer froze  ")).toBeNull();
  });
  it("hashes the sender with the day: 64 hex, stable within a day, different across days", () => {
    const a = senderHash("1.2.3.4", "2026-11-29");
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(senderHash("1.2.3.4", "2026-11-29")).toBe(a);
    expect(senderHash("1.2.3.4", "2026-11-30")).not.toBe(a);
    expect(a).not.toContain("1.2.3.4");
  });
  it("keeps only a path from this site", () => {
    expect(cleanPage("/timer?daily=2026-11-29#x")).toBe("/timer");
    expect(cleanPage("https://evil.example/x")).toBe("");
    expect(cleanPage("//evil.example")).toBe("");
    expect(cleanPage(undefined)).toBe("");
  });
  it("the command palette can open it", () => {
    expect(staticCommands([], null).find((c) => c.label === "Send feedback")).toMatchObject({ href: "?feedback=1" });
  });
});

describe("FeedbackDialog", () => {
  beforeAll(() => {
    window.matchMedia ??= ((q: string) => ({
      matches: true,
      media: q,
      addEventListener: () => {},
      removeEventListener: () => {},
    })) as unknown as typeof window.matchMedia;
  });
  afterEach(() => {
    vi.clearAllMocks();
    act(() => useFeedbackStore.getState().setOpen(false));
  });

  function openForm() {
    render(<FeedbackDialog />);
    act(() => useFeedbackStore.getState().setOpen(true));
  }

  it("sends the note with the page it was opened on, then thanks you", async () => {
    action.mockResolvedValue({ ok: true });
    openForm();
    const send = await screen.findByRole("button", { name: "Send" });
    expect(send).toHaveProperty("disabled", true);
    fireEvent.change(screen.getByLabelText("Your note"), { target: { value: "Stats graph is blank" } });
    await act(async () => {
      fireEvent.click(send);
    });
    expect(action).toHaveBeenCalledWith({ message: "Stats graph is blank", page: "/timer", website: "" });
    await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Thanks!"));
  });

  it("shows the server's reason and keeps the note", async () => {
    action.mockResolvedValue({ ok: false, error: "You've sent 5 notes today. Thanks! Try again tomorrow." });
    openForm();
    fireEvent.change(await screen.findByLabelText("Your note"), { target: { value: "one more" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Send" }));
    });
    await waitFor(() => expect(screen.getByRole("alert").textContent).toMatch(/5 notes today/));
    expect((screen.getByLabelText("Your note") as HTMLTextAreaElement).value).toBe("one more");
  });

  it("counts down and blocks a note that's too long", async () => {
    openForm();
    fireEvent.change(await screen.findByLabelText("Your note"), { target: { value: "x".repeat(2005) } });
    expect(screen.getByText("5 characters over")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Send" })).toHaveProperty("disabled", true);
  });
});
