import { isReportSectionId } from "@/development-dataworkbench/domain/report-sections";
import { messages } from "@/development-dataworkbench/platform/messages";

/** The title a section has when the author gives none. Undefined for one of the author's own. */
export const usualTitle = (id: string): string | undefined => (isReportSectionId(id) ? messages.reportSections.names[id].title : undefined);
