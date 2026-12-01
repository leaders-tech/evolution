/*
This file is the main page: the live world on the left and tabs with colonies, the selected creature, charts, events, and world settings on the right.
Edit this file when the page layout, the speed buttons, or the side tabs change.
Do not copy this file. Put new panels in src/features/sim/ and add a tab for them here.
*/

import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useAuth } from "../app/auth";
import { ChartsPanel } from "../features/charts/ChartsPanel";
import { SaveRunForm } from "../features/runs/SaveRunForm";
import { ColonyPanel } from "../features/sim/ColonyPanel";
import { EventsPanel } from "../features/sim/EventsPanel";
import { Inspector } from "../features/sim/Inspector";
import { NewWorldForm } from "../features/sim/NewWorldForm";
import { useSimulation } from "../features/sim/useSimulation";
import { WorldCanvas } from "../features/sim/WorldCanvas";
import { DEFAULT_SETTINGS } from "../sim/settings";
import { base64ToBytes } from "../sim/snapshot";
import { postJson } from "../shared/api";
import type { SavedRunFull } from "../shared/types";

const TABS = ["Colonies", "Creature", "Charts", "Events", "World"] as const;
type Tab = (typeof TABS)[number];

const SPEEDS = [
  { label: "1x", ticks: 1 },
  { label: "3x", ticks: 3 },
  { label: "10x", ticks: 10 },
  { label: "Max", ticks: 0 },
];

