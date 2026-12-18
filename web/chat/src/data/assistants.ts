import type { AssistantCardData } from "components/sections/assistants/AssistantCard";
import type {
  AssistantCollectionDto,
  AssistantDocDto,
  AssistantFeedback,
  AssistantGap,
  AssistantPerson,
  AssistantQaDto,
  AssistantTestDto,
  AssistantToolDto,
  AssistantVersionDto,
} from "services/api/assistants";

export const ME: AssistantPerson = { id: "u1", name: "Priya Sen", email: "priya.sen@utility.example" };

export const people: AssistantPerson[] = [
  ME,
  { id: "u2", name: "Arjun Kumar", dept: "IT" },
  { id: "u3", name: "Rina Mondal", dept: "Revenue" },
  { id: "u4", name: "Sourav Das", dept: "Field Operations" },
  { id: "u5", name: "Neha Bose", dept: "Legal" },
  { id: "u6", name: "Imran Sheikh", dept: "Commercial" },
  { id: "u7", name: "Ananya Ghosh", dept: "Billing Operations" },
  { id: "u8", name: "Vikram Rao", dept: "Finance" },
  { id: "u9", name: "Meera Pillai", dept: "Customer Care" },
  { id: "u10", name: "Tapas Dutta", dept: "Field Operations" },
];
export const personById = (id: string): AssistantPerson => people.find((p) => p.id === id) ?? ME;

export interface StoredDoc extends AssistantDocDto {
  /** epoch ms the upload started; stage is derived from elapsed time while processing */
  startedAt?: number;
  held?: boolean;
}
export interface StoredTest extends AssistantTestDto {
  /** keyword that must appear in a curated answer or document for the test to pass */
  needs?: string;
}

export interface AsstRecord extends AssistantCardData {
  uses: number;
  ownerId: string;
  know: string;
  toolsText: string;
  ver: number;
  instructions: string;
  welcome: string;
  starters: string[];
  length: "short" | "medium" | "long";
  languages: string[];
  stats: { q: number; help: number; unans: number; score?: number };
  gaps: AssistantGap[];
  feedback: AssistantFeedback[];
  versions: AssistantVersionDto[];
  draftChanges: string[];
  docs: StoredDoc[];
  qa: AssistantQaDto[];
  collections: AssistantCollectionDto[];
  tools: AssistantToolDto[];
  tests: StoredTest[];
  editorIds: string[];
  groups: string[];
  leaks: number;
}

const defaultTools = (): AssistantToolDto[] => [
  { key: "search", tool: "Search documents", system: "Utinix AI", action: "read", allowedByIt: true, on: true },
  { key: "billing", tool: "Billing history lookup", system: "Billing DB replica", action: "read", allowedByIt: true, on: false },
  { key: "eoffice", tool: "Save draft to e-Office", system: "NIC e-Office", action: "write", allowedByIt: true, on: false },
  { key: "ticket", tool: "Create ticket", system: "ServiceNow", action: "write", allowedByIt: false, on: false },
];

const tool = (key: string, name: string, system: string, action: "read" | "write", allowedByIt: boolean, on: boolean): AssistantToolDto => ({
  key,
  tool: name,
  system,
  action,
  allowedByIt,
  on,
});

const defaultCollections = (): AssistantCollectionDto[] => [
  { id: "col1", name: "Tariff orders and supply code", on: false },
  { id: "col2", name: "Commercial circulars", on: false },
  { id: "col3", name: "HR rules and circulars", on: false },
];

let seq = 0;
export const nextId = (prefix: string): string => {
  seq += 1;
  return `${prefix}${Date.now().toString(36)}${String(seq)}`;
};

interface Seed {
  id: string;
  name: string;
  dept: string;
  icon: string;
  desc: string;
  starters: string[];
  know: string;
  toolsText: string;
  uses: number;
  status: AssistantCardData["status"];
  ownerId: string;
  staffBuilt?: boolean;
  extra?: Partial<AsstRecord>;
}

