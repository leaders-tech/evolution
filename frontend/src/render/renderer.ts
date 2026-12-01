/*
This file draws one frame of the world on a 2D canvas: glowing creatures with trails, plants, deposits, and colony bases.
Edit this file when you want the world to look different (colors, glow, trails, building shapes).
Do not copy this file. Add a new `draw...` method here when something new appears on the map.
*/

import { RESOURCE_COLORS } from "../sim/colonies";
import { FOOD_STRIDE, FRAME_STRIDE, NODE_STRIDE, type Frame } from "../sim/protocol";
import { FLAG_ATTACK, FLAG_BABY, FLAG_CARRY, WORLD_H, WORLD_W } from "../sim/world";
import type { Camera } from "./camera";

const TRAIL_POINTS = 10;
const GLOW_SIZE = 64;

type Trail = { xs: Float32Array; ys: Float32Array; head: number; length: number; seen: number };

/** Makes a small soft round light of one color. Drawing this picture is much faster than a blur filter. */
function makeGlow(color: string): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = GLOW_SIZE;
  canvas.height = GLOW_SIZE;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const half = GLOW_SIZE / 2;
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
    gradient.addColorStop(0, color);
    gradient.addColorStop(0.25, color.replace(/[\d.]+\)$/, "0.45)"));
    gradient.addColorStop(1, color.replace(/[\d.]+\)$/, "0)"));
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, GLOW_SIZE, GLOW_SIZE);
  }
  return canvas;
}

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private hueGlows: HTMLCanvasElement[] = [];
  private plantGlow: HTMLCanvasElement;
  private meatGlow: HTMLCanvasElement;
  private resourceGlows: HTMLCanvasElement[];
  private trails = new Map<number, Trail>();
  private frameNumber = 0;
  showTrails = true;
  showVision = true;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("This browser cannot draw on a canvas.");
    }
    this.ctx = ctx;
    for (let h = 0; h < 36; h++) {
      this.hueGlows.push(makeGlow(`hsla(${h * 10}, 100%, 65%, 1)`));
    }
    this.plantGlow = makeGlow("hsla(115, 95%, 62%, 1)");
    this.meatGlow = makeGlow("hsla(8, 80%, 55%, 1)");
    this.resourceGlows = [makeGlow("hsla(38, 95%, 55%, 1)"), makeGlow("hsla(215, 25%, 75%, 1)"), makeGlow("hsla(188, 95%, 60%, 1)")];
  }

  /** Makes the canvas sharp on high-density screens. Returns the size in CSS pixels. */
  resize(): { width: number; height: number } {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (this.canvas.width !== Math.round(width * dpr) || this.canvas.height !== Math.round(height * dpr)) {
      this.canvas.width = Math.round(width * dpr);
      this.canvas.height = Math.round(height * dpr);
    }
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { width, height };
  }

  draw(frame: Frame, camera: Camera, timeMs: number): void {
    const { width, height } = this.resize();
    const ctx = this.ctx;
    this.frameNumber++;
    this.drawBackground(frame, width, height);
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x, -camera.y);
    this.drawWorldEdge();
    this.drawFood(frame, camera);
    this.drawNodes(frame, timeMs);
    this.drawRelations(frame, timeMs);
    this.drawBases(frame, timeMs, camera);
    if (this.showTrails) {
      this.drawTrails(frame, camera);
    }
    this.drawCreatures(frame, camera, timeMs);
    this.drawSelected(frame);
    ctx.restore();
  }

  private drawBackground(frame: Frame, width: number, height: number): void {
    const ctx = this.ctx;
    // Winter makes the world a little blue, summer a little green.
    const s = frame.season;
    const gradient = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, Math.max(width, height) * 0.75);
    gradient.addColorStop(0, `hsl(${225 - s * 25}, 45%, ${9 + s * 1.5}%)`);
    gradient.addColorStop(1, "hsl(230, 50%, 3%)");
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }

  private drawWorldEdge(): void {
    const ctx = this.ctx;
    ctx.strokeStyle = "rgba(148, 163, 184, 0.18)";
    ctx.lineWidth = 3;
    ctx.strokeRect(0, 0, WORLD_W, WORLD_H);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.04)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 200; x < WORLD_W; x += 200) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, WORLD_H);
    }
    for (let y = 200; y < WORLD_H; y += 200) {
      ctx.moveTo(0, y);
      ctx.lineTo(WORLD_W, y);
    }
    ctx.stroke();
  }

  private drawFood(frame: Frame, camera: Camera): void {
    const ctx = this.ctx;
    ctx.globalCompositeOperation = "lighter";
    const food = frame.food;
    const scale = camera.zoom < 0.4 ? 1.6 : 1;
    for (let f = 0; f < frame.foodCount; f++) {
      const at = f * FOOD_STRIDE;
      const meat = food[at + 2] === 1;
      const r = (meat ? 2.5 + Math.min(4, food[at + 3] / 30) : 2.5 + food[at + 3] / 30) * 2.4 * scale;
      ctx.globalAlpha = meat ? 0.45 : 0.85;
      ctx.drawImage(meat ? this.meatGlow : this.plantGlow, food[at] - r, food[at + 1] - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  private drawNodes(frame: Frame, timeMs: number): void {
    const ctx = this.ctx;
    const nodes = frame.nodes;
    for (let n = 0; n < nodes.length / NODE_STRIDE; n++) {
      const at = n * NODE_STRIDE;
      const x = nodes[at];
      const y = nodes[at + 1];
      const type = nodes[at + 2];
      const fill = nodes[at + 3];
      const size = 6 + 10 * fill;
      const pulse = type === 2 ? 1 + 0.25 * Math.sin(timeMs / 300 + n) : 1;
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.35 + 0.4 * fill;
      const glow = size * 3 * pulse;
      ctx.drawImage(this.resourceGlows[type], x - glow, y - glow, glow * 2, glow * 2);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = RESOURCE_COLORS[type];
      ctx.strokeStyle = "rgba(255,255,255,0.5)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      if (type === 0) {
        // Wood: a small tree (triangle).
        ctx.moveTo(x, y - size);
        ctx.lineTo(x + size * 0.8, y + size * 0.6);
        ctx.lineTo(x - size * 0.8, y + size * 0.6);
      } else if (type === 1) {
        // Stone: a hexagon.
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI / 3) * k;
          ctx.lineTo(x + Math.cos(a) * size * 0.8, y + Math.sin(a) * size * 0.8);
        }
      } else {
        // Crystal: a diamond.
        ctx.moveTo(x, y - size * 1.1);
        ctx.lineTo(x + size * 0.6, y);
        ctx.lineTo(x, y + size * 1.1);
        ctx.lineTo(x - size * 0.6, y);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  private drawRelations(frame: Frame, timeMs: number): void {
    const ctx = this.ctx;
    const k = frame.colonies.length;
    for (let a = 0; a < k; a++) {
      for (let b = a + 1; b < k; b++) {
        const A = frame.colonies[a];
        const B = frame.colonies[b];
        const status = frame.relationStatus[a * k + b];
        if (A.extinct || B.extinct || status === "neutral") {
          continue;
        }
        ctx.save();
        ctx.lineWidth = 4;
        if (status === "war") {
          ctx.strokeStyle = "rgba(248, 113, 113, 0.45)";
          ctx.setLineDash([18, 14]);
          ctx.lineDashOffset = -timeMs / 30;
        } else {
          ctx.strokeStyle = "rgba(74, 222, 128, 0.4)";
          ctx.setLineDash([]);
        }
        ctx.beginPath();
        ctx.moveTo(A.baseX, A.baseY);
        ctx.lineTo(B.baseX, B.baseY);
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private drawBases(frame: Frame, timeMs: number, camera: Camera): void {
    const ctx = this.ctx;
    for (const colony of frame.colonies) {
      const { baseX: x, baseY: y, radius, hue } = colony;
      const alive = !colony.extinct;
      const pulse = 1 + 0.06 * Math.sin(timeMs / 500 + colony.id);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = alive ? 0.35 : 0.08;
      const glow = radius * 1.8 * pulse;
      ctx.drawImage(this.hueGlows[Math.round((((hue % 360) + 360) % 360) / 10) % 36], x - glow, y - glow, glow * 2, glow * 2);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";

      // Base area.
      ctx.strokeStyle = `hsla(${hue}, 90%, 65%, ${alive ? 0.55 : 0.15})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Walls: thick ring pieces. More levels = thicker and fewer gaps.
      const wall = colony.levels[2];
      if (wall > 0) {
        const pieces = 12;
        const gap = 0.22 / wall;
        ctx.strokeStyle = `hsla(${hue}, 30%, 75%, 0.9)`;
        ctx.lineWidth = 2 + wall * 1.6;
        for (let p = 0; p < pieces; p++) {
          const start = (Math.PI * 2 * p) / pieces + gap;
          const end = (Math.PI * 2 * (p + 1)) / pieces - gap;
          ctx.beginPath();
          ctx.arc(x, y, radius + 4, start, end);
          ctx.stroke();
        }
      }

      // Food stores: small boxes around the nest, filled by how much food is stored.
      const store = colony.levels[1];
      const capacity = 80 + store * 220;
      for (let s = 0; s < store; s++) {
        const a = (Math.PI * 2 * s) / Math.max(store, 1) + Math.PI / 4;
        const bx = x + Math.cos(a) * radius * 0.55;
        const by = y + Math.sin(a) * radius * 0.55;
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        ctx.fillRect(bx - 7, by - 7, 14, 14);
        ctx.fillStyle = "rgba(134, 239, 172, 0.9)";
        const filled = Math.min(1, colony.food / capacity) * 12;
        ctx.fillRect(bx - 6, by + 6 - filled, 12, filled);
        ctx.strokeStyle = `hsla(${hue}, 80%, 70%, 0.9)`;
        ctx.lineWidth = 1;
        ctx.strokeRect(bx - 7, by - 7, 14, 14);
      }

      // Nest: a glowing core with one ring per level.
      if (alive) {
        ctx.fillStyle = `hsla(${hue}, 90%, 70%, 0.95)`;
        ctx.beginPath();
        ctx.arc(x, y, 7 + colony.levels[0] * 2.5 * pulse, 0, Math.PI * 2);
        ctx.fill();
        for (let l = 0; l < colony.levels[0]; l++) {
          ctx.strokeStyle = `hsla(${hue}, 90%, 75%, ${0.5 - l * 0.07})`;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(x, y, 12 + l * 6 + colony.levels[0] * 2, timeMs / (900 + l * 200), timeMs / (900 + l * 200) + Math.PI * 1.4);
          ctx.stroke();
        }
      }

      // Name label, kept the same size on screen.
      const font = 13 / camera.zoom;
      ctx.font = `600 ${font}px "Segoe UI", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillStyle = `hsla(${hue}, 90%, 80%, ${alive ? 0.95 : 0.35})`;
      ctx.fillText(alive ? `${colony.name} · ${colony.population}` : `${colony.name} (gone)`, x, y - radius - 14 / camera.zoom);
    }
  }

  private drawTrails(frame: Frame, camera: Camera): void {
    const ctx = this.ctx;
    const c = frame.creatures;
    const stamp = this.frameNumber;
    for (let i = 0; i < frame.count; i++) {
      const at = i * FRAME_STRIDE;
      const id = c[at + 7];
      let trail = this.trails.get(id);
      if (!trail) {
        trail = { xs: new Float32Array(TRAIL_POINTS), ys: new Float32Array(TRAIL_POINTS), head: 0, length: 0, seen: stamp };
        this.trails.set(id, trail);
      }
      const x = c[at];
      const y = c[at + 1];
      const prev = (trail.head + TRAIL_POINTS - 1) % TRAIL_POINTS;
      // Only add a point after the creature moved a bit, so trails show the path, not the frame rate.
      if (trail.length === 0 || Math.abs(trail.xs[prev] - x) + Math.abs(trail.ys[prev] - y) > 3) {
        trail.xs[trail.head] = x;
        trail.ys[trail.head] = y;
        trail.head = (trail.head + 1) % TRAIL_POINTS;
        trail.length = Math.min(TRAIL_POINTS, trail.length + 1);
      }
      trail.seen = stamp;
      if (trail.length < 2) {
        continue;
      }
      ctx.strokeStyle = `hsla(${c[at + 4]}, 90%, 60%, 0.22)`;
      ctx.lineWidth = Math.max(1 / camera.zoom, c[at + 3] * 0.7);
      ctx.beginPath();
      for (let p = 0; p < trail.length; p++) {
        const k = (trail.head - trail.length + p + TRAIL_POINTS) % TRAIL_POINTS;
        if (p === 0) {
          ctx.moveTo(trail.xs[k], trail.ys[k]);
        } else {
          ctx.lineTo(trail.xs[k], trail.ys[k]);
        }
      }
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    if (stamp % 120 === 0) {
      for (const [id, trail] of this.trails) {
        if (stamp - trail.seen > 5) {
          this.trails.delete(id);
        }
      }
    }
  }

  private drawCreatures(frame: Frame, camera: Camera, timeMs: number): void {
    const ctx = this.ctx;
    const c = frame.creatures;
    // Pass 1: soft glow behind every creature.
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < frame.count; i++) {
      const at = i * FRAME_STRIDE;
      const hue = ((c[at + 4] % 360) + 360) % 360;
      const r = c[at + 3] * (2.6 + c[at + 8]);
      ctx.drawImage(this.hueGlows[Math.round(hue / 10) % 36], c[at] - r, c[at + 1] - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";

    // Pass 2: bodies, eyes, cargo, and attack flashes.
    const detailed = camera.zoom > 0.35;
    for (let i = 0; i < frame.count; i++) {
      const at = i * FRAME_STRIDE;
      const x = c[at];
      const y = c[at + 1];
      const angle = c[at + 2];
      const size = c[at + 3];
      const hue = c[at + 4];
      const flags = c[at + 6];
      const energy = c[at + 8];
      ctx.fillStyle = `hsl(${hue}, 85%, ${35 + energy * 35}%)`;
      ctx.beginPath();
      // A body shaped like a drop: round at the back, pointed at the front.
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      ctx.moveTo(x + ca * size * 1.5, y + sa * size * 1.5);
      ctx.arc(x, y, size, angle + Math.PI * 0.35, angle - Math.PI * 0.35 + Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      if (!detailed) {
        continue;
      }
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath();
      ctx.arc(x + ca * size * 0.6, y + sa * size * 0.6, Math.max(1, size * 0.28), 0, Math.PI * 2);
      ctx.fill();
      if (flags & FLAG_CARRY) {
        const type = c[at + 9];
        ctx.fillStyle = RESOURCE_COLORS[type] ?? "#fff";
        ctx.fillRect(x - ca * size * 1.3 - 2.5, y - sa * size * 1.3 - 2.5, 5, 5);
      }
      if (flags & FLAG_ATTACK) {
        ctx.strokeStyle = `rgba(248, 113, 113, ${0.5 + 0.5 * Math.sin(timeMs / 40)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(x + ca * size * 1.6, y + sa * size * 1.6, size * 0.7, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (flags & FLAG_BABY) {
        ctx.strokeStyle = "rgba(253, 224, 71, 0.9)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(x, y, size * 2.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  private drawSelected(frame: Frame): void {
    const s = frame.selected;
    if (!s) {
      return;
    }
    const ctx = this.ctx;
    if (this.showVision) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.06)";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.arc(s.x, s.y, s.vision, s.angle - s.fov / 2, s.angle + s.fov / 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(255, 255, 255, 0.95)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 16, 0, Math.PI * 2);
    ctx.stroke();
  }
}
