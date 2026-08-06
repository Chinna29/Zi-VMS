"use client";

import { useEffect } from "react";
import { focusModeWanted } from "@/components/visitors/focus-mode-toggle";

/**
 * Layout for the visitor section. Focus mode (hidden sidebar + full screen) is
 * ON BY DEFAULT for kiosk/tablet use — the toggle at the top right exits it,
 * and that choice sticks for the rest of the browser session. When the user
 * navigates away from /visitors entirely, this layout unmounts and restores
 * the normal chrome so other sections are never left with a hidden sidebar.
 */
export default function VisitorsLayout({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    // Apply the kiosk view immediately (default: on). Browser full screen
    // cannot be requested without a user gesture, so it is requested on the
    // first tap/click below instead.
    if (focusModeWanted()) {
      document.body.classList.add("focus-mode");
    }

    function onPointerDown(e: PointerEvent) {
      // The toggle button manages full screen itself — don't fight it.
      if ((e.target as Element | null)?.closest?.("[data-focus-toggle]")) return;
      // Never re-request full screen when a text field is being tapped or is
      // focused — on Android tablets the fullscreen transition dismisses the
      // on-screen keyboard, making typing impossible.
      const isEditable = (el: Element | null) =>
        !!el && !!el.closest?.("input, textarea, select, [contenteditable]");
      if (isEditable(e.target as Element | null) || isEditable(document.activeElement)) return;
      if (document.body.classList.contains("focus-mode") && !document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      }
    }
    document.addEventListener("pointerdown", onPointerDown);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.body.classList.remove("focus-mode");
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []);

  return <>{children}</>;
}
