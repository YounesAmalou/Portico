// The matcher of `src/domain/fuzzy.rs`: each term of the query must appear, in order but not
// necessarily together, in one of the fields; the alignment with the best score is highlighted.

type Aligned = { score: number; positions: number[] };

const bonus = (before: string | undefined, here: string) =>
  before === undefined
    ? 16
    : /[\s\-_./:@]/.test(before) || (/[a-z]/.test(before) && /[A-Z]/.test(here))
      ? 8
      : 0;

function align(term: string, field: string): Aligned | null {
  const text = [...field];
  // best[i]: the best alignment of the term so far that ends at character i.
  let best: (Aligned | null)[] = [];
  [...term.toLowerCase()].forEach((wanted, j) => {
    best = text.map((character, i) => {
      if (character.toLowerCase() !== wanted) return null;
      const here = 16 + bonus(text[i - 1], character);
      if (j === 0) return { score: here, positions: [i] };
      let from: Aligned | null = null;
      for (let k = 0; k < i; k++) {
        const before = best[k];
        if (!before) continue;
        const score = before.score + (k === i - 1 ? 4 : -3 - (i - k - 2));
        if (!from || score > from.score) from = { score, positions: before.positions };
      }
      return from && { score: from.score + here, positions: [...from.positions, i] };
    });
  });
  return best.reduce((a, b) => (b && (!a || b.score > a.score) ? b : a), null);
}

/** For each field the matched character positions, or null when a term matches no field. */
export function match(query: string, fields: string[]): number[][] | null {
  const positions = fields.map(() => new Set<number>());
  for (const term of query.split(/\s+/).filter(Boolean)) {
    let field = -1;
    let found: Aligned | null = null;
    fields.forEach((text, index) => {
      const aligned = align(term, text);
      if (aligned && (!found || aligned.score > found.score)) [field, found] = [index, aligned];
    });
    if (!found) return null;
    for (const at of (found as Aligned).positions) positions[field]!.add(at);
  }
  return positions.map((set) => [...set].sort((a, b) => a - b));
}
