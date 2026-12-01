/*
This file shows the list of recent world events: buildings, trades, wars, alliances, raids, and extinctions.
Edit this file when event colors or the event list layout change.
Do not copy this file. New event kinds are added in src/sim/colonies.ts.
*/

import type { SimEvent } from "../../sim/colonies";

const KIND_STYLE: Record<SimEvent["kind"], string> = {
  build: "text-sky-300",
  trade: "text-amber-300",
  war: "text-rose-300",
  peace: "text-slate-200",
  alliance: "text-emerald-300",
  extinct: "text-fuchsia-300",
  raid: "text-orange-300",
};

export function EventsPanel({ events }: { events: SimEvent[] }) {
  if (events.length === 0) {
    return <p className="text-sm text-slate-400">Nothing happened yet. Colonies build, trade, and fight after a few hundred ticks.</p>;
  }
  return (
    <ol className="space-y-1.5 text-sm" aria-label="World events">
      {[...events].reverse().map((event, index) => (
        <li key={`${event.tick}-${index}`} className="flex gap-2">
          <span className="w-14 shrink-0 text-right text-xs text-slate-500">{event.tick}</span>
          <span className={KIND_STYLE[event.kind]}>{event.text}</span>
        </li>
      ))}
    </ol>
  );
}
