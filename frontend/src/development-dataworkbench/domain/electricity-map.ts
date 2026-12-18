// Access to electricity (% of population) of every economy with a 2024 value, for the landing page's
// map. World Bank, EG.ELC.ACCS.ZS, read from Data360 (WB_WDI_EG_ELC_ACCS_ZS) on 2026-12-18 and checked
// against the World Bank's own API. One decimal. The map names no single country (owner request
// 2026-12-17): it shades them, and its labels are the aggregates of electricity-access.ts.
const VALUES = `
ABW 100 AFG 87.8 AGO 55.5 ALB 100 AND 100 ARE 100 ARG 98.4 ARM 100 ATG 100 AUS 100 AUT 100 AZE 100
BDI 20.1 BEL 100 BEN 59 BFA 34 BGD 99.5 BGR 100 BHR 100 BHS 100 BIH 100 BLR 100 BLZ 99.6 BMU 100
BOL 96.6 BRA 99.8 BRB 100 BRN 100 BTN 100 BWA 80.2 CAF 18.2 CAN 100 CHE 100 CHI 100 CHL 99 CHN 100
CIV 72.9 CMR 72 COD 22.5 COG 53 COL 98.9 COM 91.7 CPV 98.4 CRI 99.8 CUB 100 CUW 100 CYM 100
CYP 100 CZE 100 DEU 100 DJI 69.2 DMA 100 DNK 100 DOM 99.5 DZA 100 ECU 98.5 EGY 100 ERI 55.3
ESP 100 EST 100 ETH 56.6 FIN 100 FJI 95.9 FRA 100 FRO 100 FSM 88.9 GAB 95.1 GBR 100 GEO 100
GHA 91.9 GIB 100 GIN 53.8 GMB 69 GNB 43.7 GNQ 65.1 GRC 100 GRD 95.6 GRL 100 GTM 90.9 GUM 100
GUY 93 HKG 100 HND 95.5 HRV 100 HTI 53.9 HUN 100 IDN 99.9 IMN 100 IND 99.9 IRL 100 IRN 100 IRQ 100
ISL 100 ISR 100 ITA 100 JAM 97.7 JOR 100 JPN 100 KAZ 100 KEN 77 KGZ 100 KHM 99.2 KIR 97.7 KNA 100
KOR 100 KWT 100 LAO 96.5 LBN 100 LBR 34.9 LBY 77.4 LCA 100 LIE 100 LKA 100 LSO 60.6 LTU 100
LUX 100 LVA 100 MAC 100 MAF 100 MAR 100 MCO 100 MDA 100 MDG 42.5 MDV 100 MEX 99.8 MHL 97.2 MKD 100
MLI 49.5 MLT 100 MMR 80.4 MNE 100 MNG 99.1 MNP 100 MOZ 36.9 MRT 52.2 MUS 100 MWI 15.6 MYS 100
NAM 59.3 NCL 100 NER 21.3 NGA 62.5 NIC 88.7 NLD 100 NOR 100 NPL 97.9 NRU 100 NZL 100 OMN 100
PAK 95.7 PAN 96 PER 96.5 PHL 94.8 PLW 100 PNG 43.3 POL 100 PRI 100 PRK 61.4 PRT 100 PRY 99.8
PSE 100 PYF 100 QAT 100 ROU 100 RUS 100 RWA 72 SAU 100 SDN 66 SEN 82.9 SGP 100 SLB 81.5 SLE 39.2
SLV 98.7 SMR 100 SOM 54.4 SRB 100 SSD 5.4 STP 77.7 SUR 99 SVK 100 SVN 100 SWE 100 SWZ 89.3 SXM 100
SYC 100 SYR 89.3 TCA 100 TCD 13.4 TGO 61.1 THA 100 TJK 99.9 TKM 100 TLS 94.3 TON 100 TTO 100
TUN 100 TUR 100 TUV 100 TZA 52.4 UGA 55.3 UKR 100 URY 100 USA 100 UZB 100 VCT 100 VEN 100 VGB 100
VIR 100 VNM 100 VUT 65.5 WSM 100 YEM 86.3 ZAF 90.2 ZMB 53.6 ZWE 62
`;

const parts = VALUES.trim().split(/\s+/);

/** ISO3 code to share of the population, 0 to 100. */
export const ACCESS_BY_ECONOMY: ReadonlyMap<string, number> = new Map(
  Array.from({ length: parts.length / 2 }, (_, i) => [parts[i * 2], Number(parts[i * 2 + 1])] as const)
);

/** Regions of the same indicator and year, with a point inside each for its label. */
export const ACCESS_REGIONS = [
  { name: "Sub-Saharan Africa", value: 55.1, at: [19, 4], high: true },
  { name: "South Asia", value: 99.8, at: [79, 21] },
  { name: "East Asia and Pacific", value: 98.6, at: [117, 4] },
  { name: "Latin America and the Caribbean", value: 98, at: [-57, -10] },
] as const;

/** The bands of the map, least access first. Each holds from `from` up to, not including, `to`; the last holds 100. */
export const ACCESS_BANDS = [
  { from: 0, to: 25 },
  { from: 25, to: 50 },
  { from: 50, to: 75 },
  { from: 75, to: 95 },
  { from: 95, to: 100 },
] as const;

export function accessBand(value: number): number {
  const band = ACCESS_BANDS.findIndex(({ to }) => value < to);
  return band === -1 ? ACCESS_BANDS.length - 1 : band;
}
