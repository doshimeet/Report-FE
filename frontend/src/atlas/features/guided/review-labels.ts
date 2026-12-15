import { REPORT_TYPES } from "@/atlas/domain/request";

export const reportTypes = REPORT_TYPES.filter(({ id }) => id !== "from-scratch");
export const layoutNames = { document: "Document pages", canvas: "Open canvas" };

export function reportTypeName(format: string) {
  return reportTypes.find(({ id }) => id.replaceAll("-", "_") === format)?.label ?? "Report";
}
