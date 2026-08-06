"use client";

import { useEffect } from "react";
import { focusModeWanted } from "@/components/visitors/focus-mode-toggle";

/**
 * Kiosk layout for the server-room door tablet — same focus-mode behaviour as
 * the visitor section: chrome hidden by default, full screen on first tap.
 */
export default function ServerRoomAccessLayout({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (focusModeWanted()) {
      document.body.classList.add("focus-mode");
    }

    function onPointerDown(e: PointerEvent) {
      if ((e.target as Element | null)?.closest?.("[data-focus-toggle]")) return;
      // Don't re-request full screen around text fields — the transition
      // dismisses the on-screen keyboard on Android tablets.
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
