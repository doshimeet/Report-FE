// A stand-in for the Atlas API, for the live-mode tests (e2e/live.spec.ts). It answers the endpoints
// those tests reach, in the shapes of docs/api: /me, the reports list (D1, D4, D5), the chat (H1 to
// H9) and documents (F1, F2). In memory, no dependencies. Every other path is 404, which the app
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
    text: "Here is the data you asked for: **Inflation** in **Kenya and Uganda**, 2019 to 2021, shown in 2 widgets.",
    question: null,
    request: {
      economies: [{ code: "KEN", name: "Kenya" }, { code: "UGA", name: "Uganda" }],
      indicators: [{ database_id: "WB_WDI", id: "WB_WDI_FP_CPI_TOTL_ZG", name: "Inflation, consumer prices (annual %)" }],
      period: { from: 2019, to: 2021 },
    },
    widgets: [widget(id("cw"), "Inflation: bar chart", "bar"), widget(id("cw"), "Inflation: line chart", "line")],
  };
}

const pending = new Map(); // message id -> full reply

// D1 items, in the shape the real API sends (a plain list, newest first).
function seedReports() {
  reports = [
    { id: "rpt_kenya", title: "Kenya since 2019: income per person", status: "draft", updated_at: "2026-12-12T09:30:00Z", verified: { n: 11, m: 12 } },
    { id: "rpt_trade", title: "Trade in East Africa", status: "outline", updated_at: "2026-12-10T14:05:00Z", verified: { n: 0, m: 0 } },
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

function seed() {
  seedReports();
  seedChats();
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
  let raw = "";
  for await (const chunk of req) raw += chunk;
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
    return send(res, 200, { items: [...chats.values()].filter((c) => c.archived === archived && !c.deleted), next_cursor: null });
  }
  if (req.method === "POST" && path === "/chats") {
    const chat = { id: id("cht"), title: "", updated_at: now(), archived: false, report_id: body.report_id, document_id: body.document_id };
    chats.set(chat.id, chat);
    messages.set(chat.id, []);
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
      const full = { id: id("msg"), ...reply(list.filter((x) => x.role === "user").map((x) => x.text).join(" ")) };
      pending.set(full.id, { chatId: m[1], full });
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
    messages.get(entry.chatId).push(entry.full);
    res.write(`event: done\ndata: ${JSON.stringify(entry.full)}\n\n`);
    return res.end();
  }
  if ((m = path.match(/^\/chats\/([^/]+)\/messages\/([^/]+)\/stop$/))) return send(res, 204);
  if ((m = path.match(/^\/chats\/([^/]+)\/export$/))) {
    res.writeHead(200, { "Content-Type": "text/markdown" });
    return res.end((messages.get(m[1]) ?? []).map((x) => `**${x.role}:** ${x.text}`).join("\n\n"));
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
