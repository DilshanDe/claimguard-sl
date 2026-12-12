import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { RIBA_STAGES } from "../utils/constants";

/**
 * Claim share per RIBA stage vs the paper's Table 2 baseline.
 * rows: [{ stage, claims, paperBaseline }]
 */
export default function StageChart({ rows = [], height = 240 }) {
  const total = rows.reduce((a, r) => a + (r.claims || 0), 0);
  const data = rows.map((r) => ({
    name: `S${r.stage}`,
    full: `Stage ${r.stage} · ${RIBA_STAGES[r.stage]?.name || ""}`,
    "This project / portfolio": total ? Math.round((r.claims / total) * 1000) / 10 : 0,
    "Paper baseline": r.paperBaseline,
    count: r.claims,
  }));

  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -16, bottom: 0 }} barGap={2}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
        <XAxis dataKey="name" tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
        <YAxis unit="%" tick={{ fontSize: 12, fill: "#64748b" }} axisLine={false} tickLine={false} />
        <Tooltip
          cursor={{ fill: "#f1f5f9" }}
          labelFormatter={(_, p) => (p && p[0] ? p[0].payload.full : "")}
          formatter={(v, n, p) => (n === "This project / portfolio" ? [`${v}% (${p.payload.count} claims)`, n] : [`${v}%`, n])}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        <Bar dataKey="This project / portfolio" fill="#0f766e" radius={[3, 3, 0, 0]} />
        <Bar dataKey="Paper baseline" fill="#cbd5e1" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
