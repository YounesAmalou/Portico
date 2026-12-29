// A character grid and the few ratatui widgets Portico draws with.

/** Style letters: b bold, u underline, d dim, r reversed, and the colours g, e (red), y, c. */
export type Cell = [character: string, style: string];
export type Line = Cell[];

export const text = (value: string, style = ''): Line => [...value].map((c) => [c, style]);
export const line = (...parts: (string | Line)[]): Line =>
  parts.flatMap((part) => (typeof part === 'string' ? text(part) : part));

/** `value` with the characters at `positions` underlined, as the filters mark their matches. */
export const highlight = (value: string, positions: number[] = []): Line =>
  [...value].map((c, i) => [c, positions.includes(i) ? 'bu' : '']);

/** Wraps at words like ratatui's `Wrap`; `trim` drops the spaces a wrapped line starts with. */
export function wrap(source: Line, width: number, trim = false): Line[] {
  const out: Line[] = [];
  let row: Line = [];
  let spaces: Line = [];
  let word: Line = [];
  const flush = () => {
    if (!word.length) return;
    if (row.length + spaces.length + word.length > width && (row.length || spaces.length)) {
      const rest = trim ? [] : spaces.slice(Math.max(1, width - row.length));
      out.push(row.concat(spaces.slice(0, width - row.length)));
      row = rest;
      spaces = [];
    }
    row = row.concat(spaces, word);
    spaces = [];
    word = [];
    while (row.length > width) {
      out.push(row.slice(0, width));
      row = row.slice(width);
    }
  };
  for (const cell of source) {
    if (cell[0] === ' ') {
      flush();
      spaces.push(cell);
    } else word.push(cell);
  }
  flush();
  out.push(row);
  return out;
}

export class Grid {
  readonly rows: Line[];
  readonly width: number;
  readonly height: number;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.rows = Array.from({ length: height }, () => text(' '.repeat(width)));
  }

  put(x: number, y: number, cells: Line, room = this.width - x) {
    cells.slice(0, room).forEach((cell, i) => {
      if (y < this.height && x + i < this.width) this.rows[y]![x + i] = cell;
    });
  }

  /** A bordered pane with its title, and `lines` inside it, cut to fit. */
  pane(x: number, y: number, w: number, h: number, title: Line, lines: Line[], bottom?: string) {
    const rule = '─'.repeat(w - 2);
    this.put(x, y, text(`┌${rule}┐`));
    this.put(x + 1, y, title, w - 2);
    for (let row = 1; row < h - 1; row++) {
      this.put(x, y + row, text(`│${' '.repeat(w - 2)}│`));
      this.put(x + 1, y + row, lines[row - 1] ?? [], w - 2);
    }
    this.put(x, y + h - 1, text(`└${rule}┘`));
    if (bottom) this.put(x + 1, y + h - 1, text(bottom, 'd'), w - 2);
  }
}

const escape = (value: string) =>
  value.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);

/** A row as HTML: runs of one style in a `<span>` whose classes are the style's letters. */
export function html(row: Line): string {
  let out = '';
  for (let i = 0; i < row.length; ) {
    const style = row[i]![1];
    let run = '';
    while (i < row.length && row[i]![1] === style) run += row[i++]![0];
    out += style ? `<span class="${[...style].join(' ')}">${escape(run)}</span>` : escape(run);
  }
  return out;
}