export function SimulatorPage() {
  const sim = useSimulation();
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>("Colonies");
  const [speed, setSpeed] = useState(1);
  const [running, setRunning] = useState(true);
  const [showTrails, setShowTrails] = useState(true);
  const [fitSignal, setFitSignal] = useState(0);
  const [loadMessage, setLoadMessage] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const { send, loadWorld } = sim;
  const info = sim.info;
  const selectedId = info?.selected?.id ?? 0;
  const lastSelected = useRef(0);

  // Show the creature tab when the player clicks a new creature.
  useEffect(() => {
    if (selectedId && selectedId !== lastSelected.current) {
      setTab("Creature");
    }
    lastSelected.current = selectedId;
  }, [selectedId]);

  // Open a saved world when the address has ?run=<id>.
  const runId = Number(searchParams.get("run"));
  useEffect(() => {
    if (!runId) {
      return;
    }
    let cancelled = false;
    postJson<{ run: SavedRunFull }>("/runs/get", { id: runId })
      .then((data) => {
        if (cancelled) {
          return;
        }
        loadWorld({ state: data.run.state, binary: base64ToBytes(data.run.snapshot) });
        setLoadMessage(`Loaded "${data.run.name}".`);
        setSearchParams({}, { replace: true });
      })
      .catch((error) => {
        if (!cancelled) {
          setLoadMessage(error instanceof Error ? error.message : "Could not load the saved world.");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [runId, loadWorld, setSearchParams]);

  const setRun = (value: boolean) => {
    setRunning(value);
    send({ type: "run", running: value });
  };

  const setSpeedTicks = (ticks: number) => {
    setSpeed(ticks);
    send({ type: "speed", ticksPerFrame: ticks });
  };

  const totalPopulation = info?.colonies.reduce((sum, c) => sum + c.population, 0) ?? 0;
  const season = info ? (info.season > 0.33 ? "Summer" : info.season < -0.33 ? "Winter" : info.season >= 0 ? "Spring" : "Autumn") : "";

  return (
    <section className="flex flex-col gap-3 lg:h-[calc(100vh-4.5rem)] lg:flex-row">
      <div className="relative h-[62vh] min-h-[360px] overflow-hidden rounded-3xl border border-white/10 bg-slate-950 lg:h-auto lg:flex-1">
        <WorldCanvas sim={sim} showTrails={showTrails} fitSignal={fitSignal} />
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-wrap items-start justify-between gap-2 p-3">
          <div className="pointer-events-auto flex flex-wrap items-center gap-1 rounded-2xl bg-slate-950/70 p-1.5 backdrop-blur">
            <button className="rounded-xl bg-sky-400 px-3 py-1.5 text-sm font-semibold text-slate-950 hover:bg-sky-300" onClick={() => setRun(!running)}>
              {running ? "Pause" : "Play"}
            </button>
            {SPEEDS.map((s) => (
              <button
                key={s.label}
                aria-pressed={speed === s.ticks}
                className={`rounded-xl px-2.5 py-1.5 text-sm ${speed === s.ticks ? "bg-white/20 text-white" : "text-slate-300 hover:bg-white/10"}`}
                onClick={() => setSpeedTicks(s.ticks)}
              >
                {s.label}
              </button>
            ))}
            <button className="rounded-xl px-2.5 py-1.5 text-sm text-slate-300 hover:bg-white/10" onClick={() => setFitSignal((n) => n + 1)}>
              Fit
            </button>
            <button
              aria-pressed={showTrails}
              className={`rounded-xl px-2.5 py-1.5 text-sm ${showTrails ? "bg-white/20 text-white" : "text-slate-300 hover:bg-white/10"}`}
              onClick={() => setShowTrails(!showTrails)}
            >
              Trails
            </button>
          </div>
          <div className="pointer-events-auto rounded-2xl bg-slate-950/70 px-3 py-2 text-right text-xs text-slate-300 backdrop-blur" data-testid="world-status">
            <div>
              Tick{" "}
              <strong className="text-white" data-testid="tick">
                {info?.tick ?? 0}
              </strong>{" "}
              · {info?.ticksPerSecond ?? 0} ticks/s
            </div>
            <div>
              Creatures <strong className="text-white">{totalPopulation}</strong> · species {sim.species} · {season}
            </div>
          </div>
        </div>
        <p className="pointer-events-none absolute bottom-2 left-3 text-xs text-slate-500">Drag to move · wheel to zoom · click a creature</p>
        {sim.error ? (
          <p role="alert" className="absolute inset-x-3 bottom-8 rounded-xl bg-rose-500/20 px-3 py-2 text-sm text-rose-100">
            {sim.error}
          </p>
        ) : null}
      </div>

      <aside className="flex min-h-0 flex-col rounded-3xl border border-white/10 bg-slate-900/70 lg:w-[460px]">
        <nav className="flex gap-1 border-b border-white/10 p-2" role="tablist">
          {TABS.map((name) => (
            <button
              key={name}
              role="tab"
              aria-selected={tab === name}
              className={`rounded-xl px-3 py-1.5 text-sm ${tab === name ? "bg-white/15 font-semibold text-white" : "text-slate-400 hover:bg-white/5"}`}
              onClick={() => setTab(name)}
            >
              {name}
            </button>
          ))}
        </nav>
        <div className="min-h-0 flex-1 overflow-y-auto p-4" role="tabpanel">
          {runId && !loadMessage ? <p className="mb-3 rounded-xl bg-sky-500/15 px-3 py-2 text-sm text-sky-100">Loading saved world...</p> : null}
          {loadMessage ? <p className="mb-3 rounded-xl bg-sky-500/15 px-3 py-2 text-sm text-sky-100">{loadMessage}</p> : null}
          {tab === "Colonies" && info ? <ColonyPanel colonies={info.colonies} scores={info.relationScores} status={info.relationStatus} /> : null}
          {tab === "Creature" ? (
            <Inspector selected={info?.selected ?? null} colonies={info?.colonies ?? []} onClose={() => send({ type: "select", id: 0 })} />
          ) : null}
          {tab === "Charts" ? <ChartsPanel stats={sim.stats} colonies={info?.colonies ?? []} /> : null}
          {tab === "Events" ? <EventsPanel events={sim.events} /> : null}
          {tab === "World" ? (
            <div className="space-y-6">
              <section>
                <h3 className="mb-2 font-semibold text-white">Save this world</h3>
                {user ? (
                  <SaveRunForm requestSave={sim.requestSave} tick={info?.tick ?? 0} />
                ) : (
                  <p className="text-sm text-slate-400">
                    <Link className="text-sky-300 underline" to="/login">
                      Log in
                    </Link>{" "}
                    or{" "}
                    <Link className="text-sky-300 underline" to="/register">
                      create an account
                    </Link>{" "}
                    to save worlds on the server.
                  </p>
                )}
              </section>
              <section>
                <h3 className="mb-2 font-semibold text-white">New world</h3>
                <NewWorldForm initial={DEFAULT_SETTINGS} onStart={(settings) => sim.newWorld(settings)} />
              </section>
            </div>
          ) : null}
        </div>
      </aside>
    </section>
  );
}
