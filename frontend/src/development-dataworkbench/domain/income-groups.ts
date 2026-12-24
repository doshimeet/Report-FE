// Real figures for the landing page's calculations. World Bank open data, 2024, read from the
// World Bank's API on 2026-12-24.

/** Total population (SP.POP.TOTL) of each income group. Together they are the world's population. */
export const POPULATION_2024 = [
  { name: "Low income", value: 747116932 },
  { name: "Lower middle income", value: 2907379621 },
  { name: "Upper middle income", value: 3068548874 },
  { name: "High income", value: 1419035984 },
] as const;
