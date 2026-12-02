/*
This file is the "How it works" page: a plain-English guide to the life rules of the simulator.
Edit this file when a rule in src/sim changes (energy, brain, babies, buildings, diplomacy). Gene, building, and brain
lists come straight from the sim code, so they update by themselves. Copy a <Section> when you explain a new rule.
*/

import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { INPUTS, N_HID, OUTPUTS } from "../sim/brain";
import { BUILDINGS, MAX_BUILDING_LEVEL, RESOURCES, buildingCost } from "../sim/colonies";
import { GENES } from "../sim/genome";

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="rounded-3xl border border-white/10 bg-slate-900/70 p-5 sm:p-6">
      <h3 id={`${id}-title`} className="text-lg font-semibold text-white">
        {title}
      </h3>
      <div className="mt-3 space-y-3 leading-relaxed text-slate-300">{children}</div>
    </section>
  );
}

function costText(cost: [number, number, number]): string {
  return cost
    .map((amount, r) => (amount > 0 ? `${amount} ${RESOURCES[r]}` : ""))
    .filter(Boolean)
    .join(", ");
}

const CONTENTS = [
  ["idea", "The big idea"],
  ["energy", "Energy: the money of life"],
  ["genes", "Genes"],
  ["brain", "The brain"],
  ["babies", "Babies, mutations, species"],
  ["world", "The world"],
  ["colonies", "Colonies and buildings"],
  ["diplomacy", "Trade, alliances, and war"],
  ["charts", "How to read the charts"],
] as const;

