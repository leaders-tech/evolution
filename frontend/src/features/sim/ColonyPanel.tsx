/*
This file shows every colony: members, stockpiles, buildings, what it builds next, and the relations table.
Edit this file when colony cards or the relations table should show something new.
Do not copy this file. Add new rows to the colony card here.
*/

import { BUILDINGS, MAX_BUILDING_LEVEL, RESOURCES, RESOURCE_COLORS, type Relation } from "../../sim/colonies";
import type { ColonySummary } from "../../sim/protocol";
import { colonyColor } from "../charts/chartMath";

type Props = { colonies: ColonySummary[]; scores: number[]; status: Relation[] };

const STATUS_STYLE: Record<Relation, string> = {
  war: "bg-rose-500/25 text-rose-200",
  neutral: "bg-slate-500/15 text-slate-300",
  alliance: "bg-emerald-500/25 text-emerald-200",
};

export function ColonyPanel({ colonies, scores, status }: Props) {
  const k = colonies.length;
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {colonies.map((c) => (
          <article key={c.id} className="rounded-2xl border border-white/10 bg-slate-900/60 p-3" aria-label={`${c.name} colony`}>
            <div className="flex items-center justify-between">
              <h3 className="font-semibold" style={{ color: colonyColor(c.hue) }}>
                {c.name}
              </h3>
              <span className="text-xs text-slate-400">{c.extinct ? "died out" : `${c.population} members`}</span>
            </div>
            <p className="text-xs text-slate-400">
              Born {c.born} · died {c.died}
            </p>
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {RESOURCES.map((name, r) => (
                <span key={name} className="rounded-full bg-white/5 px-2 py-0.5" style={{ color: RESOURCE_COLORS[r] }}>
                  {name} {Math.floor(c.stock[r])}
                </span>
              ))}
              <span className="rounded-full bg-white/5 px-2 py-0.5 text-green-300">food {Math.floor(c.food)}</span>
            </div>
            <div className="mt-2 space-y-1">
              {BUILDINGS.map((b, index) => (
                <div key={b.key} className="flex items-center gap-2 text-xs text-slate-300" title={b.help}>
                  <span className="w-20">{b.label}</span>
                  <span className="flex gap-0.5">
                    {Array.from({ length: MAX_BUILDING_LEVEL }, (_, level) => (
                      <span
                        key={level}
                        className="inline-block h-2 w-4 rounded-sm"
                        style={{ background: level < c.levels[index] ? colonyColor(c.hue) : "rgba(255,255,255,0.1)" }}
                      />
                    ))}
                  </span>
                </div>
              ))}
            </div>
            {!c.extinct ? <p className="mt-2 text-xs text-slate-400">Saving up for: {c.target}</p> : null}
          </article>
        ))}
      </div>
      <div>
        <h3 className="mb-2 text-sm font-semibold text-slate-100">Relations</h3>
        <p className="mb-2 text-xs text-slate-400">
          Fights and visits near a base make relations worse. Trading spare resources and having a common enemy make them better.
        </p>
        <div className="overflow-x-auto">
          <table className="text-xs">
            <thead>
              <tr>
                <th />
                {colonies.map((c) => (
                  <th key={c.id} className="px-1 py-1 font-semibold" style={{ color: colonyColor(c.hue) }}>
                    {c.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {colonies.map((a) => (
                <tr key={a.id}>
                  <th className="pr-2 text-left font-semibold" style={{ color: colonyColor(a.hue) }}>
                    {a.name}
                  </th>
                  {colonies.map((b) => {
                    if (a.id === b.id) {
                      return (
                        <td key={b.id} className="px-1 py-1 text-center text-slate-600">
                          —
                        </td>
                      );
                    }
                    const rel = status[a.id * k + b.id] ?? "neutral";
                    return (
                      <td key={b.id} className="px-1 py-1">
                        <span className={`block rounded-md px-1.5 py-0.5 text-center ${STATUS_STYLE[rel]}`}>
                          {rel} {Math.round(scores[a.id * k + b.id] ?? 0)}
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
