"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Loader2, Search, Users, CheckCircle2, Clock, Percent, Check, Undo2,
} from "lucide-react";
import { toast } from "sonner";

interface Recipient {
  id: string;
  empId: string;
  name: string;
  department: string | null;
  designation: string | null;
  givenAt: string | null;
  givenByName: string | null;
}

type Filter = "all" | "given" | "pending";

function fmtDateTime(value: string) {
  return new Date(value).toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

export function GiftDetailManager({ giftId }: { giftId: string }) {
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");

  async function load() {
    setLoading(true);
    try {
      const res = await fetch(`/api/gifts/${giftId}`);
      if (res.ok) {
        const data = await res.json();
        setRecipients(data.recipients ?? []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, [giftId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function setGiven(r: Recipient, given: boolean) {
    setBusyId(r.id);
    try {
      const res = await fetch(`/api/gifts/${giftId}/recipients`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientId: r.id, given }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update");
      setRecipients((prev) => prev.map((x) => (x.id === r.id ? data : x)));
      toast.success(given ? `Marked given to ${r.name}` : `Undone for ${r.name}`);
    } catch (e: any) {
      toast.error(e.message || "Something went wrong");
    } finally {
      setBusyId(null);
    }
  }

  const given = recipients.filter((r) => r.givenAt).length;
  const total = recipients.length;
  const pending = total - given;
  const pct = total > 0 ? Math.round((given / total) * 100) : 0;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recipients.filter((r) => {
      if (filter === "given" && !r.givenAt) return false;
      if (filter === "pending" && r.givenAt) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.empId.toLowerCase().includes(q) ||
        (r.department ?? "").toLowerCase().includes(q)
      );
    });
  }, [recipients, query, filter]);

  const stats = [
    { label: "Total Employees", value: total, icon: Users, color: "text-blue-600 bg-blue-50" },
    { label: "Received", value: given, icon: CheckCircle2, color: "text-green-600 bg-green-50" },
    { label: "Yet to Receive", value: pending, icon: Clock, color: "text-amber-600 bg-amber-50" },
    { label: "Completion", value: `${pct}%`, icon: Percent, color: "text-violet-600 bg-violet-50" },
  ];

  const filters: { key: Filter; label: string; count: number }[] = [
    { key: "all", label: "All", count: total },
    { key: "pending", label: "Yet to Receive", count: pending },
    { key: "given", label: "Received", count: given },
  ];

  return (
    <div className="space-y-4">
      {/* Dashboard */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardContent className="flex items-center gap-4 p-4">
              <div className={`flex size-10 items-center justify-center rounded-lg ${s.color}`}>
                <s.icon className="size-5" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{s.label}</p>
                <p className="text-xl font-bold">{loading ? "—" : s.value}</p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
            <span>Distribution progress</span>
            <span>{given} of {total} employees</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full transition-all ${pct === 100 ? "bg-green-500" : "bg-cyan-500"}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Filter + search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-lg border bg-muted/40 p-1">
          {filters.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
                filter === f.key
                  ? "bg-background shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {f.label} ({f.count})
            </button>
          ))}
        </div>
        <div className="relative sm:w-72">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search name, emp no, department…"
            className="pl-8"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Emp No</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Designation</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Given On / By</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  <Loader2 className="mx-auto size-5 animate-spin" />
                </TableCell></TableRow>
              ) : visible.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                  {total === 0 ? "No recipients on this gift." : "No employees match the current filter."}
                </TableCell></TableRow>
              ) : (
                visible.map((r) => (
                  <TableRow key={r.id} className={r.givenAt ? "bg-green-50/40" : undefined}>
                    <TableCell className="whitespace-nowrap text-sm font-medium">{r.empId}</TableCell>
                    <TableCell className="font-medium">{r.name}</TableCell>
                    <TableCell className="text-sm">{r.department || "—"}</TableCell>
                    <TableCell className="text-sm">{r.designation || "—"}</TableCell>
                    <TableCell>
                      {r.givenAt ? (
                        <Badge variant="outline" className="border-green-200 bg-green-100 text-green-700">Received</Badge>
                      ) : (
                        <Badge variant="outline" className="border-amber-200 bg-amber-100 text-amber-700">Pending</Badge>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {r.givenAt ? (
                        <>
                          {fmtDateTime(r.givenAt)}
                          {r.givenByName && <span className="block">by {r.givenByName}</span>}
                        </>
                      ) : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      {r.givenAt ? (
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={busyId === r.id}
                          onClick={() => setGiven(r, false)}
                          title="Undo — mark as not given"
                        >
                          {busyId === r.id
                            ? <Loader2 className="size-4 animate-spin" />
                            : <><Undo2 className="mr-1.5 size-4 text-slate-500" /> Undo</>}
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          disabled={busyId === r.id}
                          onClick={() => setGiven(r, true)}
                        >
                          {busyId === r.id
                            ? <Loader2 className="size-4 animate-spin" />
                            : <><Check className="mr-1.5 size-4" /> Mark Given</>}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
