/*
This file shows the creature the player clicked on: its numbers, its genes as bars, and its live brain.
Edit this file when the creature card should show more or different information.
Do not copy this file. Add new rows to the stats list here.
*/

import { RESOURCES } from "../../sim/colonies";
import { GENES } from "../../sim/genome";
import type { ColonySummary, SelectedInfo } from "../../sim/protocol";
import { colonyColor, formatNumber } from "../charts/chartMath";
import { BrainView } from "./BrainView";

type Props = { selected: SelectedInfo | null; colonies: ColonySummary[]; onClose: () => void };

function Bar({ value, color }: { value: number; color: string }) {
  return (
    <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
      <div className="h-full rounded-full" style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%`, background: color }} />
    </div>
  );
}

export function Inspector({ selected, colonies, onClose }: Props) {
  if (!selected) {
    return (
      <div className="rounded-2xl border border-dashed border-white/15 p-6 text-center text-sm text-slate-400">
        Click a creature on the map to see its genes and its brain.
      </div>
    );
  }
  const colony = colonies[selected.colony];
  const color = colony ? colonyColor(colony.hue) : "#fff";
  return (
    <div className="space-y-4" data-testid="inspector">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-lg font-semibold text-white">Creature #{selected.id}</h3>
          <p className="text-sm" style={{ color }}>
            {colony?.name} colony · species {selected.species} · generation {selected.generation}
          </p>
        </div>
        <button className="rounded-full border border-white/15 px-3 py-1 text-xs text-slate-300 hover:bg-white/10" onClick={onClose}>
          Close
        </button>
      </div>
      <div className="grid grid-cols-2 gap-3 text-sm text-slate-300">
        <div>
          Energy {formatNumber(selected.energy)} / {formatNumber(selected.maxEnergy)}
          <Bar value={selected.energy / selected.maxEnergy} color="#facc15" />
        </div>
        <div>
          Health {formatNumber(selected.health)} / {formatNumber(selected.maxHealth)}
          <Bar value={selected.health / selected.maxHealth} color="#f87171" />
        </div>
        <div>Age: {formatNumber(selected.age)} ticks</div>
        <div>Babies: {selected.children}</div>
        <div className="col-span-2">Carrying: {selected.carryCount > 0 ? `${selected.carryCount} ${RESOURCES[selected.carryType]}` : "nothing"}</div>
      </div>
      <div>
        <h4 className="mb-2 text-sm font-semibold text-slate-100">Genes</h4>
        <div className="space-y-1.5">
          {GENES.map((gene, index) => {
            const value = selected.genes[index];
            return (
              <div key={gene.key} title={gene.help} className="grid grid-cols-[7.5rem_1fr_3.5rem] items-center gap-2 text-xs text-slate-300">
                <span>{gene.label}</span>
                <Bar value={(value - gene.min) / (gene.max - gene.min)} color={color} />
                <span className="text-right text-slate-100">{formatNumber(value)}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div>
        <h4 className="mb-1 text-sm font-semibold text-slate-100">Brain (live)</h4>
        <p className="mb-2 text-xs text-slate-400">Green = positive, red = negative. Bright circles are active right now.</p>
        <BrainView brain={selected.brain} inputs={selected.inputs} hidden={selected.hidden} outputs={selected.outputs} />
      </div>
    </div>
  );
}
