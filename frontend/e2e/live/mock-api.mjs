// A stand-in for the Development Data Workbench API, for the live-mode tests (e2e/live.spec.ts). It answers the endpoints
// those tests reach, in the shapes of docs/api: /me, the reports list (D1, D4, D5), the chat (H1 to
// H9), documents (F1, F2), and a report made from the guided flow's pages: planned, generated, and its
// widgets of every type (text, key figure, chart, table, map, picture). In memory, no dependencies. Every other path is 404, which the app
// must show as an error, never as sample data.
//   node e2e/live/mock-api.mjs            (port 8788, or MOCK_PORT)
//   POST /__reset puts the data back as it started.
import http from "node:http";

const chats = new Map();
const messages = new Map(); // chat id -> messages
const documents = [];
let reports = [];
let n = 0;
const id = (p) => `${p}_${++n}`;
// What the API records of its work: the pages planned, the values fetched, the check.
const step = (id, kind, more) => ({ id, type: kind, status: "done", at: "2026-12-21T00:00:00Z", tool: null, subject: null, by: null, source: null, count: null, ms: null, ...more });
const STEPS = [
  step(1, "plan", { by: "rules", count: 1 }),
  step(2, "source", { tool: "data360_get_data", subject: "GDP growth (annual %)", source: "live", count: 3, ms: 900 }),
  step(3, "check", { count: 3 }),
];
// As the real API: an operation on the figures of a widget, each result with a claim that names its inputs. A figure is
// looked up by its claim in every report.
const computed = new Map(); // claim id -> its evidence
function figures() {
  const found = new Map();
  const read = (content, about) => {
    for (const one of content?.series ?? []) for (const p of one.points) found.set(p.claim, { economy: one.name, period: p.x, value: p.y });
    for (const row of content?.rows ?? []) if (row.value?.claim) found.set(row.value.claim, { economy: row.economy, period: row.period, value: Number(row.value.display) });
    for (const one of content?.elements ?? []) read(one.content, about);
  };
  for (const report of made.values()) for (const w of report.pages.flatMap((p) => p.widgets)) read(w.content);
  return found;
}
function compute({ operation, claim_ids, across, over, order, first, second, chart }) {
  const all = figures();
  const of = claim_ids.map((claim) => ({ claim, ...all.get(claim) }));
  const series = [...new Set(of.map((one) => one.economy))];
  const years = [...new Set(of.map((one) => one.period))].sort();
  const at = (economy, period) => of.find((one) => one.economy === economy && one.period === period);
  if (operation === "share") return null;
  const key = id("cmp");
  const point = (value, period, used) => {
    const claim = id("clm");
    computed.set(claim, { value: String(value), period, economy: used[0].economy, operation, inputs: used.map((one) => one.claim), computation_id: key });
    return { year: Number(period.slice(-4)), period, value, claim, display: value.toFixed(2), verified: true };
  };
  const whole = { add: (v) => v.reduce((a, b) => a + b, 0), average: (v) => v.reduce((a, b) => a + b, 0) / v.length, minimum: (v) => Math.min(...v), maximum: (v) => Math.max(...v), subtract: ([a, b]) => a - b };
  const span = `${years[0]}/${years.at(-1)}`;
  const name = (claim) => of.find((one) => one.claim === claim)?.economy ?? claim;
  const lines =
    operation === "growth"
      ? series.map((one) => [one, (over === "whole" ? [[years[0], years.at(-1), span]] : years.slice(1).map((y, i) => [years[i], y, y])).map(([a, b, p]) => point(Number((at(one, b).value - at(one, a).value).toFixed(6)), p, [at(one, a), at(one, b)]))])
      : operation === "rank"
        ? series.map((one) => [one, years.map((y) => point(1 + series.filter((other) => (order === "lowest" ? at(other, y).value < at(one, y).value : at(other, y).value > at(one, y).value)).length, y, series.map((other) => at(other, y))))])
        : across === "series"
          ? [[null, years.map((y) => { const used = (operation === "subtract" ? [name(first), name(second)] : series).map((one) => at(one, y)); return point(whole[operation](used.map((one) => one.value)), y, used); })]]
          : series.map((one) => { const used = (operation === "subtract" ? [first, second] : years).map((y) => at(one, y)); return [one, [point(whole[operation](used.map((x) => x.value)), span, used)]]; });
  const operand = (said) => (said ? { id: said, name: name(said) } : null);
  return {
    id: key, type: "computation", operation, across, over, order, first: operand(first), second: operand(second), chart,
    unit: operation === "growth" ? { code: "PP", name: "Percentage points" } : operation === "rank" ? { code: "RANK", name: "Place, 1 is the highest" } : { code: "PC_A", name: "%" },
    method: "As the mock API works it out.", of: series.map((one) => ({ id: one, name: one })), periods: years,
    series: lines.map(([one, points]) => ({ id: id("ser"), name: one, economy: one && { code: one, name: one }, points })),
    missing: [], notes: operation === "add" ? [{ code: "rates-added", text: "" }] : [], inputs: claim_ids, citation: "World Bank, World Development Indicators (2026).",
  };
}
const now = () => new Date().toISOString();

