// Pure TypeScript: no React in the domain layer (R-28).
//
// The economies the map knows: ISO3 and ISO2 code for each, placed roughly by geography on a grid.
// The map widget draws real country shapes (components/ui/charts/geo-map.tsx); this list resolves the
// codes typed as data, and the grid gives the sample generator "nearby" economies. Owner decision
// 2026-12-07: maps are allowed in Phase 1 as the map widget, overriding R-36 for this kind only.
//
// Each row lists its cells left to right, separated by spaces: "." is an empty cell, otherwise
// "ISO3-ISO2". ISO3 is what the data uses (World Bank codes); ISO2 gives the country name through
// Intl.DisplayNames. The layout is PROPOSED (R-35) and approximate on purpose: neighbours stay
// near each other, but sizes and distances are not to scale. Territories and very small economies
// that are not on the grid still appear in the widget's data table.
const GRID_ROWS: readonly string[] = [
  ". CAN-CA . . . . . ISL-IS . . . . NOR-NO SWE-SE FIN-FI . . . . . . . . . .",
  ". USA-US . . . . . . IRL-IE GBR-GB . DNK-DK EST-EE LVA-LV . RUS-RU . . . . . . . . .",
  ". MEX-MX . BHS-BS CUB-CU . . . PRT-PT BEL-BE NLD-NL DEU-DE POL-PL LTU-LT BLR-BY KAZ-KZ MNG-MN . PRK-KP KOR-KR JPN-JP . . . .",
  ". GTM-GT BLZ-BZ HTI-HT DOM-DO JAM-JM . . ESP-ES FRA-FR LUX-LU CZE-CZ SVK-SK UKR-UA GEO-GE UZB-UZ KGZ-KG CHN-CN . . . . . . .",
  ". SLV-SV HND-HN NIC-NI KNA-KN ATG-AG . . AND-AD CHE-CH AUT-AT HUN-HU ROU-RO MDA-MD ARM-AM AZE-AZ TKM-TM TJK-TJ NPL-NP BTN-BT . . . . .",
  ". CRI-CR PAN-PA . LCA-LC DMA-DM . . MCO-MC ITA-IT SVN-SI HRV-HR SRB-RS BGR-BG TUR-TR SYR-SY IRN-IR AFG-AF PAK-PK IND-IN BGD-BD MMR-MM LAO-LA . .",
  ". . COL-CO VEN-VE VCT-VC GRD-GD . . ALB-AL GRC-GR BIH-BA MNE-ME XKX-XK MKD-MK CYP-CY LBN-LB IRQ-IQ KWT-KW BHR-BH LKA-LK THA-TH VNM-VN TWN-TW . .",
  ". . ECU-EC GUY-GY SUR-SR TTO-TT . . MAR-MA DZA-DZ TUN-TN MLT-MT SMR-SM ISR-IL PSE-PS JOR-JO SAU-SA QAT-QA ARE-AE MDV-MV KHM-KH PHL-PH . . .",
  ". . PER-PE BRA-BR . BRB-BB . . MRT-MR MLI-ML NER-NE LBY-LY EGY-EG ERI-ER DJI-DJ YEM-YE OMN-OM . . . MYS-MY SGP-SG BRN-BN . .",
  ". . BOL-BO PRY-PY . . . . SEN-SN GMB-GM BFA-BF TCD-TD SDN-SD SSD-SS ETH-ET SOM-SO . . . . IDN-ID TLS-TL PNG-PG SLB-SB .",
  ". . CHL-CL ARG-AR URY-UY . . . GNB-GW GIN-GN CIV-CI NGA-NG CAF-CF UGA-UG KEN-KE . . . . . AUS-AU VUT-VU FJI-FJ WSM-WS .",
  ". . . . . . . . CPV-CV SLE-SL GHA-GH CMR-CM COD-CD RWA-RW TZA-TZ SYC-SC . . . . NZL-NZ FSM-FM TON-TO KIR-KI .",
  ". . . . . . . . . LBR-LR TGO-TG GNQ-GQ COG-CG BDI-BI MWI-MW COM-KM . . . . . PLW-PW MHL-MH NRU-NR TUV-TV",
  ". . . . . . . . . STP-ST BEN-BJ GAB-GA AGO-AO ZMB-ZM MOZ-MZ MDG-MG MUS-MU . . . . . . . .",
  ". . . . . . . . . . . NAM-NA BWA-BW ZWE-ZW SWZ-SZ LSO-LS . . . . . . . . .",
  ". . . . . . . . . . . . ZAF-ZA . . . . . . . . . . . .",
];

