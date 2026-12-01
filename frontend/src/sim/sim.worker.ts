/*
This file runs the simulation in a background thread (a Web Worker), so the page stays smooth.
Edit this file when the page needs a new command, or when the speed loop changes.
Do not copy this file. Add new commands to protocol.ts and handle them in `onmessage` here.
*/

import { buildFrame, type FromWorker, type ToWorker } from "./protocol";
import { DEFAULT_SETTINGS } from "./settings";
import { loadWorld, saveWorld } from "./snapshot";
import { World } from "./world";

let world = World.create(DEFAULT_SETTINGS);
let running = true;
// How many ticks to run per frame. 0 means "turbo": run as many ticks as fit in ~25 ms.
let ticksPerFrame = 1;
let waitingForPage = false;
let lastStatsAt = 0;
let tickCounterStart = performance.now();
let tickCounter = 0;
let ticksPerSecond = 0;

function send(message: FromWorker, transfer: Transferable[] = []): void {
  (self as unknown as Worker).postMessage(message, transfer);
}

function sendFrame(): void {
  const frame = buildFrame(world, ticksPerSecond, running);
  const transfer: Transferable[] = [frame.creatures.buffer, frame.food.buffer, frame.nodes.buffer];
  if (frame.selected) {
    transfer.push(frame.selected.brain.buffer);
  }
  waitingForPage = true;
  send(frame, transfer);
}

function sendStats(): void {
  let species = 0;
  for (const sp of world.speciesMap.values()) {
    if (sp.alive > 0) {
      species++;
    }
  }
  send({ type: "stats", stats: world.stats.toData(), events: world.events.slice(-40), species });
  lastStatsAt = performance.now();
}

function loop(): void {
  const started = performance.now();
  try {
    if (running) {
      if (ticksPerFrame > 0) {
        for (let t = 0; t < ticksPerFrame; t++) {
          world.step();
        }
        tickCounter += ticksPerFrame;
      } else {
        while (performance.now() - started < 25) {
          world.step();
          tickCounter++;
        }
      }
    }
    const now = performance.now();
    if (now - tickCounterStart > 1000) {
      ticksPerSecond = Math.round((tickCounter * 1000) / (now - tickCounterStart));
      tickCounter = 0;
      tickCounterStart = now;
    }
    // Only draw a new picture when the page finished the last one. This stops messages from piling up.
    if (!waitingForPage) {
      sendFrame();
    }
    if (now - lastStatsAt > 700) {
      sendStats();
    }
  } catch (error) {
    running = false;
    send({ type: "error", message: error instanceof Error ? error.message : "The simulation stopped because of an error." });
  }
  const spent = performance.now() - started;
  setTimeout(loop, ticksPerFrame === 0 ? 0 : Math.max(0, 16 - spent));
}

self.onmessage = (event: MessageEvent<ToWorker>) => {
  const message = event.data;
  try {
    if (message.type === "new") {
      world = World.create(message.settings);
      sendStats();
    } else if (message.type === "load") {
      world = loadWorld(message.saved);
      sendStats();
    } else if (message.type === "run") {
      running = message.running;
    } else if (message.type === "speed") {
      ticksPerFrame = message.ticksPerFrame;
    } else if (message.type === "select") {
      world.selectedId = message.id;
    } else if (message.type === "pick") {
      world.selectedId = world.pick(message.x, message.y, message.radius);
    } else if (message.type === "save") {
      const saved = saveWorld(world);
      send({ type: "saved", saved }, [saved.binary]);
    } else if (message.type === "ack") {
      waitingForPage = false;
    }
  } catch (error) {
    send({ type: "error", message: error instanceof Error ? error.message : "The simulation could not do that." });
  }
};

sendStats();
loop();
