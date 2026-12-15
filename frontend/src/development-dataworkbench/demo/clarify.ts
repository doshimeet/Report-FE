// FIXTURE (R-37): clarifying questions and name-to-code resolution, built from the request. The
// backend will send these from the Data360 MCP search; until then the demo makes them here.

import type { ClarifyQuestion, Resolution } from "@/development-dataworkbench/domain/clarify";
import type { RequestFields } from "@/development-dataworkbench/domain/request";

// Economy codes (ISO 3 style). Names not listed here stay unresolved.
const ECONOMY_CODES: Record<string, string> = {
  kenya: "KEN",
  uganda: "UGA",
  tanzania: "TZA",
  ethiopia: "ETH",
  rwanda: "RWA",
  nigeria: "NGA",
  ghana: "GHA",
  "south africa": "ZAF",
  india: "IND",
  brazil: "BRA",
};

export function resolveEconomies(economies: string): Resolution[] {
  return economies
    .split(/,|\band\b/i)
    .map((name) => name.trim())
    .filter((name) => name !== "")
    .map((name) => ({ kind: "economy" as const, name, code: ECONOMY_CODES[name.toLowerCase()] ?? "" }));
}

export function buildQuestions(fields: RequestFields): ClarifyQuestion[] {
  return [
    {
      id: "indicator",
      prompt: "Which measure of income per person do you mean?",
      options: [
        { id: "ppp", label: "GDP per capita, PPP (constant 2021 international $)", code: "NY.GDP.PCAP.PP.KD" },
        { id: "usd", label: "GDP per capita (current US$)", code: "NY.GDP.PCAP.CD" },
        { id: "gni", label: "GNI per capita, Atlas method (current US$)", code: "NY.GNP.PCAP.CD" },
      ],
    },
    {
      id: "period",
      prompt: `You asked for ${fields.period || "a period"}. If the last year has no data, what should I do?`,
      options: [
        { id: "latest", label: "Use the latest year available" },
        { id: "strict", label: "Stop at the last year with data for every economy" },
      ],
    },
  ];
}