export interface MapTile {
  iso3: string;
  iso2: string;
  row: number;
  col: number;
}

export const MAP_TILES: readonly MapTile[] = GRID_ROWS.flatMap((line, row) =>
  line.split(" ").flatMap((cell, col) => {
    if (cell === ".") return [];
    const [iso3, iso2] = cell.split("-");
    return [{ iso3, iso2, row, col }];
  })
);

export const MAP_ROWS = GRID_ROWS.length;
export const MAP_COLS = Math.max(...GRID_ROWS.map((line) => line.split(" ").length));

const BY_CODE = new Map<string, MapTile>();
for (const tile of MAP_TILES) {
  BY_CODE.set(tile.iso3, tile);
  BY_CODE.set(tile.iso2, tile);
}

/** The tile for an ISO3 or ISO2 code, case and spaces ignored; undefined if it is not on the grid. */
export function findTile(code: string): MapTile | undefined {
  return BY_CODE.get(code.trim().toUpperCase());
}

/** Number of shades in the map's sequential scale. */
export const MAP_BIN_COUNT = 5;

export interface MapBin {
  /** 0 is the lightest shade. */
  index: number;
  from: number;
  to: number;
}

/** Equal-interval bins from the smallest to the largest value. Empty when there are no values. */
export function mapBins(values: readonly number[]): MapBin[] {
  const finite = values.filter((v) => Number.isFinite(v));
  if (finite.length === 0) return [];
  const min = Math.min(...finite);
  const max = Math.max(...finite);
  if (min === max) return [{ index: MAP_BIN_COUNT - 1, from: min, to: max }];
  const step = (max - min) / MAP_BIN_COUNT;
  return Array.from({ length: MAP_BIN_COUNT }, (_, index) => ({
    index,
    from: min + step * index,
    to: index === MAP_BIN_COUNT - 1 ? max : min + step * (index + 1),
  }));
}

/** The bin index of a value, or -1 when it has none. */
export function binOf(value: number, bins: readonly MapBin[]): number {
  if (!Number.isFinite(value) || bins.length === 0) return -1;
  for (const bin of bins) if (value <= bin.to) return bin.index;
  return bins[bins.length - 1].index;
}

// Names from the browser's region list (Intl.DisplayNames), falling back to the ISO3 code.
const regionNames =
  typeof Intl !== "undefined" && "DisplayNames" in Intl
    ? new Intl.DisplayNames(["en"], { type: "region" })
    : null;

/** The English name of an economy on the grid, by its ISO2 code. */
export function economyName(iso2: string, fallback: string): string {
  try {
    return regionNames?.of(iso2) ?? fallback;
  } catch {
    return fallback;
  }
}

let ECONOMY_NAMES: string[] | null = null;
/** The names of economies by their codes. A code that is not on the map, as of a group, stays as it is. */
export function namesOfCodes(codes: readonly string[]): string[] {
  return codes.map((code) => {
    const tile = findTile(code);
    return tile ? economyName(tile.iso2, code) : code;
  });
}

/** Every economy on the grid by name, A to Z: the choices of the request form's Economies field. */
export function economyNames(): readonly string[] {
  ECONOMY_NAMES ??= MAP_TILES.map((tile) =>
    economyName(tile.iso2, tile.iso3),
  ).sort((a, b) => a.localeCompare(b));
  return ECONOMY_NAMES;
}

/** The grid tile of an economy given by its English name (as the journey stores it), if any. */
export function tileForName(name: string): MapTile | undefined {
  const wanted = name.trim().toLowerCase();
  return MAP_TILES.find((tile) => economyName(tile.iso2, tile.iso3).toLowerCase() === wanted);
}