const widget = (wid, title, chartType) => ({
  id: wid,
  type: "chart",
  title,
  state: "draft",
  width: "half",
  row_version: 1,
  source_line: "World Bank, World Development Indicators (2026).",
  verified: { n: 3, m: 3 },
  failure: null,
  plan: { indicator: { id: "WB_WDI_FP_CPI_TOTL_ZG", name: "Inflation, consumer prices (annual %)" }, economies: ["KEN", "UGA"], period: { from: 2019, to: 2021 } },
  content: {
    chart_type: chartType,
    allowed_chart_types: ["line", "bar"],
    y: { title: "%" },
    series: [
      { name: "Kenya", points: [2019, 2020, 2021].map((y, i) => ({ x: String(y), y: [5.2, 5.4, 6.1][i], claim: `clm_k${y}`, display: String([5.2, 5.4, 6.1][i]), verified: true })) },
      { name: "Uganda", points: [2019, 2020, 2021].map((y, i) => ({ x: String(y), y: [2.9, 3.8, 2.2][i], claim: `clm_u${y}`, display: String([2.9, 3.8, 2.2][i]), verified: true })) },
    ],
  },
  insight: null,
});

function reply(text) {
  const complete = /\b(19|20)\d\d\b/.test(text);
  const base = { role: "assistant", at: now(), agent: "Document synthesis", model: "Standard", quotes: [], added: {} };
  if (!complete)
    return {
      ...base,
      status: "done",
      text: "To find the data, I need to confirm the years. **Which years should the data cover?**",
      question: { topic: "period", suggestions: ["2019 to 2021", "Last 10 years"], unclear: false },
      request: null,
      widgets: [],
    };
  return {
    ...base,
    status: "done",
    text: "Here is the data you asked for: **Inflation** in **Kenya and Uganda**, 2019 to 2021, shown in 2 widgets.\n\nInflation in Kenya rose from 5.2 percent in 2019 to 6.1 percent in 2021.\n\nPrices rose in both economies over the period.",
    closing: "Prices rose in both economies over the period.",
    suggestions: ["Compare inflation in Kenya and Tanzania from 2015 to 2021"],
    question: null,
    request: {
      economies: [{ code: "KEN", name: "Kenya" }, { code: "UGA", name: "Uganda" }],
      indicators: [{ database_id: "WB_WDI", id: "WB_WDI_FP_CPI_TOTL_ZG", name: "Inflation, consumer prices (annual %)" }],
      period: { from: 2019, to: 2021 },
    },
    // Elements named in the words come as one widget that holds them.
    widgets: /\bmap\b.*\btable\b/.test(text)
      ? [{
          ...widget(id("cw"), "Inflation in East Africa", "line"),
          type: "combined",
          layout: { height_px: 670 },
          content: { elements: ["map", "table"].map((type) => ({ id: id("elm"), type, content: contentOf(type) })) },
        }]
      : [widget(id("cw"), "Inflation: bar chart", "bar"), widget(id("cw"), "Inflation: line chart", "line")],
  };
}

const pending = new Map(); // message id -> full reply

// D1 items, in the shape the real API sends (a plain list, newest first).
function seedReports() {
  reports = [
    { id: "rpt_kenya", title: "Kenya since 2019: income per person", status: "draft", updated_at: "2026-12-12T09:30:00Z", verified: { n: 11, m: 12 } },
    { id: "rpt_trade", title: "Trade in East Africa", status: "outline", updated_at: "2026-12-10T14:05:00Z", verified: { n: 0, m: 0 } },
    { id: "rpt_ghana", title: "Prices in Ghana", status: "finalised", updated_at: "2026-12-09T10:00:00Z", verified: { n: 3, m: 3 } },
  ];
}

// Two earlier chats with messages, as the API lists them: a chat's messages are only read when it
// opens, so the second stays unread until then.
function seedChats() {
  for (const [key, title, at] of [
    ["earlier", "Inflation in Kenya", "2026-12-12T08:00:00Z"],
    ["older", "Inflation in Uganda", "2026-12-11T08:00:00Z"],
  ]) {
    const chat = { id: `cht_${key}`, title, updated_at: at, archived: false, report_id: null, document_id: null };
    chats.set(chat.id, chat);
    messages.set(chat.id, [
      { id: `msg_${key}_q`, role: "user", at, text: `${title}, 2019 to 2021` },
      { id: `msg_${key}_a`, ...reply(`${title}, 2019 to 2021`), at },
    ]);
  }
}

