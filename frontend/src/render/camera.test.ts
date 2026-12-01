/*
This file tests the camera math for panning and zooming.
Edit this file when camera.ts changes.
Copy a test pattern here when you add another camera helper.
*/

import { describe, expect, it } from "vitest";
import { MAX_ZOOM, MIN_ZOOM, fitCamera, panBy, screenToWorld, worldToScreen, zoomAt } from "./camera";

describe("camera", () => {
  it("fits the whole world on screen", () => {
    const camera = fitCamera(3200, 2000, 800, 500);
    expect(camera.x).toBe(1600);
    const corner = worldToScreen(camera, 0, 0, 800, 500);
    expect(corner.x).toBeGreaterThanOrEqual(0);
    expect(corner.y).toBeGreaterThanOrEqual(0);
  });

  it("screen and world coordinates are opposite operations", () => {
    const camera = { x: 300, y: 200, zoom: 1.7 };
    const point = screenToWorld(camera, 123, 45, 800, 600);
    const back = worldToScreen(camera, point.x, point.y, 800, 600);
    expect(back.x).toBeCloseTo(123);
    expect(back.y).toBeCloseTo(45);
  });

  it("zooming keeps the point under the mouse still", () => {
    const camera = { x: 500, y: 500, zoom: 1 };
    const before = screenToWorld(camera, 100, 100, 800, 600);
    const zoomed = zoomAt(camera, 100, 100, 2, 800, 600);
    const after = screenToWorld(zoomed, 100, 100, 800, 600);
    expect(zoomed.zoom).toBe(2);
    expect(after.x).toBeCloseTo(before.x);
    expect(after.y).toBeCloseTo(before.y);
  });

  it("limits zoom", () => {
    expect(zoomAt({ x: 0, y: 0, zoom: 1 }, 0, 0, 1000, 10, 10).zoom).toBe(MAX_ZOOM);
    expect(zoomAt({ x: 0, y: 0, zoom: 1 }, 0, 0, 0.0001, 10, 10).zoom).toBe(MIN_ZOOM);
  });

  it("dragging moves the camera the other way", () => {
    expect(panBy({ x: 100, y: 100, zoom: 2 }, 20, -10)).toEqual({ x: 90, y: 105, zoom: 2 });
  });
});
