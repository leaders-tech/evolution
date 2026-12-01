/*
This file is the React hook that starts the simulation worker and passes messages between it and the page.
Edit this file when the page needs a new command for the worker or new data from it.
Do not copy this file. Add a small function to the returned object instead.
*/

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { SimEvent } from "../../sim/colonies";
import type { Frame, FromWorker, ToWorker } from "../../sim/protocol";
import type { SimSettings } from "../../sim/settings";
import type { SavedWorld } from "../../sim/snapshot";
import type { StatsData } from "../../sim/stats";

/** The small part of a frame that React panels show. It updates a few times per second, not every frame. */
export type FrameInfo = Omit<Frame, "creatures" | "food" | "nodes">;

export type Simulation = {
  frameRef: React.RefObject<Frame | null>;
  info: FrameInfo | null;
  stats: StatsData | null;
  events: SimEvent[];
  species: number;
  error: string;
  send: (message: ToWorker) => void;
  newWorld: (settings: SimSettings) => void;
  loadWorld: (saved: SavedWorld) => void;
  requestSave: () => Promise<SavedWorld>;
  ackFrame: () => void;
};

export function useSimulation(): Simulation {
  const workerRef = useRef<Worker | null>(null);
  const frameRef = useRef<Frame | null>(null);
  const saveWaiters = useRef<((saved: SavedWorld) => void)[]>([]);
  const lastInfoAt = useRef(0);
  const [info, setInfo] = useState<FrameInfo | null>(null);
  const [stats, setStats] = useState<StatsData | null>(null);
  const [events, setEvents] = useState<SimEvent[]>([]);
  const [species, setSpecies] = useState(0);
  const [error, setError] = useState(() => (typeof Worker === "undefined" ? "This browser cannot run the simulation (no Web Worker support)." : ""));

  useEffect(() => {
    if (typeof Worker === "undefined") {
      return;
    }
    const worker = new Worker(new URL("../../sim/sim.worker.ts", import.meta.url), { type: "module" });
    workerRef.current = worker;
    worker.onmessage = (event: MessageEvent<FromWorker>) => {
      const message = event.data;
      if (message.type === "frame") {
        frameRef.current = message;
        const now = performance.now();
        if (now - lastInfoAt.current > 150) {
          lastInfoAt.current = now;
          const { creatures: _c, food: _f, nodes: _n, ...rest } = message;
          setInfo(rest);
        }
      } else if (message.type === "stats") {
        setStats(message.stats);
        setEvents(message.events);
        setSpecies(message.species);
      } else if (message.type === "saved") {
        const waiters = saveWaiters.current;
        saveWaiters.current = [];
        waiters.forEach((resolve) => resolve(message.saved));
      } else if (message.type === "error") {
        setError(message.message);
      }
    };
    worker.onerror = (event) => setError(event.message || "The simulation worker crashed.");
    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  const send = useCallback((message: ToWorker) => {
    workerRef.current?.postMessage(message);
  }, []);

  const newWorld = useCallback(
    (settings: SimSettings) => {
      setError("");
      setStats(null);
      setEvents([]);
      send({ type: "new", settings });
    },
    [send],
  );

  const loadWorld = useCallback((saved: SavedWorld) => {
    setError("");
    workerRef.current?.postMessage({ type: "load", saved } satisfies ToWorker, [saved.binary]);
  }, []);

  const requestSave = useCallback(() => {
    return new Promise<SavedWorld>((resolve, reject) => {
      if (!workerRef.current) {
        reject(new Error("The simulation is not running."));
        return;
      }
      saveWaiters.current.push(resolve);
      workerRef.current.postMessage({ type: "save" } satisfies ToWorker);
    });
  }, []);

  const ackFrame = useCallback(() => send({ type: "ack" }), [send]);

  return useMemo(
    () => ({ frameRef, info, stats, events, species, error, send, newWorld, loadWorld, requestSave, ackFrame }),
    [info, stats, events, species, error, send, newWorld, loadWorld, requestSave, ackFrame],
  );
}
