/**
 * Flood fill on a board stored as one integer per row, a bit for each column.
 * Training spends most of its time here, and whole rows at once are far faster than cells.
 */

/** The widest board whose rows fit in one integer while spreading. */
export const MAX_COLUMNS = 30;

/** Spreads the bits of a row sideways through its open cells. */
function spread(row: number, open: number): number {
  let filled = row | (open & ((open + row) ^ open));
  let through = open;
  for (let shift = 1; shift <= 16; shift *= 2) {
    filled |= through & (filled >>> shift);
    through &= through >>> shift;
  }
  return filled;
}

/** Every open cell that can be reached from the open cell (x, y). */
export function flood(open: Int32Array, x: number, y: number): Int32Array {
  const rows = open.length;
  const reach = new Int32Array(rows);
  reach[y] = spread(1 << x, open[y] ?? 0);
  let changed = true;
  const grow = (row: number): void => {
    const free = open[row] ?? 0;
    const from = ((reach[row] ?? 0) | (reach[row - 1] ?? 0) | (reach[row + 1] ?? 0)) & free;
    if (from === reach[row]) return;
    reach[row] = spread(from, free);
    changed = true;
  };
  while (changed) {
    changed = false;
    // Down and then up, so that the fill travels both ways in one round.
    for (let row = 0; row < rows; row++) grow(row);
    for (let row = rows - 1; row >= 0; row--) grow(row);
  }
  return reach;
}

export function has(rows: Int32Array, x: number, y: number): boolean {
  return (((rows[y] ?? 0) >>> x) & 1) === 1;
}

export function count(rows: Int32Array): number {
  let total = 0;
  for (let value of rows) {
    value -= (value >>> 1) & 0x55555555;
    value = (value & 0x33333333) + ((value >>> 2) & 0x33333333);
    total += Math.imul((value + (value >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
  }
  return total;
}
