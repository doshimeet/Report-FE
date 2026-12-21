// Pure TypeScript: no React, no strings (R-28).

/** The words that differ between two versions of a text, as groups in their order: "Compair" became "Compare". */
export function changedWords(before: string, after: string): { from: string; to: string }[] {
  const a = before.split(/\s+/).filter(Boolean);
  const b = after.split(/\s+/).filter(Boolean);
  // The longest run of words the two share, by the usual table.
  const table = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1)
    for (let j = b.length - 1; j >= 0; j -= 1)
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
  const changes: { from: string; to: string }[] = [];
  let [i, j] = [0, 0];
  let from: string[] = [];
  let to: string[] = [];
  const close = () => {
    if (from.length > 0 || to.length > 0) changes.push({ from: from.join(" "), to: to.join(" ") });
    from = [];
    to = [];
  };
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      close();
      i += 1;
      j += 1;
    } else if (j >= b.length || (i < a.length && table[i + 1][j] >= table[i][j + 1])) from.push(a[i++]);
    else to.push(b[j++]);
  }
  close();
  return changes;
}