// The page templates of config/page-templates.json in the API, as GET /config/page-templates gives them.
const TEMPLATES = [
  { id: "header-charts", label: "Header, two charts and text", layouts: ["one-column", "two-columns"], widgets: [{ type: "narrative", width: "full" }, { type: "chart", width: "half" }, { type: "chart", width: "half" }] },
  { id: "key-figures", label: "Key figures", layouts: ["three-columns"], widgets: [{ type: "kpi", width: "third" }, { type: "kpi", width: "third" }, { type: "kpi", width: "third" }] },
  { id: "data-table", label: "Data table", layouts: ["one-column"], widgets: [{ type: "table", width: "full" }] },
  { id: "text", label: "Text", layouts: ["one-column"], widgets: [{ type: "narrative", width: "full" }] },
  { id: "chart", label: "Chart", layouts: ["one-column"], widgets: [{ type: "chart", width: "full" }] },
  { id: "text-chart", label: "Text and chart", layouts: ["two-columns"], widgets: [{ type: "narrative", width: "half" }, { type: "chart", width: "half" }] },
  { id: "text-diagram", label: "Text and diagram", layouts: ["two-columns"], widgets: [{ type: "narrative", width: "half" }, { type: "image", width: "half" }] },
];
const made = new Map(); // report id -> report
const jobs = new Map(); // job id -> { report, kind }
const images = new Map(); // image id -> bytes
// Every report the guided flow sends, so a test can check what was asked for.
const sent = [];

const mark = (claim, display) => ({ claim, display, verified: true });
const YEARS = [2021, 2022, 2023];
const GROWTH = [7.6, 4.8, 5.7];

/** What a generated widget of each type holds: Kenya's GDP growth, every number verified. */
function contentOf(type) {
  if (type === "narrative") return { blocks: [{ type: "paragraph", children: [{ text: "GDP growth in Kenya was " }, mark("clm_2023", "5.7"), { text: "% in 2023." }] }] };
  if (type === "kpi") return { items: [{ label: "GDP growth, 2023", value: mark("clm_2023", "5.7"), unit: "%", period: "2023" }] };
  if (type === "chart")
    return {
      chart_type: "line",
      allowed_chart_types: ["line", "bar", "area", "pie", "scatter"],
      y: { title: "GDP growth (annual %)" },
      series: [{ name: "Kenya", points: YEARS.map((y, i) => ({ x: String(y), y: GROWTH[i], ...mark(`clm_${y}`, String(GROWTH[i])) })) }],
    };
  if (type === "table")
    return {
      columns: [{ key: "economy", label: "Economy" }, { key: "period", label: "Year" }, { key: "value", label: "GDP growth" }],
      rows: YEARS.map((y, i) => ({ economy: "Kenya", period: String(y), value: mark(`clm_${y}`, String(GROWTH[i])) })),
    };
  if (type === "map")
    return {
      indicator: { id: "WB_WDI_NY_GDP_MKTP_KD_ZG", database_id: "WB_WDI", name: "GDP growth (annual %)" },
      unit: "%",
      year: 2023,
      values: [{ economy: "KEN", name: "Kenya", value: 5.7, ...mark("clm_2023", "5.7") }],
    };
  return { image_id: null, alt: "", fit: "contain" };
}

/** What one element of a widget built from elements holds. */
function partOf({ type, chart_type, figures }) {
  const content = contentOf(type);
  if (chart_type) content.chart_type = chart_type;
  if (type === "kpi") content.figures = figures ?? "all";
  return content;
}

/** A widget built from elements: as the real API, one element makes a plain widget and several a combined one. */
function builtWidget({ elements, title, width, layout }, intake) {
  const w = newWidget(elements.length > 1 ? "combined" : elements[0].type, width ?? "half", intake);
  if (title) w.title = title;
  if (w.plan) w.plan.elements = elements;
  w.layout = layout ?? null;
  return w;
}

/** What an edit leaves of an element with data. As in the real API, a look of null is taken off. */
function merged(held, edit) {
  const next = { ...held, ...edit };
  if (next.look === null) delete next.look;
  return next;
}
function newWidget(type, width, intake) {
  const picture = type === "image";
  return {
    id: id("wid"),
    type,
    title: picture ? "Image" : type === "narrative" ? "Text" : `GDP growth: ${type}`,
    // A picture is ready at once; everything else waits for Generate.
    state: picture ? "draft" : "planned",
    width,
    row_version: 1,
    source_line: picture ? null : "Source: World Development Indicators, World Bank.",
    verified: picture ? { n: 0, m: 0 } : null,
    failure: null,
    plan: picture ? null : { indicator: { id: intake.indicators[0]?.id ?? "x", name: "GDP growth (annual %)" }, economies: intake.economies, period: intake.period },
    content: picture ? contentOf("image") : null,
    insight: null,
  };
}

function plan(report) {
  report.pages = (report.intake.pages ?? [{ template: "header-charts", layout: "one-column" }]).map((choice, at) => {
    const columns = { "one-column": 1, "two-columns": 2, "three-columns": 3 }[choice.layout];
    if (choice.widgets)
      return { id: id("pg"), title: choice.title ?? `Page ${at + 1}`, columns, position: at, widgets: choice.widgets.map((w) => builtWidget(w, report.intake)) };
    const template = TEMPLATES.find((t) => t.id === choice.template);
    return { id: id("pg"), title: template.label, columns, position: at, widgets: template.widgets.map((w) => newWidget(w.type, w.width, report.intake)) };
  });
  if (report.intake.sections) placeSections(report, report.intake.sections);
  report.status = "outline";
}

