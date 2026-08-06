"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Trash2, Plus, Loader2 } from "lucide-react";
import { toast } from "sonner";

export interface AuthorizedDTO {
  id: string;
  empId: string;
  name: string;
  note: string | null;
  addedBy: string | null;
}

/**
 * Manage the standing authorized list: add by employee number (verified
 * against the directory server-side) and remove members.
 */
export function AuthorizedManager({ initial }: { initial: AuthorizedDTO[] }) {
  const router = useRouter();
  const [empId, setEmpId] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  async function add() {
    if (!empId.trim()) {
      toast.error("Enter the employee number");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/server-room/authorized", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ empId: empId.trim(), note }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to add");
      toast.success(`${data.name} added to the authorized list`);
      setEmpId("");
      setNote("");
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: AuthorizedDTO) {
    setRemovingId(item.id);
    try {
      const res = await fetch(`/api/server-room/authorized?id=${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to remove");
      }
      toast.success(`${item.name} removed — they now need per-visit approval`);
      router.refresh();
    } catch (err: any) {
      toast.error(err.message || "Something went wrong");
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <div className="space-y-1">
          <Label htmlFor="auth-empid" className="text-xs">Employee Number</Label>
          <Input
            id="auth-empid"
            className="w-36"
            placeholder="e.g. 10001"
            autoComplete="off"
            value={empId}
            onChange={(e) => setEmpId(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }}
          />
        </div>
        <div className="flex-1 space-y-1">
          <Label htmlFor="auth-note" className="text-xs">Note (optional)</Label>
          <Input
            id="auth-note"
            placeholder="e.g. IT Support team"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        <Button onClick={add} disabled={busy}>
          {busy ? <Loader2 className="mr-1 size-4 animate-spin" /> : <Plus className="mr-1 size-4" />}
          Add
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Employee</TableHead>
            <TableHead>Emp No</TableHead>
            <TableHead>Note</TableHead>
            <TableHead>Added By</TableHead>
            <TableHead className="text-right">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {initial.length === 0 ? (
            <TableRow>
              <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                No standing access yet — add the IT Support team here so they can enter
                without per-visit approval.
              </TableCell>
            </TableRow>
          ) : (
            initial.map((a) => (
              <TableRow key={a.id}>
                <TableCell className="font-medium">{a.name}</TableCell>
                <TableCell className="text-sm">{a.empId}</TableCell>
                <TableCell className="max-w-[240px] truncate text-sm">{a.note || "—"}</TableCell>
                <TableCell className="text-sm text-muted-foreground">{a.addedBy || "—"}</TableCell>
                <TableCell className="text-right">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    onClick={() => remove(a)}
                    disabled={removingId === a.id}
                  >
                    {removingId === a.id ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Trash2 className="size-4" />
                    )}
                  </Button>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