const build = (s: Seed): AsstRecord => ({
  id: s.id,
  name: s.name,
  dept: s.dept,
  icon: s.icon,
  desc: s.desc,
  status: s.status,
  uses: s.uses,
  ownerId: s.ownerId,
  staffBuilt: s.staffBuilt === true,
  ownedByMe: s.ownerId === ME.id,
  madeByMe: false,
  know: s.know,
  toolsText: s.toolsText,
  ver: 3,
  instructions: `You are the ${s.name}. ${s.desc} Answer only from the approved documents and cite the document, clause and page for every fact. If the documents do not answer the question, say so plainly and suggest who to contact. Use simple English unless the person writes in another language.`,
  welcome: `Hi, I’m the ${s.name}. ${s.desc}`,
  starters: s.starters,
  length: "short",
  languages: ["en", "hi", "bn"],
  stats: { q: s.uses, help: 88, unans: 2 },
  gaps: [],
  feedback: [],
  versions: [
    { ver: 3, at: "Nov 20", by: "Priya Sen", summary: "Refreshed starter questions", status: "live" },
    { ver: 2, at: "Aug 2", by: "Arjun Kumar", summary: "Added approved documents", status: "superseded" },
    { ver: 1, at: "Jun 11", by: "Priya Sen", summary: "First version", status: "superseded" },
  ],
  draftChanges: [],
  docs: [],
  qa: [],
  collections: defaultCollections(),
  tools: defaultTools(),
  tests: [],
  editorIds: [],
  groups: [`${s.dept} - all staff`],
  leaks: 0,
  ...s.extra,
});

const doc = (
  id: string,
  name: string,
  size: string,
  pages: number,
  by: string,
  effective: string,
  stage: AssistantDocDto["stage"] = "live",
  note?: string,
): StoredDoc => ({ id, name, size, pages, by, effective, stage, ...(note !== undefined && { note }) });