const SECTION_TITLES = { contents: "Table of contents", introduction: "Introduction", overview: "Overview", comparison: "Comparison", conclusion: "Conclusion", sources: "Data and sources" };
const holdsWidgets = (page) => page.widgets.length === 0 || page.widgets.some((w) => !w.section);

/** As the real API: the sections go on pages of their own around the pages of widgets. One the report has keeps its text. */
function placeSections(report, sections) {
  const old = new Map(report.pages.flatMap((p) => p.widgets.filter((w) => w.section).map((w) => [w.section.id, w])));
  const body = report.pages.filter(holdsWidgets);
  for (const page of body) if (/^Page \d+$/.test(page.title)) page.title = "GDP growth";
  const cut = sections.findIndex((s) => s.id === "findings");
  const made = (list, title) => {
    if (list.length === 0) return [];
    const widgets = list.map((s) => {
      const name = s.title ?? SECTION_TITLES[s.id];
      const kept = old.get(s.id);
      if (kept) return Object.assign(kept, { title: name, section: { ...kept.section, ...s, title: name } });
      return { id: id("wid"), type: "narrative", title: name, state: "planned", width: "full", row_version: 1, source_line: null, verified: null, failure: null, plan: null, content: null, insight: null, section: { ...s, title: name } };
    });
    return [{ id: id("pg"), title, columns: 1, position: 0, widgets }];
  };
  report.pages = [...made(sections.slice(0, cut), "Opening"), ...body, ...made(sections.slice(cut + 1), "Closing")];
}

/** The sections are written last. Without a model, one of the author's own is left for them to write. */
function writeSections(report, rewrite = false) {
  const shown = report.pages.flatMap((p) => p.widgets).filter((w) => !w.section && w.state !== "hidden").map((w) => w.id);
  for (const w of report.pages.flatMap((p) => p.widgets)) {
    if (!w.section || (w.content && !rewrite)) continue;
    const own = w.section.id.startsWith("own-");
    const words = own ? [] : [{ text: `${w.title}: growth in Kenya reached ` }, { claim: "clm_2023", display: "5.7", verified: true }, { text: " percent in 2023." }];
    w.content = { blocks: w.section.id === "contents" ? [] : [{ type: "paragraph", children: words }] };
    w.section.from = shown;
    w.verified = own || w.section.id === "contents" ? { n: 0, m: 0 } : { n: 1, m: 1 };
    w.state = "draft";
  }
}

function generate(report) {
  for (const page of report.pages)
    for (const w of page.widgets) {
      if (w.type === "image" || w.section) continue;
      const elements = w.plan?.elements;
      // Generating again keeps what is there, so a chart style picked on the canvas stays.
      w.content ??=
        w.type === "combined"
          ? { elements: elements.map((one) => ({ id: id("elm"), type: one.type, content: partOf(one) })) }
          : elements
            ? partOf(elements[0])
            : contentOf(w.type);
      w.state = "draft";
      w.verified = { n: 1, m: 1 };
    }
  writeSections(report);
  report.status = "draft";
  report.verified = { n: 1, m: 1 };
  report.claims = Object.fromEntries(["clm_2021", "clm_2022", "clm_2023"].map((c) => [c, { indicator: "GDP growth (annual %)" }]));
}

/** A draft made of a chat answer's widgets. */
function fromChat(title, widgets) {
  const intake = { request: title, report_type: "scratch", persona: { id: "economist", version: 1 }, audience: "Economists", tone: "Analytical", length: "Medium", economies: ["KEN", "UGA"], indicators: [], period: { from: 2019, to: 2021 } };
  const page = { id: id("pg"), title: "Page 1", columns: 2, position: 0, widgets };
  return { id: id("rep"), title, status: "draft", row_version: 1, intake, verified: { n: 3, m: 3 }, current_version: null, claims: {}, pages: [page] };
}

const findWidget = (wid) => {
  for (const report of made.values()) for (const page of report.pages) for (const w of page.widgets) if (w.id === wid) return { report, page, w };
  return null;
};

function seed() {
  seedReports();
  seedChats();
  made.clear();
  // A finalised report that can be opened: it takes no more widgets.
  made.set("rpt_ghana", {
    ...fromChat("Prices in Ghana", [widget("wid_ghana", "Inflation in Ghana", "line")]),
    id: "rpt_ghana",
    status: "finalised",
  });
  jobs.clear();
  images.clear();
  sent.length = 0;
}
seed();

