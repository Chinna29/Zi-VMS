"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Maximize2, Minimize2 } from "lucide-react";

/**
 * Session-wide intent for the visitor section's kiosk view. Full screen is the
 * DEFAULT — only an explicit "off" (user tapped Exit) disables it until the
 * tab is closed.
 */
export const FOCUS_MODE_KEY = "visitorFocusMode";

export function focusModeWanted() {
  try {
    return sessionStorage.getItem(FOCUS_MODE_KEY) !== "off";
  } catch {
    return true;
  }
}

/**
 * Toggles the distraction-free view for tablet/kiosk use: hides the left
 * sidebar (via the `.focus-mode` body class) and requests browser full screen.
 * The visitor section starts in this mode by default (see the visitors
 * layout); this button is the way out — and back in.
 */
export function FocusModeToggle({ className }: { className?: string }) {
  const [on, setOn] = useState(false);

  async function toggle() {
    const next = !on;
    setOn(next);
    document.body.classList.toggle("focus-mode", next);
    try {
      sessionStorage.setItem(FOCUS_MODE_KEY, next ? "on" : "off");
    } catch {}
    try {
      if (next) {
        await document.documentElement.requestFullscreen?.();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Full screen may be blocked (e.g. iOS Safari) — the sidebar still hides.
    }
  }

  // Reflect the mode applied by the visitors layout (default: on). Pressing
  // Esc exits browser full screen but keeps the kiosk view — the next tap
  // re-enters full screen (see the layout's pointerdown handler).
  useEffect(() => {
    setOn(focusModeWanted() || document.body.classList.contains("focus-mode"));
  }, []);

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      onClick={toggle}
      className={className}
      data-focus-toggle
    >
      {on ? (
        <>
          <Minimize2 className="mr-1.5 size-4" /> Exit Full Screen
        </>
      ) : (
        <>
          <Maximize2 className="mr-1.5 size-4" /> Full Screen
        </>
      )}
    </Button>
  );
}
