"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Loader2, Reply } from "lucide-react";

interface ReplyFormProps {
  parentId: string;
  receiverId: string;
  subject: string | null;
}

export function ReplyForm({ parentId, receiverId, subject }: ReplyFormProps) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!body.trim()) {
      toast.error("Please enter a reply message");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receiverId,
          subject: subject ? `Re: ${subject.replace(/^Re:\s*/i, "")}` : null,
          body: body.trim(),
          parentId,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        toast.error(data.error || "Failed to send reply");
        return;
      }

      toast.success("Reply sent successfully");
      setBody("");
      router.refresh();
    } catch {
      toast.error("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Label htmlFor="reply-body">Reply</Label>
      <Textarea
        id="reply-body"
        placeholder="Type your reply..."
        rows={4}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        required
      />
      <Button type="submit" disabled={loading} className="gap-2">
        {loading ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <Reply className="size-4" />
        )}
        Send Reply
      </Button>
    </form>
  );
}
