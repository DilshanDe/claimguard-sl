export const fmtDate = (d) => {
  if (!d) return "-";
  const x = new Date(d);
  if (Number.isNaN(x.getTime())) return "-";
  return x.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

export const fmtDateTime = (d) => {
  if (!d) return "-";
  const x = new Date(d);
  return x.toLocaleString("en-GB", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
};

/** yyyy-mm-dd for <input type="date"> */
export const toInputDate = (d) => {
  if (!d) return "";
  const x = new Date(d);
  if (Number.isNaN(x.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
};

export const fmtLKR = (n) =>
  `Rs ${Number(n || 0).toLocaleString("en-LK", { maximumFractionDigits: 0 })}`;

/** Short money for metric cards: Rs 18.4M */
export const fmtLKRShort = (n) => {
  const v = Number(n || 0);
  if (v >= 1e9) return `Rs ${(v / 1e9).toFixed(1)}B`;
  if (v >= 1e6) return `Rs ${(v / 1e6).toFixed(1)}M`;
  if (v >= 1e3) return `Rs ${(v / 1e3).toFixed(0)}K`;
  return `Rs ${v.toFixed(0)}`;
};

export const daysLeftLabel = (d) => {
  if (d === null || d === undefined) return "-";
  if (d < 0) return `${Math.abs(d)} day${d === -1 ? "" : "s"} overdue`;
  if (d === 0) return "Due today";
  return `${d} day${d === 1 ? "" : "s"} left`;
};

export const daysLeftTone = (d) => {
  if (d === null || d === undefined) return "text-slate-500";
  if (d <= 1) return "text-red-700";
  if (d <= 7) return "text-amber-700";
  return "text-slate-600";
};
