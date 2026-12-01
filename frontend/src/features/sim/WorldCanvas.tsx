/*
This file shows the world canvas: it draws the newest frame, and lets the player drag, zoom, and click creatures.
Edit this file when mouse or touch controls on the map change.
Do not copy this file. Drawing details live in src/render/renderer.ts.
*/

import { useEffect, useRef } from "react";
import { fitCamera, panBy, screenToWorld, zoomAt, type Camera } from "../../render/camera";
import { Renderer } from "../../render/renderer";
import { WORLD_H, WORLD_W } from "../../sim/world";
import type { Simulation } from "./useSimulation";

type Props = {
  sim: Simulation;
  showTrails: boolean;
  fitSignal: number;
};

export function WorldCanvas({ sim, showTrails, fitSignal }: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraRef = useRef<Camera | null>(null);
  const rendererRef = useRef<Renderer | null>(null);
  const lastDrawnRef = useRef<unknown>(null);
  const { frameRef, ackFrame, send } = sim;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    let renderer: Renderer;
    try {
      renderer = new Renderer(canvas);
    } catch {
      return;
    }
    rendererRef.current = renderer;
    // Keep the animation id in an object, so the cleanup below always sees the newest one.
    const animation = { id: 0 };
    const draw = (time: number) => {
      const frame = frameRef.current;
      if (frame) {
        if (!cameraRef.current) {
          cameraRef.current = fitCamera(WORLD_W, WORLD_H, canvas.clientWidth || 800, canvas.clientHeight || 500);
        }
        renderer.draw(frame, cameraRef.current, time);
        // Tell the worker we drew this frame, so it may send the next one.
        if (frame !== lastDrawnRef.current) {
          lastDrawnRef.current = frame;
          ackFrame();
        }
      }
      animation.id = requestAnimationFrame(draw);
    };
    animation.id = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animation.id);
  }, [frameRef, ackFrame]);

  useEffect(() => {
    if (rendererRef.current) {
      rendererRef.current.showTrails = showTrails;
    }
  }, [showTrails]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (canvas && fitSignal > 0) {
      cameraRef.current = fitCamera(WORLD_W, WORLD_H, canvas.clientWidth, canvas.clientHeight);
    }
  }, [fitSignal]);

  // Mouse and touch: drag to move, wheel to zoom, click (without dragging) to pick a creature.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const drag = { active: false, moved: 0, lastX: 0, lastY: 0 };
    const onDown = (event: PointerEvent) => {
      drag.active = true;
      drag.moved = 0;
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
      canvas.setPointerCapture(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      if (!drag.active || !cameraRef.current) {
        return;
      }
      const dx = event.clientX - drag.lastX;
      const dy = event.clientY - drag.lastY;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      drag.lastX = event.clientX;
      drag.lastY = event.clientY;
      cameraRef.current = panBy(cameraRef.current, dx, dy);
    };
    const onUp = (event: PointerEvent) => {
      if (!drag.active) {
        return;
      }
      drag.active = false;
      if (drag.moved < 5 && cameraRef.current) {
        const rect = canvas.getBoundingClientRect();
        const point = screenToWorld(cameraRef.current, event.clientX - rect.left, event.clientY - rect.top, rect.width, rect.height);
        send({ type: "pick", x: point.x, y: point.y, radius: 25 / cameraRef.current.zoom + 6 });
      }
    };
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      if (!cameraRef.current) {
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const factor = Math.exp(-event.deltaY * 0.0015);
      cameraRef.current = zoomAt(cameraRef.current, event.clientX - rect.left, event.clientY - rect.top, factor, rect.width, rect.height);
    };
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("wheel", onWheel);
    };
  }, [send]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Simulation world"
      className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
      data-testid="world-canvas"
    />
  );
}
