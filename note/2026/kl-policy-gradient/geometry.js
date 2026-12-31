/* Study note: KL-regularized policy gradient.
   Drawings of the geometry behind each section, and the map of the hard cases. Every arrow, ellipse and path is
   computed here from the formulas in the text. */
(function () {
  'use strict';
  var doc = document, NS = 'http://www.w3.org/2000/svg';
  var still = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || /[?&]static\b/.test(location.search);
  var WARM = '#ee9a12', BLUE = '#2a74ea', INK = '#34343c';

  /* --------------------------------------------------------------- helpers */
  function el(name, attrs, parent, text) {
    var n = doc.createElementNS(NS, name), k;
    for (k in attrs) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  function f1(v) { return v.toFixed(1); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function deg(a, b) {
    var c = (a[0] * b[0] + a[1] * b[1]) / (Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1]) || 1);
    return Math.acos(clamp(c, -1, 1)) * 180 / Math.PI;
  }
  /* an arrow that can be moved: a line and a head of constant size */
  function arrow(parent, color, width, cls) {
    var g = el('g', { 'class': cls || '' }, parent);
    var line = el('line', { stroke: color, 'stroke-width': width, 'stroke-linecap': 'round' }, g);
    var head = el('path', { fill: color }, g);
    return function (x0, y0, x1, y1) {
      var dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1e-6, h = Math.min(4.2 * width, L), ux = dx / L, uy = dy / L, w = h * 0.46;
      line.setAttribute('x1', f1(x0)); line.setAttribute('y1', f1(y0));
      line.setAttribute('x2', f1(x1 - ux * h * 0.8)); line.setAttribute('y2', f1(y1 - uy * h * 0.8));
      head.setAttribute('d', 'M' + f1(x1) + ' ' + f1(y1) + 'L' + f1(x1 - ux * h - uy * w) + ' ' + f1(y1 - uy * h + ux * w) + 'L' + f1(x1 - ux * h + uy * w) + ' ' + f1(y1 - uy * h - ux * w) + 'Z');
    };
  }
  function ease(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  /* run draw(0..1) for ms; returns a function that stops it */
  function tween(ms, draw, done) {
    var t0 = 0, raf = 0;
    if (still || doc.hidden) { draw(1); if (done) done(); return function () {}; }
    var tick = function (now) {
      if (!t0) t0 = now;
      var t = Math.min(1, (now - t0) / ms);
      draw(t);
      if (t < 1) raf = window.requestAnimationFrame(tick); else if (done) done();
    };
    raf = window.requestAnimationFrame(tick);
    return function () { window.cancelAnimationFrame(raf); };
  }
  function whenSeen(node, fn, part) {
    if (still || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { io.disconnect(); fn(); } }, { threshold: part || 0.55 });
    io.observe(node);
  }
  /* on paper, a figure that the reader has not touched is printed in the state that says the most */
  function onPaper(fresh, set, back) {
    var used = false;
    window.addEventListener('beforeprint', function () { if (!still && fresh()) { used = true; set(); } });
    window.addEventListener('afterprint', function () { if (used) { used = false; back(); } });
  }
  function press(seg, v) {
    Array.prototype.forEach.call(seg.querySelectorAll('button'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-v') === v ? 'true' : 'false'); });
  }

  /* ---------------------------------------- the three-arm bandit (U = I)
     arms: best, decoy, other; the logits of a policy are log pi up to a constant */
  var R = [1, 0.9, 0], BETA = 0.01, REF = [0.05, 0.5, 0.45];
  var AXIS = [[0, 1], [Math.sqrt(3) / 2, -0.5], [-Math.sqrt(3) / 2, -0.5]];        // where each arm points in the drawings
  function wanted(p) {                                                             // z, centred: the step toward the optimum
    var z = p.map(function (v, a) { return R[a] - BETA * Math.log(v / REF[a]); }), m = (z[0] + z[1] + z[2]) / 3;
    return z.map(function (v) { return v - m; });
  }
  function through(p, v) {                                                         // Sigma v = pi * (v - pi.v)
    var m = p[0] * v[0] + p[1] * v[1] + p[2] * v[2];
    return v.map(function (x, a) { return p[a] * (x - m); });
  }
  function norm3(v) { return Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); }
  /* the plane of logits that sum to zero, drawn so that lengths and angles are kept */
  var K = Math.sqrt(2 / 3);
  function flat(v) { return [K * (v[0] * AXIS[0][0] + v[1] * AXIS[1][0] + v[2] * AXIS[2][0]), K * (v[0] * AXIS[0][1] + v[1] * AXIS[1][1] + v[2] * AXIS[2][1])]; }
  function lift(q) { return [0, 1, 2].map(function (a) { return K * (q[0] * AXIS[a][0] + q[1] * AXIS[a][1]); }); }
  var V = [[210, 46], [376, 333.5], [44, 333.5]];                                  // corners of the triangle of policies
  function spot(p) { return [p[0] * V[0][0] + p[1] * V[1][0] + p[2] * V[2][0], p[0] * V[0][1] + p[1] * V[1][1] + p[2] * V[2][1]]; }
  function corners(svg, sub) {
    el('path', { d: 'M' + V[0] + 'L' + V[1] + 'L' + V[2] + 'Z', 'class': 'g-tri' }, svg);
    var t = [['best arm', 'reward 1', 210, 22, 'middle'], ['decoy', 'reward 0.9', 388, 354, 'end'], ['third arm', 'reward 0', 32, 354, 'start']];
    t.forEach(function (q) {
      var n = el('text', { x: q[2], y: q[3], 'text-anchor': q[4], 'class': 'g-name' }, svg);
      el('tspan', {}, n, q[0]);
      if (sub) el('tspan', { 'class': 'g-sub', dx: 6 }, n, q[1]);
    });
  }

  /* --------- Figure 1: the scores of three arms, and their covariance (static) */
  function drawScores() {
    var root = doc.getElementById('geo-score');
    if (!root) return;
    var side = 196, C = [[120, 24], [120 + side / 2, 24 + side * 0.866], [120 - side / 2, 24 + side * 0.866]], UNIT = side / Math.SQRT2;
    Array.prototype.forEach.call(root.querySelectorAll('svg[data-p]'), function (svg) {
      var p = svg.getAttribute('data-p').split(',').map(Number), s = p[0] + p[1] + p[2];
      p = p.map(function (v) { return v / s; });
      var at = [0, 1].map(function (q) { return p[0] * C[0][q] + p[1] * C[1][q] + p[2] * C[2][q]; });
      el('path', { d: 'M' + C[0] + 'L' + C[1] + 'L' + C[2] + 'Z', 'class': 'g-tri' }, svg);
      /* one standard deviation of the features in every direction: Sigma^(1/2) applied to a circle */
      var a = through(p, lift([1, 0])), b = through(p, lift([0, 1])), fa = flat(a), fb = flat(b), S = power([fa[0], fb[0], fa[1], fb[1]], 0.5), d = '', i, t, v;
      for (i = 0; i < 72; i++) { t = i / 72 * 2 * Math.PI; v = act(S, [Math.cos(t), Math.sin(t)]); d += (i ? 'L' : 'M') + f1(at[0] + v[0] * UNIT) + ' ' + f1(at[1] - v[1] * UNIT); }
      el('path', { d: d + 'Z', fill: 'rgba(238,154,18,.15)', stroke: WARM, 'stroke-width': 1.4, 'stroke-opacity': 0.8 }, svg);
      C.forEach(function (c, q) {
        var dx = c[0] - at[0], dy = c[1] - at[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, w = 1.2 + 6.5 * p[q], h = Math.min(8 + 9 * p[q], L), k = h * 0.42 + w * 0.2;
        el('line', { x1: f1(at[0]), y1: f1(at[1]), x2: f1(c[0] - ux * h * 0.85), y2: f1(c[1] - uy * h * 0.85), stroke: INK, 'stroke-width': f1(w), 'stroke-opacity': 0.88 }, svg);
        el('path', { d: 'M' + f1(c[0]) + ' ' + f1(c[1]) + 'L' + f1(c[0] - ux * h - uy * k) + ' ' + f1(c[1] - uy * h + ux * k) + 'L' + f1(c[0] - ux * h + uy * k) + ' ' + f1(c[1] - uy * h - ux * k) + 'Z', fill: INK }, svg);
      });
      el('circle', { cx: f1(at[0]), cy: f1(at[1]), r: 5, fill: '#fff', stroke: INK, 'stroke-width': 2 }, svg);
      [['best arm', 120, 15, 'middle'], ['decoy', 230, 237, 'end'], ['third arm', 10, 237, 'start']].forEach(function (q) { el('text', { x: q[1], y: q[2], 'text-anchor': q[3], 'class': 'g-sub' }, svg, q[0]); });
    });
  }

  /* ------------------------------ Figure 2: the covariance turns and shrinks */
  function drawCovariance() {
    var root = doc.getElementById('geo-cov');
    if (!root) return;
    var left = root.querySelector('.g-a'), right = root.querySelector('.g-b'), say = root.querySelector('.geo-say'), seg = root.querySelector('.seg');
    /* shade the triangle by how much of the step survives, |Sigma z| / |z| */
    var N = 56, BINS = 36, TOP = 0.48, cells = [], i, k, j;
    for (i = 0; i < BINS; i++) cells.push('');
    var P = function (a, b) { return [1 - a / N, b / N, (a - b) / N]; };
    var cell = function (x, y, z) {
      var c = [0, 1, 2].map(function (a) { return (x[a] + y[a] + z[a]) / 3; }), w = wanted(c);
      var b = Math.min(BINS - 1, Math.floor(norm3(through(c, w)) / norm3(w) / TOP * BINS));
      cells[b] += 'M' + [x, y, z].map(function (q) { var s = spot(q); return f1(s[0]) + ' ' + f1(s[1]); }).join('L') + 'Z';
    };
    for (k = 0; k < N; k++) for (j = 0; j <= k; j++) { cell(P(k, j), P(k + 1, j), P(k + 1, j + 1)); if (j < k) cell(P(k, j), P(k, j + 1), P(k + 1, j + 1)); }
    var shade = function (t, dark) {
      var a = dark ? [33, 31, 32] : [255, 252, 245], b = dark ? [222, 155, 44] : [255, 184, 52];
      return 'rgb(' + a.map(function (v, q) { return Math.round(v + (b[q] - v) * Math.pow(t, 0.9)); }).join(',') + ')';
    };
    var tone = function (e, t) { e.setAttribute('class', 'shade'); e.style.setProperty('--dark', shade(t, true)); };     // used by site.css on a dark page
    cells.forEach(function (d, b) { var t = b / (BINS - 1), c = shade(t); if (d) tone(el('path', { d: d, fill: c, stroke: c, 'stroke-width': 0.6 }, left), t); });
    corners(left, true);
    var key = el('g', { transform: 'translate(292 60)' }, left);
    el('text', { x: 0, y: -12, 'class': 'g-sub' }, key, 'step that survives');
    for (i = 0; i < BINS; i++) tone(el('rect', { x: i * 3, y: 0, width: 3.4, height: 9, fill: shade(i / (BINS - 1)), 'stroke-width': 0 }, key), i / (BINS - 1));
    el('rect', { x: 0, y: 0, width: BINS * 3, height: 9, fill: 'none', stroke: '#cfc3b6', 'stroke-width': 0.8 }, key);
    el('text', { x: 0, y: 23, 'class': 'g-sub' }, key, '0%');
    el('text', { x: BINS * 3, y: 23, 'text-anchor': 'end', 'class': 'g-sub' }, key, '48%');
    var ref = spot(REF);
    el('path', { d: 'M0-5 5 0 0 5-5 0Z', transform: 'translate(' + f1(ref[0]) + ' ' + f1(ref[1]) + ')', fill: '#fff', stroke: INK, 'stroke-width': 1.5 }, left);
    el('text', { x: ref[0], y: ref[1] - 13, 'text-anchor': 'middle', 'class': 'g-sub g-halo' }, left, 'reference');
    el('circle', { cx: V[0][0], cy: V[0][1], r: 10, fill: 'none', stroke: BLUE, 'stroke-opacity': 0.35, 'stroke-width': 1.5 }, left);
    el('circle', { cx: V[0][0], cy: V[0][1], r: 5, fill: BLUE, stroke: '#fff', 'stroke-width': 1.5 }, left);
    el('text', { x: V[0][0] - 17, y: V[0][1] + 5, 'text-anchor': 'end', 'class': 'g-lab', fill: '#1a5fd0' }, left, 'optimum');
    var hand = el('g', { 'class': 'g-hand', tabindex: 0, role: 'button', 'aria-label': 'The policy. Drag it, or move it with the arrow keys.' }, left);
    el('circle', { r: 22, fill: 'transparent' }, hand);
    el('circle', { r: 9.5, fill: INK, stroke: '#fff', 'stroke-width': 2.5 }, hand);

    /* the plane of logits: a circle of steps goes in, an ellipse of gradients comes out */
    var CX = 210, CY = 198, RAD = 122, ZOOM = 2;
    AXIS.forEach(function (a, q) {
      el('line', { x1: CX, y1: CY, x2: f1(CX + a[0] * (RAD + 14)), y2: f1(CY - a[1] * (RAD + 14)), 'class': 'g-ray' }, right);
      var x = CX + a[0] * (RAD + 22), y = CY - a[1] * (RAD + 22);
      el('text', { x: f1(x + (q === 1 ? 24 : q === 2 ? -24 : 0)), y: f1(y + (q ? 14 : -2)), 'text-anchor': q ? (q === 1 ? 'end' : 'start') : 'middle', 'class': 'g-sub' }, right,
        ['raise the best arm', 'raise the decoy', 'raise the third arm'][q]);
    });
    el('circle', { cx: CX, cy: CY, r: RAD, 'class': 'g-circle' }, right);
    var oval = el('path', { fill: 'rgba(238,154,18,.13)', stroke: WARM, 'stroke-width': 1.5, 'stroke-opacity': 0.75 }, right);
    var toOpt = arrow(right, BLUE, 2.8), toGrad = arrow(right, WARM, 3.2);
    el('circle', { cx: CX, cy: CY, r: 4.5, fill: INK, stroke: '#fff', 'stroke-width': 1.5 }, right);
    var tagO = el('text', { 'class': 'g-lab g-halo', fill: '#1a5fd0' }, right, 'step toward the optimum');
    var tagG = el('text', { 'class': 'g-lab g-halo', fill: '#a86a00' }, right, 'gradient');

    var cur = REF.slice(), stop = function () {}, touched = false;
    function show(p) {
      cur = p;
      var s = spot(p), z = wanted(p), len = norm3(z), u = z.map(function (v) { return v / len; }), g = through(p, u);
      hand.setAttribute('transform', 'translate(' + f1(s[0]) + ' ' + f1(s[1]) + ')');
      var d = '', q, t, o;
      for (q = 0; q < 72; q++) {
        t = q / 72 * 2 * Math.PI;
        o = flat(through(p, lift([Math.cos(t), Math.sin(t)])));
        d += (q ? 'L' : 'M') + f1(CX + o[0] * RAD * ZOOM) + ' ' + f1(CY - o[1] * RAD * ZOOM);
      }
      oval.setAttribute('d', d + 'Z');
      var a = flat(u), b = flat(g), kept = norm3(g), turn = deg(a, b);
      toOpt(CX, CY, CX + a[0] * RAD, CY - a[1] * RAD);
      toGrad(CX, CY, CX + b[0] * RAD * ZOOM, CY - b[1] * RAD * ZOOM);
      tagO.setAttribute('x', f1(CX + a[0] * RAD - 4)); tagO.setAttribute('y', f1(CY - a[1] * RAD - 12)); tagO.setAttribute('text-anchor', a[0] > 0.45 ? 'middle' : 'start');
      var gx = CX + b[0] * RAD * ZOOM, gy = CY - b[1] * RAD * ZOOM;
      tagG.setAttribute('x', f1(gx + 9)); tagG.setAttribute('y', f1(gy + (b[1] < a[1] * kept ? 15 : 4)));
      say.innerHTML = 'The gradient is turned by <b>' + Math.round(turn) + '&deg;</b> and keeps <b>' + (kept < 0.1 ? (kept * 100).toFixed(1) : Math.round(kept * 100)) + '%</b> of the length of the step.';
    }
    function goto(p, ms) {
      stop();
      var a = cur.slice();
      stop = tween(ms || 900, function (t) { var e = ease(t); show(a.map(function (v, q) { return v + (p[q] - v) * e; })); });
    }
    var PRE = { even: [1 / 3, 1 / 3, 1 / 3], ref: REF, pulled: [0.03, 0.77, 0.2], decoy: [0.02, 0.95, 0.03] };
    seg.addEventListener('seg', function (e) { touched = true; goto(PRE[e.detail]); });

    function fromPointer(e) {
      var m = left.getScreenCTM(); if (!m) return;
      var q = left.createSVGPoint(); q.x = e.clientX; q.y = e.clientY; q = q.matrixTransform(m.inverse());
      var b = (V[1][1] - q.y) / (V[1][1] - V[0][1]), d = (q.x - V[2][0] - b * (V[0][0] - V[2][0])) / (V[1][0] - V[2][0]);
      var p = [b, d, 1 - b - d].map(function (v) { return Math.max(0.004, v); }), sum = p[0] + p[1] + p[2];
      stop(); touched = true; press(seg, ''); show(p.map(function (v) { return v / sum; }));
    }
    var held = false;
    hand.addEventListener('pointerdown', function (e) { held = true; hand.setPointerCapture(e.pointerId); e.preventDefault(); });
    hand.addEventListener('pointermove', function (e) { if (held) fromPointer(e); });
    ['pointerup', 'pointercancel'].forEach(function (n) { hand.addEventListener(n, function () { held = false; }); });
    left.addEventListener('click', function (e) { if (!hand.contains(e.target)) fromPointer(e); });
    hand.addEventListener('keydown', function (e) {
      var m = { ArrowUp: [0.03, -0.015, -0.015], ArrowDown: [-0.03, 0.015, 0.015], ArrowRight: [0, 0.03, -0.03], ArrowLeft: [0, -0.03, 0.03] }[e.key];
      if (!m) return;
      e.preventDefault(); stop(); touched = true; press(seg, '');
      var p = cur.map(function (v, a) { return Math.max(0.004, v + m[a]); }), sum = p[0] + p[1] + p[2];
      show(p.map(function (v) { return v / sum; }));
    });
    if (still) { press(seg, 'pulled'); show(PRE.pulled); return; }
    press(seg, 'even'); show(PRE.even);
    whenSeen(root, function () { window.setTimeout(function () { if (!held && !touched) { press(seg, 'ref'); goto(REF, 1300); } }, 700); });
    onPaper(function () { return !touched; }, function () { stop(); press(seg, 'pulled'); show(PRE.pulled); }, function () { press(seg, 'ref'); show(REF); });
  }

  /* --------------- Figure 4: the same starting policies under two gradients */
  function drawFlows() {
    var root = doc.getElementById('geo-flow');
    if (!root) return;
    var T = 200, starts = [];
    [[0.02, 7], [0.07, 7], [0.16, 6], [0.29, 6], [0.44, 5], [0.61, 4], [0.79, 2]].forEach(function (row) {
      for (var i = 0; i < row[1]; i++) { var s = (i + 0.75) / (row[1] + 0.5), rest = 1 - row[0]; starts.push([row[0], rest * s, rest * (1 - s)]); }
    });
    var run = function (p0, natural) {
      var th = p0.map(Math.log), xy = [], len = [0], best = [], t, a, m, e, s, p = p0, z, zb, q;
      for (t = 0; t <= T; t++) {
        m = Math.max(th[0], th[1], th[2]); e = th.map(function (v) { return Math.exp(v - m); }); s = e[0] + e[1] + e[2];
        p = e.map(function (v) { return v / s; });
        q = spot(p); xy.push(q); best.push(p[0]);
        if (t) len.push(len[t - 1] + Math.hypot(q[0] - xy[t - 1][0], q[1] - xy[t - 1][1]));
        z = [0, 1, 2].map(function (a) { return R[a] - BETA * (th[a] - Math.log(REF[a])); });
        zb = p[0] * z[0] + p[1] * z[1] + p[2] * z[2];
        for (a = 0; a < 3; a++) th[a] += (natural ? 1 : p[a]) * (z[a] - zb);
      }
      return { xy: xy, len: len, best: best };
    };
    var panels = [['.g-a', false, WARM], ['.g-b', true, BLUE]].map(function (q) {
      var svg = root.querySelector(q[0]);
      corners(svg, false);
      var trails = el('g', { fill: 'none', stroke: q[2], 'stroke-width': 1.3, 'stroke-opacity': 0.32, 'stroke-linejoin': 'round' }, svg), dots = el('g', {}, svg);
      return {
        count: root.querySelector(q[0] + 'n'),
        items: starts.map(function (p0) {
          var r = run(p0, q[1]), d = '', lx = -9, ly = -9;
          r.xy.forEach(function (c, i) { if (!i || Math.hypot(c[0] - lx, c[1] - ly) > 0.7 || i === T) { d += (i ? 'L' : 'M') + f1(c[0]) + ' ' + f1(c[1]); lx = c[0]; ly = c[1]; } });
          return { r: r, path: el('path', { d: d }, trails), dot: el('circle', { r: 4, fill: q[2], stroke: '#fff', 'stroke-width': 1.3 }, dots) };
        })
      };
    });
    var slider = root.querySelector('input'), out = root.querySelector('output'), btn = root.querySelector('.replay'), cur = 0, stop = function () {}, playing = false;
    function show(t) {
      cur = t;
      panels.forEach(function (pn) {
        var n = 0;
        pn.items.forEach(function (it) {
          var c = it.r.xy[t];
          it.dot.setAttribute('cx', f1(c[0])); it.dot.setAttribute('cy', f1(c[1]));
          it.path.setAttribute('stroke-dasharray', f1(it.r.len[t]) + ' 2000');
          if (it.r.best[t] > 0.95) n++;
        });
        pn.count.innerHTML = '<b>' + n + '</b> of ' + starts.length + ' at the optimum';
      });
      slider.value = t;
      out.textContent = t === 0 ? 'before the first update' : 'after ' + t + (t === 1 ? ' update' : ' updates');
      slider.setAttribute('aria-valuetext', out.textContent);
    }
    function label() { btn.textContent = playing ? 'Pause' : (cur >= T ? 'Replay' : 'Play'); }
    function halt() { stop(); playing = false; label(); }
    function play() {
      if (cur >= T) show(0);
      var a = cur; playing = true; label();
      stop = tween(9000 * (T - a) / T, function (t) { show(Math.round(a + (T - a) * t)); }, function () { playing = false; label(); });
    }
    slider.max = T;
    btn.addEventListener('click', function () { if (playing) halt(); else play(); });
    slider.addEventListener('input', function () { halt(); show(+slider.value); label(); });
    if (still) { show(100); label(); return; }
    show(0); label();
    whenSeen(root, play);
    onPaper(function () { return cur === 0 || playing; }, function () { halt(); show(100); }, function () { show(0); label(); });
  }

  /* ------------------------------------------------------- 2 x 2 matrices */
  function rot(d) { var c = Math.cos(d * Math.PI / 180), s = Math.sin(d * Math.PI / 180); return [c, -s, s, c]; }
  function mul(A, B) { return [A[0] * B[0] + A[1] * B[2], A[0] * B[1] + A[1] * B[3], A[2] * B[0] + A[3] * B[2], A[2] * B[1] + A[3] * B[3]]; }
  function act(A, v) { return [A[0] * v[0] + A[1] * v[1], A[2] * v[0] + A[3] * v[1]]; }
  function spd(q, l1, l2) { var Q = rot(q), c = Q[0], s = Q[2]; return [l1 * c * c + l2 * s * s, (l1 - l2) * c * s, (l1 - l2) * c * s, l1 * s * s + l2 * c * c]; }   // Q diag Q'
  function power(A, a) {                                                                                                     // symmetric positive definite
    var m = (A[0] + A[3]) / 2, d = Math.hypot((A[0] - A[3]) / 2, A[1]), q = 0.5 * Math.atan2(2 * A[1], A[0] - A[3]) * 180 / Math.PI;
    return spd(q, Math.pow(m + d, a), Math.pow(m - d, a));
  }
  function mix(A, B, t) { return A.map(function (v, i) { return v + (B[i] - v) * t; }); }

  /* ------------------------------- Figure 5: what each optimizer calls a step */
  function drawBalls() {
    var root = doc.getElementById('geo-balls');
    if (!root) return;
    var seg = root.querySelector('.seg'), say = root.querySelector('.schema-say');
    var SAY = {
      '1': 'The policy is spread out. Its covariance is round, all the norms agree, and every step points at the optimum.',
      '2': 'The policy concentrates. The KL ball stretches along the direction that has little variance, and a round ball no longer fits it.',
      '3': 'The features rotate. The KL ball turns with them; the box of a sign step stays aligned with the coordinates.',
      '4': 'The contexts differ. K-FAC measures one average geometry, and the average fits none of the contexts.',
      '5': 'The policy moves away from the reference. The frozen ball still describes the place it was measured at, and only a cap on the step limits the damage.'
    };
    /* amounts of: concentration, rotation, difference between contexts, drift from the reference */
    var STATE = { '1': [0, 0, 0, 0], '2': [1, 0, 0, 0], '3': [1, 40, 0, 0], '4': [1, 40, 1, 0], '5': [1, 40, 1, 1] };
    var panels = Array.prototype.map.call(root.querySelectorAll('.ball'), function (b) {
      var svg = b.querySelector('svg'), g = el('g', { transform: 'translate(140 104)' }, svg);
      el('line', { x1: -122, x2: 122, y1: 0, y2: 0, 'class': 'g-ray' }, g); el('line', { y1: -94, y2: 94, x1: 0, x2: 0, 'class': 'g-ray' }, g);
      var o = { kind: b.getAttribute('data-k'), tag: b.querySelector('.ball-tag'), box: b };
      o.ball = el('path', { 'class': 'g-ball' }, g);
      o.tan = el('line', { 'class': 'g-tan' }, g);
      o.aim = el('line', { x1: 0, y1: 0, stroke: BLUE, 'stroke-width': 1.8, 'stroke-dasharray': '4 4' }, g);
      o.goal = el('circle', { r: 5, fill: BLUE, stroke: '#fff', 'stroke-width': 1.5 }, g);
      o.grad = arrow(g, WARM, 2.2);
      o.step = arrow(g, INK, 3.1);
      el('circle', { r: 3.6, fill: INK, stroke: '#fff', 'stroke-width': 1.2 }, g);
      return o;
    });
    var Z = [Math.SQRT1_2, Math.SQRT1_2], AREA = 55;
    var cur = STATE['1'].slice(), stop = function () {}, touched = false;
    function show(s) {
      cur = s;
      var L2 = 1 - 0.8 * s[0], Q = s[1];                                          // variances at the reference: 1 and L2
      var F0 = spd(Q, 1, L2), F = spd(Q, 1 - 0.62 * s[3], L2 + 0.6 * s[3]);        // the current policy
      var other = spd(Q, L2 + 0.6 * s[3], 1 - 0.62 * s[3]), Fbar = mix(F, other, 0.5 * s[2]);
      var z = act(rot(Q), Z), g = act(F, z), gl = Math.hypot(g[0], g[1]);
      var A = { round: [1, 0, 0, 1], half: power(F, 0.5), kfac: Fbar, frozen: F0, exact: F };
      panels.forEach(function (o) {
        var pt, d = '', i, t, v, W, Ai;
        if (o.kind === 'box') {
          var h = AREA * 0.886;
          d = 'M' + f1(-h) + ' ' + f1(-h) + 'H' + f1(h) + 'V' + f1(h) + 'H' + f1(-h) + 'Z';
          pt = [g[0] >= 0 ? h : -h, g[1] >= 0 ? h : -h];
        } else {
          W = A[o.kind];
          var c = AREA * Math.pow(W[0] * W[3] - W[1] * W[2], 0.25), H = power(W, -0.5);   // every ball has the same area
          for (i = 0; i < 80; i++) { t = i / 80 * 2 * Math.PI; v = act(H, [Math.cos(t), Math.sin(t)]); d += (i ? 'L' : 'M') + f1(c * v[0]) + ' ' + f1(-c * v[1]); }
          d += 'Z';
          Ai = act(power(W, -1), g); t = c / Math.sqrt(g[0] * Ai[0] + g[1] * Ai[1]);
          pt = [Ai[0] * t, Ai[1] * t];
        }
        o.ball.setAttribute('d', d);
        var nx = -g[1] / gl, ny = g[0] / gl;
        o.tan.setAttribute('x1', f1(pt[0] - nx * 62)); o.tan.setAttribute('y1', f1(-(pt[1] - ny * 62)));
        o.tan.setAttribute('x2', f1(pt[0] + nx * 62)); o.tan.setAttribute('y2', f1(-(pt[1] + ny * 62)));
        o.aim.setAttribute('x2', f1(z[0] * 92)); o.aim.setAttribute('y2', f1(-z[1] * 92));
        o.goal.setAttribute('cx', f1(z[0] * 92)); o.goal.setAttribute('cy', f1(-z[1] * 92));
        o.grad(0, 0, g[0] / gl * 80, -g[1] / gl * 80);
        o.step(0, 0, pt[0], -pt[1]);
        var off = deg(pt, z), good = off < 1.5;
        o.tag.textContent = good ? 'points at the optimum' : Math.round(off) + '° off';
        o.box.classList.toggle('bad', !good);
      });
    }
    function goto(k) {
      stop(); say.textContent = SAY[k];
      var a = cur.slice(), b = STATE[k];
      stop = tween(1000, function (t) { var e = ease(t); show(a.map(function (v, i) { return v + (b[i] - v) * e; })); });
    }
    seg.addEventListener('seg', function (e) { touched = true; goto(e.detail); });
    var first = still ? '4' : '1';
    function jump(k) { stop(); press(seg, k); say.textContent = SAY[k]; show(STATE[k].slice()); }
    jump(first);
    onPaper(function () { return !touched; }, function () { jump('4'); }, function () { jump('2'); });
    whenSeen(root, function () { window.setTimeout(function () { if (cur[0] === 0 && !touched) { press(seg, '2'); goto('2'); } }, 1600); }, 0.5);
  }

  /* ---------------------------- Figure 6: the change of coordinates, theta to u */
  function drawWhiten() {
    var root = doc.getElementById('geo-white');
    if (!root) return;
    var svg = root.querySelector('svg'), slider = root.querySelector('input'), out = root.querySelector('output'), btn = root.querySelector('.replay');
    var F0 = spd(28, Math.sqrt(7), 1 / Math.sqrt(7));                              // determinant 1, so areas do not change
    var z = act(rot(28), [0.5, 0.866]), G = 21, U = 34, i;
    var defs = el('defs', {}, svg), clip = el('clipPath', { id: 'gw-clip' }, defs);
    var frame = [el('rect', { x: 1, y: 1, width: 758, height: 348, rx: 14 }, clip), el('rect', { x: 1, y: 1, width: 758, height: 348, rx: 14, 'class': 'g-paper' }, svg)];
    var g = el('g', { transform: 'translate(380 175)' }, el('g', { 'clip-path': 'url(#gw-clip)' }, svg));
    var grid = [];
    for (i = -G; i <= G; i++) { grid.push([el('line', { 'class': 'g-grid' }, g), [i, -G], [i, G]]); grid.push([el('line', { 'class': 'g-grid' }, g), [-G, i], [G, i]]); }
    var ovals = [1.05, 2.1, 3.15].map(function (c, q) { return [c, el('path', { 'class': 'g-level' + (q ? '' : ' in') }, g)]; });
    var box = el('path', { 'class': 'g-box' }, g);
    var toOpt = arrow(g, BLUE, 3), toGrad = arrow(g, WARM, 3);
    el('circle', { r: 4.5, fill: INK, stroke: '#fff', 'stroke-width': 1.5 }, g);
    var tO = el('text', { 'class': 'g-lab g-halo2', fill: '#1a5fd0' }, g, 'to the optimum'), tG = el('text', { 'class': 'g-lab g-halo2', fill: '#a86a00' }, g, 'gradient');
    var name = el('text', { x: 20, y: 32, 'class': 'g-name g-halo2' }, svg), nameS = el('text', { x: 20, y: 51, 'class': 'g-sub g-halo2' }, svg);
    el('text', { x: 20, y: 318, 'class': 'g-sub g-halo2 g-key' }, svg, 'ovals: equal KL from the reference');
    el('text', { x: 20, y: 336, 'class': 'g-sub g-halo2 g-key' }, svg, 'shaded: one sign step in whitened coordinates');
    // on a phone the drawing keeps its middle part, and the key moves below it (article.css)
    function fit() {
      var small = root.clientWidth > 0 && root.clientWidth < 520, x = small ? 185 : 0, w = small ? 390 : 760;
      svg.setAttribute('viewBox', x + ' 0 ' + w + ' 350');
      frame.forEach(function (r) { r.setAttribute('x', x + 1); r.setAttribute('width', w - 2); });
      name.setAttribute('x', x + 20); name.setAttribute('y', small ? 314 : 32);
      nameS.setAttribute('x', x + 20); nameS.setAttribute('y', small ? 333 : 51);
    }
    fit(); window.addEventListener('resize', fit);
    var cur = 0, stop = function () {}, playing = false;
    function show(s) {
      cur = s;
      var Ts = power(F0, s / 2), Ks = power(F0, (s - 1) / 2), at = function (M, v) { var q = act(M, v); return [q[0] * U, -q[1] * U]; };
      grid.forEach(function (q) {
        var a = at(Ts, q[1]), b = at(Ts, q[2]);
        q[0].setAttribute('x1', f1(a[0])); q[0].setAttribute('y1', f1(a[1])); q[0].setAttribute('x2', f1(b[0])); q[0].setAttribute('y2', f1(b[1]));
      });
      ovals.forEach(function (q) {
        var d = '', i, t, v;
        for (i = 0; i < 90; i++) { t = i / 90 * 2 * Math.PI; v = at(Ks, [q[0] * Math.cos(t), q[0] * Math.sin(t)]); d += (i ? 'L' : 'M') + f1(v[0]) + ' ' + f1(v[1]); }
        q[1].setAttribute('d', d + 'Z');
      });
      box.setAttribute('d', 'M' + [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(function (c) { var v = at(Ks, [c[0] * 0.74, c[1] * 0.74]); return f1(v[0]) + ' ' + f1(v[1]); }).join('L') + 'Z');
      var a = act(Ts, z), b = act(power(F0, 1 - s / 2), z), la = Math.hypot(a[0], a[1]), lb = Math.hypot(b[0], b[1]);
      var pa = [a[0] / la * 132, -a[1] / la * 132], pb = [b[0] / lb * 100, -b[1] / lb * 100];
      toOpt(0, 0, pa[0], pa[1]); toGrad(0, 0, pb[0], pb[1]);
      tO.setAttribute('x', f1(pa[0])); tO.setAttribute('y', f1(pa[1] - 10)); tO.setAttribute('text-anchor', 'middle');
      tG.setAttribute('x', f1(pb[0] + 11)); tG.setAttribute('y', f1(pb[1] + 12));
      name.textContent = s < 0.03 ? 'θ, the original coordinates' : s > 0.97 ? 'u, the whitened coordinates' : 'from θ to u';
      nameS.textContent = s < 0.03 ? 'the KL ball is an ellipse' : s > 0.97 ? 'the KL ball is a circle' : 'applying a power of the Fisher at the reference';
      out.textContent = 'angle between the two arrows: ' + Math.round(deg(a, b)) + '°';
      slider.value = Math.round(s * 100);
      slider.setAttribute('aria-valuetext', name.textContent + ', ' + out.textContent);
    }
    function label() { btn.textContent = playing ? 'Pause' : 'Play'; }
    function play() {
      var a = cur, b = cur > 0.5 ? 0 : 1; playing = true; label();
      stop = tween(2600, function (t) { show(a + (b - a) * ease(t)); }, function () { playing = false; label(); });
    }
    btn.addEventListener('click', function () { if (playing) { stop(); playing = false; label(); } else play(); });
    slider.addEventListener('input', function () { stop(); playing = false; label(); show(slider.value / 100); });
    show(still ? 0.35 : 0); label();
    onPaper(function () { return cur === 0 || playing; }, function () { stop(); playing = false; label(); show(0.35); }, function () { show(0); });
    whenSeen(root, function () { window.setTimeout(function () { if (cur === 0 && !playing) play(); }, 900); });
  }

  /* ---------------- Figure 7: the map of the hard cases; a cell shows its reason */
  function drawMap() {
    var root = doc.getElementById('geo-map');
    if (!root) return;
    var cells = Array.prototype.slice.call(root.querySelectorAll('button.hc')), who = root.querySelector('.hc-who'), why = root.querySelector('.hc-why');
    var heads = Array.prototype.slice.call(root.querySelectorAll('thead th'));
    var STATE = { ok: 'reaches the optimum', no: 'trapped', half: 'only under a condition', na: 'not part of this setting' };
    function pick(b) {
      cells.forEach(function (c) { c.setAttribute('aria-pressed', c === b ? 'true' : 'false'); });
      var row = b.closest('tr').querySelector('th').textContent, col = heads[b.closest('td').cellIndex].getAttribute('data-name');
      who.innerHTML = '';
      who.appendChild(doc.createTextNode(row + ', ' + col + ': '));
      var e = doc.createElement('b'); e.textContent = STATE[b.getAttribute('data-s')]; who.appendChild(e);
      why.textContent = b.getAttribute('data-why');
    }
    cells.forEach(function (b) {
      b.addEventListener('click', function () { pick(b); });
      b.addEventListener('mouseenter', function () { pick(b); });
      b.addEventListener('focus', function () { pick(b); });
    });
    pick(root.querySelector('button.hc[data-first]') || cells[0]);
  }

  function build() { drawScores(); drawCovariance(); drawFlows(); drawBalls(); drawWhiten(); drawMap(); }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', build); else build();
})();
