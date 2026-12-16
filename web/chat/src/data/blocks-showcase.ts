import type { Block } from "components/blocks/types";

// Shows every block type the renderer must support. Used by the "one well-composed
// mocked chat" and by the SSE scripted stream. Add new types here when the
// contracts/blocks spec adds them.
export const showcaseBlocks: Block[] = [
  { type: "notice", kind: "memory", text: "Using your saved preferences: one-line takeaway first, amounts in lakh and crore." },
  { type: "paragraph", text: "Takeaway: billing and collection both improved in November, but arrears over 180 days grew for the third month. See [cite ref=1] for the SOP rule I used." },
  { type: "heading", level: 2, text: "Numbers that matter" },
  { type: "kpis", items: [
    { label: "Consumers billed", value: "24.8 lakh", delta: "▲ 0.8%", direction: "up" },
    { label: "Collection efficiency", value: "97.6%", delta: "▲ 0.6 pts", direction: "up" },
    { label: "Arrears > 180 days", value: "₹ 412 L", delta: "▲ 3.5%", direction: "down" },
    { label: "Zero-consumption", value: "4,812", delta: "▲ 11%", direction: "down" },
  ] },
  { type: "chart", chartType: "bar", title: "LT-D energy charge by slab", sub: "₹ per kWh", unit: "₹", labels: ["0–100", "101–200", "201–300", "301–500", "500+"], series: [
    { name: "FY 2025-26", values: [5.40, 6.20, 6.90, 7.80, 8.40], color: "var(--chart-3)" },
    { name: "FY 2026-27", values: [5.60, 6.45, 7.20, 8.20, 8.75], color: "var(--chart-1)" },
  ] },
  { type: "table", head: ["Division", "Zero consumption", "Low OCR confidence", "Share"], rows: [
    ["Division A", "1,126", "211", "19%"],
    ["Division B", "2,140", "1,612 · flagged", "75%"],
    ["Division C", "904", "148", "16%"],
    ["Division D", "642", "97", "15%"],
  ], foot: ["Total", "4,812", "2,068", "43%"] },
  { type: "list", ordered: false, items: ["Spot-billing coverage reached 92% of consumers.", "OCR accuracy rose to 96.4%.", "Three divisions remain below the 98% collection target."] },
  { type: "list", ordered: true, items: ["Field visit for 1,368 accounts with three consecutive zero reads.", "Re-capture images in Division B.", "Hold provisional billing until verification closes."] },
  { type: "quote", text: "Where three consecutive readings record zero consumption, the section office shall schedule a field verification visit within 7 days.", cite: "Meter Reading SOP v3 · p. 14" },
  { type: "callout", tone: "warn", text: "Division B readings need re-capture before 24 Dec. Supervisor notified via Teams." },
  { type: "code", lang: "SQL", code: "SELECT division, count(*)\nFROM billing.monthly_reads\nWHERE units = 0 AND read_month = '2026-11'\nGROUP BY division;", artifactId: "a3" },
  { type: "draft", title: "Draft reply to vendor", body: "Dear Sir/Madam, this refers to our Purchase Order PO/2026/0841 … Please confirm a firm delivery date within two working days." },
  { type: "art", artifactId: "a1" },
  { type: "source-chips", ids: ["s1", "s2", "s8"] },
  { type: "action", system: "ServiceNow", title: "Create incident", fields: [["Short description", "VPN profile missing on field tablet TAB-2231"], ["Category", "Network › VPN"], ["Priority", "P3 – single user"], ["Known error", "KE-118"], ["Caller", "Priya Sen (you)"]], state: "pending" },
  { type: "file", name: "Monthly MIS – Nov 2026.xlsx", fileType: "XLS", detail: "Excel · summary, monthly trend and mode split", csv: "measure,value\nBilled,1842\nCollected,1797" },
  { type: "check", items: [
    { label: "Confirm reading schedule completion above 98%", checked: true },
    { label: "Re-capture low-confidence OCR readings", checked: true },
    { label: "Review zero-consumption and abnormal-consumption lists", checked: false },
  ] },
  { type: "compare", items: [
    { title: "Bid B", sub: "₹ 438.0 lakh", winner: true, pros: ["Best battery (14 h) and IP65 rating", "Five service centres in the state", "Meets every mandatory spec"], cons: ["6% dearer than Bid A", "Delivery 10 weeks (RFP asks 8)"] },
    { title: "Bid A", sub: "₹ 412.8 lakh", pros: ["Lowest price", "8-week delivery"], cons: ["Printer life below RFP minimum", "Technical score 72 (minimum 70)"] },
  ] },
  { type: "timeline", items: [
    { when: "Dec 8 · 10:12", title: "Ticket raised", detail: "Branch office router dropping every 20 minutes", state: "done" },
    { when: "Dec 8 · 11:40", title: "Assigned to Network team", detail: "Engineer: R. Banerjee", state: "done" },
    { when: "Dec 9 · 15:05", title: "Vendor contacted", detail: "Replacement router requested under warranty", state: "done" },
    { when: "Now", title: "Waiting for replacement", detail: "Courier tracking shared with IT", state: "now" },
    { when: "Dec 12 · 18:00", title: "Target resolution", state: "next" },
  ] },
  { type: "ask", question: "How should I weigh the bids?", options: [
    { text: "QCBS: 70% technical, 30% price", hint: "As in RFP §5.3" },
    { text: "Lowest price among technically qualified (L1)" },
    { text: "Show both" },
  ] },
  { type: "kv", items: [["Entitlement", "26 weeks (182 days)"], ["Pay", "Full wages, paid by the contractor and reimbursed"], ["Eligible if", "Worked at least 80 days in the previous 12 months"], ["Third child onwards", "12 weeks"], ["How to apply", "Form ML-1 to the section head, 8 weeks before"]] },
  { type: "trans", items: [
    { lang: "English", text: "Power supply in your area will be off today from 2 pm to 5 pm for maintenance.", bcp47: "en", smsParts: 1 },
    { lang: "বাংলা", text: "আজ দুপুর ২টা থেকে বিকেল ৫টা পর্যন্ত রক্ষণাবেক্ষণের জন্য আপনার এলাকায় বিদ্যুৎ সরবরাহ বন্ধ থাকবে।", bcp47: "bn", smsParts: 2 },
    { lang: "हिन्दी", text: "आज दोपहर 2 बजे से शाम 5 बजे तक रखरखाव के कारण आपके क्षेत्र में बिजली आपूर्ति बंद रहेगी।", bcp47: "hi", smsParts: 2 },
  ] },
  { type: "email", to: "accounts@hhd-vendor.example", cc: "Arjun Kumar", subject: "Delay in supply of 120 handheld billing devices – PO/2026/0841", body: "Dear Sir/Madam,\n\nThis refers to our Purchase Order PO/2026/0841 for the supply of 120 handheld billing devices, due for delivery on 30 November 2026.\n\nThe devices have not been received as of today. Please confirm a firm delivery date within two working days.\n\nWe also draw your attention to Clause 7.3 of the contract, under which liquidated damages apply for delayed delivery.\n\nRegards,\nPriya Sen\nBilling Operations" },
  { type: "diff", before: "From next Monday all section offices must send the daily reading report by 11 am. Late reports will be followed up.", after: "With effect from Monday, 15 December 2026, all section offices are directed to submit the daily reading report to the Billing Operations cell by 11:00 hours. Delays will be reported to the Divisional Engineer for necessary action." },
  { type: "math", latex: "AT\\&C\\ loss\\ (\\%) = (1 - BE \\times CE) \\times 100", where: "BE = billing efficiency · CE = collection efficiency" },
  { type: "run", lang: "Python", script: "df = pd.read_excel('collections_FY26.xlsx', sheet_name='Monthly')\ndf['efficiency'] = (df.collected + df.arrears_collected) / df.billed * 100\nprint(df[['month','efficiency']].round(1).tail(3))", stdout: "  month  efficiency\n  Sep        96.1\n  Oct        97.0\n  Nov        97.6" },
  { type: "details", summary: "Why not 5 × 40 + 1 × 60?", blocks: [
    { type: "paragraph", text: "The tariff order uses a single rate on the full load for each band (\"on the full sanctioned load\"), so there is no blending between slabs. This differs from energy charges, which are telescopic." },
  ] },
  { type: "photo", caption: "Digits detected and highlighted. Glass glare: none. Model: Vision." },
  { type: "flow", items: [{ label: "Survey" }, { label: "Install meter" }, { label: "Commission on head-end" }, { label: "Verify first read", kind: "decision" }, { label: "Switch billing to smart" }, { label: "Consumer onboarded", kind: "end" }], note: "Each installation follows this path; a failed first read sends the meter back to commissioning." },
  { type: "agentplan", name: "Daily zero-consumption watcher", trigger: "Weekdays at 8:30 AM", level: 2, goal: "Flag new zero-consumption accounts and nudge the team.", steps: [
    ["Read yesterday's readings from Billing DB", "read"],
    ["Join OCR confidence; find anomalies", "check"],
    ["Post summary to the Billing Ops Teams channel", "write"],
    ["Think about which routes to escalate", "think"],
  ] },
  { type: "followups", items: ["Break accuracy down by division", "Schedule this dashboard to refresh monthly", "Who are the readers on B-09?"] },
];
