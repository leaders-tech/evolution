/*
This file draws the brain of the selected creature: senses on the left, hidden neurons in the middle, actions on the right.
Edit this file when the brain picture should look different.
Do not copy this file. The brain layout comes from src/sim/brain.ts.
*/

import { INPUTS, N_HID, N_IN, N_OUT, OUTPUTS, W1_SIZE } from "../../sim/brain";

type Props = {
  brain: Float32Array;
  inputs: number[];
  hidden: number[];
  outputs: number[];
};

const W = 420;
const ROW = 17;
const H = N_IN * ROW + 10;
const XI = 112;
const XH = 230;
const XO = 320;

function nodeColor(value: number): string {
  const v = Math.max(-1, Math.min(1, value));
  return v >= 0 ? `rgba(74, 222, 128, ${0.15 + 0.85 * v})` : `rgba(248, 113, 113, ${0.15 + 0.85 * -v})`;
}

export function BrainView({ brain, inputs, hidden, outputs }: Props) {
  const yIn = (i: number) => 10 + i * ROW;
  const yHid = (h: number) => 10 + (h + 0.5) * ((N_IN * ROW - 10) / N_HID);
  const yOut = (o: number) => 10 + (o + 0.5) * ((N_IN * ROW - 10) / N_OUT);
  const lines: React.ReactNode[] = [];
  // Only strong connections are drawn, so the picture stays readable.
  for (let i = 0; i < N_IN; i++) {
    for (let h = 0; h < N_HID; h++) {
      const w = brain[i * N_HID + h];
      if (Math.abs(w) < 0.6) {
        continue;
      }
      const active = Math.abs(inputs[i] ?? 0) > 0.05;
      lines.push(
        <line
          key={`a${i}-${h}`}
          x1={XI}
          y1={yIn(i)}
          x2={XH}
          y2={yHid(h)}
          stroke={w > 0 ? "#4ade80" : "#f87171"}
          strokeOpacity={(active ? 0.25 : 0.06) + Math.min(0.5, Math.abs(w) * 0.1)}
          strokeWidth={Math.min(3, Math.abs(w) * 0.6)}
        />,
      );
    }
  }
  for (let h = 0; h <= N_HID; h++) {
    for (let o = 0; o < N_OUT; o++) {
      const w = brain[W1_SIZE + h * N_OUT + o];
      if (h === N_HID || Math.abs(w) < 0.3) {
        continue;
      }
      lines.push(
        <line
          key={`b${h}-${o}`}
          x1={XH}
          y1={yHid(h)}
          x2={XO}
          y2={yOut(o)}
          stroke={w > 0 ? "#4ade80" : "#f87171"}
          strokeOpacity={0.15 + Math.min(0.6, Math.abs(w * (hidden[h] ?? 0)) * 0.4)}
          strokeWidth={Math.min(3, Math.abs(w) * 0.9)}
        />,
      );
    }
  }
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Brain of the selected creature">
      {lines}
      {INPUTS.map((name, i) => (
        <g key={name}>
          <text x={XI - 9} y={yIn(i) + 3.5} fontSize="10" textAnchor="end" fill="#cbd5e1">
            {name}
          </text>
          <circle cx={XI} cy={yIn(i)} r="5" fill={nodeColor(inputs[i] ?? 0)} stroke="rgba(255,255,255,0.35)" />
        </g>
      ))}
      {hidden.map((value, h) => (
        <circle key={h} cx={XH} cy={yHid(h)} r="7" fill={nodeColor(value)} stroke="rgba(255,255,255,0.35)" />
      ))}
      {OUTPUTS.map((name, o) => (
        <g key={name}>
          <circle cx={XO} cy={yOut(o)} r="8" fill={nodeColor(outputs[o] ?? 0)} stroke="rgba(255,255,255,0.5)" />
          <text x={XO + 13} y={yOut(o) + 3.5} fontSize="11" fill={(outputs[o] ?? 0) > 0 ? "#f8fafc" : "#64748b"} fontWeight="600">
            {name}
          </text>
        </g>
      ))}
    </svg>
  );
}
