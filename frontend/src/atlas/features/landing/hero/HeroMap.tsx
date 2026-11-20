import { WORLD_LAND_ROWS } from "./hero-map-data";

// Decorative world map, the page-level background of the whole hero section: staggered dots on
// land only, one path per region (six paths) so each continent can take its own tint. Each path is
// zero-length round-capped segments (each "M x y h0" is a dot). Integer coordinates on a 10 unit
// lattice (odd rows shifted 5), so server and browser render identical markup. The region of a dot
// is derived from its longitude and latitude with the simple boxes in regionOf (approximate: the
// lattice is about 2.8 degrees, so borders are blocky on purpose). Colours, opacities, dot size
// and the edge vignette are CSS variables on .root in hero.module.css. aria-hidden, no pointer
// events, not focusable. The land mask is in hero-map-data.ts.
// Colour: one diagonal linearGradient (top left to bottom right, in map units) strokes every dot.
// Its four stops take colour and opacity from CSS variables (--hero-map-g0..g3 and -o on .root), so
// retuning never touches this file; the stop offsets are the GRADIENT_OFFSETS below. The per-region
// paths remain only so each continent can be dimmed a little (--hero-map-<region>-o is a 0 to 1
// multiplier). Phase 1 scope note: R-36 excludes
// maps; the owner recorded an exception for this decoration, which carries no data.

const CELL = 10;
const COLS = 130;
const ROWS = WORLD_LAND_ROWS.length;
const LON_STEP = 360 / COLS;
const LAT_STEP = 142 / ROWS; // latitude 84 to -58

type Region = "na" | "sa" | "eu" | "af" | "as" | "oc";
const REGIONS: readonly Region[] = ["na", "eu", "as", "af", "sa", "oc"];

function regionOf(lon: number, lat: number): Region {
  if (lon >= 131 && lat < 0) return "oc";
  if (lon >= 112 && lat < -10) return "oc";
  if (lon >= 140 && lat < 5) return "oc";
  if (lon < -80 && lat >= 7 && lon > -180) return "na";
  if (lon > -82 && lon < -33 && lat < 12.5) return "sa";
  if (lon < -25 || (lat > 69 && lon < -10)) return "na";
  if (lon >= -20 && lon <= 34.5 && (lat <= 35 || (lon >= 8 && lon <= 11.5 && lat <= 37.5))) return "af";
  if (lon > 34.5 && lon <= 52 && lat <= 12.5) return "af";
  if (lat >= 50 && lon <= 60) return "eu";
  if (lat > 35 && lon <= 40 && !(lon > 26 && lat < 42)) return "eu";
  return "as";
}

function buildPaths(): Record<Region, string> {
  const parts: Record<Region, string[]> = { na: [], sa: [], eu: [], af: [], as: [], oc: [] };
  WORLD_LAND_ROWS.forEach((row, r) => {
    const y = r * CELL + CELL / 2;
    const shift = r % 2 ? CELL / 2 : 0;
    const lat = 84 - (r + 0.5) * LAT_STEP;
    for (let c = 0; c < row.length; c++) {
      if (row[c] !== "#") continue;
      const x = c * CELL + CELL / 2 + shift;
      const lon = -180 + (x / CELL) * LON_STEP;
      parts[regionOf(lon, lat)].push(`M${x} ${y}h0`);
    }
  });
  return {
    na: parts.na.join(""),
    sa: parts.sa.join(""),
    eu: parts.eu.join(""),
    af: parts.af.join(""),
    as: parts.as.join(""),
    oc: parts.oc.join(""),
  };
}

const PATHS = buildPaths();
const WIDTH = COLS * CELL + CELL / 2;
const HEIGHT = ROWS * CELL;
const GRADIENT_ID = "hero-map-gradient";
const GRADIENT_OFFSETS = ["0.18", "0.42", "0.64", "0.86"] as const; // PROPOSED (R-35)

export function HeroMap({ className }: { className: string }) {
  return (
    <svg
      aria-hidden
      focusable={false}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="xMidYMid meet"
      className={className}
    >
      <defs>
        <linearGradient id={GRADIENT_ID} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={WIDTH} y2={HEIGHT}>
          {GRADIENT_OFFSETS.map((offset, i) => (
            <stop
              key={offset}
              offset={offset}
              style={{ stopColor: `var(--hero-map-g${i})`, stopOpacity: `var(--hero-map-g${i}-o)` }}
            />
          ))}
        </linearGradient>
      </defs>
      {REGIONS.map((region) => (
        <path
          key={region}
          data-region={region}
          d={PATHS[region]}
          fill="none"
          stroke={`url(#${GRADIENT_ID})`}
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}
