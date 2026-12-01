/*
This file shows the list of saved worlds for the logged-in user, with buttons to open or delete each one.
Edit this file when the saved worlds list should show more details or new buttons.
Copy this file as a starting point when you add another logged-in list page.
*/

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { postJson } from "../shared/api";
import type { SavedRunSummary } from "../shared/types";

function formatSize(bytes: number): string {
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function RunsPage() {
  const [runs, setRuns] = useState<SavedRunSummary[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    postJson<{ runs: SavedRunSummary[] }>("/runs/list")
      .then((data) => setRuns(data.runs))
      .catch((loadError) => setError(loadError instanceof Error ? loadError.message : "Could not load saved worlds."));
  }, []);

  const onDelete = async (id: number) => {
    setError("");
    try {
      await postJson<{ deleted: boolean }>("/runs/delete", { id });
      setRuns((current) => (current ?? []).filter((run) => run.id !== id));
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete.");
    }
  };

  return (
    <section className="mx-auto max-w-4xl space-y-4">
      <div>
        <h2 className="text-2xl font-semibold text-white">Saved worlds</h2>
        <p className="text-sm text-slate-400">Open a saved world to continue its evolution from the moment you saved it.</p>
      </div>
      {error ? (
        <p role="alert" className="rounded-xl bg-rose-500/15 px-3 py-2 text-sm text-rose-200">
          {error}
        </p>
      ) : null}
      {runs === null && !error ? <p className="text-slate-400">Loading...</p> : null}
      {runs !== null && runs.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-white/15 p-6 text-center text-slate-400">
          No saved worlds yet. Open the{" "}
          <Link className="text-sky-300 underline" to="/">
            simulator
          </Link>
          , go to the World tab, and press Save world.
        </p>
      ) : null}
      <div className="grid gap-3 sm:grid-cols-2">
        {(runs ?? []).map((run) => (
          <article key={run.id} className="rounded-2xl border border-white/10 bg-slate-900/70 p-4" aria-label={run.name}>
            <h3 className="font-semibold text-white">{run.name}</h3>
            <p className="mt-1 text-sm text-slate-400">
              Tick {run.tick} · {run.population} creatures · {run.colony_count} colonies · {formatSize(run.size_bytes)}
            </p>
            <p className="text-xs text-slate-500">Saved {new Date(run.created_at).toLocaleString()}</p>
            <div className="mt-3 flex gap-2">
              <Link className="rounded-full bg-sky-400 px-4 py-1.5 text-sm font-semibold text-slate-950 hover:bg-sky-300" to={`/?run=${run.id}`}>
                Open
              </Link>
              <button
                className="rounded-full border border-white/20 px-4 py-1.5 text-sm text-slate-200 hover:bg-white/10"
                onClick={() => void onDelete(run.id)}
              >
                Delete
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
