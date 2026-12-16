// Real figures for pictures: the landing hero and the page thumbnails. World Bank, Access to
// electricity (% of population), EG.ELC.ACCS.ZS, read from api.worldbank.org on 2026-12-15.
export const BANGLADESH_FROM = 1991;
export const BANGLADESH = [
  14.3, 9.9, 12.7, 17.8, 18.3, 21.1, 22.4, 26.7, 29.5, 32, 35, 37.8, 40.5, 40.6, 44.2, 50.5, 46.5, 54.3, 57.1, 55.3, 59.6,
  65.5, 61.5, 62.4, 74, 75.9, 88, 86.9, 92.2, 96.2, 99, 99.4, 99.5, 99.5,
] as const;

export const ACCESS_2024 = [
  { country: "Bangladesh", code: "BGD", value: 99.5 },
  { country: "Nigeria", code: "NGA", value: 62.5 },
  { country: "Ethiopia", code: "ETH", value: 56.6 },
  { country: "Tanzania", code: "TZA", value: 52.4 },
  { country: "Mali", code: "MLI", value: 49.5 },
] as const;

/** Access to electricity (%) and life expectancy at birth (years, SP.DYN.LE00.IN) of 14 African countries, 2023. */
export const ACCESS_AND_LIFE: readonly (readonly [number, number])[] = [
  [57, 60.8], [55.4, 67.3], [89.5, 65.5], [76.2, 63.6], [39.4, 63.6], [54.5, 60.4], [36, 63.6], [61.2, 54.5], [63.9, 67.8], [74.2, 68.7], [59.2, 62.7], [48.3, 67.0], [51.5, 68.3], [51.1, 66.3],
];
