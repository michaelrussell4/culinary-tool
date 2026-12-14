export interface InlineSegment {
  type: 'equal' | 'add' | 'del';
  text: string;
}

export interface DiffRow {
  type: 'equal' | 'add' | 'del' | 'modify';
  leftLine: number | null;
  rightLine: number | null;
  leftText: string;
  rightText: string;
  leftSegments?: InlineSegment[];
  rightSegments?: InlineSegment[];
}

export interface DiffResult {
  rows: DiffRow[];
  addedCount: number;
  removedCount: number;
  unchangedCount: number;
}

export interface DiffOptions {
  ignoreWhitespace?: boolean;
  ignoreCase?: boolean;
}

function lcsOps<T>(
  a: T[],
  b: T[],
  equals: (x: T, y: T) => boolean
): Array<{ op: 'equal' | 'del' | 'add'; aIdx?: number; bIdx?: number }> {
  const m = a.length;
  const n = b.length;
  // Standard DP matrix for reasonably sized text/line arrays
  const dp: Uint32Array[] = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));

  for (let i = m - 1; i >= 0; i--) {
    const row = dp[i];
    const nextRow = dp[i + 1];
    for (let j = n - 1; j >= 0; j--) {
      if (equals(a[i], b[j])) {
        row[j] = 1 + nextRow[j + 1];
      } else {
        row[j] = nextRow[j] >= row[j + 1] ? nextRow[j] : row[j + 1];
      }
    }
  }

  const ops: Array<{ op: 'equal' | 'del' | 'add'; aIdx?: number; bIdx?: number }> = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (equals(a[i], b[j])) {
      ops.push({ op: 'equal', aIdx: i, bIdx: j });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ op: 'del', aIdx: i });
      i++;
    } else {
      ops.push({ op: 'add', bIdx: j });
      j++;
    }
  }
  while (i < m) {
    ops.push({ op: 'del', aIdx: i++ });
  }
  while (j < n) {
    ops.push({ op: 'add', bIdx: j++ });
  }
  return ops;
}

function tokenizeWords(line: string): string[] {
  return line.match(/\S+|\s+/g) ?? [];
}

function computeInlineSegments(
  leftLine: string,
  rightLine: string
): { leftSegments: InlineSegment[]; rightSegments: InlineSegment[] } {
  const aTokens = tokenizeWords(leftLine);
  const bTokens = tokenizeWords(rightLine);

  // Guard against extremely long lines
  if (aTokens.length * bTokens.length > 250_000) {
    return {
      leftSegments: [{ type: 'del', text: leftLine }],
      rightSegments: [{ type: 'add', text: rightLine }]
    };
  }

  const ops = lcsOps(aTokens, bTokens, (x, y) => x === y);
  const leftSegments: InlineSegment[] = [];
  const rightSegments: InlineSegment[] = [];

  const pushSeg = (arr: InlineSegment[], type: InlineSegment['type'], text: string) => {
    const prev = arr[arr.length - 1];
    if (prev && prev.type === type) {
      prev.text += text;
    } else {
      arr.push({ type, text });
    }
  };

  for (const op of ops) {
    if (op.op === 'equal') {
      const t = aTokens[op.aIdx!];
      pushSeg(leftSegments, 'equal', t);
      pushSeg(rightSegments, 'equal', t);
    } else if (op.op === 'del') {
      pushSeg(leftSegments, 'del', aTokens[op.aIdx!]);
    } else {
      pushSeg(rightSegments, 'add', bTokens[op.bIdx!]);
    }
  }

  return { leftSegments, rightSegments };
}

export function computeSideBySideDiff(
  leftInput: string,
  rightInput: string,
  options: DiffOptions = {}
): DiffResult {
  const leftLines = leftInput.replace(/\r\n/g, '\n').split('\n');
  const rightLines = rightInput.replace(/\r\n/g, '\n').split('\n');

  const normalize = (s: string) => {
    let out = s;
    if (options.ignoreWhitespace) out = out.replace(/\s+/g, ' ').trim();
    if (options.ignoreCase) out = out.toLowerCase();
    return out;
  };

  const ops = lcsOps(leftLines, rightLines, (x, y) => normalize(x) === normalize(y));
  const rows: DiffRow[] = [];
  let addedCount = 0;
  let removedCount = 0;
  let unchangedCount = 0;

  let idx = 0;
  while (idx < ops.length) {
    const current = ops[idx];
    if (current.op === 'equal') {
      rows.push({
        type: 'equal',
        leftLine: current.aIdx! + 1,
        rightLine: current.bIdx! + 1,
        leftText: leftLines[current.aIdx!],
        rightText: rightLines[current.bIdx!]
      });
      unchangedCount++;
      idx++;
      continue;
    }

    // Group contiguous del followed by add into paired modified rows
    const dels: number[] = [];
    while (idx < ops.length && ops[idx].op === 'del') {
      dels.push(ops[idx].aIdx!);
      idx++;
    }
    const adds: number[] = [];
    while (idx < ops.length && ops[idx].op === 'add') {
      adds.push(ops[idx].bIdx!);
      idx++;
    }

    const pairCount = Math.min(dels.length, adds.length);
    for (let k = 0; k < pairCount; k++) {
      const lText = leftLines[dels[k]];
      const rText = rightLines[adds[k]];
      const { leftSegments, rightSegments } = computeInlineSegments(lText, rText);
      rows.push({
        type: 'modify',
        leftLine: dels[k] + 1,
        rightLine: adds[k] + 1,
        leftText: lText,
        rightText: rText,
        leftSegments,
        rightSegments
      });
      removedCount++;
      addedCount++;
    }
    for (let k = pairCount; k < dels.length; k++) {
      rows.push({
        type: 'del',
        leftLine: dels[k] + 1,
        rightLine: null,
        leftText: leftLines[dels[k]],
        rightText: ''
      });
      removedCount++;
    }
    for (let k = pairCount; k < adds.length; k++) {
      rows.push({
        type: 'add',
        leftLine: null,
        rightLine: adds[k] + 1,
        leftText: '',
        rightText: rightLines[adds[k]]
      });
      addedCount++;
    }
  }

  return { rows, addedCount, removedCount, unchangedCount };
}
