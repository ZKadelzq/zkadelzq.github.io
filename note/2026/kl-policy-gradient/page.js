/* Study note: KL-regularized policy gradient.
   Iterates the exact update on a four-arm softmax bandit in the browser and draws the two
   illustrations and Table 1 from the result. Nothing here is taken from an experiment log. */
(function () {
  'use strict';
  var doc = document;
  var still = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || /[?&]static\b/.test(location.search);

  /* ?open=1 opens every fold (for printing, or for reading the notes straight through) */
  if (/[?&]open\b/.test(location.search)) {
    Array.prototype.forEach.call(doc.querySelectorAll('details.fold'), function (d) { d.open = true; });
  }

  /* ------------------------------------------------------------ the bandit */
  var R = [1, 0.9, 0, 0];      // rewards: best arm, decoy, two others
  var BETA = 0.01;             // weight of the KL term
  var Q = 0.5;                 // reference mass on the decoy
  var ETA = 1;                 // step size, the same for both methods
  var TOL = 1e-3, FLOOR = 1e-5, TMAX = 600000;

  /* the reference policy as logits, and the log of the closed-form optimum pi* ∝ pi_ref · exp(r / beta) */
  function setup(p) {
    var rest = (1 - p - Q) / 2, ref = [p, Q, rest, rest], thref = [], w = [], a, m, s = 0;
    for (a = 0; a < 4; a++) { thref[a] = Math.log(ref[a]); w[a] = thref[a] + R[a] / BETA; }
    m = Math.max(w[0], w[1], w[2], w[3]);
    for (a = 0; a < 4; a++) s += Math.exp(w[a] - m);
    return { thref: thref, lstar: w.map(function (v) { return v - m - Math.log(s); }) };
  }
  /* One run of exact gradient ascent, started at the reference.
       mode 'pg':  theta(a) += eta * pi(a) * (z(a) - pi.z)   plain policy gradient at U = I
       mode 'npg': theta(a) += eta * (z(a) - pi.z)           natural gradient (a common shift of the logits changes nothing)
     with z(a) = r(a) - beta * (theta(a) - theta_ref(a)). The regret J* - J(pi) equals beta * KL(pi || pi*) for this
     objective. The four arms are written out one by one so that the loop allocates nothing: the page runs about
     half a million updates when it loads. Only the updates where something visibly changed are kept. */
  function run(p, mode, dense) {
    var S = setup(p), pg = mode === 'pg';
    var r0 = S.thref[0], r1 = S.thref[1], r2 = S.thref[2], r3 = S.thref[3];
    var L0 = S.lstar[0], L1 = S.lstar[1], L2 = S.lstar[2], L3 = S.lstar[3];
    var a0 = r0, a1 = r1, a2 = r2, a3 = r3;
    var out = [], hit = null, minp = 1;
    var step = dense ? 1.03 : 1.1, up = Math.pow(10, dense ? 0.03 : 0.06), dn = 1 / up;
    var lastT = 0, lastR = 0, lastP = 0;
    var t, m, e0, e1, e2, e3, s, ln, p0, p1, p2, p3, reg, z0, z1, z2, z3, zb, keep;
    for (t = 0; t <= TMAX; t++) {
      m = Math.max(a0, a1, a2, a3);
      e0 = Math.exp(a0 - m); e1 = Math.exp(a1 - m); e2 = Math.exp(a2 - m); e3 = Math.exp(a3 - m);
      s = e0 + e1 + e2 + e3; ln = m + Math.log(s);
      p0 = e0 / s; p1 = e1 / s; p2 = e2 / s; p3 = e3 / s;
      reg = BETA * (p0 * (a0 - ln - L0) + p1 * (a1 - ln - L1) + p2 * (a2 - ln - L2) + p3 * (a3 - ln - L3));
      if (p0 < minp) minp = p0;
      z0 = R[0] - BETA * (a0 - r0); z1 = R[1] - BETA * (a1 - r1); z2 = R[2] - BETA * (a2 - r2); z3 = R[3] - BETA * (a3 - r3);
      zb = p0 * z0 + p1 * z1 + p2 * z2 + p3 * z3;
      keep = t < 2 || t >= lastT * step || reg > lastR * up || reg < lastR * dn || Math.abs(p0 - lastP) >= 0.01;
      if (hit === null && reg < TOL) { hit = t; keep = true; }
      if (keep) {
        out.push({ t: t, reg: reg, pi: [p0, p1, p2], want: [z0 - zb, z1 - zb, z2 - zb] });
        lastT = t; lastR = reg; lastP = p0;
      }
      if (hit !== null && reg < FLOOR) break;
      if (pg) { a0 += ETA * p0 * (z0 - zb); a1 += ETA * p1 * (z1 - zb); a2 += ETA * p2 * (z2 - zb); a3 += ETA * p3 * (z3 - zb); }
      else { a0 += ETA * (z0 - zb); a1 += ETA * (z1 - zb); a2 += ETA * (z2 - zb); a3 += ETA * (z3 - zb); }
    }
    return { pts: out, hit: hit, minp: minp };
  }

  /* ------------------------------------------------------------ formatting */
  var SUP = { '-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹' };
  function int(v) { return Math.round(v).toLocaleString('en-US'); }
  function parts(v) {                       // mantissa with one decimal, and exponent
    var e = Math.floor(Math.log(Math.abs(v)) / Math.LN10 + 1e-12), m = Math.abs(v) / Math.pow(10, e);
    if (m.toFixed(1) === '10.0') { m = 1; e += 1; }
    return [m.toFixed(1), e];
  }
  function sciText(v) {                     // plain text, for tooltips
    if (v >= 0.1) return v.toFixed(2);
    var q = parts(v);
    return q[0] + ' × 10' + String(q[1]).split('').map(function (c) { return SUP[c]; }).join('');
  }
  function sciHTML(v) {
    var q = parts(v);
    return q[0] + ' &times; 10<sup>' + (q[1] < 0 ? '&minus;' + (-q[1]) : q[1]) + '</sup>';
  }

  var DENOMS = [5, 20, 40, 80];
  var BLUES = ['#93b8f4', '#4f8ae8', '#1d5fd6', '#0b347f'];
  var TEAL = '#0b9488';

  function build() {
    var chart = stallFrame();                    // axes first; the curves arrive when the runs are done
    var runs = DENOMS.map(function (d) { return { d: d }; });
    var jobs = runs.map(function (r) {
      return function () { r.npg = run(1 / r.d, 'npg', false); r.pg = run(1 / r.d, 'pg', r.d === 40); };
    });
    var done = function () {
      drawStall(chart, runs);
      fillTable(runs);
      initMech(runs[2].pg);
    };
    if (still) { jobs.forEach(function (job) { job(); }); done(); return; }
    /* one reference at a time, each in its own task, so the page stays responsive while it computes */
    var next = function () {
      if (!jobs.length) { done(); return; }
      jobs.shift()();
      window.setTimeout(next, 0);
    };
    window.setTimeout(next, 30);
  }

  /* ------------------------------------------------- figure at the top: regret */
  function stallFrame() {
    if (!window.Charts || !doc.getElementById('c-stall')) return null;
    return window.Charts.xy('c-stall', {
      title: 'The less mass the reference gives the best arm, the longer plain policy gradient stays stuck',
      subtitle: 'Regret after each update, with exact gradients. Blue: plain policy gradient, for four references. Green: the natural gradient at the same step size, for the same four.',
      alt: 'Regret against the number of updates on log axes. Plain policy gradient sits on a plateau near 0.07 that lasts longer as the reference puts less mass on the best arm; the natural gradient curves fall within about a hundred updates for all four references.',
      height: 410, aspect: 0.5, legend: false, table: false, endLabels: false, tipAll: false, rightPadNarrow: 22,
      x: {
        type: 'log', domain: [1, 600000], label: 'Updates (log scale)', name: 'Updates',
        ticks: [{ v: 1, label: '1' }, { v: 10, label: '10' }, { v: 100, label: '100' }, { v: 1000, label: '1k' }, { v: 10000, label: '10k' }, { v: 100000, label: '100k' }],
        tip: function (v) { return 'After ' + int(v) + (v === 1 ? ' update' : ' updates'); }
      },
      y: {
        type: 'log', domain: [1e-5, 1], label: 'Regret (log scale)', name: 'Regret',
        ticks: [1, 0.1, 0.01, 0.001, 0.0001, 0.00001],
        tickFmt: function (v) { return v >= 1 ? '1' : '10^−' + Math.round(-Math.log(v) / Math.LN10); },
        fmt: sciText
      },
      refs: [{ y: TOL, color: '#8b95a7', dash: '4 4', width: 1.1, label: 'regret 10⁻³', labelX: 'left', hideNarrow: true }],
      notes: [],
      series: []
    });
  }
  function drawStall(chart, runs) {
    if (!chart) return;
    var series = [], npgHits = runs.map(function (r) { return r.npg.hit; });
    var line = function (pts) {
      return pts.filter(function (p) { return p.t >= 1 && p.reg >= FLOOR; }).map(function (p) { return { x: p.t, y: p.reg }; });
    };
    runs.forEach(function (r) {
      series.push({ name: 'Natural gradient, 1/' + r.d, color: TEAL, marker: 'none', width: 1.6, points: line(r.npg.pts) });
    });
    runs.forEach(function (r, i) {
      series.push({ name: 'Plain gradient, 1/' + r.d, color: BLUES[i], marker: 'none', width: 2.3, points: line(r.pg.pts) });
    });
    var where = [
      { anchor: 'end', dx: -10, dy: 17 },
      { anchor: 'start', dx: 10, dy: -22 },
      { anchor: 'start', dx: 10, dy: -22 },
      { anchor: 'end', dx: -10, dy: 17 }
    ];
    runs.forEach(function (r, i) {
      var at = r.pg.pts.filter(function (p) { return p.t === r.pg.hit; })[0];
      series.push({
        name: 'Plain gradient, 1/' + r.d, color: BLUES[i], line: false, marker: 'circle', r: 5,
        points: [{ x: at.t, y: at.reg, label: '1/' + r.d + ' of the mass\n' + int(at.t) + ' updates', labelNarrow: '1/' + r.d,
          anchor: where[i].anchor, dx: where[i].dx, dy: where[i].dy, note: 'First update with regret below 10⁻³' }]
      });
    });
    chart.cfg.notes = [
      { x: 2.3, y: 3.2e-4, text: 'natural gradient, same step size:\n' + Math.min.apply(null, npgHits) + ' to ' + Math.max.apply(null, npgHits) + ' updates', color: '#0a6b62', hideNarrow: true },
      { x: 190, y: 0.17, text: 'plain policy gradient', color: '#0f3f9c', hideNarrow: true }
    ];
    chart.cfg.series = series;
    chart.render(!still && chart.seen === true);   // not on screen yet: the chart draws itself in when it scrolls into view
  }

  /* -------------------------------------------------------------- Table 1 */
  function fillTable(runs) {
    runs.forEach(function (r) {
      var tr = doc.querySelector('#tab-stall tr[data-p="' + r.d + '"]');
      if (!tr) return;
      var set = function (k, h) { var c = tr.querySelector('[data-k="' + k + '"]'); if (c) c.innerHTML = h; };
      var prod = r.pg.hit * r.pg.minp;
      set('minp', r.pg.minp >= 0.01 ? r.pg.minp.toFixed(2) : sciHTML(r.pg.minp));
      set('hit', int(r.pg.hit));
      set('prod', prod >= 100 ? int(prod) : prod.toFixed(1));
      set('npg', int(r.npg.hit));
    });
  }

  /* ------------------------------------- Figure 3: mass x step asked for = step delivered */
  function initMech(r) {
    var root = doc.getElementById('mech');
    if (!root) return;
    var NS = 'http://www.w3.org/2000/svg';
    var el = function (name, attrs, parent) {
      var n = doc.createElementNS(NS, name), k;
      for (k in attrs) n.setAttribute(k, attrs[k]);
      if (parent) parent.appendChild(n);
      return n;
    };
    var all = function (sel, ctx) { return Array.prototype.slice.call(ctx.querySelectorAll(sel)); };
    var pts = r.pts, n = pts.length;
    var LMAX = Math.max(5, Math.log(pts[n - 1].t + 1) / Math.LN10);

    /* The figure exists in two layouts, a wide one and a stacked one for narrow screens; the stylesheet shows
       one of them. Each carries its own geometry in data attributes, and both are kept up to date. */
    var strips = all('.m-time', root).map(function (g) {
      var X0 = +g.getAttribute('data-x0'), X1 = +g.getAttribute('data-x1'), Y0 = +g.getAttribute('data-y0'), Y1 = +g.getAttribute('data-y1');
      var lx = function (t) { return X0 + Math.log(t + 1) / Math.LN10 / LMAX * (X1 - X0); };
      var ly = function (v) { return Y0 + 7 - Math.log(Math.max(v, 6.4e-6)) / Math.LN10 / 5.2 * (Y1 - Y0 - 14); };
      var d = '';
      pts.forEach(function (p, i) { d += (i ? 'L' : 'M') + lx(p.t).toFixed(1) + ' ' + ly(p.reg).toFixed(1); });
      g.querySelector('.m-curve').setAttribute('d', d);
      var grid = g.querySelector('.m-grid'), ticks = g.querySelector('.m-ticks');
      [[0, '0'], [10, '10'], [100, '100'], [1000, '1k'], [10000, '10k'], [100000, '100k']].forEach(function (q) {
        if (lx(q[0]) > X1 + 1) return;
        if (q[0]) el('line', { x1: lx(q[0]), x2: lx(q[0]), y1: Y0, y2: Y1 }, grid);
        el('text', { x: lx(q[0]), y: Y1 + 16, 'text-anchor': !q[0] ? 'start' : (lx(q[0]) > X1 - 12 ? 'end' : 'middle') }, ticks).textContent = q[1];
      });
      [[1, null], [1e-2, '2'], [1e-4, '4']].forEach(function (q) {
        var t = el('text', { x: X0 - 8, y: ly(q[0]) + 4, 'text-anchor': 'end' }, ticks);
        if (!q[1]) { t.textContent = '1'; return; }
        el('tspan', {}, t).textContent = '10';
        el('tspan', { dy: -4, 'font-size': 8.4 }, t).textContent = '−' + q[1];
        el('line', { x1: X0, x2: X1, y1: ly(q[0]), y2: ly(q[0]) }, grid);
      });
      return { lx: lx, ly: ly, head: g.querySelector('.m-playhead'), dot: g.querySelector('.m-dot') };
    });
    var rows = [0, 1, 2].map(function (i) {
      return all('[data-row="' + i + '"]', root).map(function (g) {
        var get = function (k) { return g.querySelector('[data-k="' + k + '"]'); };
        return { mass: get('mass'), massv: get('massv'), want: get('want'), wantv: get('wantv'), got: get('got'), gotv: get('gotv') };
      });
    });
    var slider = doc.getElementById('mech-t'), out = doc.getElementById('mech-out'), btn = doc.getElementById('mech-play');

    /* a number in an SVG text node: three decimals, or mantissa and raised exponent when it is tiny */
    function put(node, v, signed) {
      var a = Math.abs(v), sign = v < 0 ? '−' : (signed ? '+' : '');
      while (node.firstChild) node.removeChild(node.firstChild);
      if (a < 1e-12) { node.textContent = '0'; return; }
      if (a >= 0.01) { node.textContent = sign + a.toFixed(3); return; }
      var q = parts(a);
      el('tspan', {}, node).textContent = sign + q[0] + '×10';
      el('tspan', { dy: -4, 'font-size': 8.6 }, node).textContent = (q[1] < 0 ? '−' : '') + Math.abs(q[1]);
    }
    /* a signed bar grows from the zero line of its track; scale and limits come from the bar's own attributes */
    function bar(node, v) {
      var zero = +node.getAttribute('data-zero'), w = Math.min(Math.abs(v) * +node.getAttribute('data-scale'), +node.getAttribute('data-half'));
      node.setAttribute('x', (v >= 0 ? zero : zero - w).toFixed(1));
      node.setAttribute('width', w.toFixed(1));
      node.setAttribute('class', v >= 0 ? 'm-pos' : 'm-neg');
    }
    var cur = -1;
    function show(i) {
      i = Math.max(0, Math.min(n - 1, i));
      if (i === cur) return;
      cur = i;
      var p = pts[i];
      rows.forEach(function (layouts, k) {
        var got = p.pi[k] * p.want[k];
        layouts.forEach(function (row) {
          row.mass.setAttribute('width', (p.pi[k] * +row.mass.getAttribute('data-scale')).toFixed(1));
          put(row.massv, p.pi[k], false);
          bar(row.want, p.want[k]);
          put(row.wantv, p.want[k], true);
          bar(row.got, got);
          put(row.gotv, got, true);
        });
      });
      strips.forEach(function (s) {
        var x = s.lx(p.t).toFixed(1);
        s.head.setAttribute('x1', x); s.head.setAttribute('x2', x);
        s.dot.setAttribute('cx', x); s.dot.setAttribute('cy', s.ly(p.reg).toFixed(1));
      });
      var say = p.t === 0 ? 'before the first update' : 'after ' + int(p.t) + (p.t === 1 ? ' update' : ' updates');
      out.innerHTML = say + ' &middot; regret ' + (p.reg >= 0.1 ? p.reg.toFixed(2) : sciHTML(p.reg));
      slider.value = i;
      slider.setAttribute('aria-valuetext', say);
    }

    slider.max = n - 1;
    var playing = false, raf = 0, t0 = 0, i0 = 0, PER = 9500 / n;       // about 9.5 s for the whole run
    function label() { btn.textContent = playing ? 'Pause' : (cur >= n - 1 ? 'Replay' : 'Play'); }
    function stop() { playing = false; if (raf) window.cancelAnimationFrame(raf); raf = 0; label(); }
    function tick(now) {
      if (!playing) return;
      if (!t0) t0 = now;
      show(i0 + Math.floor((now - t0) / PER));
      if (cur >= n - 1) { stop(); return; }
      raf = window.requestAnimationFrame(tick);
    }
    function play() {
      if (cur >= n - 1) { cur = -1; show(0); }
      playing = true; t0 = 0; i0 = cur;
      label();
      raf = window.requestAnimationFrame(tick);
    }
    btn.addEventListener('click', function () { if (playing) stop(); else play(); });
    slider.addEventListener('input', function () { if (playing) stop(); show(+slider.value); label(); });

    /* a single frame from the middle of the plateau: without motion, and on paper if the reader has not started the run */
    var mid = 0, printed = false;
    pts.forEach(function (p, i) { if (p.t <= 1000) mid = i; });
    if (still) {
      show(mid);
      label();
    } else {
      show(0);
      label();
      window.addEventListener('beforeprint', function () { if (cur === 0 || playing) { printed = true; stop(); show(mid); label(); } });
      window.addEventListener('afterprint', function () { if (printed) { printed = false; show(0); label(); } });
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (en) {
          if (en[0].isIntersecting) { io.disconnect(); play(); }
        }, { threshold: 0.6 });
        io.observe(root);
      }
    }
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', build);
  else build();
})();
