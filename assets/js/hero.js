/* Zhiqi Liang · homepage, the first screen
   Iso-lines of a loss surface, and three optimizers that start from the same point: gradient descent, momentum, Newton.
   Each run is computed step by step, not drawn by hand. A click starts three new runs; the earlier ones stay, faded. */
(function () {
  'use strict';
  var box = document.querySelector('.hero');
  if (!box) return;
  var c = box.querySelector('canvas'),
    g = c.getContext('2d'),
    still = /[?&]static\b/.test(location.search) || matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W, H, S, ox, oy, base, sets = [],
    raf = 0,
    D;
  var COL = ['#ffae1a', '#2a74ea', '#f4573a'];
  // the ground, the ink, and the colour of an iso-line by height (0 = the basin), in light and dark
  var LIGHT = { bg: '#fff', halo: 'rgba(255,255,255,.92)', ink: '#26262c', sky: [[0, '#4d97f5'], [.35, '#8fc0fb'], [1, '#cfe3fb']] },
    DARK = { bg: '#17171b', halo: 'rgba(23,23,27,.9)', ink: '#eeedf3', sky: [[0, '#3f74bd'], [.35, '#2d4f82'], [1, '#202f48']], blue: '#4f93fb' },
    look = LIGHT;

  function pick() {
    look = document.documentElement.getAttribute('data-theme') === 'dark' ? DARK : LIGHT;
  }
  function bump(x, y, a, b, s, t, r) {
    var C = Math.cos(r || 0),
      Z = Math.sin(r || 0),
      u = ((x - a) * C + (y - b) * Z) / s,
      v = (-(x - a) * Z + (y - b) * C) / t;
    return Math.exp(-(u * u + v * v) / 2);
  }

  function f(x, y) {
    var a = y - .30 * x * x + .46,
      b = x - 1.0;
    return .17 * b * b + 1.55 * a * a / (1 + .32 * a * a) - .52 * bump(x, y, -1.55, .66, .30, .26, .3) - .30 * bump(x, y, .06, .92, .26, .22) + .30 * bump(x, y, 1.72, 1.02, .34, .26, .5) + .22 * bump(x, y, -.55, .30, .34, .2, -.6) - .16 * bump(x, y, -2.3, -.35, .5, .3) + .16 * bump(x, y, .55, -.95, .5, .22, .1) - .10 * bump(x, y, 2.35, .1, .3, .4) +
      .030 * Math.sin(3.1 * x + 1.7 * y + .6) + .022 * Math.sin(-2.2 * x + 4.1 * y + 2.1) + .014 * Math.sin(5.3 * x + 2.9 * y + 4.0);
  }
  var e = 1e-3;

  function gr(x, y) {
    return [(f(x + e, y) - f(x - e, y)) / (2 * e), (f(x, y + e) - f(x, y - e)) / (2 * e)];
  }

  function hs(x, y) {
    var a = gr(x + e, y),
      b = gr(x - e, y),
      k = gr(x, y + e),
      l = gr(x, y - e);
    return [(a[0] - b[0]) / (2 * e), (a[1] - b[1] + k[0] - l[0]) / (4 * e), (k[1] - l[1]) / (2 * e)];
  }

  function px(p) {
    return [ox + p[0] * S, oy - p[1] * S];
  }

  function hex(h) {
    return [1, 3, 5].map(function (i) {
      return parseInt(h.slice(i, i + 2), 16);
    });
  }

  function ramp(st, t) {
    var i, a, b, u;
    for (i = 1; i < st.length; i++)
      if (t <= st[i][0] || i === st.length - 1) {
        a = st[i - 1];
        b = st[i];
        u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
        a = hex(a[1]);
        b = hex(b[1]);
        return 'rgb(' + a.map(function (v, k) {
          return Math.round(v + (b[k] - v) * u);
        }).join(',') + ')';
      }
  }

  function size() {
    D = Math.min(2, devicePixelRatio || 1);
    var r = box.getBoundingClientRect(),
      phone;
    W = r.width;
    H = r.height;
    phone = W < 700;
    c.width = W * D;
    c.height = H * D;
    /* the default start sits 1.10 above the origin and the runs reach .76 below it: keep 88 px free for the menu and 70 px for the legend */
    S = phone ? W / 3.5 : Math.min(Math.max(150, H - 158) / 1.862, W / 4.5);
    ox = phone ? W * .55 : W * .655;
    oy = phone ? H * .47 : 88 + 1.10 * S + Math.max(0, H - 158 - 1.862 * S) / 2;
    var st = 4,
      nx = Math.ceil(W / st) + 1,
      ny = Math.ceil(H / st) + 1,
      v = new Float32Array(nx * ny),
      mn = 1e9,
      mx = -1e9,
      i, j, n = phone ? 30 : 40,
      k;
    for (j = 0; j < ny; j++)
      for (i = 0; i < nx; i++) {
        var z = Math.log(1.62 + Math.max(-1.5, f((i * st - ox) / S, (oy - j * st) / S)));
        v[j * nx + i] = z;
        if (z < mn) mn = z;
        if (z > mx) mx = z;
      }
    base = document.createElement('canvas');
    base.width = c.width;
    base.height = c.height;
    var b = base.getContext('2d');
    b.setTransform(D, 0, 0, D, 0, 0);
    b.lineCap = b.lineJoin = 'round';
    for (k = 1; k < n; k++) {
      var L = mn + (mx - mn) * Math.pow(k / n, 1.02),
        M = new Map(),
        add = function (p, r) {
          var a = M.get(p);
          if (a) a.push(r);
          else M.set(p, [r]);
        };
      var pt = function (t) {
        var h = t % 2 === 0,
          o = (t - (h ? 0 : 1)) / 2,
          y = Math.floor(o / nx),
          x = o - y * nx,
          A = v[o] - L,
          B = v[h ? o + 1 : o + nx] - L,
          z = A / (A - B);
        return h ? [(x + z) * st, y * st] : [x * st, (y + z) * st];
      };
      for (j = 0; j < ny - 1; j++)
        for (i = 0; i < nx - 1; i++) {
          var o = j * nx + i,
            A = v[o] > L,
            B = v[o + 1] > L,
            C = v[o + nx + 1] > L,
            E = v[o + nx] > L,
            P = [];
          if (A !== B) P.push(2 * o);
          if (B !== C) P.push(2 * (o + 1) + 1);
          if (C !== E) P.push(2 * (o + nx));
          if (E !== A) P.push(2 * o + 1);
          for (var s = 0; s + 1 < P.length; s += 2) {
            add(P[s], P[s + 1]);
            add(P[s + 1], P[s]);
          }
        }
      var seen = new Set(),
        ks = Array.from(M.keys()).sort(function (a, b) {
          return M.get(a).length - M.get(b).length;
        });
      b.beginPath();
      ks.forEach(function (k0) {
        if (seen.has(k0)) return;
        var z = pt(k0),
          cu = k0,
          n;
        b.moveTo(z[0], z[1]);
        seen.add(k0);
        for (;;) {
          n = M.get(cu).filter(function (q) {
            return !seen.has(q);
          })[0];
          if (n === undefined) {
            if (M.get(cu).indexOf(k0) >= 0 && cu !== k0) {
              z = pt(k0);
              b.lineTo(z[0], z[1]);
            }
            break;
          }
          cu = n;
          seen.add(n);
          z = pt(n);
          b.lineTo(z[0], z[1]);
        }
      });
      b.lineWidth = k % 5 ? 1 : 1.5;
      b.globalAlpha = k % 5 ? .8 : 1;
      b.strokeStyle = ramp(look.sky, (k - 1) / (n - 2));
      b.stroke();
    }
  }

  function solve(p) {
    var N = 700,
      a = [p],
      b = [p],
      k = [p],
      x = p,
      v = [0, 0],
      i, G;
    for (i = 0; i < N; i++) {
      G = gr(x[0], x[1]);
      x = [x[0] - .040 * G[0], x[1] - .040 * G[1]];
      a.push(x);
    }
    x = p;
    for (i = 0; i < N; i++) {
      G = gr(x[0], x[1]);
      v = [.93 * v[0] - .012 * G[0], .93 * v[1] - .012 * G[1]];
      x = [x[0] + v[0], x[1] + v[1]];
      b.push(x);
    }
    x = p;
    for (i = 0; i < 40; i++) {
      G = gr(x[0], x[1]);
      var h = hs(x[0], x[1]),
        tr = (h[0] + h[2]) / 2,
        df = Math.sqrt((h[0] - h[2]) * (h[0] - h[2]) / 4 + h[1] * h[1]),
        l1 = tr + df,
        l2 = tr - df,
        an = .5 * Math.atan2(2 * h[1], h[0] - h[2]),
        cs = Math.cos(an),
        sn = Math.sin(an),
        u = G[0] * cs + G[1] * sn,
        w = -G[0] * sn + G[1] * cs;
      u /= Math.max(.14, Math.abs(l1));
      w /= Math.max(.14, Math.abs(l2));
      var dx = -(u * cs - w * sn),
        dy = -(u * sn + w * cs),
        n = Math.hypot(dx, dy),
        m = n > .6 ? .6 / n : 1;
      x = [x[0] + dx * m, x[1] + dy * m];
      k.push(x);
      if (n < 1e-3) break;
    }
    return [{
      p: a,
      c: COL[0]
    }, {
      p: b,
      c: COL[1]
    }, {
      p: k,
      c: COL[2],
      dots: 1
    }];
  }

  function start(p) {
    sets.forEach(function (s) {
      s.age++;
    });
    sets.push({
      p: p,
      r: solve(p),
      t0: performance.now(),
      age: 0
    });
    if (sets.length > 5) sets.shift();
    cancelAnimationFrame(raf);
    if (still) draw(1e9);
    else raf = requestAnimationFrame(tick);
  }

  function trace(r, T, w, halo) {
    var ink = r.c === COL[1] && look.blue || r.c;
    var n = Math.min(r.p.length - 1, T),
      i = Math.floor(n),
      u = n - i,
      z = px(r.p[0]),
      k, live = i < r.p.length - 1;
    g.beginPath();
    g.moveTo(z[0], z[1]);
    for (k = 1; k <= i; k++) {
      z = px(r.p[k]);
      g.lineTo(z[0], z[1]);
    }
    if (live) {
      var a = r.p[i],
        b = r.p[i + 1];
      z = px([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
      g.lineTo(z[0], z[1]);
    }
    if (halo) {
      g.strokeStyle = look.halo;
      g.lineWidth = w + 4.5;
      g.stroke();
    }
    g.strokeStyle = ink;
    g.lineWidth = w;
    g.stroke();
    if (r.dots)
      for (k = 1; k <= i; k++) {
        var d = px(r.p[k]);
        g.beginPath();
        g.arc(d[0], d[1], w * 1.35, 0, 7);
        g.fillStyle = look.bg;
        g.fill();
        g.lineWidth = w * .8;
        g.stroke();
      }
    g.beginPath();
    g.arc(z[0], z[1], w * 2.6, 0, 7);
    g.fillStyle = look.bg;
    g.fill();
    g.beginPath();
    g.arc(z[0], z[1], w * 1.95, 0, 7);
    g.fillStyle = ink;
    g.fill();
    return live;
  }

  function draw(now) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    g.drawImage(base, 0, 0);
    g.setTransform(D, 0, 0, D, 0, 0);
    g.lineJoin = g.lineCap = 'round';
    var live = false,
      w = W < 700 ? 2.4 : 3;
    sets.forEach(function (s) {
      var t = (now - s.t0) / 1000,
        T = now > 1e8 ? 1e9 : t < 1.2 ? t * 7 : 8.4 + (t - 1.2) * (24 + (t - 1.2) * 10);
      g.globalAlpha = [1, .34, .2, .12, .07][s.age] || .05;
      s.r.forEach(function (r) {
        if (trace(r, T, s.age ? w * .72 : w, !s.age)) live = true;
      });
      var z = px(s.p);
      g.beginPath();
      g.arc(z[0], z[1], s.age ? 4 : 6, 0, 7);
      g.fillStyle = look.bg;
      g.fill();
      g.lineWidth = 2.2;
      g.strokeStyle = look.ink;
      g.stroke();
    });
    g.globalAlpha = 1;
    return live;
  }

  function tick() {
    if (draw(performance.now())) raf = requestAnimationFrame(tick);
  }
  pick();
  size();
  start([-1.02, 1.10]);
  addEventListener('themechange', function () {
    pick();
    size();
    draw(still ? 1e9 : performance.now());
  });
  var rz, lw = W;
  addEventListener('resize', function () {
    clearTimeout(rz);
    rz = setTimeout(function () {
      if (box.clientWidth === lw && Math.abs(box.clientHeight - H) < 90) return;
      lw = box.clientWidth;
      size();
      draw(still ? 1e9 : performance.now());
    }, 150);
  });
  box.addEventListener('click', function (ev) {
    if (ev.target.closest('a')) return;
    var r = box.getBoundingClientRect();
    start([(ev.clientX - r.left - ox) / S, (oy - ev.clientY + r.top) / S]);
  });
})();
