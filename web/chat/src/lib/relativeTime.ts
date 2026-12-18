// "2h ago", "Yesterday", "Dec 9" - display helper for ISO timestamps.
export const relativeTime = (iso: string | undefined): string => {
  if (iso === undefined) return "";
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return iso;
  const mins = Math.round((Date.now() - t) / 60_000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${String(mins)}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${String(hrs)}h ago`;
  const days = Math.round(hrs / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${String(days)}d ago`;
  return new Date(t).toLocaleDateString("en-US", { day: "numeric", month: "short" });
};