export const mockAssistants: AsstRecord[] = [
  build({
    id: "reg",
    name: "Regulatory Library",
    dept: "Commercial",
    icon: "material-symbols:menu-book-outline-rounded",
    desc: "Answers from tariff orders, the supply code and CEA regulations.",
    starters: [
      "Fixed charge for LT-D above 5 kW",
      "Rules for a new connection without ownership proof",
      "Time limit for meter replacement",
    ],
    know: "Tariff orders and supply code",
    toolsText: "None",
    uses: 7440,
    status: "live",
    ownerId: "u1",
    extra: {
      ver: 9,
      stats: { q: 7440, help: 91, unans: 29, score: 93 },
      editorIds: ["u7"],
      groups: ["Commercial - all staff", "Billing Operations", "Regulatory cell"],
      collections: [
        { id: "col1", name: "Tariff orders and supply code", on: true, docs: 214 },
        { id: "col2", name: "Commercial circulars", on: true, docs: 388 },
        { id: "col4", name: "CEA regulations", on: true, docs: 42 },
        { id: "col5", name: "Regulatory commission orders", on: false, docs: 96 },
        { id: "col11", name: "Legal opinions", on: false, docs: 61, locked: "Legal department only" },
      ],
      tools: [
        tool("search", "Search documents", "Utinix AI", "read", true, true),
        tool("billing", "Billing history lookup", "SAP IS-U", "read", true, false),
        tool("consumer", "Look up consumer", "Meter data management", "read", true, false),
        tool("eoffice", "Save draft to e-Office", "NIC e-Office", "write", false, false),
      ],
      docs: [
        doc("d1", "Tariff Order 2026-27.pdf", "4.2 MB", 186, "Priya Sen", "1 Apr 2026"),
        doc("d2", "Tariff Order 2025-26.pdf", "3.9 MB", 172, "Priya Sen", "1 Apr 2025", "superseded", "replaced by Tariff Order 2026-27.pdf"),
        doc("d3", "Supply Code 2025 (consolidated).pdf", "2.1 MB", 94, "Priya Sen", "1 Jul 2025"),
        doc("d4", "Supply Code amendment 3.pdf", "380 KB", 8, "Ananya Ghosh", "1 Nov 2026"),
        doc("d5", "Standards of Performance Regulations.pdf", "1.4 MB", 46, "Priya Sen", "1 Feb 2024"),
        doc("d7", "Commission FAQ on net metering", "Web page", 1, "Priya Sen", "Checked weekly"),
        doc("d6", "EV charging tariff note.docx", "96 KB", 4, "Ananya Ghosh", "9 Dec 2026"),
      ],
      qa: [
        { id: "q1", q: "What is the fixed charge above 5 kW?", a: "Rs 60 per kW per month on the whole sanctioned load (Tariff Order 2026-27, Table 3)." },
        { id: "q2", q: "Who decides tariff disputes?", a: "The Consumer Grievance Redressal Forum first, then the Ombudsman (Supply Code Cl. 11)." },
      ],
      tests: [
        { id: "t1", question: "Fixed charge for 6 kW LT-D", goodAnswer: "Rs 360 a month", result: "pass" },
        { id: "t2", question: "Time limit to replace a faulty meter", goodAnswer: "7 days urban, 15 days rural", result: "pass" },
        { id: "t3", question: "Night-time EV tariff", goodAnswer: "Says it is not in the documents", result: "pass" },
        { id: "t4", question: "Security deposit for 3 kW", goodAnswer: "Rs 1,800 (two months average)", result: "pass" },
        { id: "t5", question: "Load enhancement fees", goodAnswer: "Rs 500 per kW", result: "fail", needs: "enhancement" },
      ],
      gaps: [
        { question: "Is there a night-time tariff for EV charging?", asked: 14, last: "Dec 9" },
        { question: "What is the meter rent for a three-phase meter?", asked: 9, last: "Dec 8" },
        { question: "Can a tenant apply for a new connection?", asked: 6, last: "Dec 5" },
      ],
      feedback: [
        { user: "Rina Mondal", thumb: "down", question: "Load enhancement fees", note: "Gave last year's fee", date: "Dec 10" },
        { user: "Ananya Ghosh", thumb: "up", question: "Fixed charge above 5 kW", note: "Exactly what I needed", date: "Dec 10" },
        { user: "Meera Pillai", thumb: "down", question: "Prompt payment rebate", note: "Missed the 1% for online payment", date: "Dec 7" },
        { user: "Sourav Das", thumb: "up", question: "Theft assessment", date: "Dec 6" },
      ],
      versions: [
        { ver: 9, at: "Nov 28", by: "Priya Sen", summary: "Added Supply Code amendment 3; marked Tariff Order 2025-26 as superseded", status: "live" },
        { ver: 8, at: "Apr 2", by: "Priya Sen", summary: "Added Tariff Order 2026-27", status: "superseded" },
        { ver: 7, at: "Feb 11", by: "Ananya Ghosh", summary: "New starter questions; shorter answers", status: "superseded" },
        { ver: 6, at: "Dec 14, 2025", by: "Priya Sen", summary: "Added Standards of Performance Regulations", status: "superseded" },
      ],
    },
  }),
  build({
    id: "bill",
    name: "Bill Explainer",
    dept: "Commercial",
    icon: "material-symbols:description-outline-rounded",
    desc: "A disputed bill explained line by line.",
    starters: [
      "Why is this consumer's October bill so high?",
      "Explain an estimated-reading bill",
      "Can arrears be paid in instalments?",
    ],
    know: "Tariff orders, supply code",
    toolsText: "Billing history lookup (read)",
    uses: 576,
    status: "pilot",
    ownerId: "u1",
    extra: {
      ver: 3,
      stats: { q: 576, help: 88, unans: 9, score: 91 },
      groups: ["Billing Operations (pilot)"],
      collections: [
        { id: "col1", name: "Tariff orders and supply code", on: true, docs: 214 },
        { id: "col2", name: "Commercial circulars", on: true, docs: 388 },
        { id: "col7", name: "Billing exception codes", on: true, docs: 1 },
      ],
      tools: [
        tool("search", "Search documents", "Utinix AI", "read", true, true),
        tool("billing", "Billing history lookup", "SAP IS-U", "read", true, true),
        tool("payments", "Payment history", "Billing DB replica", "read", true, true),
        tool("sms", "Send SMS to consumer", "SMS gateway", "write", false, false),
      ],
      docs: [
        doc("d1", "Bill format explained.pdf", "620 KB", 12, "Priya Sen", "1 Oct 2026"),
        doc("d2", "Exception codes E01-E19.xlsx", "48 KB", 1, "Priya Sen", "1 Oct 2026"),
        doc("d3", "Estimated billing SOP.docx", "210 KB", 9, "Rina Mondal", "1 Nov 2026"),
      ],
      qa: [{ id: "q1", q: "Why does the bill show arrears after I paid?", a: "Payments after the bill date appear on the next bill (Supply Code Cl. 6.4)." }],
      tests: [
        { id: "t1", question: "Explain an estimated bill", goodAnswer: "Mentions Cl. 6.11 adjustment", result: "pass" },
        { id: "t2", question: "Instalments for arrears", goodAnswer: "Up to 6 instalments with DE approval", result: "pass" },
        { id: "t3", question: "Bill for a locked premises", goodAnswer: "Explains average billing", result: "pass" },
      ],
      gaps: [
        { question: "How is electricity duty calculated for agriculture?", asked: 5, last: "Dec 10" },
        { question: "Why is there a meter rent on my bill?", asked: 4, last: "Dec 6" },
      ],
      feedback: [
        { user: "Rina Mondal", thumb: "up", question: "October bill explained", note: "Clear and quick", date: "Dec 11" },
        { user: "Meera Pillai", thumb: "down", question: "Duty on agriculture bill", note: "Did not know the rate", date: "Dec 10" },
      ],
      versions: [
        { ver: 3, at: "Nov 20", by: "Priya Sen", summary: "Pilot opened to Billing Operations", status: "live" },
        { ver: 2, at: "Nov 2", by: "Rina Mondal", summary: "Added Estimated billing SOP", status: "superseded" },
        { ver: 1, at: "Oct 20", by: "Priya Sen", summary: "First version", status: "superseded" },
      ],
    },
  }),
  build({
    id: "draft",
    name: "Letter and Circular Drafter",
    dept: "Administration",
    icon: "material-symbols:edit-document-outline-rounded",
    desc: "First drafts of letters, office orders and circulars in house style.",
    starters: ["Draft a circular on revised reading cycles", "Reply to a vendor about late delivery", "Office order for a transfer"],
    know: "Circular register",
    toolsText: "Save draft to e-Office (approval)",
    uses: 17700,
    status: "live",
    ownerId: "u1",
    extra: {
      ver: 5,
      stats: { q: 17700, help: 93, unans: 7, score: 92 },
      collections: [
        { id: "col8", name: "Circular register", on: true, docs: 1240 },
        { id: "col9", name: "House style guide", on: true, docs: 3 },
        { id: "col10", name: "Office order templates", on: true, docs: 18 },
      ],
      tools: [
        tool("search", "Search documents", "Utinix AI", "read", true, true),
        tool("eoffice", "Save draft to e-Office", "NIC e-Office", "write", true, true),
      ],
      docs: [
        doc("d1", "House style guide 2025.pdf", "880 KB", 22, "Priya Sen", "1 Mar 2025"),
        doc("d2", "Office order templates.docx", "140 KB", 14, "Priya Sen", "1 Mar 2025"),
        doc("d3", "Hindi glossary of official terms.xlsx", "64 KB", 1, "Priya Sen", "8 Jul 2026"),
      ],
      tests: [
        { id: "t1", question: "Office order for a transfer", goodAnswer: "Uses template OO-4", result: "pass" },
        { id: "t2", question: "Reply to vendor delay", goodAnswer: "Cites contract clause, formal tone", result: "pass" },
      ],
      gaps: [{ question: "Draft a show-cause notice", asked: 7, last: "Dec 9" }],
      feedback: [{ user: "Sourav Das", thumb: "up", question: "Circular on reading cycles", date: "Dec 9" }],
      versions: [
        { ver: 5, at: "Jul 8", by: "Priya Sen", summary: "Added Hindi glossary", status: "live" },
        { ver: 4, at: "Mar 3", by: "Priya Sen", summary: "New house style guide", status: "superseded" },
      ],
    },
  }),
  build({
    id: "hr",
    name: "HR Policy Assistant",
    dept: "Human Resources",
    icon: "material-symbols:groups-outline-rounded",
    desc: "Leave, allowances and transfers, with the clause cited.",
    starters: ["How many days of maternity leave do contract staff get?", "What is the HRA for a Class X city?", "Can I carry forward unused casual leave?"],
    know: "HR rules and circulars",
    toolsText: "Leave balance lookup (read)",
    uses: 28920,
    status: "live",
    ownerId: "u6",
  }),
  build({
    id: "sop",
    name: "Safety and SOP Search",
    dept: "Operations",
    icon: "material-symbols:shield-outline-rounded",
    desc: "The right clause in safety rules, standing orders and O&M manuals.",
    starters: ["Which permits are needed before transformer work?", "Earthing steps for an 11 kV line", "PPE list for substation entry"],
    know: "Safety manuals and SOPs",
    toolsText: "None",
    uses: 21660,
    status: "live",
    ownerId: "u10",
  }),
  build({
    id: "minutes",
    name: "Meeting Minutes",
    dept: "Administration",
    icon: "material-symbols:chat-bubble-outline-rounded",
    desc: "Minutes, decisions and actions from notes or recordings.",
    starters: ["Turn these notes into minutes", "List the actions and owners", "Summarise decisions for the MD"],
    know: "None",
    toolsText: "None",
    uses: 8580,
    status: "live",
    ownerId: "u2",
  }),
  build({
    id: "itsd",
    name: "IT Service Desk",
    dept: "IT",
    icon: "material-symbols:dns-outline-rounded",
    desc: "How-to answers, ticket status and new tickets.",
    starters: ["My VPN is not connecting on the field tablet", "Status of my ticket INC-20412", "Raise a ticket for a new laptop"],
    know: "IT known errors",
    toolsText: "ServiceNow: read, create ticket (approval)",
    uses: 13680,
    status: "live",
    ownerId: "u2",
  }),
  build({
    id: "bhasha",
    name: "Bhasha Translator",
    dept: "Customer Care",
    icon: "material-symbols:language",
    desc: "Notices and replies between English and regional languages.",
    starters: ["Translate this notice to Bengali", "Make a Hindi SMS version", "Translate this complaint to English"],
    know: "None",
    toolsText: "None",
    uses: 12600,
    status: "live",
    ownerId: "u9",
  }),
  build({
    id: "tender",
    name: "Tender and Bid Assistant",
    dept: "Procurement",
    icon: "material-symbols:layers-outline-rounded",
    desc: "Questions on RFPs and side-by-side bid summaries.",
    starters: ["Summarise the eligibility criteria", "Compare the three bids on price and delivery", "List deviations in bid 2"],
    know: "Tender documents 2026",
    toolsText: "None",
    uses: 312,
    status: "pilot",
    ownerId: "u8",
  }),
  build({
    id: "code",
    name: "Code Assistant",
    dept: "IT",
    icon: "material-symbols:code-rounded",
    desc: "For in-house developers; code never leaves the network.",
    starters: ["Write SQL for arrears over 180 days", "Explain this stored procedure", "Add tests for this function"],
    know: "None",
    toolsText: "None",
    uses: 840,
    status: "live",
    ownerId: "u2",
  }),
  build({
    id: "route4",
    name: "Division 4 route helper",
    dept: "Commercial",
    icon: "material-symbols:folder-open-outline-rounded",
    desc: "Built by Ananya Ghosh for Division 4 meter-reading routes.",
    starters: ["Which routes are behind schedule?", "Readers assigned to route B-07"],
    know: "Commercial circulars",
    toolsText: "Billing DB (read)",
    uses: 1840,
    status: "live",
    ownerId: "u7",
    staffBuilt: true,
  }),
  build({
    id: "train",
    name: "Training Builder",
    dept: "Human Resources",
    icon: "material-symbols:book-outline-rounded",
    desc: "Lessons, quizzes and training calendars from your manuals.",
    starters: ["Make a 10-question quiz on the Permit to Work SOP", "Which mandatory modules is a new JE missing?", "Draft next quarter's training calendar"],
    know: "Training manuals, SOPs, HR training records",
    toolsText: "Training records lookup (read)",
    uses: 3140,
    status: "live",
    ownerId: "u6",
  }),
  build({
    id: "wo",
    name: "Work-Order Insights",
    dept: "Operations",
    icon: "material-symbols:bar-chart-outline-rounded",
    desc: "Maintenance, outages and work orders, summarised by asset and division.",
    starters: ["Which transformers failed more than twice this year?", "Summarise pending work orders in North division", "Show reliability indices for November"],
    know: "Work orders, outage logs, asset register",
    toolsText: "Work order and outage data (read)",
    uses: 6210,
    status: "live",
    ownerId: "u10",
  }),
  build({
    id: "outage",
    name: "Outage Notices",
    dept: "Operations",
    icon: "material-symbols:bolt-outline-rounded",
    desc: "Planned and unplanned outage messages in the consumer's language.",
    starters: ["Draft a planned shutdown notice for Sector 12", "Write a restoration update for feeder F-22", "Translate this notice into Bengali"],
    know: "Shutdown register, message templates",
    toolsText: "Affected consumer lookup (read)",
    uses: 4820,
    status: "live",
    ownerId: "u4",
  }),
  build({
    id: "ppa",
    name: "Contract and PPA Summaries",
    dept: "Legal",
    icon: "material-symbols:description-outline-rounded",
    desc: "Power purchase agreements and contracts, clause by clause.",
    starters: ["What is the rebate clause in the state genco PPA?", "List termination clauses in this contract", "Compare two PPAs on payment security"],
    know: "PPAs, contracts, standard terms",
    toolsText: "Contract register (read)",
    uses: 1980,
    status: "live",
    ownerId: "u5",
  }),
  build({
    id: "complaint",
    name: "Complaint Router",
    dept: "Customer Care",
    icon: "material-symbols:filter-alt-outline-rounded",
    desc: "Classifies complaints and grievances and routes them with the right time limit.",
    starters: ["Classify these five complaints", "Which complaints are close to the time limit?", "Draft a reply to this grievance"],
    know: "Supply code, standards of performance",
    toolsText: "CRM dockets (read, create)",
    uses: 12450,
    status: "live",
    ownerId: "u9",
  }),
  build({
    id: "cc",
    name: "Call-Centre Assist",
    dept: "Customer Care",
    icon: "material-symbols:mic-outline-rounded",
    desc: "Helps call-centre agents answer bill, payment and outage questions live.",
    starters: ["Caller says power is off since morning on feeder F-22", "Explain the fixed charge to a caller", "Summarise this call and open a docket"],
    know: "Call scripts, tariff order, outage status",
    toolsText: "Billing, outage and CRM lookup",
    uses: 21870,
    status: "live",
    ownerId: "u9",
  }),
  build({
    id: "invoice",
    name: "Invoice Extraction",
    dept: "Finance",
    icon: "material-symbols:description-outline-rounded",
    desc: "Reads invoices and bills into fields and checks them against orders.",
    starters: ["Extract this vendor invoice", "Check this bill against PO 4500123", "Find duplicate invoices this month"],
    know: "Purchase orders, contracts, GST rules",
    toolsText: "ERP (read)",
    uses: 5390,
    status: "live",
    ownerId: "u8",
  }),
  build({
    id: "data",
    name: "Ask-Your-Data",
    dept: "Finance",
    icon: "material-symbols:database-outline-rounded",
    desc: "Plain-language questions over approved data, with the query shown.",
    starters: ["Collections by division this month", "Top 20 arrears accounts", "Cash position for the next 8 weeks"],
    know: "Approved data marts",
    toolsText: "Billing, ERP and energy data (read)",
    uses: 8930,
    status: "live",
    ownerId: "u7",
  }),
  build({
    id: "incident",
    name: "Safety Incident Analysis",
    dept: "Safety",
    icon: "material-symbols:warning-outline-rounded",
    desc: "Accident reports, root causes and patterns across incidents.",
    starters: ["Draft the statutory report for yesterday's accident", "Root causes of accidents this year", "Which sections have repeat incidents?"],
    know: "Accident register, CEA safety regulations",
    toolsText: "Accident register (read)",
    uses: 1270,
    status: "live",
    ownerId: "u10",
  }),
  build({
    id: "rti",
    name: "RTI and Compliance Drafter",
    dept: "Legal",
    icon: "material-symbols:shield-outline-rounded",
    desc: "RTI replies, court-order compliance and statutory filings, with deadlines.",
    starters: ["Draft a reply to RTI/2026/431", "Which compliance filings are due this month?", "Extract directions from this court order"],
    know: "RTI Act, case register, compliance calendar",
    toolsText: "Case and RTI registers (read)",
    uses: 2610,
    status: "live",
    ownerId: "u5",
  }),
  build({
    id: "exc",
    name: "Exception code explainer",
    dept: "Commercial",
    icon: "material-symbols:auto-awesome-outline-rounded",
    desc: "Explains spot-billing exception codes E01-E19 from the SOP.",
    starters: ["What does E11 mean?", "Which exceptions block billing?"],
    know: "Meter Reading SOP v3",
    toolsText: "None",
    uses: 42,
    status: "private",
    ownerId: "u1",
    extra: {
      ver: 1,
      madeByMe: true,
      stats: { q: 42, help: 100, unans: 1, score: 0 },
      groups: ["Only me"],
      collections: [{ id: "col6", name: "Meter Reading SOP v3 (project)", on: true }],
      docs: [doc("d1", "Meter Reading SOP v3.pdf", "1.1 MB", 38, "Priya Sen", "1 Dec 2026")],
      tests: [{ id: "t1", question: "What does E11 mean?", goodAnswer: "Premises locked", result: "pass" }],
      versions: [{ ver: 1, at: "Dec 1", by: "Priya Sen", summary: "Created", status: "live" }],
    },
  }),
];

