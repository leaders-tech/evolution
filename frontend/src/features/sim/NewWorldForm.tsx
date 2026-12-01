/*
This file shows the "New world" form: seed, number of colonies, food, resources, mutation strength, and more.
Edit this file when the form layout changes. New settings are added in src/sim/settings.ts and show up here by themselves.
Copy this file as a starting point when you add another small settings form.
*/

import { useState } from "react";
import { SETTING_LIMITS, cleanSettings, type SimSettings } from "../../sim/settings";

type Props = { initial: SimSettings; onStart: (settings: SimSettings) => void };

export function NewWorldForm({ initial, onStart }: Props) {
  const [values, setValues] = useState<SimSettings>(initial);

  const setValue = (key: keyof SimSettings, value: number | boolean) => setValues((current) => ({ ...current, [key]: value }));

  return (
    <form className="space-y-3" action={() => onStart(cleanSettings(values))}>
      <p className="text-sm text-slate-400">Change the rules and start a new world. The same seed and settings always give the same start.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {SETTING_LIMITS.map((limit) => (
          <label key={limit.key} className="block text-sm text-slate-300" title={limit.help}>
            <span className="mb-1 block">{limit.label}</span>
            <input
              className="w-full rounded-xl border border-white/15 bg-slate-800 px-3 py-2 text-slate-100"
              type="number"
              min={limit.min}
              max={limit.max}
              step={limit.step}
              value={values[limit.key] as number}
              onChange={(event) => setValue(limit.key, Number(event.target.value))}
            />
            <span className="mt-0.5 block text-xs text-slate-500">{limit.help}</span>
          </label>
        ))}
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={values.seasons} onChange={(event) => setValue("seasons", event.target.checked)} />
          Seasons (food grows more in summer)
        </label>
      </div>
      <div className="flex flex-wrap gap-2">
        <button className="rounded-full bg-sky-400 px-4 py-2 font-semibold text-slate-950 hover:bg-sky-300" type="submit">
          Start new world
        </button>
        <button
          className="rounded-full border border-white/20 px-4 py-2 text-slate-200 hover:bg-white/10"
          type="button"
          onClick={() => setValue("seed", Math.floor(Math.random() * 999998) + 1)}
        >
          Random seed
        </button>
      </div>
    </form>
  );
}
