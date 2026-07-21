"use client";

import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { BellRing, Loader2, Save } from "lucide-react";
import { toast } from "sonner";

/**
 * Admin-only card for configuring where the daily "visitor didn't check out"
 * email alert is sent. HR/Admin users always get the in-app notification;
 * this list controls the email recipients.
 */
export function VisitorAlertSettings() {
  const [emails, setEmails] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/settings/visitor-alerts")
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => setEmails(data.emails || ""))
      .catch(() => toast.error("Failed to load visitor alert settings"))
      .finally(() => setLoading(false));
  }, []);

  async function save() {
    setSaving(true);
    try {
      const res = await fetch("/api/settings/visitor-alerts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emails }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save");
      setEmails(data.emails);
      toast.success("Visitor alert emails saved");
    } catch (err: any) {
      toast.error(err.message || "Something went wrong");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card className="max-w-lg">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <BellRing className="size-4" />
          Visitor Checkout Alerts
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          When a visitor has not checked out by end of day, an email alert is sent to the
          addresses below, and HR/Admin users get an in-app notification. Leave empty to
          disable the email (in-app notifications still go out).
        </p>
        <div className="space-y-2">
          <Label htmlFor="alertEmails">Alert email addresses</Label>
          <Textarea
            id="alertEmails"
            rows={2}
            placeholder="security@company.com, frontdesk@company.com"
            value={emails}
            onChange={(e) => setEmails(e.target.value)}
            disabled={loading}
          />
          <p className="text-xs text-muted-foreground">
            Separate multiple addresses with commas.
          </p>
        </div>
        <Button onClick={save} disabled={saving || loading}>
          {saving ? (
            <>
              <Loader2 className="mr-1.5 size-4 animate-spin" /> Saving…
            </>
          ) : (
            <>
              <Save className="mr-1.5 size-4" /> Save
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  );
}
