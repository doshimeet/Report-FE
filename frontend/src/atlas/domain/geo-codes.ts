// Pure TypeScript: no React in the domain layer (R-28).
//
// ISO 3166-1 numeric code for each ISO3 economy code. The country shapes (world-atlas, Natural Earth
// 110m) are keyed by the numeric code, the data by ISO3, so this joins the two. Kosovo has no ISO
// numeric code; the shapes name it instead (see KOSOVO_NAME).
const ISO3_NUMERIC = `
AFG 004 ALB 008 DZA 012 AND 020 AGO 024 ATG 028 ARG 032 AUS 036 AUT 040 BHS 044 BHR 048 BGD 050
ARM 051 AZE 031 BRB 052 BEL 056 BTN 064 BOL 068 BIH 070 BWA 072 BRA 076 BLZ 084 SLB 090 BRN 096 BGR 100
MMR 104 BDI 108 BLR 112 KHM 116 CMR 120 CAN 124 CPV 132 CAF 140 LKA 144 TCD 148 CHL 152 CHN 156
TWN 158 COL 170 COM 174 COG 178 COD 180 CRI 188 HRV 191 CUB 192 CYP 196 CZE 203 BEN 204 DNK 208
DMA 212 DOM 214 ECU 218 SLV 222 GNQ 226 ETH 231 ERI 232 EST 233 FJI 242 FIN 246 FRA 250 DJI 262
GAB 266 GEO 268 GMB 270 PSE 275 DEU 276 GHA 288 KIR 296 GRC 300 GRL 304 GRD 308 GTM 320 GIN 324
GUY 328 HTI 332 HND 340 HUN 348 ISL 352 IND 356 IDN 360 IRN 364 IRQ 368 IRL 372 ISR 376 ITA 380
CIV 384 JAM 388 JPN 392 KAZ 398 JOR 400 KEN 404 PRK 408 KOR 410 KWT 414 KGZ 417 LAO 418 LBN 422
LSO 426 LVA 428 LBR 430 LBY 434 LIE 438 LTU 440 LUX 442 MDG 450 MWI 454 MYS 458 MDV 462 MLI 466
MLT 470 MRT 478 MUS 480 MEX 484 MCO 492 MNG 496 MDA 498 MNE 499 MAR 504 MOZ 508 OMN 512 NAM 516
NRU 520 NPL 524 NLD 528 VUT 548 NZL 554 NIC 558 NER 562 NGA 566 NOR 578 FSM 583 MHL 584 PLW 585
PAK 586 PAN 591 PNG 598 PRY 600 PER 604 PHL 608 POL 616 PRT 620 GNB 624 TLS 626 PRI 630 QAT 634
ROU 642 RUS 643 RWA 646 KNA 659 LCA 662 VCT 670 SMR 674 STP 678 SAU 682 SEN 686 SRB 688 SYC 690
SLE 694 SGP 702 SVK 703 VNM 704 SVN 705 SOM 706 ZAF 710 ZWE 716 ESP 724 SSD 728 SDN 729 SUR 740
SWZ 748 SWE 752 CHE 756 SYR 760 TJK 762 THA 764 TGO 768 TON 776 TTO 780 ARE 784 TUN 788 TUR 792
TKM 795 TUV 798 UGA 800 UKR 804 MKD 807 EGY 818 GBR 826 TZA 834 USA 840 BFA 854 URY 858 UZB 860
VEN 862 WSM 882 YEM 887 ZMB 894
`;

/** Economies too small to have a shape in the 110m country file. The map lists them by name
 *  instead of drawing them; they stay in the data table. */
export const NO_SHAPE: ReadonlySet<string> = new Set(
  "KNA ATG AND LCA DMA MCO VCT GRD SMR MLT BHR MDV BRB SGP WSM CPV SYC FSM TON KIR COM PLW MHL NRU TUV STP MUS LIE".split(" ")
);

/** The name the shapes use for Kosovo, which has no numeric code. */
export const KOSOVO_NAME = "Kosovo";

const pairs = ISO3_NUMERIC.trim().split(/\s+/);

/** ISO3 code for a numeric code ("404" or 404), or undefined. */
export const NUMERIC_TO_ISO3: ReadonlyMap<string, string> = new Map(
  Array.from({ length: pairs.length / 2 }, (_, i) => [pairs[i * 2 + 1], pairs[i * 2]] as const)
);

/** The ISO3 code of a country shape, from its numeric id or, for Kosovo, its name. */
export function iso3ForShape(id: string | number | undefined, name: string | undefined): string | undefined {
  if (id !== undefined && id !== null && id !== "") {
    return NUMERIC_TO_ISO3.get(String(id).padStart(3, "0"));
  }
  return name === KOSOVO_NAME ? "XKX" : undefined;
}