export function HowItWorksPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-4 pb-10">
      <header className="px-1 pt-2">
        <h2 className="text-3xl font-semibold tracking-tight text-white">How it works</h2>
        <p className="mt-2 text-slate-400">
          Nobody tells the creatures what to do. These are the only rules of the world. Everything else, like hunters, herds,
          workers, and wars, comes out of evolution by itself.
        </p>
        <nav aria-label="Contents" className="mt-4 flex flex-wrap gap-2 text-sm">
          {CONTENTS.map(([id, title]) => (
            <a key={id} href={`#${id}`} className="rounded-full bg-white/5 px-3 py-1 text-slate-300 hover:bg-white/10">
              {title}
            </a>
          ))}
        </nav>
      </header>

      <Section id="idea" title="The big idea">
        <p>Every creature has two things it got from its parent:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <b className="text-white">genes</b>: its body (size, speed, eyes, jaws...);
          </li>
          <li>
            <b className="text-white">a brain</b>: a small neural network that decides what to do.
          </li>
        </ul>
        <p>
          Creatures eat, collect resources, fight, and have babies. A baby is a copy of its parent with small random changes
          (mutations). Creatures with good genes and a good brain live longer and leave more babies, so their versions spread.
          Bad versions die out. This loop is evolution, and it repeats every few hundred ticks.
        </p>
        <p>One tick is one step of the world. At speed 1x the world runs 60 ticks per second.</p>
      </Section>

      <Section id="energy" title="Energy: the money of life">
        <p>Everything in this world is about energy:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Eating plants or meat gives energy.</li>
          <li>Living costs energy every tick. Every useful gene has a price: bigger body, better eyes, stronger jaws, armor, long life, a strong back.</li>
          <li>Moving costs extra: speed x speed x size. Running fast is very expensive.</li>
          <li>Biting costs energy. Healing wounds costs energy.</li>
        </ul>
        <p>A creature dies when its energy or health reaches 0, or when it gets older than its lifespan. Its body becomes meat.</p>
        <p>
          Because of these prices there is no &quot;perfect&quot; creature. A fast hunter with great eyes starves when food is rare. A
          small slow plant eater is cheap but easy to kill. Evolution keeps looking for the best balance for the current world.
        </p>
      </Section>

      <Section id="genes" title="Genes">
        <p>Each creature has {GENES.length} genes. A gene is a number between its minimum and maximum:</p>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-slate-400">
              <tr>
                <th className="py-1 pr-3 font-medium">Gene</th>
                <th className="py-1 pr-3 font-medium">Range</th>
                <th className="py-1 font-medium">What it does</th>
              </tr>
            </thead>
            <tbody>
              {GENES.map((gene) => (
                <tr key={gene.key} className="border-t border-white/5 align-top">
                  <td className="py-1.5 pr-3 font-medium whitespace-nowrap text-white">{gene.label}</td>
                  <td className="py-1.5 pr-3 whitespace-nowrap text-slate-400">
                    {gene.min} to {gene.max} {gene.unit}
                  </td>
                  <td className="py-1.5">{gene.help}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>Click any creature on the map to see its genes in the Creature tab.</p>
      </Section>

      <Section id="brain" title="The brain">
        <p>
          The brain is a tiny neural network: {INPUTS.length} senses go in, pass through {N_HID} hidden neurons, and come out
          as {OUTPUTS.length} actions. Each connection has a weight (a number). The weights are the brain&apos;s &quot;memory of the
          species&quot;: they are passed to babies with small mutations, exactly like genes.
        </p>
        <p>
          <b className="text-white">Senses (inputs):</b> {INPUTS.join(", ")}.
        </p>
        <p className="text-sm text-slate-400">
          &quot;Angle&quot; tells if a thing is to the left or to the right. &quot;Near&quot; is 1 when touching and 0 when far. A
          creature only sees things inside its vision range and vision angle. Clock is a slow inner rhythm, season tells
          summer from winter.
        </p>
        <p>
          <b className="text-white">Actions (outputs):</b> {OUTPUTS.join(", ")}. An action happens when its output is above 0.
        </p>
        <p>
          The first creatures get simple instincts (turn to plants, eat, go home with a load) so they do not all starve on
          the first day. After that, nobody trains the brains. They only change by mutation, and the useful changes survive.
          To save time, a creature looks around and thinks every second tick and keeps its last move in between. Open the
          Creature tab to watch a brain work: bright neurons are active right now.
        </p>
      </Section>

      <Section id="babies" title="Babies, mutations, species">
        <ul className="list-disc space-y-1 pl-5">
          <li>A creature can have babies when it is older than 250 ticks and has more than 60% of its maximum energy.</li>
          <li>The Litter size gene says how many babies are born at once. The Baby energy gene says what part of the parent&apos;s energy they share.</li>
          <li>After giving birth the parent must rest for 120 ticks.</li>
          <li>Every baby gets slightly changed genes and brain weights. The Mutation rate gene controls how big the changes are, so evolution can even tune its own speed.</li>
          <li>When a baby&apos;s genes become very different from the first member of its species, it starts a new species. The Charts tab counts species.</li>
          <li>Food is the real limit: when there are too many mouths, plants run out and the weakest starve. There is also a big safety limit (Safety limit in World settings) so a computer does not freeze.</li>
        </ul>
      </Section>

      <Section id="world" title="The world">
        <ul className="list-disc space-y-1 pl-5">
          <li>Plants grow all the time, mostly on fertile meadows: the places where you see many green dots. Every base has a small meadow next to it.</li>
          <li>Seasons: summer and winter change every 2000 ticks. In summer plants grow faster, in winter slower. Creatures that store energy survive winter.</li>
          <li>Meat appears where a creature dies. A grown body gives more meat than a baby. It rots slowly. Meat eaters (Diet close to 1) get much more energy from it.</li>
          <li>
            Resource deposits: <span className="text-amber-300">wood</span> grows near meadows, <span className="text-slate-200">stone</span> is
            all over the map, <span className="text-cyan-300">crystal</span> is only in the center. Deposits slowly grow back.
          </li>
        </ul>
      </Section>

      <Section id="colonies" title="Colonies and buildings">
        <p>
          Every colony starts at its own base with its own color. A colony is a team: its members bring resources home, and the
          colony spends them on buildings.
        </p>
        <ul className="list-disc space-y-1 pl-5">
          <li>A worker picks up items at a deposit (how many depends on Carry power) and brings them to the base. Every delivered item gives the worker energy as a reward.</li>
          <li>Workers smell only the resources their colony needs for its next building.</li>
          <li>Members with a lot of energy give some of it to the food store at home. Hungry members at home eat from it.</li>
        </ul>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-slate-400">
              <tr>
                <th className="py-1 pr-3 font-medium">Building</th>
                <th className="py-1 pr-3 font-medium">What it does</th>
                <th className="py-1 font-medium">Cost of levels 1 to {MAX_BUILDING_LEVEL}</th>
              </tr>
            </thead>
            <tbody>
              {BUILDINGS.map((building, b) => (
                <tr key={building.key} className="border-t border-white/5 align-top">
                  <td className="py-1.5 pr-3 font-medium whitespace-nowrap text-white">{building.label}</td>
                  <td className="py-1.5 pr-3">{building.help}</td>
                  <td className="py-1.5 text-slate-400">
                    {Array.from({ length: MAX_BUILDING_LEVEL }, (_, level) => (
                      <div key={level} className="whitespace-nowrap">
                        {level + 1}: {costText(buildingCost(b, level))}
                      </div>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="list-disc space-y-1 pl-5">
          <li>Level 3 and higher need crystal, so colonies must go to the dangerous center of the map or trade for it.</li>
          <li>The colony chooses what to build next by itself: a nest when it is small, a food store when food overflows, walls when it is at war. The Colonies tab shows what it is saving up for.</li>
          <li>Every 150 ticks each nest level can turn 45 food from the store into one new member, copied from a random member of the colony.</li>
        </ul>
      </Section>

      <Section id="diplomacy" title="Trade, alliances, and war">
        <p>Every pair of colonies has a relation score from -100 to 100. Every 300 ticks the colonies meet and the score changes:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Bites between the two colonies and visits close to the other base make it worse.</li>
          <li>A quiet round with no fights makes it a bit better.</li>
          <li>Trade makes it better: a colony gives resources it has extra to a colony that needs them, and gets back what it needs itself.</li>
          <li>Allies also give each other gifts. Having a common enemy brings two colonies closer.</li>
        </ul>
        <p>What the score means:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <b className="text-rose-300">War</b> starts when the score falls to -35. It ends when the score rises above -10. At war, walls hurt
            enemies inside the base, and raiders can steal resources from the enemy base.
          </li>
          <li>
            <b className="text-emerald-300">Alliance</b> starts when the score reaches 35. It ends when the score falls below 10. Allies can not
            bite each other.
          </li>
          <li>Anything in between is neutral.</li>
        </ul>
        <p>On the map, allies are joined by a green line and enemies by a moving red line. The Events tab lists every trade, war, and peace.</p>
      </Section>

      <Section id="charts" title="How to read the charts">
        <ul className="list-disc space-y-1 pl-5">
          <li>
            <b className="text-white">Population by colony</b>: how many members each colony has. Booms and crashes often follow the seasons.
          </li>
          <li>
            <b className="text-white">Average gene by colony</b>: pick a gene and watch how it changes in each colony. A line that slowly goes up means
            evolution prefers more of that gene right now.
          </li>
          <li>
            <b className="text-white">Does this gene help to have babies?</b> Every dot is a creature that died. Left to right is its gene value, bottom to
            top is how many babies it had. The line and the number r show the trend: r above 0 means more of this gene helped to
            have babies, r below 0 means it hurt, r near 0 means it did not matter much.
          </li>
          <li>
            <b className="text-white">Stored resources and Relations</b>: what each colony has in its stock, and how the relation
            scores change. <b className="text-white">Living species and plants</b> shows how many species are alive and how much
            food grows.
          </li>
        </ul>
        <p>
          Try an experiment: start a new world with little food, then one with a lot of food, and compare which genes win.
        </p>
      </Section>

      <p className="px-1 text-center">
        <Link className="inline-flex rounded-full bg-sky-400 px-5 py-3 font-semibold text-slate-950 hover:bg-sky-300" to="/">
          Back to the simulator
        </Link>
      </p>
    </article>
  );
}
