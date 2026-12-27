// The climb, the week, the clip and the playable board.
(function () {
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  var $ = function (s) { return document.querySelector(s); }, all = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  function seen(el, f, margin) {
    if (!window.IntersectionObserver) { f(true); return; }
    new IntersectionObserver(function (e) { f(e[e.length - 1].isIntersecting); }, { rootMargin: margin || '0px' }).observe(el);
  }

  // The launch links live in one place in the HTML; the end of the page repeats them.
  $('#get-again').innerHTML = $('#get').innerHTML;

  // ---------- opening: depth while scrolling ----------
  var hero = $('.hero'), floor = $('.floor'), deep = [['.sky', 0.34], ['.ridge', 0.22], ['.near', 0.1]].map(function (d) { return [$(d[0]), d[1]]; });
  function setFloor() { hero.style.setProperty('--floor', floor.offsetHeight + 'px'); }
  setFloor();

  // ---------- the climb: you scroll down, the camera goes up ----------
  var climb = $('.climb'), stage = $('.stage'), worlds = all('.world').map(function (el) { return { el: el, map: el.querySelector('.map'), card: el.querySelector('.card'), pics: Array.prototype.slice.call(el.querySelectorAll('.view img')), bg: getComputedStyle(el).getPropertyValue('--bg') }; });
  var puffs = [], M = {}, near = -1;
  function pin() {
    climb.classList.add('pin');
    for (var i = 0; i < 7; i++) { var c = document.createElement('img'); c.className = 'puffs far'; c.alt = ''; c.width = 1760; c.height = 240; c.src = 'art/clouds.webp'; stage.appendChild(c); puffs.push(c); }
    measure();
  }
  function measure() {
    var w = stage.clientWidth, phone = w <= 820;
    M.w = w; M.h = stage.clientHeight; M.see = document.documentElement.clientHeight;
    M.mw = Math.round(phone ? Math.max(w * 1.7, 620) : Math.max(w * 1.2, 1180)); M.mx = phone ? (w - M.mw) / 2 : -(M.mw - w) * 0.98;
    M.eye = phone ? M.see * 0.2 : M.h / 2; // where on the screen the camera looks: above the card on a phone
    M.step = M.mw * 1920 / 1600; M.top = climb.offsetTop; M.len = climb.offsetHeight - M.h; M.phone = phone;
    stage.style.setProperty('--mw', M.mw + 'px'); stage.style.setProperty('--mx', M.mx + 'px');
    worlds.forEach(function (o) { o.ch = o.card.offsetHeight; });
  }
  function place(y) {
    var p = Math.max(0, Math.min(7.9999, (y - M.top) / M.len * 8)), k = Math.floor(p), t = p - k - 0.5, i;
    // slow while you read, quicker through the clouds
    var up = (k + 0.5 + 0.7 * t + 1.2 * t * t * t) * M.step, half = M.eye;
    up = Math.max(M.h - half - M.mw * (M.w <= 500 ? 0.6 : 0.125) + 4, Math.min(8 * M.step - half, up));
    for (i = 0; i < 8; i++) {
      var o = worlds[i], my = half + up - (i + 1) * M.step, on = my < M.h + M.step * 0.5 && my + M.mw * 1.325 > -M.step * 0.35, d = p - i - 0.5, a = Math.abs(d), c = 0;
      if (o.on !== on) { o.on = on; o.map.classList.toggle('far', !on); }
      if (on) o.map.style.transform = 'translate3d(0,' + my.toFixed(1) + 'px,0)';
      if (a > 0.3) { c = (a - 0.3) / 0.34; c = c * c * (d > 0 ? 1 : -1); }
      if ((i === 0 && d < 0) || (i === 7 && d > 0)) c = 0;
      var show = Math.abs(c) < 1.25; if (o.show !== show) { o.show = show; o.pics.forEach(function (x) { x.classList.toggle('far', !show); }); }
      var gap = M.see - o.ch, y0 = M.phone ? gap - Math.min(30, gap * 0.25) : gap * 0.56;
      o.card.style.transform = 'translate3d(0,' + (y0 - M.see / 2 + Math.max(-1.3, Math.min(1.3, c)) * M.see * 1.12).toFixed(1) + 'px,0)';
    }
    for (i = 0; i < 7; i++) {
      var cy = half + up - (i + 1) * M.step + M.mw * 0.05, vis = cy < M.h + 20 && cy > -M.mw * 0.2; if (puffs[i].on !== vis) { puffs[i].on = vis; puffs[i].classList.toggle('far', !vis); }
      if (vis) puffs[i].style.transform = 'translate3d(' + ((cy / M.h - 0.5) * M.mw * (i % 2 ? 0.05 : -0.05)).toFixed(1) + 'px,' + cy.toFixed(1) + 'px,0) scale(1.14)';
    }
    if (near !== k) { near = k; stage.style.setProperty('--bg', worlds[k].bg); }
  }

  var tick = false;
  function onScroll() {
    tick = false; var y = window.pageYOffset;
    if (y < hero.offsetHeight) deep.forEach(function (d) { d[0].style.transform = 'translate3d(0,' + (y * d[1]).toFixed(1) + 'px,0)'; });
    if (M.len && y > M.top - 2 * M.h && y < M.top + M.len + 2 * M.h) place(y);
  }
  if (!calm.matches) {
    pin(); place(window.pageYOffset); onScroll();
    window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(onScroll); } }, { passive: true });
    window.addEventListener('load', function () { measure(); onScroll(); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { setFloor(); measure(); onScroll(); });
  }
  var lastW = window.innerWidth;
  window.addEventListener('resize', function () { setFloor(); if (calm.matches) return; if (window.innerWidth !== lastW || !('ontouchstart' in window)) { lastW = window.innerWidth; worlds.forEach(function (o) { o.on = o.show = undefined; }); measure(); } onScroll(); });

  // tap a boss and he laughs at you
  worlds.forEach(function (o, i) {
    var b = o.card.querySelector('.boss'), was = b.getAttribute('src'), ha = 'art/laugh' + (i + 1) + '.webp', busy = false;
    b.addEventListener('click', function () {
      if (busy) return; busy = true; var im = new Image();
      im.onload = function () { b.src = ha; setTimeout(function () { b.src = was; busy = false; }, 1100); }; im.onerror = function () { busy = false; }; im.src = ha;
    });
  });

  // ---------- the week ----------
  var week = $('.week'), days = all('.day'), d = (new Date().getDay() + 6) % 7;
  days[d].classList.add('now'); days[d].setAttribute('aria-current', 'date');
  $('.today').textContent = 'Today is ' + days[d].getAttribute('data-full') + ': ' + days[d].querySelector('span').textContent.toLowerCase() + '.';
  if (!calm.matches && window.IntersectionObserver) {
    week.classList.add('drop');
    var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) { week.classList.add('in'); io.disconnect(); } }, { threshold: 0.35 }); io.observe(week);
  }

  // ---------- the clip runs only while you can see it ----------
  var clip = $('.clip video');
  if (clip && !calm.matches) seen(clip, function (v) { if (v) { if (!clip.src) clip.src = clip.getAttribute('data-src'); var q = clip.play(); if (q) q.catch(function () {}); } else clip.pause(); });

  // ---------- play a level, right here ----------
  var start = $('.board button');
  start.addEventListener('click', function () {
    var f = document.createElement('iframe'); f.src = 'play/index.html'; f.title = 'Play a Slabfall level';
    f.addEventListener('load', function () { start.remove(); f.focus(); }); start.parentNode.insertBefore(f, start);
  });
})();
