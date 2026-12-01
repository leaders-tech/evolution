/*
This file shows the "Save this world" form. It asks the worker for a snapshot and posts it to the server.
Edit this file when saving should send more data or show a different message.
Copy this file as a starting point when you add another form that sends data to the backend.
*/

import { useActionState, useState } from "react";
import { bytesToBase64, type SavedWorld } from "../../sim/snapshot";
import { postJson } from "../../shared/api";
import type { SavedRunSummary } from "../../shared/types";

type Props = { requestSave: () => Promise<SavedWorld>; tick: number };

export function SaveRunForm({ requestSave, tick }: Props) {
  const [name, setName] = useState("");
  const [message, saveAction, busy] = useActionState(async () => {
    try {
      const saved = await requestSave();
      const data = await postJson<{ run: SavedRunSummary }>("/runs/save", {
        name: name.trim() || `World at tick ${saved.state.tick}`,
        tick: saved.state.tick,
        population: saved.state.count,
        colony_count: saved.state.settings.colonyCount,
        state: saved.state,
        snapshot: bytesToBase64(saved.binary),
      });
      setName("");
      return { ok: true, text: `Saved "${data.run.name}". Open it later from Saved worlds.` };
    } catch (error) {
      return { ok: false, text: error instanceof Error ? error.message : "Could not save." };
    }
  }, null);

  return (
    <form className="space-y-2" action={saveAction}>
      <label className="block text-sm text-slate-300">
        <span className="mb-1 block">Name for this save</span>
        <input
          className="w-full rounded-xl border border-white/15 bg-slate-800 px-3 py-2 text-slate-100"
          placeholder={`World at tick ${tick}`}
          maxLength={80}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <button
        className="rounded-full bg-emerald-400 px-4 py-2 font-semibold text-slate-950 hover:bg-emerald-300 disabled:opacity-50"
        disabled={busy}
        type="submit"
      >
        {busy ? "Saving..." : "Save world"}
      </button>
      {message ? (
        <p
          role={message.ok ? "status" : "alert"}
          className={`rounded-xl px-3 py-2 text-sm ${message.ok ? "bg-emerald-500/15 text-emerald-200" : "bg-rose-500/15 text-rose-200"}`}
        >
          {message.text}
        </p>
      ) : null}
    </form>
  );
}
