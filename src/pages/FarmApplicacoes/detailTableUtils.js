// Presentation helpers. Keep the original index for selection identities and
// never mutate the server's plantation list or the operational order.
const plotCollator = new Intl.Collator("pt-BR", { numeric: true, sensitivity: "base" });
export const PLANTATION_PREVIEW_LIMIT = 10;
export const PROGRESS_PREVIEW_LIMIT = 3;

export function sortPlotRows(rows) {
  return rows.map((row, sourceIndex) => ({ row, sourceIndex }))
    .sort((a, b) => {
      const x = String(a.row?.plantation?.name ?? "").trim();
      const y = String(b.row?.plantation?.name ?? "").trim();
      if (!x || !y) return (x ? -1 : y ? 1 : 0) || a.sourceIndex - b.sourceIndex;
      return plotCollator.compare(x, y) || a.sourceIndex - b.sourceIndex;
    });
}

export function formatDisplayDose(value) {
  if (value == null || value === "" || !Number.isFinite(Number(value))) return "—";
  // API dosage precision is not changed; only omit insignificant zeros.
  return Number(value).toLocaleString("pt-BR", { maximumFractionDigits: 6 });
}

// Preserve the existing chronological grouping and reverse order within a day.
export function groupProgressPreview(progresses, limit = PROGRESS_PREVIEW_LIMIT) {
  const groups = new Map();
  progresses.forEach((p, i) => {
    const day = String(p.date || "").match(/^\d{4}-\d{2}-\d{2}(?=$|T)/)?.[0] || "";
    if (!groups.has(day)) groups.set(day, []);
    groups.get(day).push({ p, i });
  });
  let remaining = Math.max(0, limit);
  return [...groups.entries()].sort(([a], [b]) => b.localeCompare(a)).map(([day, items]) => {
    const ordered = [...items].reverse();
    const count = Math.min(ordered.length, remaining);
    remaining -= count;
    return { day, items: ordered, preview: ordered.slice(0, count), extra: ordered.slice(count) };
  });
}
