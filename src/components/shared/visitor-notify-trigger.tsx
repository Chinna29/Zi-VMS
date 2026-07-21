"use client";

import { useEffect } from "react";

/**
 * Fires the visitor-overstay check once per browser session — the fallback
 * for the daily cron (which only runs on production deployments).
 */
export function VisitorNotifyTrigger() {
  useEffect(() => {
    const key = "notify-checked";
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");

    fetch("/api/visitors/notify-pending").catch(() => {
      // Silently ignore — this is a background check.
    });
  }, []);

  return null;
}
