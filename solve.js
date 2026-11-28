// The final unterminated line gets an LF prefix; no ordinary line key can contain LF.
function lines(s) {
  const a = s.split('\n');
  const end = a.length - 1;
  if (!a[end]) a.pop();
  else a[end] = '\n' + a[end];
  return a;
}

// Compute a witnessed upper bound: ordered unique-line anchors, then
// exact small gaps. Any path spanning these anchors is a valid edit script.
function editUpper(a, b, ids) {
  const n = a.length, m = b.length;
  const loc = new Int32Array(ids + 1).fill(-1);
  for (let j = 0; j < m; ++j) {
    const id = b[j];
    if (id) loc[id] = loc[id] === -1 ? j : -2;
  }
  const prev = new Int32Array(n), bestA = new Int32Array(n), bestB = new Int32Array(n);
  let length = 0;
  for (let i = 0; i < n; ++i) {
    const j = loc[a[i]];
    if (j < 0) continue;
    let l = 0, r = length;
    while (l < r) {
      const q = (l + r) >>> 1;
      if (bestB[q] < j) l = q + 1;
      else r = q;
    }
    prev[i] = l === 0 ? -1 : bestA[l - 1];
    bestA[l] = i; bestB[l] = j;
    if (l === length) ++length;
  }
  if (length === 0) return n + m;
  const row = new Uint8Array(65);
  function gap(x0, x1, y0, y1) {
    while (x0 < x1 && y0 < y1 && a[x0] === b[y0]) { ++x0; ++y0; }
    while (x0 < x1 && y0 < y1 && a[x1 - 1] === b[y1 - 1]) { --x1; --y1; }
    const xn = x1 - x0, yn = y1 - y0;
    if (!xn || !yn || xn > 64 || yn > 64) return xn + yn;
    row.fill(0, 0, yn + 1);
    for (let x = x0; x < x1; ++x) {
      const id = a[x];
      let diagonal = 0;
      for (let j = 1; j <= yn; ++j) {
        const old = row[j];
        row[j] = id === b[y0 + j - 1] ? diagonal + 1 : Math.max(old, row[j - 1]);
        diagonal = old;
      }
    }
    return xn + yn - 2 * row[yn];
  }
  let cost = 0, x = n, y = m;
  for(let i = bestA[length - 1]; i >= 0; i = prev[i]){
    const j = loc[a[i]];
    cost += gap(i + 1, x, j + 1, y);
    x = i; y = j;
  }
  return cost + gap(0, x, 0, y);
}

function matchedRuns(a, b, base, n, m) {
  if (!n || !m) return [];
  // IDs avoid repeated comparisons of long string contents in the search.
  const da = new Int32Array(n + 1), db = new Int32Array(m + 1);
  let upper = n + m;
  {
    const ids = new Map();
    let id = 0;
    for (let i = 0; i < n; ++i) {
      const line = a[base + i];
      let v = ids.get(line);
      if (v === undefined) { v = ++id; ids.set(line, v); }
      da[i] = v;
    }
    let shared = false;
    for (let i = 0; i < m; ++i) {
      db[i] = ids.get(b[base + i]) ?? 0;
      if (db[i]) shared = true;
    }
    if (!shared) return [];
    if (n + m > 4096) upper = editUpper(da.subarray(0, n), db.subarray(0, m), id);
  }
  // Distinct terminators make reaching either end an ordinary mismatch.
  da[n] = -1;
  db[m] = -2;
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
  const target = n - m;
  for (let d = 1; d <= upper; ++d) {
    // Diagonals outside this band would require consuming more insertions
    // or deletions than either input contains, even without any matches.
    const first = Math.max(-d, d - 2 * m, target - upper + d);
    const last = Math.min(d, 2 * n - d, target + upper - d);
    let older = furthest[off + first - 1];
    for (let k = first, j = off + first; k <= last; k += 2, j += 2) {
      const prevDel = older, prevIns = furthest[j + 1];
      older = prevIns;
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
      while (da[x] === db[y]) { ++x; ++y; }
      if (x !== start) path = save(base + start, base + start - k, x - start, path);
      if (x === n && k === target) {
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
  const emit = (op, s) => { out.push(s.charCodeAt(0) === 10 ? op + s.slice(1) + '\n%\n' : op + s + '\n'); };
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
