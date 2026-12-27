// The opening: the title stands on a stack of slabs. One slab drops, a row fills,
// it shatters, and everything above comes down, letters included.
(function () {
  var hero = document.querySelector('.hero'), cv = hero.querySelector('canvas'), g = cv.getContext('2d');
  var floor = hero.querySelector('.floor'), again = document.getElementById('again');
  var body = hero.querySelector('.golem-body'), laugh = hero.querySelector('.golem-laugh'), hands = hero.querySelector('.golem-hands');
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)'), tallView = window.matchMedia('(max-aspect-ratio: 19/20)');
  var PAL = { 1: ['#ff6464', '#b93344', '#ff9d92'], 2: ['#ffb930', '#c77d06', '#ffdc7e'], 3: ['#1fcab8', '#0a857c', '#7cecdc'], 4: ['#4eaeff', '#1c6cbe', '#a3d8ff'], 5: ['#ff92cb', '#c94f91', '#ffc6e4'], 6: ['#a2db42', '#629618', '#d2f28c'] };
  var GRAV = 74, imgs = {}, film, D, L = {}, letters = [], shards = [], glows = [];
  var mode = 'idle', step = 0, t = 0, last = 0, raf = 0, visible = true, played = false, jolt = 9, beat = 0.016, slow = false;

  function load(src) {
    if (!imgs[src]) imgs[src] = new Promise(function (ok, no) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = no; i.src = src; });
    return imgs[src];
  }

  // ---------- layout ----------
  function layout() {
    var W = hero.clientWidth, H = hero.clientHeight, S = floor.offsetTop - parseFloat(getComputedStyle(floor).marginTop), dpr = Math.min(window.devicePixelRatio || 1, 2);
    var tall = tallView.matches, M = SF.letters;
    D = tall ? SF.tall : SF.wide;
    film = Rules.run(D.def);
    var word = tall ? 6.5 : 13.6, k = M.asc / M.total;
    var cell = Math.min(W / film.W, (S - 4) / (film.R + word * k + (tall ? 0.3 : 0.12)));
    L = { W: W, H: H, S: S, c: cell, ox: (W - film.W * cell) / 2, dpr: dpr, tall: tall, scale: word * cell / M.total };
    L.lx = tall ? L.ox + 0.36 * cell : (W - word * cell) / 2;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    var bottom = film.R - Math.min.apply(0, tops(film.end));
    letters = M.word.split('').map(function (ch, i) {
      var a = L.lx + M.ink[i][0] * L.scale - L.ox, b = L.lx + M.ink[i][1] * L.scale - L.ox;
      return { ch: ch, x: L.lx + (M.x[i] - M.pad) * L.scale, a: Math.floor(a / cell + 0.2), b: Math.floor(b / cell - 0.2), i: i };
    });
    // Old Stack holds on to the title: the ledge he grips is the top of the tall letters
    var ww = word * cell, edge = S - bottom * cell - M.asc * L.scale - ww * 0.016;
    var gw = Math.min(ww * (tall ? 1.18 : 1.34), W * 0.97, (edge - 12) / 0.262), left = Math.max(W * 0.012, L.lx + ww / 2 - gw / 2);
    [body, laugh, hands].forEach(function (e) { e.style.width = gw + 'px'; e.style.left = left + 'px'; e.style.top = (edge - gw * 0.2958) + 'px'; });
    [film.start, film.end].concat(film.steps.map(function (s) { return s.mid; }), film.steps.map(function (s) { return s.before; })).forEach(sortUp);
  }
  function tops(list) {
    var a = []; for (var q = 0; q < film.W; q++) a.push(film.R);
    list.forEach(function (p) { p.cells.forEach(function (c) { var q = p.q + c[1]; a[q] = Math.min(a[q], p.r + p.fall + c[0]); }); });
    return a;
  }
  function restTop(l, list) { var a = tops(list), m = film.R; for (var q = Math.max(0, l.a); q <= Math.min(film.W - 1, l.b); q++) m = Math.min(m, a[q]); return m; }
  // lower slabs first, so each one overlaps the lit upper edge of the slab under it
  function sortUp(list) {
    var at = {}, left = list.slice(), out = [];
    list.forEach(function (p) { p.cells.forEach(function (c) { at[(p.r + c[0]) + ',' + (p.q + c[1])] = p; }); p.done = false; });
    while (left.length) {
      var pick = 0, best = -1;
      for (var i = 0; i < left.length; i++) {
        var p = left[i], free = p.cells.every(function (c) { var b = at[(p.r + c[0] + 1) + ',' + (p.q + c[1])]; return !b || b === p || b.done; });
        var low = p.r + (free ? 100 : 0); if (low > best) { best = low; pick = i; }
      }
      left[pick].done = true; out.push(left.splice(pick, 1)[0]);
    }
    for (var j = 0; j < out.length; j++) list[j] = out[j];
  }

  // ---------- motion ----------
  function fallTime(d) { return d > 0 ? Math.sqrt(2 * d / GRAV) : 0; }
  // how far a slab that has to fall d cells has come after time s, with a small settle
  function fallen(d, s) {
    if (d <= 0 || s <= 0) return 0;
    var T = fallTime(d); if (s < T) return GRAV * s * s / 2;
    var u = (s - T) / 0.13; return u < 1 ? d - Math.sin(u * Math.PI) * 0.05 * Math.min(2, Math.sqrt(d)) : d;
  }
  function longest(list) { return list.reduce(function (m, p) { return Math.max(m, p.fall); }, 0); }
  function go(m) { mode = m; t = 0; }
  function shatter(s) {
    s.gone.forEach(function (c) {
      var n = slow ? 2 : L.tall ? 5 : 4, x = L.ox + (c[1] + 0.5) * L.c, y = L.S - (film.R - c[0] - 0.5) * L.c;
      for (var i = 0; i < n; i++) shards.push({
        x: x + (Math.random() - 0.5) * L.c * 0.7, y: y + (Math.random() - 0.5) * L.c * 0.6, z: L.c * (0.08 + Math.random() * Math.random() * 0.22), col: PAL[c[2]], t: 0, life: 0.75 + Math.random() * 0.5,
        vx: (Math.random() - 0.5) * L.c * 9, vy: -L.c * (2 + Math.random() * 9), a: Math.random() * 6, b: Math.random() * 6, va: (Math.random() - 0.5) * 16, vb: (Math.random() - 0.5) * 16
      });
    });
    s.rows.forEach(function (r) { glows.push({ y: L.S - (film.R - r - 0.5) * L.c, t: 0 }); });
  }
  function shake(px) {
    if (!cv.animate) return;
    var f = [0, 1, -0.7, 0.45, -0.25, 0].map(function (v) { return { transform: 'translate3d(0,' + (v * px).toFixed(1) + 'px,0)' }; });
    cv.animate(f, { duration: 260, easing: 'linear' }); if (hero.classList.contains('up')) body.parentNode.animate(f, { duration: 260 });
  }
  function update(dt) {
    t += dt; jolt += dt;
    var s = film.steps[step];
    if (mode === 'rain' && t > 1.5) go('hold');
    else if (mode === 'hold' && t > 0.5) go('drop');
    else if (mode === 'drop' && t > fallTime(film.drop.r + 9) + 0.09) { step = 0; go('flash'); shake(L.c * 0.09); }
    else if (mode === 'flash' && t > (step ? 0.15 : 0.2)) { shatter(s); go('fall'); }
    else if (mode === 'fall' && t > fallTime(longest(s.mid)) + 0.15) { shake(L.c * (0.06 + step * 0.03)); step++; if (step < film.steps.length) go('flash'); else { go('rest'); hero.classList.add('up'); } }
    else if (mode === 'rest' && t > 0.52 && jolt > 5) { jolt = 0; shake(L.c * 0.12); setTimeout(function () { hero.classList.add('haha'); }, 420); setTimeout(function () { hero.classList.remove('haha'); }, 1500); }
    else if (mode === 'rest' && t > 1.6 && !shards.length) { mode = 'idle'; again.disabled = false; }
    else if (mode === 'leave' && t > 0.85) { shards = []; go('rain'); }
    for (var i = shards.length - 1; i >= 0; i--) { var p = shards[i]; p.t += dt; p.vy += L.c * 34 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; p.b += p.vb * dt; if (p.t > p.life || p.y > L.H + 40) { shards[i] = shards[shards.length - 1]; shards.pop(); } }
    glows = glows.filter(function (b) { return (b.t += dt) < 0.4; });
  }

  // ---------- drawing ----------
  function drawSlab(img, p, dy, dx) {
    var A = D.atlas, m = A.map[p.key], k = L.c / A.cell; if (!m) return;
    g.drawImage(img, m[0], m[1], m[2], m[3], L.ox + (p.q + (dx || 0) - A.pad) * L.c, L.S - (film.R - p.r - dy + A.pad) * L.c, m[2] * k, m[3] * k);
  }
  function drawLetter(img, l, top) {
    var M = SF.letters, m = M.glyph[l.ch], k = L.scale, j = jolt - 0.018 * Math.abs(l.i - 3.5);
    var hop = j > 0 && j < 0.24 ? Math.sin(j / 0.24 * Math.PI) * L.c * 0.09 : 0;
    g.drawImage(img, m[0], 0, m[1], M.h, l.x, L.S - (film.R - top) * L.c - M.base * k - hop + L.c * 0.02, m[1] * k, M.h * k);
  }
  function drawShard(p) {
    var ca = Math.cos(p.a), sa = Math.sin(p.a), cb = Math.cos(p.b), sb = Math.sin(p.b), z = p.z * (p.t > p.life - 0.2 ? (p.life - p.t) / 0.2 : 1);
    var ax = [[ca, sa, 0], [-sa * cb, ca * cb, sb], [sa * sb, -ca * sb, cb]];
    for (var i = 0; i < 3; i++) {
      var n = ax[i], f = n[2] > 0 ? 1 : -1, u = ax[(i + 1) % 3], v = ax[(i + 2) % 3]; if (Math.abs(n[2]) < 0.02) continue;
      var up = -n[1] * f; g.fillStyle = up > 0.35 ? p.col[2] : up < -0.25 ? p.col[1] : p.col[0];
      g.beginPath();
      [[1, 1], [1, -1], [-1, -1], [-1, 1]].forEach(function (c, q) {
        var x = p.x + (n[0] * f + u[0] * c[0] + v[0] * c[1]) * z, y = p.y + (n[1] * f + u[1] * c[0] + v[1] * c[1]) * z;
        if (q) g.lineTo(x, y); else g.moveTo(x, y);
      });
      g.fill();
    }
  }
  function sides(img) {
    var n = Math.ceil(L.ox / L.c); if (L.ox < 1) return;
    for (var q = 1; q <= n; q++) [-q, film.W - 1 + q].forEach(function (col, s) {
      var h = 2 + ((q * 5 + s * 3) % 3), r = film.R;
      while (h > 0) { var k = h > 2 && (q + s) % 2 ? 3 : h > 1 ? 2 : 1; r -= k; h -= k; drawSlab(img, { key: '7:' + ['00', '00.10', '00.10.20'][k - 1], q: col, r: r }, 0); }
    });
  }
  function draw(a, b) {
    var s = film.steps[Math.min(step, film.steps.length - 1)], list, i;
    g.setTransform(L.dpr, 0, 0, L.dpr, 0, 0); g.clearRect(0, 0, L.W, L.H);
    g.save(); g.beginPath(); g.rect(0, 0, L.W, L.S); g.clip();
    if (!L.tall) sides(a);
    if (mode === 'hold' || mode === 'drop' || mode === 'rain') list = film.start;
    else if (mode === 'flash') list = s.before;
    else if (mode === 'fall') list = s.mid;
    else list = film.end;
    list.forEach(function (p, n) {
      var dy = 0;
      if (mode === 'fall') dy = fallen(p.fall, t);
      else if (mode === 'rain') { var d = p.r + 5; dy = fallen(d, t - 0.045 * (film.R - p.r) - 0.03 * (n % 4)) - d; }
      else if (mode === 'leave') { var w = t - 0.04 * ((p.q * 7 + p.r * 3) % 7); dy = w > 0 ? GRAV * w * w / 2 : 0; }
      drawSlab(a, p, dy);
    });
    if (mode === 'drop') { var far = film.drop.r + 9; drawSlab(a, film.drop, fallen(far, t) - far); }
    if (mode === 'flash') {
      var e = Math.min(1, t / 0.12); g.fillStyle = 'rgba(255,246,220,' + (0.96 * e) + ')';
      s.rows.forEach(function (r) { var y = L.S - (film.R - r) * L.c; g.fillRect(L.ox + L.c * 0.03, y + L.c * 0.03, film.W * L.c - L.c * 0.06, L.c * 0.94); });
    }
    letters.forEach(function (l) {
      var top = restTop(l, mode === 'fall' ? s.mid.map(function (p) { return { cells: p.cells, r: p.r, q: p.q, fall: 0 }; }) : list), y = top;
      if (mode === 'fall') { var to = restTop(l, s.mid); y = top + fallen(to - top, t - 0.012 * (l.i % 3)); }
      else if (mode === 'rain') { var d = top + 6; y = top - d + fallen(d, t - 0.55 - 0.05 * l.i); }
      else if (mode === 'leave') { var w = t - 0.1 - 0.03 * l.i; y = top + (w > 0 ? GRAV * w * w / 2 : 0); }
      drawLetter(b, l, y);
    });
    g.restore();
    glows.forEach(function (q) {
      var k = 1 - q.t / 0.4, h = L.c * 0.7 * k, m = g.createLinearGradient(0, q.y - h, 0, q.y + h);
      m.addColorStop(0, 'rgba(255,236,170,0)'); m.addColorStop(0.5, 'rgba(255,250,225,' + 0.95 * k + ')'); m.addColorStop(1, 'rgba(255,236,170,0)'); g.fillStyle = m; g.fillRect(0, q.y - h, L.W, 2 * h);
    });
    for (i = 0; i < shards.length; i++) drawShard(shards[i]);
  }

  var A, B;
  function frame(now) {
    raf = 0; if (!visible) return;
    var dt = Math.min(0.034, (now - last) / 1000 || 0.016); last = now;
    beat += (Math.min(0.1, dt) - beat) * 0.1; if (beat > 0.026) slow = true; // weak phone: fewer shards
    update(dt); draw(A, B);
    if (mode !== 'idle') raf = requestAnimationFrame(frame);
  }
  function wake() { if (!raf && mode !== 'idle' && visible) { last = performance.now(); raf = requestAnimationFrame(frame); } }
  function fonts() {
    if (!document.fonts || !document.fonts.load) return null;
    var wait = new Promise(function (ok) { setTimeout(ok, 1500); });
    return Promise.race([wait, Promise.all(['900 20px "Fira Slab"', '600 20px "Fira Slab"'].map(function (f) { return document.fonts.load(f); }))]).catch(function () {});
  }
  function setUp() {
    layout();
    return Promise.all([load(D.atlas.src), load(SF.letters.src), fonts()]).then(function (r) { A = r[0]; B = r[1]; layout(); });
  }
  function finish() { mode = 'idle'; step = film.steps.length; shards = []; glows = []; hero.classList.add('up'); again.disabled = false; draw(A, B); }

  setUp().then(function () {
    hero.classList.add('ready');
    if (calm.matches) { hero.classList.add('still'); finish(); return; }
    laugh.src = laugh.getAttribute('data-src'); played = true; go('hold'); draw(A, B); wake();
  }, function () { hero.classList.add('plain'); });

  again.addEventListener('click', function () {
    if (mode !== 'idle') return;
    again.disabled = true; hero.classList.remove('up', 'haha'); jolt = 9; go('leave'); window.scrollTo({ top: 0, behavior: 'smooth' }); wake();
  });
  var size = '';
  window.addEventListener('resize', function () {
    var now = hero.clientWidth + 'x' + hero.clientHeight; if (now === size || !A) return; size = now;
    setUp().then(function () { if (mode !== 'idle' && !calm.matches) { step = Math.min(step, film.steps.length - 1); shards = []; draw(A, B); } else finish(); });
  });
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { visible = e[e.length - 1].isIntersecting; wake(); }).observe(hero);
  window.Hero = { done: function () { return mode === 'idle'; }, finish: finish, still: function () { return played; } };
})();