export const assistantById = (id: string): AsstRecord | undefined => mockAssistants.find((a) => a.id === id);

export const toCard = (a: AsstRecord): AssistantCardData => ({
  id: a.id,
  name: a.name,
  dept: a.dept,
  icon: a.icon,
  desc: a.desc,
  status: a.status,
  uses: a.uses,
  staffBuilt: a.staffBuilt === true,
  ownedByMe: a.ownerId === ME.id,
  madeByMe: a.madeByMe === true,
});

/** Used by GET /assistants (list root). Filters: dept, scope (mine = made by me, owned = owned by me), q. */
export const listAssistantCards = (params: URLSearchParams): AssistantCardData[] => {
  const dept = params.get("dept");
  const scope = params.get("scope");
  const q = (params.get("q") ?? "").toLowerCase();
  return mockAssistants
    .filter((a) => {
      if (scope !== "mine" && scope !== "owned" && a.madeByMe === true && a.status !== "live") return false;
      if (scope === "mine" && a.madeByMe !== true) return false;
      if (scope === "owned" && a.ownerId !== ME.id) return false;
      if (dept !== null && dept !== "" && a.dept !== dept) return false;
      if (q !== "" && !`${a.name} ${a.desc} ${a.dept}`.toLowerCase().includes(q)) return false;
      return true;
    })
    .map((a) =>
      scope === "owned"
        ? {
            ...toCard(a),
            ownedStats: {
              version: a.ver,
              questions: a.stats.q,
              helpfulPct: a.stats.help,
              documents: a.docs.filter((d) => d.stage !== "superseded").length,
              unanswered: a.gaps.length,
              unpublished: a.draftChanges.length,
            },
          }
        : toCard(a),
    );
};

export const newAssistantRecord = (name: string, desc: string, instructions: string): AsstRecord => {
  const base = build({
    id: nextId("my"),
    name,
    dept: "Billing Operations",
    icon: "material-symbols:auto-awesome-outline-rounded",
    desc: desc === "" ? "Custom assistant" : desc,
    starters: [],
    know: "None",
    toolsText: "None",
    uses: 0,
    status: "private",
    ownerId: ME.id,
  });
  return {
    ...base,
    ver: 1,
    madeByMe: true,
    instructions: instructions === "" ? base.instructions : instructions,
    stats: { q: 0, help: 0, unans: 0, score: 0 },
    groups: ["Only me"],
    versions: [{ ver: 1, at: "Today", by: ME.name, summary: "Created", status: "live" }],
    docs: [],
    qa: [],
    tests: [],
    gaps: [],
    feedback: [],
  };
};

const ORDER = ["hr", "sop", "reg", "bill", "draft", "minutes", "itsd", "bhasha", "tender", "code", "route4", "train", "wo", "outage", "ppa", "complaint", "cc", "invoice", "data", "incident", "rti", "exc"];
mockAssistants.sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
