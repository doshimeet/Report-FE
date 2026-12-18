import { useState } from "react";
import dynamic from "next/dynamic";
import { Pause, Play } from "lucide-react";

import { ACCESS_2024 } from "@/development-dataworkbench/domain/electricity-access";
import { ACCESS_BANDS, ACCESS_BY_ECONOMY, ACCESS_REGIONS, accessBand } from "@/development-dataworkbench/domain/electricity-map";
import { iso3ForShape } from "@/development-dataworkbench/domain/geo-codes";
import { useMotionAllowed } from "@/development-dataworkbench/features/shell/use-reveal";
import { messages } from "@/development-dataworkbench/platform/messages";
import { MAPBOX_TOKEN } from "@/development-dataworkbench/services/config";
import { HeatMap, heatShade, type HeatMapNote } from "@/components/ui/charts/heat-map";
import type { MapPlace } from "@/components/ui/charts/moving-map";

import styles from "./landing-story.module.css";

const m = messages.landing.widgets;

// Apart, so that Mapbox is fetched only where it is used.
const MovingMap = dynamic(() => import("@/components/ui/charts/moving-map").then((module) => module.MovingMap), { ssr: false });

const counts = ACCESS_BANDS.map((_, band) => [...ACCESS_BY_ECONOMY.values()].filter((value) => accessBand(value) === band).length);

const valueOf = (id: string | number | undefined, name: string | undefined) => ACCESS_BY_ECONOMY.get(iso3ForShape(id, name) ?? "");

function bandOf(id: string | number | undefined, name: string | undefined): number | undefined {
  const value = valueOf(id, name);
  return value === undefined ? undefined : accessBand(value);
}

// The last band lies flat: it is most of the world, and nearly everyone there has electricity.
function dataOf(id: string | number | undefined, name: string | undefined) {
  const value = valueOf(id, name);
  const band = bandOf(id, name);
  return { band, rise: value === undefined || band === ACCESS_BANDS.length - 1 ? 0 : (100 - value) / 100 };
}

const PLACES: readonly MapPlace[] = ACCESS_REGIONS.map(({ value, ...place }) => ({ ...place, figure: `${value.toFixed(1)}%` }));

const figure = (code: string) => {
  const { name, value } = ACCESS_2024.find((one) => one.code === code)!;
  return { name, figure: `${value}%` };
};
// On the flat map, in the oceans, clear of every country.
const NOTES: readonly HeatMapNote[] = [
  { ...figure("WLD"), at: [-128, -8] },
  { ...figure("SSF"), at: [-18, -33], to: [17, -3] },
  { ...figure("SAS"), at: [80, -18], to: [79, 21] },
];

// The world by access to electricity, gliding sideways behind the section's text. Choosing a band brings
// its countries forward. Without a Mapbox token, or where it cannot be drawn, it shows the same data on the flat map.
export function AccessMap() {
  const [chosen, setChosen] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [moving, setMoving] = useState(true);
  const [flat, setFlat] = useState(!MAPBOX_TOKEN);
  const motion = useMotionAllowed();
  const lit = over ?? chosen;
  return (
    <figure className={styles.mapFigure} data-flat={flat || undefined}>
      {flat ? (
        <HeatMap bandOf={bandOf} lit={lit} notes={NOTES} ariaLabel={m.mapLabel} />
      ) : (
        <div className={styles.mapStage}>
          <MovingMap
            token={MAPBOX_TOKEN}
            dataOf={dataOf}
            lit={lit}
            places={PLACES}
            moving={moving}
            still={!motion}
            ariaLabel={m.mapLabel}
            onFail={() => setFlat(true)}
          />
        </div>
      )}
      <figcaption className={styles.key}>
        <div role="group" aria-label={m.bandsLabel} className={styles.bands}>
          {ACCESS_BANDS.map(({ from, to }, band) => (
            <button
              key={from}
              type="button"
              aria-pressed={chosen === band}
              onClick={() => setChosen(chosen === band ? null : band)}
              onPointerEnter={(event) => event.pointerType === "mouse" && setOver(band)}
              onPointerLeave={() => setOver(null)}
            >
              <i aria-hidden style={{ background: heatShade(band) }} />
              <b>{m.band(from, to)}</b>
              <span>{m.economies(counts[band])}</span>
            </button>
          ))}
        </div>
        <div className={styles.keyFoot}>
          <p>{m.source}</p>
          {/* Anything that moves by itself can be stopped (WCAG 2.2.2). */}
          {flat || !motion ? null : (
            <button type="button" onClick={() => setMoving(!moving)}>
              {moving ? <Pause aria-hidden /> : <Play aria-hidden />}
              {moving ? m.pause : m.play}
            </button>
          )}
        </div>
      </figcaption>
    </figure>
  );
}
