import type { Shown } from './scramble';

/** One box per character, as wide as the letter it belongs to, so nothing around it moves. */
export function ScrambleCells({ cells, widths }: { cells: readonly Shown[]; widths: readonly number[] }) {
  return cells.map(({ column, char, state }) => (
    <span key={column} data-state={state} style={{ width: widths[column] }} className="scramble-cell">
      {char}
    </span>
  ));
}
