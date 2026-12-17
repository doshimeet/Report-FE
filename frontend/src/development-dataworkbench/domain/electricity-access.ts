// Real figures for pictures: the landing hero and the page thumbnails. World Bank, Access to
// electricity (% of population), EG.ELC.ACCS.ZS, read from Data360 (WB_WDI_EG_ELC_ACCS_ZS) on
// 2026-12-16. Aggregates only: the pictures name no single country (owner request 2026-12-17).
export const WORLD_FROM = 1998;
export const WORLD = [
  73.2, 74.5, 78.2, 78.7, 79.1, 80, 80, 80.7, 81.4, 82, 82.7, 82.9, 83.5, 84.5, 84.9, 85.7, 86.2, 86.9, 88.1, 88.9, 89.8,
  90.1, 90.4, 91.3, 91.3, 91.6, 91.9,
] as const;

/** 2024 values. `name` is the full group name, `short` fits a narrow label and `code` the narrowest. */
export const ACCESS_2024 = [
  { name: "World", short: "World", code: "WLD", value: 91.9 },
  { name: "South Asia", short: "South Asia", code: "SAS", value: 99.8 },
  { name: "Least developed countries", short: "Least dev.", code: "LDC", value: 60.4 },
  { name: "Sub-Saharan Africa", short: "Sub-Saharan", code: "SSF", value: 55.1 },
  { name: "Low-income countries", short: "Low income", code: "LIC", value: 48.8 },
] as const;

/** Access to electricity (%) and life expectancy at birth (years, SP.DYN.LE00.IN) of 14 economies, 2023. */
export const ACCESS_AND_LIFE: readonly (readonly [number, number])[] = [
  [57, 60.8], [55.4, 67.3], [89.5, 65.5], [76.2, 63.6], [39.4, 63.6], [54.5, 60.4], [36, 63.6], [61.2, 54.5], [63.9, 67.8], [74.2, 68.7], [59.2, 62.7], [48.3, 67.0], [51.5, 68.3], [51.1, 66.3],
];
