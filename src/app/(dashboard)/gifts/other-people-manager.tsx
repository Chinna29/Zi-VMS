"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import { Plus, Loader2, Power, Trash2, HandHeart } from "lucide-react";
import { toast } from "sonner";

export interface OtherPerson {
  id: string;
  name: string;
  role: string | null;
  isActive: boolean;
}

export function OtherPeopleManager() {
  const [people, setPeople] = useState<OtherPerson[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/other-people");
      if (res.ok) setPeople(await res.json());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function create() {
    if (!name.trim()) {
      toast.error("Name is required");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/other-people", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, role }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to add person");
      toast.success(`${data.name} added`);
      setName(""); setRole("");
      setOpen(false);
      load();
    } catch (e: any) {
      toast.error(e.message || "Something went wrong");
    } finally {
      setCreating(false);
    }
  }

  async function toggleActive(p: OtherPerson) {
    const res = await fetch(`/api/other-people/${p.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !p.isActive }),
    });
    if (res.ok) {
      toast.success(p.isActive ? `${p.name} excluded from new gifts` : `${p.name} included in new gifts`);
      load();
    } else toast.error("Failed to update");
  }

  async function remove(p: OtherPerson) {
    if (!confirm(`Remove "${p.name}" from the people list? Past gift records are kept.`)) return;
    const res = await fetch(`/api/other-people/${p.id}`, { method: "DELETE" });
    if (res.ok) { toast.success("Person removed"); load(); }
    else toast.error("Failed to remove person");
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3">
        <div>
          <CardTitle className="text-base">Other People</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            Support staff outside the employee directory (watchman, maid, security…).
            Active people are included automatically in every new gift.
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button variant="outline" size="sm">
              <Plus className="mr-1.5 size-4" /> Add Person
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Person</DialogTitle>
              <DialogDescription>
                They will be included in every new gift. To add them to a gift you
                already created, open that gift and use “Add People”.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="op-name">Name *</Label>
                <Input id="op-name" placeholder="e.g. Murugan" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="op-role">Role</Label>
                <Input id="op-role" placeholder="e.g. Watchman / Housekeeping" value={role} onChange={(e) => setRole(e.target.value)} />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={create} disabled={creating}>
                  {creating ? <><Loader2 className="mr-1.5 size-4 animate-spin" /> Adding…</> : "Add Person"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                <Loader2 className="mx-auto size-5 animate-spin" />
              </TableCell></TableRow>
            ) : people.length === 0 ? (
              <TableRow><TableCell colSpan={4} className="py-8 text-center text-sm text-muted-foreground">
                <HandHeart className="mx-auto mb-2 size-8 text-muted-foreground/40" />
                No other people yet. Add your watchman, maid, or other support staff.
              </TableCell></TableRow>
            ) : (
              people.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell className="text-sm">{p.role || "—"}</TableCell>
                  <TableCell>
                    {p.isActive ? (
                      <Badge variant="outline" className="border-green-200 bg-green-100 text-green-700">Active</Badge>
                    ) : (
                      <Badge variant="outline" className="border-slate-200 bg-slate-100 text-slate-600">Inactive</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center justify-end gap-1.5">
                      <Button variant="ghost" size="sm" onClick={() => toggleActive(p)} title={p.isActive ? "Exclude from new gifts" : "Include in new gifts"}>
                        <Power className={`size-4 ${p.isActive ? "text-amber-600" : "text-green-600"}`} />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => remove(p)} title="Remove">
                        <Trash2 className="size-4 text-red-500" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