function send(res, status, body) {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(body === undefined ? "" : JSON.stringify(body));
}

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, Idempotency-Key, If-Match, Accept");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS");
  if (req.method === "OPTIONS") return send(res, 204);
  const url = new URL(req.url, "http://x");
  const path = url.pathname.replace(/^\/api\/v1/, "");
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const bytes = Buffer.concat(chunks);
  const raw = bytes.toString("latin1");
  const body = raw && req.headers["content-type"]?.includes("json") ? JSON.parse(raw) : null;
  if (process.env.MOCK_LOG) console.log(req.method, path);
  let m;

  if (req.method === "POST" && path === "/__reset") {
    chats.clear();
    messages.clear();
    documents.length = 0;
    pending.clear();
    seed();
    return send(res, 204);
  }
  if (req.method === "GET" && path === "/reports") return send(res, 200, reports);
  if ((m = path.match(/^\/reports\/([^/]+)$/)) && req.method === "DELETE") {
    reports = reports.filter((report) => report.id !== m[1]);
    return send(res, 204);
  }
  if (req.method === "GET" && path === "/me") {
    return send(res, 200, { id: "u1", name: "Live tester", email: "tester@example.org", roles: ["author"] });
  }
  if (req.method === "GET" && path === "/chats") {
    const archived = url.searchParams.get("archived") === "true";
    // As the real API: 30 at a time, newest first.
    const all = [...chats.values()].filter((c) => c.archived === archived && !c.deleted).sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    const start = Number(url.searchParams.get("cursor") ?? 0);
    return send(res, 200, { items: all.slice(start, start + 30), next_cursor: all.length > start + 30 ? String(start + 30) : null });
  }
  // For the tests: this many more old chats, all older than those there.
  if (req.method === "POST" && path === "/__chats") {
    for (let at = 1; at <= body.count; at += 1) {
      const chat = { id: `cht_old_${at}`, title: `Old chat ${at}`, updated_at: new Date(Date.UTC(2026, 0, 200 - at)).toISOString(), archived: body.archived ?? false, report_id: null, document_id: null };
      chats.set(chat.id, chat);
      messages.set(chat.id, [{ id: `msg_old_${at}`, role: "user", at: chat.updated_at, text: `Question of old chat ${at}` }]);
    }
    return send(res, 204);
  }
  if (req.method === "POST" && path === "/chats") {
    const about = body.introduce ? made.get(body.report_id) : null;
    const chat = { id: id("cht"), title: about ? about.title : "", updated_at: now(), archived: false, report_id: body.report_id, document_id: body.document_id };
    chats.set(chat.id, chat);
    // The chat of a report just made starts with its request and what was made of it.
    messages.set(chat.id, about ? [
      { id: id("msg"), role: "user", at: now(), text: about.intake.request },
      { id: id("msg"), role: "assistant", at: now(), agent: "report-assistant", model: null, quotes: [], widgets: [], status: "done",
        text: "Your report is ready: 1 widget and 4 sections, built from 3 values of Data360.", steps: STEPS, suggestions: ["Rename the report to Growth in Kenya"], changes: [] },
    ] : []);
    return send(res, 201, chat);
  }
  if ((m = path.match(/^\/chats\/([^/]+)$/))) {
    const chat = chats.get(m[1]);
    if (!chat) return send(res, 404, { status: 404, code: "not_found" });
    if (req.method === "PATCH") return send(res, 200, Object.assign(chat, body));
    if (req.method === "DELETE") return (chat.deleted = true), send(res, 204);
  }
  if ((m = path.match(/^\/chats\/([^/]+)\/restore$/))) {
    const chat = chats.get(m[1]);
    chat.deleted = false;
    return send(res, 200, chat);
  }
  if ((m = path.match(/^\/chats\/([^/]+)\/messages$/))) {
    const list = messages.get(m[1]) ?? [];
    if (req.method === "GET") return send(res, 200, list);
    if (req.method === "DELETE") return messages.set(m[1], []), send(res, 204);
    if (req.method === "POST") {
      const chat = chats.get(m[1]);
      if (!chat.title) chat.title = body.text.slice(0, 60);
      list.push({ id: id("msg"), role: "user", at: now(), text: body.text });
      const rename = /^rename the report to (.+)$/i.exec(body.text);
      const full = rename
        ? { id: id("msg"), role: "assistant", at: now(), agent: "report-assistant", model: "rules", model_note: "login", quotes: [], widgets: [], status: "done",
            text: "I can rename the report. Nothing changes until you apply it.", steps: [STEPS[0]], suggestions: [],
            changes: [{ action: "rename_report", title: chat.title, value: rename[1] }] }
        : { id: id("msg"), ...reply(list.filter((x) => x.role === "user").map((x) => x.text).join(" ")) };
      pending.set(full.id, { chatId: m[1], full });
      // The reply is in the chat from the start, and is being made.
      list.push({ ...full, at: now(), text: "", status: "streaming", widgets: [], quotes: [], changes: [], suggestions: [] });
      return send(res, 202, { message_id: full.id });
    }
  }
  if ((m = path.match(/^\/chats\/([^/]+)\/messages\/([^/]+)\/events$/))) {
    const entry = pending.get(m[2]);
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
    const words = entry.full.text.split(/(?<= )/);
    for (const word of words) {
      res.write(`event: token\ndata: ${JSON.stringify({ text: word })}\n\n`);
      await new Promise((r) => setTimeout(r, 40));
    }
    const said = messages.get(entry.chatId);
    const place = said.findIndex((message) => message.id === entry.full.id);
    if (place >= 0) said[place] = entry.full;
    res.write(`event: done\ndata: ${JSON.stringify(entry.full)}\n\n`);
    return res.end();
  }
  if ((m = path.match(/^\/chats\/([^/]+)\/messages\/([^/]+)\/stop$/))) return send(res, 204);
  if ((m = path.match(/^\/chats\/([^/]+)\/export$/))) {
    res.writeHead(200, { "Content-Type": "text/markdown" });
    return res.end((messages.get(m[1]) ?? []).map((x) => `**${x.role}:** ${x.text}`).join("\n\n"));
  }
  // The correction of what was typed: only the one spelling the tests use, as an API with a model would.
  if (req.method === "POST" && path === "/requests/correct")
    return send(res, 200, { available: true, on_topic: !/poem/.test(body.texts.request ?? ""), texts: Object.fromEntries(Object.entries(body.texts).map(([name, text]) => [name, text.replace("Kenia", "Kenya")])) });
  // Nothing more to add to a report.
  if (req.method === "GET" && /^\/reports\/[^/]+\/suggestions$/.test(path)) return send(res, 200, []);
  // No model writes suggestions here, so the app's own rules do.
  if (req.method === "POST" && path === "/requests/suggestions") return send(res, 200, { available: false, widgets: [] });
  // The request box of the Widgets step: a map, an economy or a period, as the real API reads them.
  if (req.method === "POST" && path === "/requests/widgets") {
    const { text, economies, indicators, widgets } = body;
    const plan = { economies, indicators, widgets, period: body.period };
    const years = /(\d{4}) to (\d{4})/.exec(text);
    if (/\bmap\b/i.test(text)) plan.widgets.push({ id: null, title: "", elements: [{ type: "map", chart_type: null, figures: null, indicator: plan.indicators[0] }] });
    if (/uganda/i.test(text)) plan.economies.push({ code: "UGA", name: "Uganda" });
    if (years) plan.period = { from: Number(years[1]), to: Number(years[2]), from_month: null, to_month: null };
    const changed = /map|uganda|\d{4}/i.test(text);
    return send(res, 200, { ...plan, available: true, changed, text: changed ? "Changed as asked." : "Name a widget to change." });
  }
  if ((m = path.match(/^\/reports\/([^/]+)$/)) && req.method === "PATCH") return send(res, 200, Object.assign(made.get(m[1]), { title: body.title }));
  if (req.method === "GET" && path === "/__sent") return send(res, 200, sent);
  if (req.method === "GET" && path === "/lookup/economies") return send(res, 200, [{ code: "KEN", name: "Kenya", is_group: false, score: 100 }]);
  if (req.method === "GET" && path === "/lookup/indicators")
    return send(res, 200, [{ database: { id: "WB_WDI", name: "World Development Indicators" }, id: "WB_WDI_NY_GDP_MKTP_KD_ZG", name: "GDP growth (annual %)", periodicity: "Annual", years: "1961-2024", available: true }]);
  if (req.method === "GET" && path === "/config/personas")
    return send(res, 200, [{ id: "economist", version: 1, name: "Economist", audience: "Economists", tone: "Analytical", length: "Medium", outline: [] }]);
  if (req.method === "GET" && path === "/config/page-templates") return send(res, 200, TEMPLATES);
  // R6: how much data the request gets. Every year of the period has a value in every economy.
  if (req.method === "POST" && path === "/data/estimate") {
    const values = body.economies.length * (body.period.to - body.period.from + 1);
    return send(res, 200, { most_values: 5000, indicators: body.indicators.map((one) => ({ ...one, values, seconds: Math.round(values / 75), background: values > 1900, too_large: values > 5000 })) });
  }
  if (req.method === "POST" && path === "/data/query") {
    const { economies, indicators, period } = body;
    const points = Array.from({ length: period.to - period.from + 1 }, (_, at) => ({ year: period.from + at, value: 5.7 + at / 10, claim_id: `clm_q${at}` }));
    const series = indicators.flatMap((indicator) =>
      economies.map((code) => ({ indicator: { database_id: indicator.database_id, id: indicator.indicator_id, name: "GDP growth (annual %)" }, economy: { code, name: code }, unit: "%", points }))
    );
    return send(res, 200, { series, coverage: [], missing: [], citation: null, source_url: null, retrieved_at: "2026-12-20T00:00:00Z", query_id: "qry_mock" });
  }
  if ((m = path.match(/^\/claims\/([^/]+)$/)) && req.method === "GET") {
    const one = computed.get(m[1]) ?? figures().get(m[1]);
    if (!one) return send(res, 404, { status: 404, code: "not_found" });
    const { operation, computation_id, inputs } = one;
    return send(res, 200, {
      id: m[1], value: String(one.value), unit: { name: "%" }, indicator: { name: "GDP growth (annual %)" }, database: { name: "World Development Indicators" },
      economy: { name: one.economy }, period: one.period, source: { name: inputs ? "Calculated from values of Data360" : "Data360", source_row_id: m[1] },
      retrieved_at: "2026-12-20T00:00:00Z", evidence_url: "https://data360.worldbank.org", methodology: inputs ? "As the mock API works it out." : "National accounts.",
      ...(inputs ? { calculation: { computation_id, operation, inputs } } : {}),
    });
  }
  if (req.method === "POST" && path === "/data/compute") {
    const result = compute(body);
    return result ? send(res, 200, result) : send(res, 422, { status: 422, type: "/cannot-compute", reason: "share-of-rates" });
  }
  if ((m = path.match(/^\/widgets\/([^/]+)\/computation$/)) && req.method === "PUT") {
    const { w } = findWidget(m[1]);
    const element = body.element_id ?? `elm_${w.id}`;
    const others = (w.computations ?? []).filter((one) => one.element_id !== element);
    w.computations = body.computation ? [...others, { element_id: element, ...compute(body.computation) }] : others;
    if (w.computations.length === 0) delete w.computations;
    return send(res, 200, w);
  }
  if (req.method === "POST" && path === "/reports") {
    sent.push(body.intake);
    const report = { id: id("rep"), title: body.intake.request.slice(0, 80), status: "intake", row_version: 1, intake: body.intake, verified: null, current_version: null, claims: {}, pages: [] };
    made.set(report.id, report);
    return send(res, 201, report);
  }
  if ((m = path.match(/^\/reports\/([^/]+)$/)) && req.method === "GET") {
    const report = made.get(m[1]);
    return report ? send(res, 200, report) : send(res, 404, { status: 404, code: "not_found" });
  }
  // H10: Add to report. As the real API, a finalised report refuses, and "new" makes a draft.
  if ((m = path.match(/^\/reports\/([^/]+)\/widgets\/from-chat$/)) && req.method === "POST") {
    const answer = messages.get(body.chat_id).find((message) => message.id === body.message_id);
    const added = body.widget_ids.map((wid) => ({ ...answer.widgets.find((w) => w.id === wid), id: id("wid") }));
    let report = made.get(m[1]);
    if (report && report.status !== "draft") return send(res, 409, { status: 409, code: "wrong-state", title: "A widget cannot be added now" });
    if (report) report.pages.findLast(holdsWidgets).widgets.push(...added);
    else {
      report = fromChat("Inflation, Kenya and Uganda", added);
      if (body.organize) {
        placeSections(report, ["introduction", "overview", "findings", "comparison", "conclusion"].map((one) => ({ id: one })));
        writeSections(report);
      }
      made.set(report.id, report);
    }
    return send(res, 201, { report_id: report.id, widgets: added });
  }
  if ((m = path.match(/^\/reports\/([^/]+)\/sections$/)) && req.method === "PUT") {
    const report = made.get(m[1]);
    sent.push({ sections: body.sections, rewrite: body.rewrite });
    placeSections(report, body.sections.length > 0 ? body.sections : [{ id: "findings" }]);
    report.intake.sections = body.sections;
    for (const w of report.pages.flatMap((p) => p.widgets)) if (w.section && (!w.content || body.rewrite)) w.state = "generating";
    const job = id("job");
    jobs.set(job, { report, type: "sections", rewrite: body.rewrite });
    return send(res, 200, { report, job_id: job });
  }
  if ((m = path.match(/^\/reports\/([^/]+)\/(outline|generate)$/)) && req.method === "POST") {
    const job = id("job");
    jobs.set(job, { report: made.get(m[1]), type: m[2] });
    return send(res, 202, { job_id: job });
  }
  if ((m = path.match(/^\/jobs\/([^/]+)\/events$/))) {
    const { report, type: kind, rewrite } = jobs.get(m[1]);
    if (kind === "outline") plan(report);
    else if (kind !== "sections") generate(report);
    res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
    // Generating takes a moment, as with the real API, so the canvas's progress can be seen.
    if (kind !== "outline") {
      res.write(`event: job\ndata: ${JSON.stringify({ id: m[1], status: "running", widgets: [], error: null, steps: [{ ...STEPS[1], status: "running", count: null, ms: null }] })}\n\n`);
      await new Promise((r) => setTimeout(r, 600));
      if (kind === "sections") writeSections(report, rewrite);
    }
    const widgets = report.pages.flatMap((p) => p.widgets.map((w) => ({ widget_id: w.id, state: w.state, stage: null })));
    res.write(`event: job\ndata: ${JSON.stringify({ id: m[1], status: "succeeded", widgets, error: null, steps: kind === "outline" ? [STEPS[0]] : STEPS.slice(1) })}\n\n`);
    return res.end();
  }
  if (req.method === "POST" && path === "/widgets") {
    const report = [...made.values()].find((r) => r.pages.some((p) => p.id === body.page_id));
    const page = report.pages.find((p) => p.id === body.page_id);
    const w = body.type === "combined" ? builtWidget(body, report.intake) : newWidget(body.type, body.width ?? "half", report.intake);
    page.widgets.push(w);
    if (body.type === "image") return send(res, 201, { widget: w, job_id: null });
    generate(report);
    return send(res, 201, { widget: w, job_id: null });
  }
  if ((m = path.match(/^\/widgets\/([^/]+)\/draft$/)) && req.method === "PATCH") {
    const found = findWidget(m[1]);
    if (!found) return send(res, 404, { status: 404, code: "not_found" });
    const { w } = found;
    if (body.title) w.title = body.title;
    if (body.state) w.state = body.state;
    if (body.content && w.type === "combined") {
      const elements = [...w.content.elements];
      for (const { index, content } of body.content.elements) elements[index] = { ...elements[index], content: merged(elements[index].content, content) };
      w.content = { elements };
    } else if (body.content) w.content = ["chart", "kpi", "table", "map"].includes(w.type) ? merged(w.content, body.content) : body.content;
    w.row_version += 1;
    return send(res, 200, w);
  }
  // As the real API: the elements as they should be. A kept one keeps its content; a new one is filled.
  if ((m = path.match(/^\/widgets\/([^/]+)\/elements$/)) && req.method === "PUT") {
    const found = findWidget(m[1]);
    if (!found) return send(res, 404, { status: 404, code: "not_found" });
    const { w } = found;
    if (body.row_version !== w.row_version) return send(res, 409, { status: 409, code: "stale" });
    const now = w.type === "combined" ? w.content.elements : [{ type: w.type, content: w.content }];
    const elements = body.elements.map((one, at) => {
      const content = one.index === undefined ? partOf(one) : now[one.index].content;
      return { id: now[one.index]?.id ?? id("elm"), type: one.type, content: one.type === "narrative" && one.index === undefined ? { blocks: [] } : content, ...(one.beside && at > 0 ? { beside: true } : {}) };
    });
    if (elements.length === 1) Object.assign(w, { type: elements[0].type, content: elements[0].content });
    else Object.assign(w, { type: "combined", content: { elements } });
    if (w.plan) w.plan.elements = body.elements.map(({ type, chart_type, figures, beside }) => ({ type, chart_type, figures, beside }));
    w.row_version += 1;
    return send(res, 200, { widget: w, job_id: null });
  }
  if ((m = path.match(/^\/widgets\/([^/]+)$/)) && req.method === "PATCH") {
    const found = findWidget(m[1]);
    if (!found) return send(res, 404, { status: 404, code: "not_found" });
    if (body.layout) found.w.layout = { ...found.w.layout, ...body.layout };
    return send(res, 200, found.w);
  }
  if ((m = path.match(/^\/reports\/([^/]+)\/pages$/)) && req.method === "POST") {
    const report = made.get(m[1]);
    if (!report) return send(res, 404, { status: 404, code: "not_found" });
    const page = { id: id("pg"), title: body.title ?? "New page", columns: body.columns ?? 2, position: report.pages.length, widgets: [] };
    const at = report.pages.findIndex((p) => p.id === body.before);
    report.pages.splice(at < 0 ? report.pages.length : at, 0, page);
    return send(res, 201, page);
  }
  if ((m = path.match(/^\/reports\/([^/]+)\/places$/)) && req.method === "PUT") {
    const report = made.get(m[1]);
    if (!report) return send(res, 404, { status: 404, code: "not_found" });
    report.places = body.places;
    if (body.page_paths) report.page_paths = body.page_paths;
    return send(res, 200, { places: report.places, page_paths: report.page_paths ?? null });
  }
  if ((m = path.match(/^\/reports\/([^/]+)\/settings$/)) && req.method === "PUT") {
    const report = made.get(m[1]);
    if (!report) return send(res, 404, { status: 404, code: "not_found" });
    report.settings = body;
    return send(res, 200, body);
  }
  if ((m = path.match(/^\/pages\/([^/]+)\/layout$/)) && req.method === "PATCH") {
    const report = [...made.values()].find((r) => r.pages.some((p) => p.id === m[1]));
    const page = report.pages.find((p) => p.id === m[1]);
    // As the real API: the page takes these widgets in this order, also from another page.
    if (body.widgets) {
      const all = report.pages.flatMap((p) => p.widgets);
      const ids = new Set(body.widgets.map((w) => w.id));
      for (const p of report.pages) p.widgets = p.widgets.filter((w) => !ids.has(w.id));
      page.widgets = body.widgets.map(({ id: one, width }) => Object.assign(all.find((w) => w.id === one), width ? { width } : {}));
    }
    return send(res, 200, page);
  }
  if (req.method === "POST" && path === "/images") {
    const image = { id: id("img"), type: "image/png", width: 80, height: 40 };
    // The file is the part between the blank line after the part's headers and its closing boundary.
    const start = bytes.indexOf("\r\n\r\n") + 4;
    const end = bytes.lastIndexOf("\r\n--");
    images.set(image.id, bytes.subarray(start, end));
    return send(res, 201, image);
  }
  if ((m = path.match(/^\/images\/([^/]+)$/)) && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "image/png" });
    return res.end(images.get(m[1]));
  }
  if (req.method === "GET" && path === "/documents") return send(res, 200, documents);
  if (req.method === "POST" && path === "/documents") {
    const name = /filename="([^"]+)"/.exec(raw)?.[1] ?? "upload";
    const doc = { id: id("doc"), name, type: name.split(".").pop(), size_bytes: raw.length, status: "processing", created_at: now() };
    documents.unshift(doc);
    return send(res, 201, doc);
  }
  send(res, 404, { status: 404, code: "not_found" });
});
const port = Number(process.env.MOCK_PORT ?? 8788);
server.listen(port, () => console.log(`mock API on http://localhost:${port}/api/v1`));
