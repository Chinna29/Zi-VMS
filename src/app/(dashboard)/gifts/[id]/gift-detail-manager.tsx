"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Loader2, Search, Users, CheckCircle2, Clock, Percent, Check, Undo2, UserPlus,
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
}

interface OtherPerson {
  id: string;
  name: string;
  role: string | null;
  isActive: boolean;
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
  const [addOpen, setAddOpen] = useState(false);
  const [peopleLoading, setPeopleLoading] = useState(false);
  const [people, setPeople] = useState<OtherPerson[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [adding, setAdding] = useState(false);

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

  async function openAddDialog(open: boolean) {
    setAddOpen(open);
    if (!open) return;
    setSelected(new Set());
    setPeopleLoading(true);
    try {
      const res = await fetch("/api/other-people");
      if (res.ok) setPeople(await res.json());
    } finally {
      setPeopleLoading(false);
    }
  }

  async function addSelected() {
    if (selected.size === 0) {
      toast.error("Select at least one person");
      return;
    }
    setAdding(true);
    try {
      const res = await fetch(`/api/gifts/${giftId}/recipients`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ otherPersonIds: [...selected] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add people");
      toast.success(`${data.added} added${data.skipped ? `, ${data.skipped} already on this gift` : ""}`);
      setAddOpen(false);
      load();
    } catch (e: any) {
      toast.error(e.message || "Something went wrong");
    } finally {
      setAdding(false);
    }
  }

  // People from the list who are not already on this gift (matched by name).
  const onGiftNames = useMemo(
    () =>
      new Set(
        recipients
          .filter((r) => r.personType === "OTHER")
          .map((r) => r.name.trim().toLowerCase())
      ),
    [recipients]
  );
  const addable = people.filter((p) => !onGiftNames.has(p.name.trim().toLowerCase()));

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
        (r.empId ?? "").toLowerCase().includes(q) ||
        (r.department ?? "").toLowerCase().includes(q) ||
        (r.designation ?? "").toLowerCase().includes(q)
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
        <div className="flex items-center gap-2">
          <div className="relative sm:w-72">
            <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search name, emp no, department…"
              className="pl-8"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <Dialog open={addOpen} onOpenChange={openAddDialog}>
            <DialogTrigger asChild>
              <Button variant="outline">
                <UserPlus className="mr-1.5 size-4" /> Add People
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add People to this Gift</DialogTitle>
                <DialogDescription>
                  Pick from the Other People list (watchman, maid, …). Manage the
                  list on the <Link href="/gifts" className="underline">Gifts page</Link>.
                </DialogDescription>
              </DialogHeader>
              {peopleLoading ? (
                <div className="py-8 text-center text-muted-foreground">
                  <Loader2 className="mx-auto size-5 animate-spin" />
                </div>
              ) : addable.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {people.length === 0
                    ? "The Other People list is empty — add people on the Gifts page first."
                    : "Everyone on the list is already on this gift."}
                </p>
              ) : (
                <div className="max-h-64 space-y-1 overflow-y-auto">
                  {addable.map((p) => (
                    <label
                      key={p.id}
                      className="flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 hover:bg-muted/50"
                    >
                      <input
                        type="checkbox"
                        className="size-4 accent-cyan-600"
                        checked={selected.has(p.id)}
                        onChange={(e) => {
                          setSelected((prev) => {
                            const next = new Set(prev);
                            if (e.target.checked) next.add(p.id);
                            else next.delete(p.id);
                            return next;
                          });
                        }}
                      />
                      <span className="flex-1 text-sm font-medium">{p.name}</span>
                      <span className="text-xs text-muted-foreground">{p.role || "—"}</span>
                    </label>
                  ))}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
                <Button onClick={addSelected} disabled={adding || addable.length === 0}>
                  {adding
                    ? <><Loader2 className="mr-1.5 size-4 animate-spin" /> Adding…</>
                    : `Add ${selected.size > 0 ? selected.size : ""} ${selected.size === 1 ? "Person" : "People"}`}
                </Button>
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
                    <TableCell className="whitespace-nowrap text-sm font-medium">
                      {r.empId ?? (
                        <Badge variant="outline" className="border-violet-200 bg-violet-50 text-violet-700">Other</Badge>
                      )}
                    </TableCell>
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
