"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { IdCard, Loader2, RefreshCw, AlertCircle } from "lucide-react";

const REFRESH_LOCK_SECONDS = 20;

interface IdCardAssignerProps {
  /** Which physical card set to draw from. */
  type: "VISITOR" | "EMPLOYEE";
  /** Fetch/show a number only once the visitor has been identified. */
  active: boolean;
  value: number | null;
  onChange: (n: number | null) => void;
}

/**
 * Assigns a physical ID card number from the pool (Visitor ID or Temp ID set).
 * A random available number appears once `active` turns true. If that physical
 * card is missing at the desk, the refresh button (unlocked after 20 seconds)
 * fetches a different number. The number is finalized server-side at check-in
 * and returns to the pool when the holder checks out.
 */
export function IdCardAssigner({ type, active, value, onChange }: IdCardAssignerProps) {
  const [loading, setLoading] = useState(false);
  const [poolEmpty, setPoolEmpty] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const label = type === "EMPLOYEE" ? "Temp ID" : "Visitor ID";

  const startCooldown = useCallback(() => {
    setCooldown(REFRESH_LOCK_SECONDS);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setCooldown((s) => {
        if (s <= 1 && timerRef.current) clearInterval(timerRef.current);
        return Math.max(0, s - 1);
      });
    }, 1000);
  }, []);

  const fetchNumber = useCallback(
    async (exclude?: number | null) => {
      setLoading(true);
      setPoolEmpty(false);
      try {
        const params = new URLSearchParams({ type });
        if (exclude) params.set("exclude", String(exclude));
        const res = await fetch(`/api/visitors/next-id?${params}`);
        const data = await res.json();
        if (!res.ok || data.number === null) {
          setPoolEmpty(true);
          onChange(null);
        } else {
          onChange(data.number);
          startCooldown();
        }
      } catch {
        setPoolEmpty(true);
        onChange(null);
      } finally {
        setLoading(false);
      }
    },
    [type, onChange, startCooldown]
  );

  // Fetch once when the form becomes "identified"; reset when it deactivates
  // or the entry type switches (different physical card set).
  useEffect(() => {
    if (active && value === null && !loading && !poolEmpty) {
      fetchNumber();
    }
    if (!active && (value !== null || poolEmpty)) {
      onChange(null);
      setPoolEmpty(false);
      setCooldown(0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, type]);

  useEffect(() => () => {
    if (timerRef.current) clearInterval(timerRef.current);
  }, []);

  if (!active) {
    return (
      <div className="flex h-10 items-center rounded-md border border-dashed px-3">
        <p className="text-xs text-muted-foreground">
          Assigned once the {type === "EMPLOYEE" ? "employee number and name are entered" : "name is entered"}
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-10 items-center gap-2 rounded-md border bg-muted/30 px-3">
      {loading ? (
        <span className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" /> Picking…
        </span>
      ) : poolEmpty ? (
        <span className="flex items-center gap-1.5 text-xs text-destructive">
          <AlertCircle className="size-4 shrink-0" /> All cards issued
        </span>
      ) : (
        <span className="flex items-center gap-2">
          <IdCard className="size-4 shrink-0 text-primary" />
          <span className="text-sm">Collect card</span>
          <span className="rounded-md bg-primary px-2.5 py-0.5 text-base font-bold text-primary-foreground">
            {value}
          </span>
        </span>
      )}

      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="ml-auto size-8 p-0"
        disabled={loading || cooldown > 0}
        onClick={() => fetchNumber(value)}
        title={cooldown > 0 ? `New number available in ${cooldown}s` : "Get a new number (card missing)"}
      >
        {cooldown > 0 ? (
          <span className="text-xs tabular-nums text-muted-foreground">{cooldown}</span>
        ) : (
          <RefreshCw className="size-4" />
        )}
      </Button>
    </div>
  );
}
