"use client";

import { useEffect, useState } from "react";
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
import { Plus, Loader2, Power, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";

interface VisitorLogin {
  id: string;
  email: string;
  name: string | null;
  isActive: boolean;
  createdAt: string;
}

export function VisitorLoginsManager() {
  const [logins, setLogins] = useState<VisitorLogin[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/visitor-logins");
      if (res.ok) setLogins(await res.json());
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function create() {
    if (!email.trim() || !password) {
      toast.error("Email and password are required");
      return;
    }
    setCreating(true);
    try {
      const res = await fetch("/api/visitor-logins", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to create login");
      toast.success("Visitor login created");
      setName(""); setEmail(""); setPassword("");
      setOpen(false);
      load();
    } catch (e: any) {
      toast.error(e.message || "Something went wrong");
    } finally {
      setCreating(false);
    }
  }

  async function toggleActive(l: VisitorLogin) {
    const res = await fetch(`/api/visitor-logins/${l.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ active: !l.isActive }),
    });
    if (res.ok) { toast.success(l.isActive ? "Login disabled" : "Login enabled"); load(); }
    else toast.error("Failed to update login");
  }

  async function remove(l: VisitorLogin) {
    if (!confirm(`Delete visitor login "${l.email}"? This cannot be undone.`)) return;
    const res = await fetch(`/api/visitor-logins/${l.id}`, { method: "DELETE" });
    if (res.ok) { toast.success("Login deleted"); load(); }
    else toast.error("Failed to delete login");
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="mr-1.5 size-4" /> Add Visitor Login
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Visitor Login</DialogTitle>
              <DialogDescription>
                The visitor signs in with this email and password and can access only the
                visitor log.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="vl-name">Name</Label>
                <Input id="vl-name" placeholder="e.g. Front Desk / John Smith" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="vl-email">Email *</Label>
                <Input id="vl-email" type="email" placeholder="visitor@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="vl-pass">Password *</Label>
                <Input id="vl-pass" type="text" placeholder="Minimum 6 characters" value={password} onChange={(e) => setPassword(e.target.value)} />
                <p className="text-xs text-muted-foreground">Share these credentials with the visitor securely.</p>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                <Button onClick={create} disabled={creating}>
                  {creating ? <><Loader2 className="mr-1.5 size-4 animate-spin" /> Creating…</> : "Create Login"}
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
                <TableHead>Name</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                  <Loader2 className="mx-auto size-5 animate-spin" />
                </TableCell></TableRow>
              ) : logins.length === 0 ? (
                <TableRow><TableCell colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                  <UserPlus className="mx-auto mb-2 size-8 text-muted-foreground/40" />
                  No visitor logins yet.
                </TableCell></TableRow>
              ) : (
                logins.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="font-medium">{l.name || "—"}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">{l.email}</TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {new Date(l.createdAt).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })}
                    </TableCell>
                    <TableCell>
                      {l.isActive ? (
                        <Badge variant="outline" className="border-green-200 bg-green-100 text-green-700">Active</Badge>
                      ) : (
                        <Badge variant="outline" className="border-slate-200 bg-slate-100 text-slate-600">Disabled</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1.5">
                        <Button variant="ghost" size="sm" onClick={() => toggleActive(l)} title={l.isActive ? "Disable" : "Enable"}>
                          <Power className={`size-4 ${l.isActive ? "text-amber-600" : "text-green-600"}`} />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => remove(l)} title="Delete">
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
    </div>
  );
}
