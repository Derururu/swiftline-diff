// Exact line-diff with a compact Myers frontier and retained matching runs.
function lines(s) {
  const a = s.split('\n');
  for (let i = 0; i < a.length - 1; ++i) a[i] += '\n';
  if (a[a.length - 1] === '') a.pop();
  return a;
}

function matchedRuns(a, b, base, n, m) {
  if (!n || !m) return [];
  // IDs avoid repeated comparisons of long string contents in the search.
  let da = a, db = b, shift = base;
  if (n + m > 4096) {
    const ids = new Map();
    da = new Int32Array(n); db = new Int32Array(m); shift = 0;
    let id = 0;
    for (let i = 0; i < n; ++i) {
      const line = a[base + i];
      let v = ids.get(line);
      if (v === undefined) { v = ++id; ids.set(line, v); }
      da[i] = v;
    }
    for (let i = 0; i < m; ++i) db[i] = ids.get(b[base + i]) ?? 0;
  }
  const off = m + 1;
  const furthest = new Int32Array(n + m + 3).fill(-1);
  const head = new Uint32Array(furthest.length);
  let nodes = new Uint32Array(4096), used = 4;
  function save(o, p, len, prev) {
    const id = used;
    if (used === nodes.length) {
      const next = new Uint32Array(nodes.length * 2);
      next.set(nodes);
      nodes = next;
    }
    nodes[id] = o; nodes[id + 1] = p; nodes[id + 2] = len; nodes[id + 3] = prev;
    used += 4;
    return id;
  }
  // The caller stripped the common prefix, so the first snake is empty.
  furthest[off] = 0;
  for (let d = 1; d <= n + m; ++d) {
    // Diagonals outside this band would require consuming more insertions
    // or deletions than either input contains, even without any matches.
    const first = Math.max(-d, d - 2 * m);
    const last = Math.min(d, 2 * n - d);
    for (let k = first, j = off + first; k <= last; k += 2, j += 2) {
      const prevDel = furthest[j - 1], prevIns = furthest[j + 1];
      let x = prevDel >= 0 && prevDel < n ? prevDel + 1 : -1;
      const ins = prevIns >= 0 && prevIns - k <= m ? prevIns : -1;
      let path;
      if (x >= ins) {
        if (x < 0) { furthest[j] = -1; continue; }
        path = head[j - 1];
      } else {
        x = ins;
        path = head[j + 1];
      }
      let y = x - k;
      const start = x;
      while (x < n && y < m && da[shift + x] === db[shift + y]) { ++x; ++y; }
      if (x !== start) path = save(base + start, base + start - k, x - start, path);
      if (x === n && y === m) {
        const runs = [];
        for (; path; path = nodes[path + 3]) runs.push([nodes[path], nodes[path + 1], nodes[path + 2]]);
        runs.reverse();
        return runs;
      }
      furthest[j] = x;
      head[j] = path;
    }
    // Kill stale values just outside the active parity band.
    const left = off + first - 2, right = off + last + 2;
    if (left >= 0) furthest[left] = -1;
    if (right < furthest.length) furthest[right] = -1;
  }
  throw new Error('Could not reconstruct a complete edit path');
}

export function run(input) {
  if (input === null || typeof input !== 'object' || typeof input.old !== 'string' || typeof input.new !== 'string')
    throw new TypeError('Expected an object with old and new strings');
  const a = lines(input.old), b = lines(input.new);
  const n = a.length, m = b.length, small = Math.min(n, m);
  let pre = 0, tail = 0;
  while (pre < small && a[pre] === b[pre]) ++pre;
  while (tail < small - pre && a[n - 1 - tail] === b[m - 1 - tail]) ++tail;
  const matches = matchedRuns(a, b, pre, n - pre - tail, m - pre - tail);
  matches.push([n - tail, m - tail, tail]);
  let x = pre, y = pre, dels = 0, ins = 0;
  const changes = [];
  for (const [o, p, len] of matches) {
    const d = o - x, i = p - y;
    if (d || i) { changes.push([x, y, d, i]); dels += d; ins += i; }
    x = o + len; y = p + len;
  }
  const out = [''];
  let count = 0;
  const emit = (op, s) => { out.push(op + s); if (s.charCodeAt(s.length - 1) !== 10) out.push('\n%\n'); };
  for (let f = 0; f < changes.length;) {
    let e = f;
    while (e + 1 < changes.length && changes[e + 1][0] - (changes[e][0] + changes[e][2]) <= 6) ++e;
    const [o0, p0] = changes[f], [o1, p1, d1, i1] = changes[e];
    const offset = Math.min(3, o0), after = Math.min(3, n - o1 - d1);
    const os = o0 - offset, ns = p0 - offset, oe = o1 + d1 + after, ne = p1 + i1 + after;
    out.push(`@ ${os + 1} ${oe - os} ${ns + 1} ${ne - ns}\n`);
    let at = os;
    for (let j = f; j <= e; ++j) {
      const [o, p, d, i] = changes[j];
      while (at < o) emit('=', a[at++]);
      for (let z = 0; z < d; ++z) emit('-', a[o + z]);
      for (let z = 0; z < i; ++z) emit('+', b[p + z]);
      at = o + d;
    }
    while (at < oe) emit('=', a[at++]);
    f = e + 1; ++count;
  }
  out[0] = `makefun-diff/1 old=${n} new=${m} hunks=${count} deleted=${dels} inserted=${ins}\n`;
  return out.join('');
}
