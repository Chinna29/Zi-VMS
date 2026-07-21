"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Building2, Loader2, Save, Paintbrush, IdCard, ImageIcon, Upload, X } from "lucide-react";
import { toast } from "sonner";

const COLOR_PRESETS = [
  { name: "Orange", value: "#f97316" },
  { name: "Blue", value: "#2563eb" },
  { name: "Green", value: "#16a34a" },
  { name: "Purple", value: "#7c3aed" },
  { name: "Red", value: "#dc2626" },
  { name: "Teal", value: "#0d9488" },
];

/**
 * Admin-only card for organization-wide customization: the employee ID
 * format (prefix / next number / zero-padding) and the brand color used
 * across the app.
 */
export function OrganizationSettings() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [brandColor, setBrandColor] = useState("");
  const [visitorIdCardMax, setVisitorIdCardMax] = useState("50");
  const [tempIdCardMax, setTempIdCardMax] = useState("50");
  const [companyLogo, setCompanyLogo] = useState("");

  useEffect(() => {
    fetch("/api/settings/organization")
      .then((res) => (res.ok ? res.json() : Promise.reject()))
      .then((data) => {
        setBrandColor(data.brandColor || "");
        setVisitorIdCardMax(String(data.visitorIdCardMax ?? 50));
        setTempIdCardMax(String(data.tempIdCardMax ?? 50));
        setCompanyLogo(data.companyLogo || "");
      })
      .catch(() => toast.error("Failed to load organization settings"))
      .finally(() => setLoading(false));
  }, []);

  /** Reads and downscales the chosen logo (max 512px wide) to keep it small. */
  function onLogoFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 512 / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL("image/png");
        if (dataUrl.length > 500_000) {
          toast.error("Logo is too large even after resizing — try a simpler image");
          return;
        }
        setCompanyLogo(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function save() {
    setSaving(true);
    try {
      const res = await fetch("/api/settings/organization", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          brandColor,
          visitorIdCardMax: Number(visitorIdCardMax),
          tempIdCardMax: Number(tempIdCardMax),
          companyLogo,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save");
      toast.success("Organization settings saved");
      // Re-render server components so the new brand color applies immediately.
      router.refresh();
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
          <Building2 className="size-4" />
          Organization
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Physical ID card pools */}
        <div className="space-y-3">
          <p className="flex items-center gap-1.5 text-sm font-medium">
            <IdCard className="size-4" /> ID Card Pools
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="visitorIdMax" className="text-xs">Visitor ID cards (1 to N)</Label>
              <Input
                id="visitorIdMax"
                type="number"
                min={1}
                max={500}
                value={visitorIdCardMax}
                onChange={(e) => setVisitorIdCardMax(e.target.value)}
                disabled={loading}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tempIdMax" className="text-xs">Temp ID cards (1 to N)</Label>
              <Input
                id="tempIdMax"
                type="number"
                min={1}
                max={500}
                value={tempIdCardMax}
                onChange={(e) => setTempIdCardMax(e.target.value)}
                disabled={loading}
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Check-in assigns a random free number from the pool — Visitor ID cards for visitors,
            Temp ID cards for employees. A number returns to the pool when its holder checks out.
          </p>
        </div>

        {/* Company logo (letterhead watermark on the visitor pages) */}
        <div className="space-y-3">
          <p className="flex items-center gap-1.5 text-sm font-medium">
            <ImageIcon className="size-4" /> Company Logo
          </p>
          <div className="flex items-center gap-3">
            {companyLogo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={companyLogo}
                alt="Company logo"
                className="h-14 max-w-[160px] rounded-md border bg-white object-contain p-1"
              />
            ) : (
              <div className="flex h-14 w-24 items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground">
                No logo
              </div>
            )}
            <label>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={loading}
                onChange={(e) => onLogoFile(e.target.files?.[0])}
              />
              <Button type="button" variant="outline" size="sm" asChild>
                <span className="cursor-pointer">
                  <Upload className="mr-1.5 size-4" /> Upload
                </span>
              </Button>
            </label>
            {companyLogo && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setCompanyLogo("")}>
                <X className="mr-1 size-4" /> Remove
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Shown as a faint letterhead watermark on the visitor entry and register pages.
          </p>
        </div>

        {/* Brand color */}
        <div className="space-y-3">
          <p className="flex items-center gap-1.5 text-sm font-medium">
            <Paintbrush className="size-4" /> Brand Color
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {COLOR_PRESETS.map((c) => (
              <button
                key={c.value}
                type="button"
                title={c.name}
                onClick={() => setBrandColor(c.value)}
                className={`size-8 rounded-full border-2 transition ${
                  brandColor.toLowerCase() === c.value ? "border-foreground scale-110" : "border-transparent"
                }`}
                style={{ backgroundColor: c.value }}
              />
            ))}
            <input
              type="color"
              aria-label="Custom brand color"
              value={brandColor || "#f97316"}
              onChange={(e) => setBrandColor(e.target.value)}
              className="size-8 cursor-pointer rounded border bg-transparent p-0.5"
              disabled={loading}
            />
            {brandColor && (
              <Button type="button" variant="ghost" size="sm" onClick={() => setBrandColor("")}>
                Reset to default
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Applied to buttons, links, active states and highlights across the portal
            {brandColor ? (
              <> — current: <span className="font-mono">{brandColor}</span></>
            ) : (
              " — currently using the default theme."
            )}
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

