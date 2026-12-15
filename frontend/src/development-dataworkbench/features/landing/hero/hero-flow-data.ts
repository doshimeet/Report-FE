// The figures drawn in the landing hero. All are real: World Bank, Access to electricity (% of
// population), EG.ELC.ACCS.ZS, read from api.worldbank.org on 2026-12-15. The globe image
// (public/hero/data-globe.webp) is lit by the same indicator, 2024, for every country.
export const BANGLADESH_FROM = 1991;
export const BANGLADESH = [
  14.3, 9.9, 12.7, 17.8, 18.3, 21.1, 22.4, 26.7, 29.5, 32, 35, 37.8, 40.5, 40.6, 44.2, 50.5, 46.5, 54.3, 57.1, 55.3, 59.6,
  65.5, 61.5, 62.4, 74, 75.9, 88, 86.9, 92.2, 96.2, 99, 99.4, 99.5, 99.5,
] as const;

export const ACCESS_2024 = [
  { country: "Bangladesh", value: 99.5 },
  { country: "Nigeria", value: 62.5 },
  { country: "Ethiopia", value: 56.6 },
  { country: "Tanzania", value: 52.4 },
  { country: "Mali", value: 49.5 },
] as const;
