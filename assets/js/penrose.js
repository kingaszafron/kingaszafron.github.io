// Interactive Penrose tiling (P3) for the Miscellanea page.
// Geometry: Robinson triangles, the same algorithm as baner_penrose.py.
// Blue tiles link to the pieces in window.MISC_ITEMS (see _includes/penrose.html).
(function () {
  var root = document.getElementById('penrose-widget');
  if (!root) return;
  var stage = root.querySelector('.pw-stage');
  var cv = stage.querySelector('canvas');
  var tip = stage.querySelector('.pw-tip');
  var ctx = cv.getContext('2d');
  var elK = root.querySelector('.pw-k'), elN1 = root.querySelector('.pw-n1'),
      elN0 = root.querySelector('.pw-n0'), elR = root.querySelector('.pw-r');
  var btns = root.querySelectorAll('.pw-btn');
  var items = window.MISC_ITEMS || [];

  var PHI = (1 + Math.sqrt(5)) / 2;
  var PAPER = '#f2ede4', LINE = '#faf7f1', DOT = '#faf7f1';
  var BASE = [[230, 223, 210], [217, 208, 193]];    // [thin, thick] – paper colours
  var INK  = [[85, 80, 74], [43, 43, 43]];           // ink
  var LINK = [[106, 129, 170], [47, 75, 124]];       // [thin, thick] – blue tiles with a piece
  var LINK_HOVER = [31, 52, 88];
  var KIND = { poem: 'poem', article: 'text', essay: 'essay' };
  var MIN_K = 1, MAX_K = 8, k = 6;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Where the pieces' tiles sit (fractions of width and height), oldest piece first
  var SPOTS = [[0.22, 0.38], [0.50, 0.60], [0.76, 0.32], [0.36, 0.80], [0.64, 0.16], [0.86, 0.70],
               [0.12, 0.70], [0.44, 0.20], [0.92, 0.22], [0.28, 0.12], [0.58, 0.86], [0.08, 0.28]];

  var W = 0, H = 0, DPR = 1, cell = 30, cols = 0, rows = 0;
  var rhombs = [], grid = [], edges = null, links = [], hover = -1;
  var waves = [], waveNo = 0, ghost = null, ghostT = 0;
  var raf = 0, lastT = 0, lastP = null;

  // ---------- geometry: Robinson triangles ----------
  function startTris() {
    var t = [];
    for (var i = 0; i < 10; i++) {
      var a1 = (2 * i - 1) * Math.PI / 10, a2 = (2 * i + 1) * Math.PI / 10;
      var b = [Math.cos(a1), Math.sin(a1)], c = [Math.cos(a2), Math.sin(a2)];
      if (i % 2 === 0) { var tmp = b; b = c; c = tmp; }
      t.push([0, [0, 0], b, c]);
    }
    return t;
  }
  function lerp(p, q, s) { return [p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s]; }
  function subdivide(tris) {
    var out = [];
    for (var i = 0; i < tris.length; i++) {
      var col = tris[i][0], A = tris[i][1], B = tris[i][2], C = tris[i][3];
      if (col === 0) {                       // half of a thin rhomb
        var P = lerp(A, B, 1 / PHI);
        out.push([0, C, P, B], [1, P, C, A]);
      } else {                               // half of a thick rhomb
        var Q = lerp(B, A, 1 / PHI), R = lerp(B, C, 1 / PHI);
        out.push([1, R, C, A], [1, Q, R, B], [0, R, Q, A]);
      }
    }
    return out;
  }
  function key(p) { return Math.round(p[0] * 1e5) + ',' + Math.round(p[1] * 1e5); }
  function rng(seed) {
    return function () {
      seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  function build() {
    var tris = startTris();
    for (var s = 0; s < k; s++) tris = subdivide(tris);

    // join the halves into rhombs (the halves share the edge b–c)
    var map = Object.create(null), list = [];
    for (var i = 0; i < tris.length; i++) {
      var t = tris[i], kb = key(t[2]), kc = key(t[3]);
      var kk = kb < kc ? kb + '|' + kc : kc + '|' + kb;
      var r = map[kk];
      if (!r) { r = map[kk] = { type: t[0], b: t[2], c: t[3], ap: [] }; list.push(r); }
      r.ap.push(t[1]);
    }

    var S = Math.hypot(W, H) / 2 / Math.cos(Math.PI / 10) * 1.03;
    var cx = W / 2, cy = H / 2, cs = 0, sn = -1;  // rotate by -90°: star pointing up
    function tp(p) { return [cx + (p[0] * cs - p[1] * sn) * S, cy + (p[0] * sn + p[1] * cs) * S]; }

    var n = [0, 0], out = [], rand = rng(3);
    cell = Math.max(16, S / Math.pow(PHI, k));
    cols = Math.ceil(W / cell) + 1; rows = Math.ceil(H / cell) + 1;
    grid = new Array(cols * rows);
    edges = new Path2D();

    for (var j = 0; j < list.length; j++) {
      var rh = list[j];
      if (rh.ap.length === 2) n[rh.type]++;
      var src = [rh.b, rh.ap[0], rh.c];
      if (rh.ap[1]) src.push(rh.ap[1]);
      var pts = src.map(tp);
      var minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9, sx = 0, sy = 0;
      for (var q = 0; q < pts.length; q++) {
        var x = pts[q][0], y = pts[q][1];
        sx += x; sy += y;
        if (x < minx) minx = x; if (x > maxx) maxx = x;
        if (y < miny) miny = y; if (y > maxy) maxy = y;
      }
      if (maxx < 0 || minx > W || maxy < 0 || miny > H) continue;
      var mx = sx / pts.length, my = sy / pts.length;

      // ink accents as on the banner: more of them further to the right
      var tt = Math.max(0, (mx / W - 0.30) / 0.70);
      var base = BASE[rh.type];
      if (rand() < 0.16 * Math.pow(tt, 1.6)) base = INK[rand() < 0.5 ? 0 : 1];

      var path = new Path2D();
      path.moveTo(pts[0][0], pts[0][1]);
      edges.moveTo(pts[0][0], pts[0][1]);
      for (q = 1; q < pts.length; q++) { path.lineTo(pts[q][0], pts[q][1]); edges.lineTo(pts[q][0], pts[q][1]); }
      path.closePath(); edges.closePath();

      var idx = out.length;
      out.push({ type: rh.type, pts: pts, path: path, cx: mx, cy: my, base: base, ink: 0, inkCol: INK[1], link: null });

      var gx0 = Math.max(0, Math.floor(minx / cell)), gx1 = Math.min(cols - 1, Math.floor(maxx / cell));
      var gy0 = Math.max(0, Math.floor(miny / cell)), gy1 = Math.min(rows - 1, Math.floor(maxy / cell));
      for (var gx = gx0; gx <= gx1; gx++)
        for (var gy = gy0; gy <= gy1; gy++) {
          var g = gy * cols + gx;
          (grid[g] || (grid[g] = [])).push(idx);
        }
    }
    rhombs = out;
    assignLinks();

    elK.textContent = k;
    elN1.textContent = n[1];
    elN0.textContent = n[0];
    elR.textContent = n[0] ? (n[1] / n[0]).toFixed(6) : '–';
    btns[0].disabled = k <= MIN_K;
    btns[1].disabled = k >= MAX_K;
  }

  // ---------- tiles that link to pieces ----------
  function spot(i, item) {
    if (item.tile && item.tile.length === 2) return item.tile;
    if (i < SPOTS.length) return SPOTS[i];
    var r = rng(1000 + i);
    return [0.06 + r() * 0.88, 0.08 + r() * 0.84];
  }
  function assignLinks() {
    links = [];
    setHover(-1);
    for (var i = 0; i < items.length; i++) {
      var s = spot(i, items[i]), x = s[0] * W, y = s[1] * H, idx = -1;
      // look for a free, whole rhomb near the spot (golden-angle spiral)
      for (var t = 0; t < 40 && idx < 0; t++) {
        var a = t * 2.39996, d = t * cell * 0.45;
        var j = find(Math.min(W - 2, Math.max(2, x + Math.cos(a) * d)), Math.min(H - 2, Math.max(2, y + Math.sin(a) * d)));
        if (j >= 0 && !rhombs[j].link && rhombs[j].pts.length === 4) idx = j;
      }
      if (idx >= 0) { rhombs[idx].link = items[i]; links.push(idx); }
    }
  }
  function setHover(i) {
    if (i === hover) return;
    hover = i;
    cv.style.cursor = i >= 0 ? 'pointer' : '';
    if (i < 0) { tip.hidden = true; return; }
    var r = rhombs[i], it = r.link, kind = KIND[it.kind] || it.kind;
    tip.textContent = '';
    var t = document.createElement('span');
    t.className = 'pw-tip-title';
    t.textContent = it.title;
    tip.appendChild(t);
    if (kind) {
      var m = document.createElement('span');
      m.className = 'pw-tip-kind';
      m.textContent = kind;
      tip.appendChild(m);
    }
    tip.hidden = false;
    var w = tip.offsetWidth, top = r.cy - cell * 0.9;
    tip.style.left = Math.min(W - w / 2 - 6, Math.max(w / 2 + 6, r.cx)) + 'px';
    tip.style.top = (top < tip.offsetHeight + 6 ? r.cy + cell * 0.9 + tip.offsetHeight : top) + 'px';
  }

  // ---------- hit testing ----------
  function inside(pts, x, y) {
    var sign = 0;
    for (var i = 0; i < pts.length; i++) {
      var a = pts[i], b = pts[(i + 1) % pts.length];
      var c = (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
      if (c !== 0) {
        var s = c > 0 ? 1 : -1;
        if (sign === 0) sign = s; else if (s !== sign) return false;
      }
    }
    return true;
  }
  function find(x, y) {
    var gx = Math.floor(x / cell), gy = Math.floor(y / cell);
    if (gx < 0 || gy < 0 || gx >= cols || gy >= rows) return -1;
    var bucket = grid[gy * cols + gx];
    if (!bucket) return -1;
    for (var i = 0; i < bucket.length; i++) if (inside(rhombs[bucket[i]].pts, x, y)) return bucket[i];
    return -1;
  }
  function ink(x, y) {
    var i = find(x, y);
    if (i >= 0) { var r = rhombs[i]; r.ink = Math.max(r.ink, 0.9); r.inkCol = INK[1]; }
  }

  // ---------- drawing ----------
  function frame(now) {
    raf = 0;
    var dt = lastT ? Math.min(64, now - lastT) : 16;
    lastT = now;
    var decay = Math.exp(-dt / 850);
    var maxR = Math.hypot(W, H), band = cell * 1.1, speed = 0.55;

    for (var w = waves.length - 1; w >= 0; w--) {
      waves[w].r = (now - waves[w].t) * speed;
      if (waves[w].r - band > maxR) waves.splice(w, 1);
    }
    var active = waves.length > 0;

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, W, H);

    for (var i = 0; i < rhombs.length; i++) {
      var r = rhombs[i];
      if (r.ink) { r.ink *= decay; if (r.ink < 0.01) r.ink = 0; }
      if (r.ink) active = true;
      var c;
      if (r.link) {
        c = i === hover ? LINK_HOVER : LINK[r.type];
      } else {
        for (w = 0; w < waves.length; w++) {
          var wv = waves[w];
          if (Math.abs(Math.hypot(r.cx - wv.x, r.cy - wv.y) - wv.r) < band) {
            var v = r.type === wv.which ? 0.92 : 0.1;
            if (v > r.ink) { r.ink = v; r.inkCol = INK[r.type]; }
          }
        }
        c = r.base;
        if (r.ink) {
          var a = r.ink, d = r.inkCol;
          c = [c[0] + (d[0] - c[0]) * a, c[1] + (d[1] - c[1]) * a, c[2] + (d[2] - c[2]) * a];
        }
      }
      ctx.fillStyle = 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')';
      ctx.fill(r.path);
    }

    ctx.strokeStyle = LINE;
    ctx.lineJoin = 'round';
    ctx.lineWidth = cell > 22 ? 1.6 : 1.1;
    ctx.stroke(edges);

    // a small dot in every tile that hides a piece
    ctx.fillStyle = DOT;
    for (i = 0; i < links.length; i++) {
      var lr = rhombs[links[i]];
      ctx.beginPath();
      ctx.arc(lr.cx, lr.cy, Math.max(2.5, cell * 0.12), 0, Math.PI * 2);
      ctx.fill();
    }

    // after a step change the previous outlines slowly fade away
    if (ghost) {
      var ga = 1 - (now - ghostT) / 1100;
      if (ga <= 0) ghost = null;
      else {
        ctx.strokeStyle = 'rgba(43,43,43,' + (ga * 0.55).toFixed(3) + ')';
        ctx.lineWidth = 1.4;
        ctx.stroke(ghost);
        active = true;
      }
    }
    if (active) kick(); else lastT = 0;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  // ---------- events ----------
  function local(e) { var b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }

  cv.addEventListener('pointermove', function (e) {
    var p = local(e);
    if (lastP) {                              // smooth trail: sample the segment between positions
      var dx = p[0] - lastP[0], dy = p[1] - lastP[1];
      var steps = Math.min(40, Math.ceil(Math.hypot(dx, dy) / (cell * 0.4)));
      for (var s = 1; s <= steps; s++) ink(lastP[0] + dx * s / steps, lastP[1] + dy * s / steps);
    } else ink(p[0], p[1]);
    lastP = p;
    var h = find(p[0], p[1]);
    setHover(h >= 0 && rhombs[h].link ? h : -1);
    kick();
  });
  cv.addEventListener('pointerleave', function () { lastP = null; setHover(-1); kick(); });
  cv.addEventListener('click', function (e) {
    var p = local(e), h = find(p[0], p[1]);
    if (h >= 0 && rhombs[h].link) { window.location.href = rhombs[h].link.url; return; }
    waves.push({ x: p[0], y: p[1], t: performance.now(), r: 0, which: waveNo++ % 2 === 0 ? 1 : 0 });
    kick();
  });
  for (var b = 0; b < btns.length; b++) {
    btns[b].addEventListener('click', function () {
      var nk = Math.max(MIN_K, Math.min(MAX_K, k + Number(this.getAttribute('data-d'))));
      if (nk === k) return;
      if (!reduce) { ghost = edges; ghostT = performance.now(); }
      k = nk;
      build();
      kick();
    });
  }

  function resize() {
    var nw = stage.clientWidth, nh = stage.clientHeight;
    if (!nw || !nh || (nw === W && nh === H)) return;
    W = nw; H = nh;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    ghost = null;
    build();
    kick();
  }
  var rt = 0;
  if (window.ResizeObserver) new ResizeObserver(function () { clearTimeout(rt); rt = setTimeout(resize, 120); }).observe(stage);
  else window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(resize, 120); });
  resize();

  // a small welcome: one wave from the centre
  if (!reduce) setTimeout(function () {
    waves.push({ x: W / 2, y: H / 2, t: performance.now(), r: 0, which: 1 });
    waveNo = 1;
    kick();
  }, 600);
})();
