// Word-level LCS diff. Returns an array of ops suitable for inline rendering.
// Not for display-critical cases — intentionally simple, O(n * m) time and space.

export type DiffOp = { op: "="; s: string } | { op: "+"; s: string } | { op: "-"; s: string };

function tokenize(s: string): string[] {
  // Split while keeping whitespace runs so the diff output can be re-joined exactly.
  const out: string[] = [];
  const re = /(\s+|[^\s]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s)) !== null) out.push(m[0]);
  return out;
}

const cell = (dp: number[][], i: number, j: number): number => dp[i]?.[j] ?? 0;
const setCell = (dp: number[][], i: number, j: number, v: number): void => {
  const row = dp[i];
  if (row) row[j] = v;
};

export function wordDiff(before: string, after: string): DiffOp[] {
  const a = tokenize(before);
  const b = tokenize(after);
  const n = a.length;
  const m = b.length;
  // LCS length matrix
  const dp: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = 1; i <= n; i += 1) {
    const ai = a[i - 1];
    for (let j = 1; j <= m; j += 1) {
      if (ai === b[j - 1]) {
        setCell(dp, i, j, cell(dp, i - 1, j - 1) + 1);
      } else {
        setCell(dp, i, j, Math.max(cell(dp, i - 1, j), cell(dp, i, j - 1)));
      }
    }
  }
  const ops: DiffOp[] = [];
  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    if (a[i - 1] === b[j - 1]) {
      ops.push({ op: "=", s: a[i - 1] ?? "" });
      i -= 1;
      j -= 1;
    } else if (cell(dp, i - 1, j) >= cell(dp, i, j - 1)) {
      ops.push({ op: "-", s: a[i - 1] ?? "" });
      i -= 1;
    } else {
      ops.push({ op: "+", s: b[j - 1] ?? "" });
      j -= 1;
    }
  }
  while (i > 0) {
    ops.push({ op: "-", s: a[i - 1] ?? "" });
    i -= 1;
  }
  while (j > 0) {
    ops.push({ op: "+", s: b[j - 1] ?? "" });
    j -= 1;
  }
  ops.reverse();
  // Collapse runs so the renderer isn't flooded with single-token spans.
  const out: DiffOp[] = [];
  for (const o of ops) {
    const last = out[out.length - 1];
    if (last && last.op === o.op) {
      last.s += o.s;
    } else {
      out.push({ ...o });
    }
  }
  return out;
}
