"use client";

import { useEffect, useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Loader2, Search, Users, CheckCircle2, Clock, Percent, Check, Undo2,
  UserPlus, UserX,
} from "lucide-react";
import { toast } from "sonner";

interface Recipient {
  id: string;
  personType: string;
  empId: string | null;
  name: string;
  department: string | null;
  designation: string | null;
  givenAt: string | null;
  givenByName: string | null;
  noShowAt: string | null;
}

type Filter = "all" | "given" | "pending" | "no_show";
type Status = "given" | "no_show" | "pending";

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
  const [addOpen, setAddOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const [personName, setPersonName] = useState("");
  const [personRole, setPersonRole] = useState("");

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

  async function setStatus(r: Recipient, status: Status) {
    setBusyId(r.id);
    try {
      const res = await fetch(`/api/gifts/${giftId}/recipients`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientId: r.id, status }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update");
      setRecipients((prev) => prev.map((x) => (x.id === r.id ? data : x)));
      toast.success(
        status === "given"
          ? `Marked given to ${r.name}`
          : status === "no_show"
            ? `${r.name} marked as no show`
            : `${r.name} back to pending`
      );
    } catch (e: any) {
      toast.error(e.message || "Something went wrong");
    } finally {
      setBusyId(null);
    }
  }

  async function addPerson() {
    if (!personName.trim()) {
      toast.error("Name is required");
      return;
    }
    setAdding(true);
    try {
      const res = await fetch(`/api/gifts/${giftId}/recipients`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: personName, role: personRole }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add person");
      toast.success(`${data.name} added to this gift`);
      setPersonName(""); setPersonRole("");
      setAddOpen(false);
      load();
    } catch (e: any) {
      toast.error(e.message || "Something went wrong");
    } finally {
      setAdding(false);
    }
  }

  const total = recipients.length;
  const given = recipients.filter((r) => r.givenAt).length;
  const noShow = recipients.filter((r) => !r.givenAt && r.noShowAt).length;
  const pending = total - given - noShow;
  // No-shows are excluded from the expected count.
  const expected = total - noShow;
  const pct = expected > 0 ? Math.round((given / expected) * 100) : 0;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recipients.filter((r) => {
      const status: Status = r.givenAt ? "given" : r.noShowAt ? "no_show" : "pending";
      if (filter !== "all" && status !== filter) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        (r.empId ?? "").toLowerCase().includes(q) ||
        (r.department ?? "").toLowerCase().includes(q) ||
        (r.designation ?? "").toLowerCase().includes(q)
      );
    });
  }, [recipients, query, filter]);

  const stats = [
    { label: "Total People", value: total, icon: Users, color: "text-blue-600 bg-blue-50" },
    { label: "Received", value: given, icon: CheckCircle2, color: "text-green-600 bg-green-50" },
    { label: "Yet to Receive", value: pending, icon: Clock, color: "text-amber-600 bg-amber-50" },
    { label: "No Show", value: noShow, icon: UserX, color: "text-slate-600 bg-slate-100" },
    { label: "Completion", value: `${pct}%`, icon: Percent, color: "text-violet-600 bg-violet-50" },
  ];

  const filters: { key: Filter; label: string; count: number }[] = [
    { key: "all", label: "All", count: total },
    { key: "pending", label: "Yet to Receive", count: pending },
    { key: "given", label: "Received", count: given },
    { key: "no_show", label: "No Show", count: noShow },
  ];

  return (
    <div className="space-y-4">
      {/* Dashboard */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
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
            <span>Distribution progress (no-shows excluded)</span>
            <span>
              {given} of {expected} expected
              {noShow > 0 && ` · ${noShow} no show`}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-200">
            <div
              className={`h-full rounded-full transition-all ${pct === 100 ? "bg-green-500" : "bg-cyan-500"}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </CardContent>
      </Card>

      {/* Filter + search + add person */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex flex-wrap rounded-lg border bg-muted/40 p-1">
          {filters.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
                filter === f.key
                  ? "bg-background shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {f.label} ({f.count})
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <div className="relative sm:w-64">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search name, emp no, department…"
              className="pl-8"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <Dialog open={addOpen} onOpenChange={setAddOpen}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <UserPlus className="mr-1.5 size-4" /> Add Person
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Person to this Gift</DialogTitle>
                <DialogDescription>
                  For people outside the employee directory — watchman, maid,
                  security, and other support staff. Added to this gift only.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label htmlFor="gp-name">Name *</Label>
                  <Input id="gp-name" placeholder="e.g. Murugan" value={personName} onChange={(e) => setPersonName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="gp-role">Role</Label>
                  <Input id="gp-role" placeholder="e.g. Watchman / Housekeeping" value={personRole} onChange={(e) => setPersonRole(e.target.value)} />
                </div>
                <div className="flex justify-end gap-2">
                  <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
                  <Button onClick={addPerson} disabled={adding}>
                    {adding ? <><Loader2 className="mr-1.5 size-4 animate-spin" /> Adding…</> : "Add Person"}
                  </Button>
                </div>
              </div>
            </DialogContent>
          </Dialog>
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
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  <Loader2 className="mx-auto size-5 animate-spin" />
                </TableCell></TableRow>
              ) : visible.length === 0 ? (
                <TableRow><TableCell colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                  {total === 0 ? "No recipients on this gift." : "No people match the current filter."}
                </TableCell></TableRow>
              ) : (
                visible.map((r) => {
                  const status: Status = r.givenAt ? "given" : r.noShowAt ? "no_show" : "pending";
                  const busy = busyId === r.id;
                  return (
                    <TableRow
                      key={r.id}
                      className={
                        status === "given"
                          ? "bg-green-50/40"
                          : status === "no_show"
                            ? "bg-slate-50 text-muted-foreground"
                            : undefined
                      }
                    >
                      <TableCell className="whitespace-nowrap text-sm font-medium">
                        {r.empId ?? (
                          <Badge variant="outline" className="border-violet-200 bg-violet-50 text-violet-700">Other</Badge>
                        )}
                      </TableCell>
                      <TableCell className="font-medium">{r.name}</TableCell>
                      <TableCell className="text-sm">{r.department || "—"}</TableCell>
                      <TableCell className="text-sm">{r.designation || "—"}</TableCell>
                      <TableCell>
                        {status === "given" ? (
                          <Badge variant="outline" className="border-green-200 bg-green-100 text-green-700">Received</Badge>
                        ) : status === "no_show" ? (
                          <Badge variant="outline" className="border-slate-200 bg-slate-200 text-slate-600">No Show</Badge>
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
                        ) : r.noShowAt ? (
                          <span>no show · {fmtDateTime(r.noShowAt)}</span>
                        ) : "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        {status === "pending" ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <Button size="sm" disabled={busy} onClick={() => setStatus(r, "given")}>
                              {busy
                                ? <Loader2 className="size-4 animate-spin" />
                                : <><Check className="mr-1.5 size-4" /> Mark Given</>}
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busy}
                              onClick={() => setStatus(r, "no_show")}
                              title="Not coming to office — exclude from expected count"
                            >
                              <UserX className="mr-1.5 size-4 text-slate-500" /> No Show
                            </Button>
                          </div>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={busy}
                            onClick={() => setStatus(r, "pending")}
                            title="Undo — back to pending"
                          >
                            {busy
                              ? <Loader2 className="size-4 animate-spin" />
                              : <><Undo2 className="mr-1.5 size-4 text-slate-500" /> Undo</>}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
