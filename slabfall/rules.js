// The falling rules, same as in the game: slabs fall whole, a full row shatters,
// whatever loses its support comes down, and that can fill the next row.
(function (root) {
  function relabel(id, W) {
    var N = id.length, lab = new Uint8Array(N), k = 0;
    for (var i = 0; i < N; i++) if (id[i] && !lab[i]) {
      lab[i] = ++k;
      var st = [i], v = id[i];
      while (st.length) {
        var x = st.pop(), q = x % W;
        [x - W, x + W, q ? x - 1 : -1, q < W - 1 ? x + 1 : -1].forEach(function (y) {
          if (y >= 0 && y < N && id[y] === v && !lab[y]) { lab[y] = k; st.push(y); }
        });
      }
    }
    return lab;
  }
  // each slab as one drawable: cells relative to its own corner, colour, and how far it is about to fall
  function slabs(id, co, W) {
    var map = {}, out = [];
    for (var i = 0; i < id.length; i++) if (id[i]) {
      var p = map[id[i]];
      if (!p) { p = map[id[i]] = { cells: [], color: co[i], r: 99, q: 99, fall: 0, id: id[i] }; out.push(p); }
      var r = (i / W) | 0, q = i % W;
      p.cells.push([r, q]); p.r = Math.min(p.r, r); p.q = Math.min(p.q, q);
    }
    out.forEach(function (p) {
      p.cells = p.cells.map(function (c) { return [c[0] - p.r, c[1] - p.q]; });
      p.key = p.color + ':' + p.cells.map(function (c) { return c.join(''); }).join('.');
    });
    return out;
  }
  function settle(id, co, W) {
    var N = id.length, fall = {};
    for (;;) {
      var sup = new Uint8Array(256), more = true, moved = {}, any = false, i;
      for (i = N - W; i < N; i++) if (id[i]) sup[id[i]] = 1;
      while (more) {
        more = false;
        for (i = 0; i < N - W; i++) { var a = id[i], b = id[i + W]; if (a && b && a !== b && !sup[a] && sup[b]) { sup[a] = 1; more = true; } }
      }
      for (i = N - 1; i >= 0; i--) if (id[i] && !sup[id[i]]) {
        id[i + W] = id[i]; co[i + W] = co[i]; moved[id[i]] = 1; id[i] = co[i] = 0; any = true;
      }
      if (!any) return fall;
      for (var k in moved) fall[k] = (fall[k] || 0) + 1;
    }
  }
  function parse(def) {
    var W = def.w, N = W * def.rows.length, id = new Uint8Array(N), co = new Uint8Array(N);
    def.rows.forEach(function (s, r) {
      for (var q = 0; q < W; q++) if (s[q] !== '.') { id[r * W + q] = s.charCodeAt(q) - 64; co[r * W + q] = +def.colors[s.charCodeAt(q) - 65]; }
    });
    return { id: id, co: co, W: W, R: def.rows.length };
  }
  // start board, the dropped slab, then every link of the chain
  function run(def) {
    var s = parse(def), W = s.W, R = s.R, id = s.id, co = s.co, steps = [], r = 0, i;
    var start = slabs(id, co, W);
    while (r + def.drop < R && !id[(r + def.drop) * W + W - 1]) r++;
    var cells = []; for (i = 0; i < def.drop; i++) cells.push([i, 0]);
    var drop = { cells: cells, color: def.dropColor, r: r, q: W - 1, key: def.dropColor + ':' + cells.map(function (c) { return c.join(''); }).join('.') };
    cells.forEach(function (c) { id[(r + c[0]) * W + W - 1] = 250; co[(r + c[0]) * W + W - 1] = def.dropColor; });
    for (;;) {
      var rows = [];
      for (var y = 0; y < R; y++) { var f = true; for (var q = 0; q < W && f; q++) if (!id[y * W + q]) f = false; if (f) rows.push(y); }
      if (!rows.length) break;
      var before = slabs(id, co, W), gone = [];
      rows.forEach(function (y) { for (var q = 0; q < W; q++) { gone.push([y, q, co[y * W + q]]); id[y * W + q] = co[y * W + q] = 0; } });
      id = relabel(id, W);
      var mid = slabs(id, co, W), fall = settle(id, co, W);
      mid.forEach(function (p) { p.fall = fall[p.id] || 0; });
      steps.push({ rows: rows, before: before, gone: gone, mid: mid });
    }
    return { W: W, R: R, start: start, drop: drop, steps: steps, end: slabs(id, co, W) };
  }
  root.Rules = { run: run };
  if (typeof module !== 'undefined') module.exports = root.Rules;
})(typeof window !== 'undefined' ? window : globalThis);
