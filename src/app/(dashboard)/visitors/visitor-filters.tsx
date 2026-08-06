"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Search, X } from "lucide-react";

const PERIODS = [
  { value: "today", label: "Today" },
  { value: "week", label: "This Week" },
  { value: "month", label: "This Month" },
  { value: "custom", label: "Custom Range" },
  { value: "all", label: "All Time" },
];

export function VisitorFilters() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const period = params.get("period") || "today";
  const [search, setSearch] = useState(params.get("search") || "");
  const [from, setFrom] = useState(params.get("from") || "");
  const [to, setTo] = useState(params.get("to") || "");

  function apply(next: Record<string, string>) {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    // Shared between the /visitors and /employees registers — stay on the
    // register that is currently open.
    router.push(`${pathname}?${sp.toString()}`);
  }

  function onPeriodChange(value: string) {
    // Reset custom dates when leaving custom mode.
    if (value === "custom") apply({ period: value });
    else apply({ period: value, from: "", to: "" });
  }

  const selectClass =
    "flex h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 sm:w-auto";

  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
      <div className="space-y-1">
        <label className="text-xs font-medium text-muted-foreground">Period</label>
        <select
          className={selectClass}
          value={period}
          onChange={(e) => onPeriodChange(e.target.value)}
        >
          {PERIODS.map((p) => (
            <option key={p.value} value={p.value}>{p.label}</option>
          ))}
        </select>
      </div>

      {period === "custom" && (
        <>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">From</label>
            <Input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              onBlur={() => apply({ from })}
              className="w-full sm:w-40"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-muted-foreground">To</label>
            <Input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              onBlur={() => apply({ to })}
              className="w-full sm:w-40"
            />
          </div>
        </>
      )}

      <form
        className="flex flex-1 items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          apply({ search });
        }}
      >
        <div className="flex-1 space-y-1">
          <label className="text-xs font-medium text-muted-foreground">Search</label>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Name, phone or purpose"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8"
            />
          </div>
        </div>
        <Button type="submit" variant="outline" size="sm">Search</Button>
        {(search || params.get("search")) && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => { setSearch(""); apply({ search: "" }); }}
          >
            <X className="size-4" />
          </Button>
        )}
      </form>
    </div>
  );
}
