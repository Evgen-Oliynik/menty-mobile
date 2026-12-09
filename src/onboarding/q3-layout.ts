export const PARENT_SIZE = 104;
export const CHILD_SIZE = 68;
export const GAP = 8;

export type BubbleInput = { id: string; size: number };
export type Placed = { id: string; size: number; x: number; y: number };

/**
 * Flows bubbles left to right, wrapping at `width`, each row centred and
 * centred vertically on the row's tallest bubble. A pure function of its
 * input, so the same bubbles always land in the same place, and no two
 * overlap because rows never share a band and a row never shares an x.
 */
export function layoutBubbles(
  bubbles: BubbleInput[],
  width: number,
): { placed: Placed[]; height: number } {
  const rows: BubbleInput[][] = [];
  let rowWidth = 0;
  for (const bubble of bubbles) {
    const needed = (rows.length ? GAP : 0) + bubble.size;
    const current = rows[rows.length - 1];
    if (current && rowWidth + needed <= width) {
      current.push(bubble);
      rowWidth += needed;
    } else {
      rows.push([bubble]);
      rowWidth = bubble.size;
    }
  }

  const placed: Placed[] = [];
  let y = 0;
  for (const row of rows) {
    const rowHeight = Math.max(...row.map((b) => b.size));
    const used =
      row.reduce((sum, b) => sum + b.size, 0) + GAP * (row.length - 1);
    let x = (width - used) / 2;
    for (const bubble of row) {
      placed.push({
        ...bubble,
        x,
        y: y + (rowHeight - bubble.size) / 2,
      });
      x += bubble.size + GAP;
    }
    y += rowHeight + GAP;
  }
  return { placed, height: Math.max(0, y - GAP) };
}
