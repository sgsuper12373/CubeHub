"use client";

import { Check, Loader2 } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Textarea } from "@/components/ui/textarea";
import { sendFeedback } from "@/lib/feedback/actions";
import { FEEDBACK_MAX } from "@/lib/feedback/limits";
import { useFeedbackStore } from "@/stores/feedback-store";
import { useOverlayLock } from "@/stores/overlay-store";

const MD_QUERY = "(min-width: 768px)";
function subscribeMd(onChange: () => void) {
  const q = window.matchMedia(MD_QUERY);
  q.addEventListener("change", onChange);
  return () => q.removeEventListener("change", onChange);
}

/**
 * The beta Feedback form (docs/batch-plan-2026-11-29.md → W1 step 4): a sheet
 * from the right on desktop and from the bottom on phones, opened from the
 * sidebar, the More sheet or Ctrl/⌘+K. The page it was opened on goes with
 * the note, so "this is broken" has a place.
 */
export function FeedbackDialog() {
  const open = useFeedbackStore((s) => s.open);
  const setOpen = useFeedbackStore((s) => s.setOpen);
  const pathname = usePathname();
  const wide = useSyncExternalStore(subscribeMd, () => window.matchMedia(MD_QUERY).matches, () => true);
  const [message, setMessage] = useState("");
  const [website, setWebsite] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  useOverlayLock(open);

  const close = (next: boolean) => {
    setOpen(next);
    if (!next && sent) {
      setSent(false);
      setMessage("");
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await sendFeedback({ message, page: pathname, website });
    setBusy(false);
    if (res.ok) setSent(true);
    else setError(res.error);
  };

  const left = FEEDBACK_MAX - message.trim().length;

  return (
    <Sheet open={open} onOpenChange={close}>
      <SheetContent
        side={wide ? "right" : "bottom"}
        className={wide ? "" : "rounded-t-2xl pb-[calc(env(safe-area-inset-bottom)+0.5rem)]"}
      >
        <SheetHeader>
          <SheetTitle>Send feedback</SheetTitle>
          <SheetDescription>
            Something broken, confusing, or missing? Tell us. The page you&apos;re on is sent with it.
          </SheetDescription>
        </SheetHeader>
        {sent ? (
          <div role="status" className="flex flex-col items-start gap-3 px-4">
            <p className="flex items-center gap-2 font-medium text-foreground">
              <Check className="size-4 text-primary" aria-hidden />
              Thanks! We read every note.
            </p>
            <Button variant="outline" onClick={() => close(false)}>
              Close
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} aria-label="Feedback" className="flex flex-col gap-3 px-4">
            <Label htmlFor="feedback-message">Your note</Label>
            <Textarea
              id="feedback-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={6}
              maxLength={FEEDBACK_MAX + 200}
              placeholder="The timer froze when I…"
              aria-describedby="feedback-count"
              autoFocus
            />
            {/* Honeypot: hidden from people and screen readers; bots fill it in. */}
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              className="absolute -left-[9999px] h-px w-px opacity-0"
            />
            <p id="feedback-count" className={left < 0 ? "text-xs text-destructive" : "text-xs text-muted-foreground"}>
              {left < 0 ? `${-left} characters over` : `${left} characters left`}
            </p>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <Button type="submit" disabled={busy || message.trim().length === 0 || left < 0}>
              {busy && <Loader2 className="size-4 animate-spin" aria-hidden />}
              Send
            </Button>
          </form>
        )}
      </SheetContent>
    </Sheet>
  );
}

/**
 * `?feedback=1` (the command palette's "Send feedback") opens the form over
 * the current page, then drops the parameter. Needs a Suspense boundary
 * (useSearchParams).
 */
export function FeedbackUrlOpener() {
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    if (searchParams.get("feedback") !== "1") return;
    useFeedbackStore.getState().setOpen(true);
    const rest = new URLSearchParams(searchParams);
    rest.delete("feedback");
    router.replace(rest.size > 0 ? `${pathname}?${rest}` : pathname, { scroll: false });
  }, [searchParams, pathname, router]);
  return null;
}
