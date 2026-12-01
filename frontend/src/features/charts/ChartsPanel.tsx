/*
This file shows all charts for the running world: population, genes over time, gene vs babies, stockpiles, and relations.
Edit this file when you want another chart or another choice in a chart menu.
Copy one <LineChart> block here when you add another chart over time.
*/

import { useState } from "react";
import { RESOURCES } from "../../sim/colonies";
import { GENES, GENE_COUNT } from "../../sim/genome";
import type { ColonySummary } from "../../sim/protocol";
import { DEATH_FIELDS, type StatsData } from "../../sim/stats";
import { colonyColor } from "./chartMath";
import { LineChart } from "./LineChart";
import { ScatterChart, type ScatterPoint } from "./ScatterChart";

const STOCK_CHOICES = [...RESOURCES, "food"] as const;

type Props = { stats: StatsData | null; colonies: ColonySummary[] };

export function ChartsPanel({ stats, colonies }: Props) {
  const [trait, setTrait] = useState(1);
  const [scatterTrait, setScatterTrait] = useState(0);
  const [stock, setStock] = useState(0);
  if (!stats || stats.samples.length === 0) {
    return <p className="text-sm text-slate-400">Charts appear after a few seconds.</p>;
  }
  const samples = stats.samples;
  const xs = samples.map((s) => s.tick);
  const k = colonies.length;
  const byColony = (pick: (sampleIndex: number, colony: number) => number | null) =>
    colonies.map((c) => ({ name: c.name, color: colonyColor(c.hue), values: samples.map((_, i) => pick(i, c.id)) }));

  const points: ScatterPoint[] = [];
  const deaths = stats.deaths;
  for (let at = 0; at + DEATH_FIELDS <= deaths.length; at += DEATH_FIELDS) {
    const colony = colonies[deaths[at + GENE_COUNT + 2]];
    points.push({ x: deaths[at + scatterTrait], y: deaths[at + GENE_COUNT], color: colony ? colonyColor(colony.hue) : "#fff" });
  }

  const pairs: { name: string; color: string; values: (number | null)[] }[] = [];
  let pairIndex = 0;
  for (let a = 0; a < k; a++) {
    for (let b = a + 1; b < k; b++) {
      const index = pairIndex++;
      pairs.push({
        name: `${colonies[a]?.name}–${colonies[b]?.name}`,
        color: `hsl(${(colonies[a].hue + colonies[b].hue) / 2 + (Math.abs(colonies[a].hue - colonies[b].hue) > 180 ? 180 : 0)}, 70%, 65%)`,
        values: samples.map((s) => s.relations[index] ?? null),
      });
    }
  }

  const selectClass = "rounded-lg border border-white/15 bg-slate-800 px-2 py-1 text-sm text-slate-100";

  return (
    <div className="space-y-4">
      <LineChart title="Population by colony" xs={xs} series={byColony((i, c) => samples[i].pop[c] ?? 0)} yLabel="creatures" />

      <div className="space-y-2">
        <label className="flex items-center gap-2 text-sm text-slate-300">
          Gene over time
          <select aria-label="Gene over time" className={selectClass} value={trait} onChange={(e) => setTrait(Number(e.target.value))}>
            {GENES.map((g, index) => (
              <option key={g.key} value={index}>
                {g.label}
              </option>
            ))}
          </select>
        </label>
        <LineChart
          title={`Average ${GENES[trait].label.toLowerCase()} by colony`}
          xs={xs}
          series={byColony((i, c) => samples[i].traits[c]?.[trait] ?? null)}
          yLabel={GENES[trait].unit}
        />
        <p className="text-xs text-slate-400">{GENES[trait].help}</p>
      </div>

      <div className="space-y-2">
        <label className="flex items-center gap-2 text-sm text-slate-300">
          Gene vs babies
          <select aria-label="Gene vs babies" className={selectClass} value={scatterTrait} onChange={(e) => setScatterTrait(Number(e.target.value))}>
            {GENES.map((g, index) => (
              <option key={g.key} value={index}>
                {g.label}
              </option>
            ))}
          </select>
        </label>
        <ScatterChart
          title={`Does ${GENES[scatterTrait].label.toLowerCase()} help to have babies?`}
          xLabel={`${GENES[scatterTrait].label} (${GENES[scatterTrait].unit || "0..1"})`}
          yLabel="babies in a whole life"
          points={points}
        />
      </div>

      <div className="space-y-2">
        <label className="flex items-center gap-2 text-sm text-slate-300">
          Stockpile
          <select aria-label="Stockpile" className={selectClass} value={stock} onChange={(e) => setStock(Number(e.target.value))}>
            {STOCK_CHOICES.map((name, index) => (
              <option key={name} value={index}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <LineChart title={`Stored ${STOCK_CHOICES[stock]} by colony`} xs={xs} series={byColony((i, c) => samples[i].stock[c]?.[stock] ?? 0)} />
      </div>

      {pairs.length > 0 ? <LineChart title="Relations (-100 war ... 100 alliance)" xs={xs} series={pairs} /> : null}

      <LineChart
        title="Living species and plants"
        xs={xs}
        series={[
          { name: "Species", color: "#f472b6", values: samples.map((s) => s.species) },
          { name: "Plants / 100", color: "#4ade80", values: samples.map((s) => s.plants / 100) },
        ]}
      />
    </div>
  );
}
