/*
This file is a spatial grid: it splits the map into squares so a creature only checks things near it.
Each square can also be split into "layers" (for example one layer per colony), so a search can skip a whole layer.
Edit this file only if search speed needs to change. The world rebuilds the grid every tick.
Do not copy this file. Create another `SpatialGrid` object when you need a grid for something new.
*/

export class SpatialGrid {
  readonly cellSize: number;
  readonly cols: number;
  readonly rows: number;
  readonly layers: number;
  /** For bucket b = cell * layers + layer, cellStart[b] .. cellStart[b + 1] is its range inside `items`. */
  readonly cellStart: Int32Array;
  items: Int32Array;
  private cellOf: Int32Array;
  private fill: Int32Array;

  constructor(width: number, height: number, cellSize: number, capacity: number, layers = 1) {
    this.cellSize = cellSize;
    this.cols = Math.ceil(width / cellSize);
    this.rows = Math.ceil(height / cellSize);
    this.layers = layers;
    this.cellStart = new Int32Array(this.cols * this.rows * layers + 1);
    this.fill = new Int32Array(this.cols * this.rows * layers);
    this.items = new Int32Array(capacity);
    this.cellOf = new Int32Array(capacity);
  }

  cellIndex(x: number, y: number): number {
    let cx = Math.floor(x / this.cellSize);
    let cy = Math.floor(y / this.cellSize);
    cx = cx < 0 ? 0 : cx >= this.cols ? this.cols - 1 : cx;
    cy = cy < 0 ? 0 : cy >= this.rows ? this.rows - 1 : cy;
    return cy * this.cols + cx;
  }

  /** Puts `count` points into cells (counting sort, no new memory each tick). `layerOf[i]` picks the layer. */
  rebuild(xs: Float32Array, ys: Float32Array, count: number, layerOf?: Int32Array): void {
    if (count > this.items.length) {
      this.items = new Int32Array(count * 2);
      this.cellOf = new Int32Array(count * 2);
    }
    const cells = this.cols * this.rows * this.layers;
    this.cellStart.fill(0);
    for (let i = 0; i < count; i++) {
      const c = this.cellIndex(xs[i], ys[i]) * this.layers + (layerOf ? layerOf[i] : 0);
      this.cellOf[i] = c;
      this.cellStart[c + 1]++;
    }
    for (let c = 0; c < cells; c++) {
      this.cellStart[c + 1] += this.cellStart[c];
    }
    this.fill.set(this.cellStart.subarray(0, cells));
    for (let i = 0; i < count; i++) {
      this.items[this.fill[this.cellOf[i]]++] = i;
    }
  }

  /** Calls `visit(index)` for every point in cells touching the square around (x, y). */
  query(x: number, y: number, radius: number, visit: (index: number) => void): void {
    const minX = Math.max(0, Math.floor((x - radius) / this.cellSize));
    const maxX = Math.min(this.cols - 1, Math.floor((x + radius) / this.cellSize));
    const minY = Math.max(0, Math.floor((y - radius) / this.cellSize));
    const maxY = Math.min(this.rows - 1, Math.floor((y + radius) / this.cellSize));
    for (let cy = minY; cy <= maxY; cy++) {
      for (let cx = minX; cx <= maxX; cx++) {
        const c = (cy * this.cols + cx) * this.layers;
        for (let k = this.cellStart[c]; k < this.cellStart[c + this.layers]; k++) {
          visit(this.items[k]);
        }
      }
    }
  }
}
