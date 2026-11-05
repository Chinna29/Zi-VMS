"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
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
import { Plus, Loader2, Gift as GiftIcon, Trash2, ExternalLink } from "lucide-react";
import { toast } from "sonner";

interface GiftRow {
  id: string;
  name: string;
  occasion: string | null;
  createdAt: string;
  total: number;
  given: number;
  noShow: number;
}

function fmtDate(value: string) {
  return new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
  });
}

export function GiftsManager() {
  const [gifts, setGifts] = useState<GiftRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [occasion, setOccasion] = useState("");

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/gifts");
      if (res.ok) setGifts(await res.json());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function create() {
    if (!name.trim()) {
      toast.error("Gift name is required");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/gifts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, occasion }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create gift");
      toast.success(`Gift created with ${data.total} employees`);
      setName(""); setOccasion("");
      setOpen(false);
      load();
    } catch (e: any) {
      toast.error(e.message || "Something went wrong");
    } finally {
      setCreating(false);
    }
  }

  async function remove(g: GiftRow) {
    if (!confirm(`Delete gift "${g.name}" and all its distribution records? This cannot be undone.`)) return;
    const res = await fetch(`/api/gifts/${g.id}`, { method: "DELETE" });
    if (res.ok) { toast.success("Gift deleted"); load(); }
    else toast.error("Failed to delete gift");
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-1.5 size-4" /> Create Gift
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Gift</DialogTitle>
              <DialogDescription>
                All active employees in the directory are added as recipients.
                The list is a snapshot — later directory changes don&apos;t affect it.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="gift-name">Gift Name *</Label>
                <Input
                  id="gift-name"
                  placeholder="e.g. Diwali 2026"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="gift-occasion">Description</Label>
                <Input
                  id="gift-occasion"
                  placeholder="e.g. Sweet box + voucher (optional)"
                  value={occasion}
                  onChange={(e) => setOccasion(e.target.value)}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={create} disabled={creating}>
                  {creating ? <><Loader2 className="mr-1.5 size-4 animate-spin" /> Creating…</> : "Create Gift"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Gift</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                  <Loader2 className="mx-auto size-5 animate-spin" />
                </TableCell></TableRow>
              ) : gifts.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                  <GiftIcon className="mx-auto mb-2 size-8 text-muted-foreground/40" />
                  No gifts yet. Create one for an upcoming occasion.
                </TableCell></TableRow>
              ) : (
                gifts.map((g) => {
                  // No-shows are excluded from the expected count.
                  const expected = g.total - g.noShow;
                  const pct = expected > 0 ? Math.round((g.given / expected) * 100) : 0;
                  const complete = g.total > 0 && g.given + g.noShow === g.total;
                  return (
                    <TableRow key={g.id}>
                      <TableCell>
                        <Link href={`/gifts/${g.id}`} className="group">
                          <span className="font-medium group-hover:underline">{g.name}</span>
                          {g.occasion && (
                            <p className="text-xs text-muted-foreground">{g.occasion}</p>
                          )}
                        </Link>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                        {fmtDate(g.createdAt)}
                      </TableCell>
                      <TableCell className="min-w-[180px]">
                        <div className="flex items-center gap-2">
                          <div className="h-2 w-28 overflow-hidden rounded-full bg-slate-200">
                            <div
                              className={`h-full rounded-full ${complete ? "bg-green-500" : "bg-cyan-500"}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="whitespace-nowrap text-xs text-muted-foreground">
                            {g.given} / {expected}
                            {g.noShow > 0 && <span className="ml-1 text-slate-400">· {g.noShow} no show</span>}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell>
                        {complete ? (
                          <Badge variant="outline" className="border-green-200 bg-green-100 text-green-700">Completed</Badge>
                        ) : (
                          <Badge variant="outline" className="border-amber-200 bg-amber-100 text-amber-700">In Progress</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1.5">
                          <Link href={`/gifts/${g.id}`}>
                            <Button variant="ghost" size="sm" title="Open">
                              <ExternalLink className="size-4 text-slate-500" />
                            </Button>
                          </Link>
                          <Button variant="ghost" size="sm" onClick={() => remove(g)} title="Delete">
                            <Trash2 className="size-4 text-red-500" />
                          </Button>
                        </div>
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
