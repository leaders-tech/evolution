/*
This file keeps the camera math: where the player looks on the map and how close (zoom).
Edit this file when panning or zooming should feel different.
Do not copy this file. Add another small math helper here when the view needs one.
*/

export type Camera = { x: number; y: number; zoom: number };

export const MIN_ZOOM = 0.15;
export const MAX_ZOOM = 6;

/** A camera that shows the whole world inside a screen of size width x height. */
export function fitCamera(worldW: number, worldH: number, width: number, height: number): Camera {
  const zoom = Math.min(width / worldW, height / worldH) * 0.95;
  return { x: worldW / 2, y: worldH / 2, zoom: clampZoom(zoom) };
}

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

export function screenToWorld(camera: Camera, sx: number, sy: number, width: number, height: number): { x: number; y: number } {
  return { x: camera.x + (sx - width / 2) / camera.zoom, y: camera.y + (sy - height / 2) / camera.zoom };
}

export function worldToScreen(camera: Camera, wx: number, wy: number, width: number, height: number): { x: number; y: number } {
  return { x: (wx - camera.x) * camera.zoom + width / 2, y: (wy - camera.y) * camera.zoom + height / 2 };
}

/** Zooms by `factor` and keeps the world point under the mouse (sx, sy) in the same place. */
export function zoomAt(camera: Camera, sx: number, sy: number, factor: number, width: number, height: number): Camera {
  const before = screenToWorld(camera, sx, sy, width, height);
  const zoom = clampZoom(camera.zoom * factor);
  return { zoom, x: before.x - (sx - width / 2) / zoom, y: before.y - (sy - height / 2) / zoom };
}

/** Moves the camera by a mouse drag of (dx, dy) screen pixels. */
export function panBy(camera: Camera, dx: number, dy: number): Camera {
  return { ...camera, x: camera.x - dx / camera.zoom, y: camera.y - dy / camera.zoom };
}
