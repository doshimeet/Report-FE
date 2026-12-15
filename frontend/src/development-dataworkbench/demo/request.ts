import { DEFAULT_SOURCES, type RequestFields } from "@/development-dataworkbench/domain/request";

/** SAMPLE request, taken from the owner's reference screen so the flow can be demonstrated. */
export const SAMPLE_REQUEST: RequestFields = {
  request: "Kenya since 2019: income per person and what has changed",
  reportTypeId: "country-profile",
  personaId: "economist",
  audience: "Economists and analysts",
  toneLength: "Analytical, medium",
  economies: "Kenya",
  indicators: "",
  period: "2019 to 2023",
  sources: [...DEFAULT_SOURCES],
  externalPublishing: false,
};
