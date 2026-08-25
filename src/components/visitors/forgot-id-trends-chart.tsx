"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export type TrendBarDatum = {
  label: string; // "Name (EmpNo)"
  count: number;
};

// Horizontal bar chart of the employees with the most forgot-ID entries in
// the selected period. Rendered client-side (recharts needs the DOM).
export function ForgotIdTrendsChart({ data }: { data: TrendBarDatum[] }) {
  if (data.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
        No employee forgot-ID entries in this period.
      </div>
    );
  }

  // ~40px per row keeps bars readable regardless of how many employees show up.
  const height = Math.max(160, data.length * 40 + 40);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout="vertical" margin={{ top: 4, right: 32, left: 8, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" horizontal={false} />
        <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
        <YAxis
          type="category"
          dataKey="label"
          width={180}
          tick={{ fontSize: 12 }}
          tickLine={false}
        />
        <Tooltip
          formatter={(value) => [`${value} ${Number(value) === 1 ? "entry" : "entries"}`, "Forgot ID"]}
          cursor={{ fill: "rgba(148, 163, 184, 0.12)" }}
        />
        <Bar dataKey="count" fill="#0ea5e9" radius={[0, 4, 4, 0]} barSize={22}>
          <LabelList dataKey="count" position="right" className="fill-foreground" fontSize={12} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
