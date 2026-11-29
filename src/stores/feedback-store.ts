import { create } from "zustand";

/** Whether the feedback form is open: the sidebar, the More sheet and Ctrl/⌘+K open it. */
export const useFeedbackStore = create<{ open: boolean; setOpen(open: boolean): void }>()((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));
