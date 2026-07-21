"use client";

import { useState } from "react";

/**
 * Letterhead-style watermark: the admin-uploaded company logo, tinted very
 * faint and centered behind/over the visitor pages. Renders nothing when no
 * logo is configured (the image request 404s and the component hides itself).
 */
export function CompanyWatermark() {
  const [hidden, setHidden] = useState(false);
  if (hidden) return null;

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-30 flex items-center justify-center"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/api/company-logo"
        alt=""
        onError={() => setHidden(true)}
        className="max-h-[45vh] max-w-[45vw] select-none opacity-[0.05]"
      />
    </div>
  );
}
