/* Zhiqi Liang · homepage, the four figures of the works without a published one
   <div data-fig="relay"></div>, "stream", "decode", or "klpg". Each figure is drawn for the width it gets, plays once
   when it comes into view, and ends in the state that says the most; a click plays it again. The finished picture lies
   underneath from the start, very light, so that nobody who scrolls fast meets an empty frame. */
(function () {
  'use strict';
  var FACE = '13px "Libre Franklin"',
    NS = 'http://www.w3.org/2000/svg';
  var still = /[?&]static\b/.test(location.search) || matchMedia('(prefers-reduced-motion: reduce)').matches;
  var C = {
    ink: '#26262c',
    mute: '#6b6974',
    soft: '#a3a1ad',
    line: '#e3e2e9',
    pale: '#f4f4f8',
    grey: '#d5d4de',
    blue: '#2a74ea',
    blue2: '#bcd8fd',
    blue3: '#eaf3ff',
    coral: '#f4573a',
    coral2: '#ffc3b3',
    coral3: '#ffeee9',
    gold: '#ffb422',
    gold2: '#ffdf97',
    gold3: '#fff5dc',
    violet: '#7a5be2',
    violet2: '#cbbef7',
    violet3: '#f1edfe'
  };

  function el(n, a, p, t) {
    var e = document.createElementNS(NS, n),
      k;
    for (k in a)
      if (a[k] != null) {
        e.setAttribute(k, a[k]);
        if ((k === 'fill' || k === 'stroke') && a[k][0] === '#') e.style[k] = 'var(--f' + a[k].slice(1) + ', ' + a[k] + ')'; // the dark palette in home.css defines these
      }
    if (t != null) e.textContent = t;
    if (p) p.appendChild(e);
    return e;
  }

  function f(v) {
    return Math.round(v * 100) / 100;
  }

  function clamp(v, a, b) {
    return v < a ? a : v > b ? b : v;
  }

  function ease(t) {
    t = clamp(t, 0, 1);
    return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function out(t) {
    t = clamp(t, 0, 1);
    return 1 - Math.pow(1 - t, 3);
  }

  function rr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    return 'M' + f(x + r) + ' ' + f(y) + 'h' + f(w - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' ' + r + 'v' + f(h - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 -' + r + ' ' + r + 'h-' + f(w - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 -' + r + ' -' + r + 'v-' + f(h - 2 * r) + 'a' + r + ' ' + r + ' 0 0 1 ' + r + ' -' + r + 'z';
  }

  function lin(P) {
    return 'M' + P.map(function (q) {
      return f(q[0]) + ' ' + f(q[1]);
    }).join('L');
  }

  function txt(s, x, y, t, o) {
    o = o || {};
    return el('text', {
      x: f(x),
      y: f(y),
      fill: o.c || C.mute,
      'font-size': o.s || 13,
      'font-weight': o.w || 400,
      'text-anchor': o.a || 'start',
      'class': o.k,
      stroke: o.halo ? '#fff' : null,
      'stroke-width': o.halo ? 4 : null,
      'stroke-linejoin': o.halo ? 'round' : null,
      'paint-order': o.halo ? 'stroke' : null
    }, s, t);
  }

  function show(e, v) {
    v = f(clamp(v, 0, 1));
    if (e._v !== v) {
      e._v = v;
      e.setAttribute('opacity', v);
    }
  }

  function grow(path, L) {
    path.setAttribute('stroke-dasharray', L + ' ' + (L + 10));
    return function (t) {
      show(path, t > 0 ? 1 : 0);
      path.setAttribute('stroke-dashoffset', f(L * (1 - clamp(t, 0, 1))));
    };
  }

  function along(P, t) {
    var i, L = [0],
      T, u;
    for (i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    T = clamp(t, 0, 1) * L[L.length - 1];
    for (i = 1; i < P.length - 1 && L[i] < T; i++);
    u = (T - L[i - 1]) / ((L[i] - L[i - 1]) || 1);
    return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * u, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * u];
  }

  function curve(a, b, k) {
    var P = [],
      i, t, q;
    k = k == null ? .5 : k;
    for (i = 0; i <= 28; i++) {
      t = i / 28;
      q = 1 - t;
      P.push([q * q * q * a[0] + 3 * q * q * t * (a[0] + (b[0] - a[0]) * k) + 3 * q * t * t * (b[0] - (b[0] - a[0]) * k) + t * t * t * b[0], q * q * q * a[1] + 3 * q * q * t * a[1] + 3 * q * t * t * b[1] + t * t * t * b[1]]);
    }
    return P;
  }

  var F = {};

  /* ------------------------------------------------------------------ Session Relay
     One column per turn, one cell per block of tokens. A session starts from the task and the note, fills its window, and hands off;
     the third handoff opens three attempts, and all three notes go to the session that follows. */
  F.relay = function (svg, w) {
    var m = w < 520,
      u = m ? 1 : w / 680,
      p = m ? w / 62.5 : 7.6 * u,
      cell = p * .82,
      cap = 10,
      pad = m ? 3.5 : 5.5 * u,
      gap = m ? 25 : 45 * u,
      rowGap = m ? 13 : 20 * u,
      fs = m ? 11.5 : 13;
    var top = m ? 26 : 30,
      wh = cap * p + 2 * pad - (p - cell),
      H = top + 3 * wh + 2 * rowGap + (m ? 34 : 42);
    var n = m ? [[8], [5], [7, 4, 6], [8], [4]] : [[14], [9], [13, 8, 11], [14], [8]],
      notes = [0, 1, 1, 3, 1];
    var top0 = [0, 1, 2].map(function (i) {
        return top + i * (wh + rowGap);
      }),
      x = 0,
      S = [],
      tick = 0,
      g0 = el('g', {}, svg),
      g1 = el('g', {
        fill: 'none'
      }, svg),
      g2 = el('g', {}, svg),
      g3 = el('g', {}, svg);
    var total = n.reduce(function (a, q) {
      return a + Math.max.apply(0, q) * p + 2 * pad - (p - cell);
    }, 0) + gap * 4;
    x = Math.max(0, (w - total) / 2);
    n.forEach(function (cols, s) {
      var big = Math.max.apply(0, cols),
        ww = big * p + 2 * pad - (p - cell),
        rows = cols.length > 1 ? [0, 1, 2] : [1],
        last = s === n.length - 1;
      var A = rows.map(function (r, j) {
        var c = cols[j],
          y0 = top0[r],
          base = y0 + wh - pad,
          w1 = c * p + 2 * pad - (p - cell),
          a = {
            x: x,
            y: y0,
            w: w1,
            cols: [],
            t0: tick,
            t1: tick + c,
            box: el('path', {
              d: rr(x, y0, w1, wh, m ? 4 : 7),
              fill: C.blue3,
              'fill-opacity': .62,
              stroke: '#cfe0f8',
              'stroke-width': 1
            }, g0)
          };
        var full = last ? 6 : s === 1 ? 7 : j === 1 && cols.length > 1 ? 7 : cap,
          k, h, prev = 0,
          i, dk, lt, nw, gd;
        for (k = 0; k < c; k++) {
          var b0 = 1 + notes[s];
          h = Math.max(prev, Math.round(b0 + .6 + (full - b0 - .6) * Math.pow((k + 1) / c, .9)));
          h = Math.min(h, full);
          dk = lt = nw = gd = '';
          for (i = 0; i < h; i++) {
            var cy = base - i * p - cell,
              d = rr(x + pad + k * p, cy, cell, cell, m ? .9 : 1.5 * u);
            if (i === 0) dk += d;
            else if (i <= notes[s]) gd += d;
            else if (!last && k === c - 1 && i === h - 1) gd += d;
            else if (i >= prev || k === 0) nw += d;
            else lt += d;
          }
          prev = h;
          var gg = el('g', {
            opacity: 0
          }, g2);
          [[dk, '#8f8d9b'], [gd, C.gold], [lt, C.blue2], [nw, C.blue]].forEach(function (q) {
            if (q[0]) el('path', {
              d: q[0],
              fill: q[1]
            }, gg);
          });
          a.cols.push(gg);
          if (last && k > c - 5) gg._max = [1, .72, .44, .2][k - c + 4];
        }
        a.out = [x + pad + (c - 1) * p + cell, base - (full - 1) * p - cell / 2];
        a.inn = function (i) {
          return [x0, base - (1 + (i || 0)) * p - cell / 2];
        };
        var x0 = x + pad;
        a.inn = (function (x0, base) {
          return function (i) {
            return [x0, base - (1 + (i || 0)) * p - cell / 2];
          };
        })(x + pad, base);
        if (last) a.box.setAttribute('stroke-dasharray', '3 3');
        return a;
      });
      S.push(A);
      x += ww + gap;
      tick += big + 3;
    });
    var links = [];
    for (var s = 0; s < S.length - 1; s++) S[s].forEach(function (a, j) {
      S[s + 1].forEach(function (b) {
        links.push({
          P: curve(a.out, b.inn(S[s].length > 1 ? j : 0), .55),
          t: Math.max.apply(0, S[s].map(function (q) {
            return q.t1;
          }))
        });
      });
    });
    links.forEach(function (l) {
      l.p = el('path', {
        d: lin(l.P),
        stroke: '#f0a30f',
        'stroke-width': m ? 1.2 : 1.6,
        'stroke-linecap': 'round'
      }, g1);
      l.g = grow(l.p, l.p.getTotalLength() + 1);
      l.n = el('path', {
        d: rr(-cell * .75, -cell * .75, cell * 1.5, cell * 1.5, m ? 1.4 : 2.2),
        fill: C.gold,
        stroke: '#fff',
        'stroke-width': 1.4,
        opacity: 0
      }, g3);
    });
    var L = [],
      a1 = S[0][0],
      lab = function (t, x, y, txtv, o) {
        var e = txt(g3, x, y, txtv, Object.assign({
          s: fs
        }, o));
        L.push([e, t]);
        return e;
      };
    var yb = top0[1] + wh + (m ? 15 : 19);
    lab(0, a1.x, top0[1] - (m ? 7 : 9), m ? 'one window' : 'one context window', {
      c: C.mute
    });
    lab(0, a1.x, yb, 'Session 1', {
      c: C.ink
    });
    lab(S[1][0].t0, S[1][0].x, yb, m ? '2' : 'Session 2', {
      c: C.ink
    });
    lab(S[2][0].t0, S[2][0].x, top0[0] - (m ? 7 : 9), m ? '3, in parallel' : 'Session 3, three attempts at once', {
      c: C.ink
    });
    lab(S[3][0].t0, S[3][0].x, yb, m ? '4' : 'Session 4', {
      c: C.ink
    });
    lab(S[4][0].t0, S[4][0].x, yb, m ? 'and on' : 'and so on', {
      c: C.mute
    });
    lab(a1.t1, S[1][0].x, top0[1] - (m ? 7 : 9), m ? 'note' : 'handoff note', {
      c: '#a86a00'
    });
    var yl = H - (m ? 5 : 6),
      tl = el('text', {
        x: f(a1.x),
        y: f(yl),
        fill: C.mute,
        'font-size': fs
      }, svg, 'one task, longer than any window'),
      tw = tl.getComputedTextLength ? tl.getComputedTextLength() : 190,
      xr = Math.min(w - 1, x - gap);
    el('path', {
      d: 'M' + f(a1.x + tw + 12) + ' ' + f(yl - 4.5) + 'H' + f(xr) + 'm-5 -4l5 4l-5 4',
      fill: 'none',
      stroke: '#b9b7c4',
      'stroke-width': 1.2,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    }, svg);
    return {
      h: H,
      ms: 6400,
      label: 'Four agent sessions in a row. Each one starts from the task and a short handoff note, fills its context window turn by turn, and hands off; the third is tried three times in parallel, and all three notes go to the next session.',
      frame: function (t) {
        var T = t * tick;
        S.forEach(function (A) {
          A.forEach(function (a) {
            show(a.box, out((T - a.t0 + 1.4) / 1.6));
            a.cols.forEach(function (c, k) {
              show(c, clamp((T - a.t0 - k) * 1.4, 0, 1) * (c._max || 1));
            });
          });
        });
        links.forEach(function (l) {
          var v = (T - l.t) / 3;
          l.g(ease(v));
          var on = v > 0 && v < 1;
          show(l.n, on ? 1 : 0);
          if (on) {
            var q = along(l.P, ease(v));
            l.n.setAttribute('transform', 'translate(' + f(q[0]) + ' ' + f(q[1]) + ')');
          }
        });
        L.forEach(function (q) {
          show(q[0], (T - q[1] + 1) / 1.5);
        });
      }
    };
  };

  /* ------------------------------------------------------------------ Continual stream, to scale in training steps
     Step counts from the post: 83,018 for the stream; the oracle at k = 4, 8, 16, 41 adds up to 213,322.
     First block 32,768 web steps, then 1,000 web and 250 instruction steps per cycle. */
  F.stream = function (svg, w) {
    var m = w < 520,
      fs = m ? 11.5 : 13,
      A1 = 32768,
      A = 1000,
      B = 250,
      N = 41,
      tot = A1 + A * 40 + B * 41,
      X = function (s) {
        return s / tot * w;
      },
      rel = [4, 8, 16, 41],
      at = function (k) {
        return A1 + A * (k - 1) + B * k;
      };
    var WEB = '#3f86ee',
      y1 = m ? 46 : 52,
      h1 = m ? 34 : 46,
      y2 = y1 + h1 + (m ? 62 : 66),
      h2 = m ? 11 : 14,
      gp = m ? 7 : 9,
      H = y2 + 4 * (h2 + gp) + (m ? 26 : 30);
    var id = 'cs' + Math.random().toString(36).slice(2, 7),
      defs = el('defs', {}, svg),
      clip = el('rect', {
        x: 0,
        y: 0,
        width: w,
        height: H
      }, el('clipPath', {
        id: id
      }, defs)),
      g = el('g', {
        'clip-path': 'url(#' + id + ')'
      }, svg),
      top = el('g', {}, svg);
    var gapx = m ? .8 : 1.5,
      s = 0,
      k, bl = '',
      gd = '',
      rad = m ? .6 : .9;
    var piece = function (s0, len, y, h, r) {
      return rr(X(s0) + (len === A ? gapx : 0), y, X(len) - (len === A ? gapx : 0), h, r);
    };
    el('path', {
      d: piece(0, A1, y1, h1, m ? 5 : 7),
      fill: WEB
    }, g);
    s = A1;
    gd += piece(s, B, y1, h1, rad);
    s += B;
    for (k = 2; k <= N; k++) {
      bl += piece(s, A, y1, h1, rad);
      s += A;
      gd += piece(s, B, y1, h1, rad);
      s += B;
    }
    el('path', {
      d: bl,
      fill: WEB
    }, g);
    el('path', {
      d: gd,
      fill: C.gold
    }, g);
    txt(g, m ? 10 : 16, y1 + h1 / 2 + 4.5, m ? 'first crawls' : 'first block of web data', {
      c: '#ffffff', // white in both palettes, unlike #fff
      s: fs,
      w: 500
    });
    txt(top, 0, 13, m ? 'One model that keeps learning' : 'One model that keeps learning, 41 crawls in time order', {
      c: C.ink,
      s: fs + .5,
      w: 600
    });
    var c1 = txt(top, w, 13, '83,018 steps', {
      c: C.blue,
      s: fs + .5,
      w: 600,
      a: 'end'
    });
    txt(top, 0, y2 - (m ? 14 : 16), m ? 'Retraining each time' : 'Retraining from scratch for every release', {
      c: C.ink,
      s: fs + .5,
      w: 600,
      halo: 1
    });
    var c2 = txt(top, w - (m ? 14 : 20), y2 - (m ? 14 : 16), m ? '213,322, 2.57×' : '213,322 steps, 2.57×', {
      c: C.mute,
      halo: 1,
      s: fs + .5,
      w: 600,
      a: 'end'
    });
    var R = rel.map(function (k, i) {
      var y = y2 + i * (h2 + gp),
        a = A1 + A * (k - 1),
        b = B * k,
        e = X(at(k)),
        pid = id + i,
        cr = el('rect', {
          x: 0,
          y: y - 2,
          width: 0,
          height: h2 + 4
        }, el('clipPath', {
          id: pid
        }, defs)),
        q = el('g', {
          'clip-path': 'url(#' + pid + ')'
        }, svg);
      el('path', {
        d: rr(0, y, X(a) - gapx, h2, m ? 3 : 4),
        fill: '#cfd6e4'
      }, q);
      el('path', {
        d: rr(X(a), y, X(b) - gapx, h2, m ? 1.6 : 3),
        fill: '#eddcb0'
      }, q);
      var px = Math.min(e - gapx, w - 5),
        r = m ? 4.4 : 5.6,
        st = el('path', {
          d: 'M' + f(px) + ' ' + (y1 - 6) + 'V' + (y - 3),
          stroke: C.coral,
          'stroke-width': 1,
          'stroke-dasharray': '1.5 3.5',
          'stroke-linecap': 'round',
          opacity: .75
        }, top),
        d = el('path', {
          d: 'M' + f(px) + ' ' + (y1 - 11 - r) + 'l' + r + ' ' + r + 'l-' + r + ' ' + r + 'l-' + r + ' -' + r + 'z',
          fill: C.coral
        }, top),
        d2 = el('path', {
          d: 'M' + f(px) + ' ' + (y + h2 / 2 - r) + 'l' + r + ' ' + r + 'l-' + r + ' ' + r + 'l-' + r + ' -' + r + 'z',
          fill: '#fff',
          stroke: C.coral,
          'stroke-width': 1.6
        }, top);
      return {
        e: e,
        cr: cr,
        st: st,
        d: d,
        d2: d2,
        f: at(k) / tot
      };
    });
    svg.appendChild(top);
    var rl = txt(top, R[0].e - (m ? 10 : 13), y1 - (m ? 7 : 7), m ? 'releases' : 'four releases', {
        c: '#c43d24',
        s: fs,
        a: 'end'
      }),
      yk = H - 6,
      key = [];
    [['web data', WEB], [m ? 'instructions' : 'instruction data', C.gold]].reduce(function (x, q) {
      key.push(el('path', {
        d: rr(x, yk - 9, 10, 10, 2.5),
        fill: q[1]
      }, top));
      var e = txt(top, x + 16, yk, q[0], {
        s: fs
      });
      key.push(e);
      return x + 16 + (e.getComputedTextLength ? e.getComputedTextLength() : 80) + 20;
    }, 0);
    txt(top, w, yk, m ? 'to scale' : 'bars to scale, in training steps', {
      s: fs,
      a: 'end'
    });
    return {
      h: H,
      ms: 5400,
      label: 'Training steps drawn to scale. One model that keeps learning needs 83,018 steps for four releases; retraining from scratch for each release needs 213,322, which is 2.57 times as many.',
      frame: function (t) {
        var v = ease(clamp(t / .74, 0, 1));
        clip.setAttribute('width', f(w * v));
        show(c1, (v - .96) / .04);
        show(c2, (t - .93) / .07);
        show(rl, (v - R[0].f) / .05);
        R.forEach(function (r) {
          var q = clamp((v - r.f + .012) / .012, 0, 1),
            t0 = invEase(r.f) * .74,
            z = out((t - t0) / .22);
          show(r.d, q);
          r.st.setAttribute('opacity', f(q * .75));
          r.cr.setAttribute('width', f(z * (r.e + 1)));
          show(r.d2, (z - .98) / .02);
        });
      }
    };
  };

  function invEase(v) {
    return v < .5 ? Math.pow(v / 4, 1 / 3) : 1 - Math.pow((1 - v) * 2, 1 / 3) / 2;
  }

  /* ------------------------------------------------------------------ Stationary decoding
     Two measured runs (16M tokens, read back from the published plot) and the two measured anneals of the post. */
  /* validation loss of two runs on 16M tokens, as [step, loss], read back from the plot in the post */
  var RUNS = {
    plain: [                      // without weight decay
      [79, 7.393], [82, 7.36], [83, 7.335], [85, 7.314], [86, 7.296], [87, 7.277], [88, 7.259], [90, 7.241], [91, 7.223], [93, 7.204], [94, 7.183],
      [96, 7.162], [97, 7.14], [98, 7.119], [100, 7.098], [102, 7.073], [103, 7.052], [105, 7.027], [106, 7.006], [108, 6.982], [110, 6.96],
      [111, 6.936], [113, 6.915], [115, 6.893], [117, 6.869], [118, 6.848], [120, 6.826], [122, 6.802], [124, 6.78], [126, 6.759], [128, 6.735],
      [130, 6.716], [132, 6.695], [134, 6.677], [136, 6.655], [138, 6.637], [142, 6.607], [144, 6.591], [147, 6.576], [149, 6.558], [154, 6.527],
      [156, 6.515], [158, 6.5], [161, 6.485], [163, 6.47], [166, 6.457], [171, 6.43], [174, 6.415], [176, 6.402], [179, 6.39], [182, 6.375],
      [187, 6.351], [190, 6.338], [193, 6.326], [199, 6.305], [205, 6.28], [209, 6.268], [215, 6.244], [222, 6.223], [229, 6.204], [236, 6.186],
      [243, 6.165], [251, 6.143], [258, 6.125], [266, 6.107], [275, 6.091], [279, 6.079], [288, 6.064], [297, 6.046], [306, 6.027], [315, 6.012],
      [325, 5.994], [335, 5.976], [346, 5.957], [356, 5.942], [367, 5.927], [379, 5.909], [385, 5.896], [397, 5.881], [409, 5.866], [422, 5.848],
      [435, 5.835], [448, 5.82], [462, 5.808], [477, 5.793], [491, 5.774], [507, 5.759], [515, 5.747], [531, 5.729], [539, 5.716], [555, 5.698],
      [564, 5.686], [582, 5.668], [600, 5.649], [618, 5.634], [638, 5.616], [657, 5.598], [678, 5.579], [699, 5.561], [721, 5.54], [743, 5.521],
      [766, 5.503], [790, 5.485], [815, 5.466], [840, 5.451], [866, 5.433], [893, 5.415], [921, 5.402], [949, 5.387], [979, 5.372], [1025, 5.357],
      [1057, 5.345], [1090, 5.332], [1141, 5.317], [1176, 5.305], [1289, 5.287], [1413, 5.274], [1435, 5.254], [1598, 5.256], [1622, 5.244],
      [1778, 5.238], [1920, 5.241], [2072, 5.238], [2237, 5.238], [2379, 5.238], [2529, 5.241], [2689, 5.238], [2858, 5.241], [3039, 5.238],
      [3182, 5.241], [3331, 5.241], [3488, 5.244], [3652, 5.244], [3823, 5.247], [3882, 5.259], [4003, 5.262], [4065, 5.265], [4128, 5.268],
      [4191, 5.255], [4256, 5.254], [4322, 5.254], [4388, 5.254], [4456, 5.254], [4525, 5.258], [4594, 5.258], [4665, 5.258], [4737, 5.258],
      [4810, 5.262], [4885, 5.28], [4960, 5.284], [5036, 5.287], [5114, 5.287], [5193, 5.29], [5273, 5.29], [5355, 5.29], [5437, 5.29], [5521, 5.293],
      [5606, 5.293], [5693, 5.302], [5781, 5.305], [5870, 5.308], [5960, 5.314], [6052, 5.314], [6146, 5.317], [6240, 5.32], [6337, 5.32],
      [6434, 5.32], [6534, 5.32], [6635, 5.32], [6737, 5.326], [6841, 5.329], [6946, 5.335], [7053, 5.341], [7162, 5.348], [7273, 5.351],
      [7385, 5.351], [7499, 5.354], [7615, 5.357], [7732, 5.36], [7851, 5.363], [7973, 5.369], [8096, 5.375], [8220, 5.381], [8347, 5.384],
      [8476, 5.39], [8607, 5.396], [8740, 5.396], [8874, 5.399], [9011, 5.399], [9150, 5.399], [9291, 5.402], [9435, 5.405], [9580, 5.412],
      [9728, 5.418], [9878, 5.424], [10031, 5.427], [10185, 5.43], [10343, 5.433], [10502, 5.439], [10664, 5.442], [10829, 5.448], [10996, 5.454],
      [11165, 5.46], [11338, 5.466], [11513, 5.473], [11690, 5.479], [11870, 5.482], [12054, 5.479], [12240, 5.482], [12428, 5.488], [12620, 5.497],
      [12815, 5.503], [13013, 5.509], [13213, 5.509], [13417, 5.512], [13624, 5.515], [13834, 5.524], [14048, 5.53], [14264, 5.54], [14485, 5.549],
      [14708, 5.552], [14935, 5.552], [15165, 5.549], [15399, 5.552], [15637, 5.558], [15878, 5.57], [16123, 5.576], [16372, 5.582], [16624, 5.588],
      [16881, 5.598], [17141, 5.604], [17406, 5.61], [17674, 5.613], [17947, 5.61], [18224, 5.616], [18505, 5.619], [18790, 5.628], [19080, 5.634],
      [19375, 5.643], [19674, 5.652], [19977, 5.659], [20285, 5.665], [20598, 5.665], [20916, 5.665], [21239, 5.668], [21566, 5.671], [21899, 5.686],
      [22237, 5.698], [22580, 5.704], [22928, 5.71], [23282, 5.713], [23641, 5.71], [24006, 5.713], [24376, 5.726], [24752, 5.735], [25134, 5.747],
      [25522, 5.753], [25916, 5.759], [26316, 5.759], [26722, 5.759], [27134, 5.765], [27552, 5.774], [27977, 5.79], [28409, 5.799], [28847, 5.808],
      [29292, 5.82], [29744, 5.826]
    ],
    decay: [                      // weight decay 1.6
      [229, 6.238], [236, 6.223], [239, 6.21], [247, 6.195], [251, 6.183], [258, 6.165], [266, 6.149], [271, 6.137], [279, 6.122], [288, 6.104],
      [297, 6.088], [306, 6.073], [310, 6.061], [325, 6.043], [335, 6.024], [346, 6.012], [362, 5.994], [379, 5.979], [391, 5.966], [409, 5.954],
      [428, 5.936], [455, 5.918], [469, 5.905], [491, 5.893], [515, 5.875], [539, 5.857], [555, 5.845], [573, 5.829], [600, 5.811], [628, 5.79],
      [647, 5.777], [668, 5.765], [699, 5.747], [732, 5.729], [755, 5.716], [778, 5.704], [815, 5.686], [853, 5.668], [893, 5.652], [935, 5.637],
      [979, 5.619], [1025, 5.601], [1057, 5.588], [1090, 5.576], [1158, 5.561], [1231, 5.546], [1289, 5.534], [1371, 5.521], [1480, 5.506],
      [1622, 5.5], [1778, 5.497], [1920, 5.491], [2072, 5.488], [2237, 5.488], [2379, 5.482], [2529, 5.482], [2689, 5.482], [2858, 5.485],
      [2993, 5.473], [3133, 5.466], [3281, 5.463], [3435, 5.466], [3596, 5.47], [3765, 5.47], [3942, 5.47], [4003, 5.47], [4065, 5.47], [4128, 5.473],
      [4191, 5.473], [4256, 5.476], [4322, 5.479], [4388, 5.482], [4456, 5.482], [4525, 5.482], [4594, 5.485], [4665, 5.485], [4737, 5.482],
      [4810, 5.476], [4885, 5.473], [4960, 5.47], [5036, 5.47], [5114, 5.47], [5193, 5.47], [5273, 5.47], [5355, 5.47], [5437, 5.47], [5521, 5.466],
      [5606, 5.463], [5693, 5.463], [5781, 5.463], [5870, 5.466], [5960, 5.463], [6052, 5.463], [6146, 5.463], [6240, 5.463], [6337, 5.463],
      [6434, 5.46], [6534, 5.457], [6635, 5.457], [6737, 5.457], [6841, 5.457], [6946, 5.46], [7053, 5.46], [7162, 5.466], [7273, 5.466],
      [7385, 5.473], [7499, 5.476], [7615, 5.476], [7732, 5.47], [7851, 5.463], [7973, 5.457], [8096, 5.46], [8220, 5.46], [8347, 5.463],
      [8476, 5.463], [8607, 5.463], [8740, 5.463], [8874, 5.46], [9011, 5.457], [9150, 5.457], [9291, 5.457], [9435, 5.457], [9580, 5.454],
      [9728, 5.451], [9878, 5.451], [10031, 5.454], [10185, 5.454], [10343, 5.454], [10502, 5.463], [10664, 5.47], [10829, 5.476], [11690, 5.451],
      [11870, 5.457], [12054, 5.454], [12240, 5.451], [12428, 5.451], [12620, 5.454], [12815, 5.454], [13013, 5.457], [13213, 5.457], [13417, 5.457],
      [13624, 5.457], [13834, 5.454], [14048, 5.451], [14264, 5.454], [14485, 5.457], [14708, 5.454], [14935, 5.454], [15165, 5.448], [15399, 5.448],
      [15637, 5.454], [15878, 5.46], [16123, 5.463], [16372, 5.463], [16624, 5.463], [16881, 5.463], [17141, 5.463], [17406, 5.46], [17674, 5.454],
      [17947, 5.448], [18224, 5.445], [18505, 5.448], [18790, 5.454], [19080, 5.451], [19375, 5.454], [19674, 5.454], [19977, 5.46], [20285, 5.46],
      [20598, 5.46], [20916, 5.454], [21239, 5.451], [21566, 5.451], [21899, 5.454], [22237, 5.454], [22580, 5.451], [22928, 5.451], [23282, 5.454],
      [23641, 5.451], [24006, 5.448], [24376, 5.451], [24752, 5.457], [25134, 5.454], [25522, 5.454], [25916, 5.454], [26316, 5.457], [26722, 5.451],
      [27134, 5.451], [27552, 5.454], [27977, 5.454], [28409, 5.448], [28847, 5.451], [29292, 5.454], [29744, 5.457]
    ]
  };
  F.decode = function (svg, w) {
    var D = RUNS,
      m = w < 520,
      fs = m ? 11.5 : 13,
      H = m ? 300 : Math.round(w * .49),
      l = 0,
      r = m ? 8 : 12,
      x0 = m ? 30 : 40,
      yT = m ? 16 : 14,
      yB = H - (m ? 30 : 34),
      nmax = 33500,
      lo = 4.86,
      hi = 6.12;
    var X = function (n) {
        return x0 + (w - x0 - r) * n / nmax;
      },
      Y = function (v) {
        return yT + (yB - yT) * (hi - v) / (hi - lo);
      };
    [5, 5.5, 6].forEach(function (v) {
      el('path', {
        d: 'M' + x0 + ' ' + f(Y(v)) + 'H' + (w - r),
        stroke: '#efeef3',
        'stroke-width': 1
      }, svg);
      txt(svg, x0 - 8, Y(v) + 4, v.toFixed(1), {
        a: 'end',
        s: fs - .5,
        c: C.soft
      });
    });
    [0, 10000, 20000, 30000].forEach(function (n) {
      txt(svg, n === 30000 ? w - r : X(n), H - (m ? 6 : 7), n === 30000 ? (m ? '30k steps' : '30k training steps') : n ? n / 1000 + 'k' : '0', {
        a: n === 30000 ? 'end' : 'middle',
        s: fs - .5,
        c: C.soft
      });
    });
    var orc = 5.229,
      dash = el('path', {
        d: 'M' + f(X(1500)) + ' ' + f(Y(orc)) + 'H' + (w - r),
        stroke: C.ink,
        'stroke-width': 1.2,
        'stroke-dasharray': '5 4',
        opacity: .62
      }, svg);
    var pts = function (A) {
        return A.filter(function (q) {
          return q[1] < hi + .3;
        }).map(function (q) {
          return [X(q[0]), Y(q[1])];
        });
      },
      id = 'dc' + Math.random().toString(36).slice(2, 7),
      cp = el('clipPath', {
        id: id
      }, el('defs', {}, svg));
    el('rect', {
      x: x0 - 2,
      y: yT - 8,
      width: w - x0,
      height: yB - yT + 12
    }, cp);
    var g = el('g', {
        fill: 'none',
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round',
        'clip-path': 'url(#' + id + ')'
      }, svg),
      over = el('g', {
        fill: 'none',
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round'
      }, svg),
      T = el('g', {}, svg),
      sw = m ? 1.8 : 2.3;
    var K = pts(D.plain),
      G = pts(D.decay),
      pk = el('path', {
        d: lin(K),
        stroke: '#8f8d9b',
        'stroke-width': sw
      }, g),
      pg = el('path', {
        d: lin(G),
        stroke: C.blue,
        'stroke-width': sw + .3
      }, g),
      gk = grow(pk, pk.getTotalLength() + 2),
      gg = grow(pg, pg.getTotalLength() + 2);
    var end = G[G.length - 1] || [0, 0],
      tail = el('path', {
        d: 'M' + f(end[0] + 5) + ' ' + f(end[1]) + 'H' + (w - r),
        stroke: C.blue,
        'stroke-width': sw + .3,
        'stroke-dasharray': '.1 6'
      }, over);
    var lev = function (n) {
      var i;
      for (i = 0; i < D.decay.length - 1 && D.decay[i][0] < n; i++);
      return D.decay[i] ? D.decay[i][1] : 5.45;
    };
    var Bz = [[18000, 4.985], [29000, 4.98]].map(function (q) {
      var n = q[0],
        v = q[1],
        P = [],
        i, a = lev(n);
      for (i = 0; i <= 40; i++) {
        var t = i / 40;
        P.push([X(n + .1 * n * t), Y(a + (v - a) * (1 - Math.pow(1 - t, 2.1)))]);
      }
      var p = el('path', {
          d: lin(P),
          stroke: C.coral,
          'stroke-width': sw + .5
        }, over),
        e = P[40],
        c0 = el('circle', {
          cx: f(P[0][0]),
          cy: f(P[0][1]),
          r: m ? 3 : 3.8,
          fill: C.blue
        }, over),
        c1 = el('circle', {
          cx: f(e[0]),
          cy: f(e[1]),
          r: m ? 3.8 : 5,
          fill: '#fff',
          stroke: C.coral,
          'stroke-width': 2.2
        }, over);
      return {
        g: grow(p, p.getTotalLength() + 1),
        c0: c0,
        c1: c1,
        t: txt(T, e[0], e[1] + (m ? 17 : 21), v.toFixed(3), {
          c: '#c43d24',
          s: fs,
          w: 600,
          a: 'middle'
        }),
        t2: txt(T, X(n) + (m ? -3 : 3), Y(5) - (m ? 6 : 7), m ? (n === 18000 ? 'short anneal' : '') : n === 18000 ? 'a short anneal from step 18k' : 'or from step 29k', {
          c: '#c43d24',
          s: fs,
          a: 'end'
        })
      };
    });
    var best = D.plain.reduce(function (a, q) {
        return q[1] < a[1] ? q : a;
      }, [0, 9]),
      dot = el('circle', {
        cx: f(X(2400)),
        cy: f(Y(orc)),
        r: m ? 3 : 4,
        fill: '#fff',
        stroke: '#8f8d9b',
        'stroke-width': 2
      }, over);
    var t1 = txt(T, X(29700), Y(5.826) - (m ? 10 : 13), m ? 'no weight decay' : 'without weight decay, the loss climbs again', {
      c: C.mute,
      s: fs,
      a: 'end'
    });
    var t2 = txt(T, X(m ? 17600 : 18600), Y(5.455) - (m ? 9 : 12), m ? 'weight decay' : 'with weight decay, it settles', {
      c: '#1a5fd0',
      s: fs,
      w: 500
    });
    var t3 = txt(T, X(m ? 3400 : 3700), Y(orc) + (m ? 15 : 18), m ? 'best early stop' : 'best early stop, 5.229', {
      c: C.ink,
      s: fs
    });
    txt(svg, x0 + (m ? 12 : 18), yT + (m ? 1 : 3), 'validation loss', {
      s: fs - .5,
      c: C.soft
    });
    return {
      h: H,
      ms: 4800,
      label: 'Validation loss against training steps. Without weight decay the loss falls to 5.229 and then climbs. With weight decay it settles near 5.45 and stays there; a short anneal from step 18,000 or from step 29,000 lands at 4.985 and 4.980, below the best early stop.',
      frame: function (t) {
        gk(out(t / .5));
        gg(out(t / .62));
        show(t1, (t - .3) / .1);
        show(dash, (t - .12) / .1 * .62);
        show(dot, (t - .12) / .06);
        show(t3, (t - .16) / .1);
        show(t2, (t - .36) / .1);
        show(tail, (t - .6) / .1);
        Bz.forEach(function (b, i) {
          var a = .64 + i * .15;
          show(b.c0, (t - a + .02) / .03);
          b.g(ease((t - a) / .14));
          show(b.c1, (t - a - .12) / .03);
          show(b.t, (t - a - .13) / .06);
          show(b.t2, (t - a) / .06);
        });
      }
    };
  };

  /* ------------------------------------------------------------------ KL-regularized policy gradient
     The 37 starting policies of the note, exact gradient ascent, same step size. Shown after 88 updates. */
  F.klpg = function (svg, w) {
    var m = w < 520,
      fs = m ? 11.5 : 13,
      gap = m ? 18 : 40,
      tw = (w - gap) / 2,
      side = m ? tw - 10 : tw - 34,
      th = side * Math.sqrt(3) / 2,
      yT = m ? 42 : 48,
      H = yT + th + (m ? 46 : 52),
      Rw = [1, .9, 0],
      beta = .01,
      ref = [.05, .5, .45],
      TT = 88,
      starts = [];
    [[.02, 7], [.07, 7], [.16, 6], [.29, 6], [.44, 5], [.61, 4], [.79, 2]].forEach(function (r) {
      for (var i = 0; i < r[1]; i++) {
        var s = (i + .75) / (r[1] + .5),
          q = 1 - r[0];
        starts.push([r[0], q * s, q * (1 - s)]);
      }
    });
    var soft = function (h) {
      var M = Math.max(h[0], h[1], h[2]),
        e = h.map(function (v) {
          return Math.exp(v - M);
        }),
        s = e[0] + e[1] + e[2];
      return e.map(function (v) {
        return v / s;
      });
    };
    var run = function (p0, nat) {
      var h = p0.map(Math.log),
        O = [],
        t, a;
      for (t = 0; t <= TT; t++) {
        var p = soft(h),
          z = [0, 1, 2].map(function (a) {
            return Rw[a] - beta * (h[a] - Math.log(ref[a]));
          }),
          zb = p[0] * z[0] + p[1] * z[1] + p[2] * z[2];
        O.push(p);
        for (a = 0; a < 3; a++) h[a] += (nat ? 1 : p[a]) * (z[a] - zb);
      }
      return O;
    };
    var upd = [],
      P = [{
        x: 0,
        nat: false,
        c: C.coral,
        c2: '#f7a08d',
        n: 'Policy gradient'
      }, {
        x: tw + gap,
        nat: true,
        c: C.blue,
        c2: '#9dc2f8',
        n: 'Natural gradient'
      }].map(function (q) {
        var cx = q.x + tw / 2,
          V = [[cx, yT], [cx + side / 2, yT + th], [cx - side / 2, yT + th]],
          at = function (p) {
            return [p[0] * V[0][0] + p[1] * V[1][0] + p[2] * V[2][0], p[0] * V[0][1] + p[1] * V[1][1] + p[2] * V[2][1]];
          },
          g = el('g', {}, svg);
        /* shade: how much of the step toward the optimum is left after it passes through the covariance of the policy */
        var n = m ? 22 : 34,
          i, j, bins = {},
          tri = function (a, b, c, p) {
            var z = [0, 1, 2].map(function (a) {
                return Rw[a] - beta * Math.log(p[a] / ref[a]);
              }),
              mz = (z[0] + z[1] + z[2]) / 3,
              zb = p[0] * z[0] + p[1] * z[1] + p[2] * z[2],
              s = q.nat ? 1 : Math.sqrt(p.reduce(function (s, v, k) {
                return s + Math.pow(v * (z[k] - zb), 2);
              }, 0) / z.reduce(function (s, v) {
                return s + (v - mz) * (v - mz);
              }, 0)) / .36,
              b0 = Math.round(clamp(s, 0, 1) * 14);
            bins[b0] = (bins[b0] || '') + 'M' + a.map(f).join(' ') + 'L' + b.map(f).join(' ') + 'L' + c.map(f).join(' ') + 'z';
          };
        if (!q.nat)
          for (i = 0; i < n; i++)
            for (j = 0; j < n - i; j++) {
              var k = n - i - j,
                a = at([i / n, j / n, k / n]),
                b = at([(i + 1) / n, j / n, (k - 1) / n]),
                c = at([i / n, (j + 1) / n, (k - 1) / n]);
              tri(a, b, c, [(i + 1 / 3) / n, (j + 1 / 3) / n, (k - 2 / 3) / n]);
              if (k > 1) tri(b, at([(i + 1) / n, (j + 1) / n, (k - 2) / n]), c, [(i + 2 / 3) / n, (j + 2 / 3) / n, (k - 4 / 3) / n]);
            }
        else bins[14] = 'M' + V.map(function (v) {
          return v.map(f).join(' ');
        }).join('L') + 'z';
        Object.keys(bins).forEach(function (b) {
          var s = b / 14,
            mix = function (a, z) {
              return Math.round(a + (z - a) * Math.pow(s, .8));
            },
            col = q.nat ? '#eef5ff' : 'rgb(' + [mix(252, 255), mix(251, 224), mix(252, 214)].join(',') + ')';
          var tone = el('path', {
            'class': 'shade',
            d: bins[b],
            fill: col,
            stroke: col,
            'stroke-width': .6
          }, g);
          tone.style.setProperty('--dark', q.nat ? '#1b2738' : 'rgb(' + [mix(27, 78), mix(26, 42), mix(31, 40)].join(',') + ')');
        });
        el('path', {
          d: 'M' + V.map(function (v) {
            return v.map(f).join(' ');
          }).join('L') + 'z',
          fill: 'none',
          stroke: '#c9c8d4',
          'stroke-width': 1.2,
          'stroke-linejoin': 'round'
        }, g);
        var tr = el('g', {
            fill: 'none',
            stroke: q.c,
            'stroke-width': m ? 1 : 1.35,
            'stroke-opacity': .5,
            'stroke-linecap': 'round',
            'stroke-linejoin': 'round'
          }, g),
          dt = el('g', {}, g),
          R = starts.map(function (p0) {
            var O = run(p0, q.nat),
              xy = O.map(at),
              L = [0],
              i;
            for (i = 1; i < xy.length; i++) L.push(L[i - 1] + Math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1]));
            el('circle', {
              cx: f(xy[0][0]),
              cy: f(xy[0][1]),
              r: m ? 1.3 : 1.8,
              fill: '#b9b7c4'
            }, g);
            return {
              O: O,
              xy: xy,
              L: L,
              p: el('path', {
                d: lin(xy)
              }, tr),
              c: el('circle', {
                r: m ? 2.7 : 4,
                fill: q.c,
                stroke: '#fff',
                'stroke-width': m ? .9 : 1.3
              }, dt)
            };
          });
        txt(svg, q.x, 13, q.n, {
          c: q.nat ? '#1a5fd0' : '#c43d24',
          s: fs + .5,
          w: 600
        });
        var cnt = txt(svg, q.x + tw, 13, '', {
          a: 'end',
          s: fs,
          c: C.mute
        });
        txt(svg, cx, yT - 9, m ? 'best' : 'best answer', {
          a: 'middle',
          s: fs,
          c: C.ink
        });
        txt(svg, V[1][0] + (m ? 4 : 12), V[1][1] + (m ? 15 : 19), 'decoy', {
          a: 'end',
          s: fs,
          c: C.ink
        });
        txt(svg, V[2][0] - (m ? 4 : 12), V[2][1] + (m ? 15 : 19), m ? 'other' : 'third answer', {
          s: fs,
          c: C.mute
        });
        upd.push(function (t) {
          var i = Math.floor(t),
            u = t - i,
            n = 0;
          if (i >= TT) {
            i = TT - 1;
            u = 1;
          }
          R.forEach(function (r) {
            var a = r.xy[i],
              b = r.xy[i + 1],
              len = r.L[i] + (r.L[i + 1] - r.L[i]) * u;
            r.c.setAttribute('cx', f(a[0] + (b[0] - a[0]) * u));
            r.c.setAttribute('cy', f(a[1] + (b[1] - a[1]) * u));
            r.p.setAttribute('stroke-dasharray', f(len) + ' 4000');
            if (r.O[Math.round(t)][0] > .95) n++;
          });
          cnt.textContent = n + (m ? ' of 37' : ' of 37 have arrived');
        });
        return q;
      });
    var yk = H - 4,
      bar = el('path', {
        d: 'M0 ' + (yk - 4) + 'H' + w,
        stroke: 'none'
      }, svg),
      tk = txt(svg, w / 2, yk, '', {
        a: 'middle',
        s: fs,
        c: C.mute
      });
    return {
      h: H,
      ms: 6000,
      linear: true,
      label: 'The same 37 starting policies under two gradients. After 88 updates the natural gradient has brought all 37 to the best answer; the policy gradient has brought 8, and many runs sit near the decoy.',
      frame: function (t) {
        var T = Math.min(TT, TT * Math.pow(t, 1.25));
        upd.forEach(function (u) {
          u(T);
        });
        tk.textContent = 'after ' + Math.round(T) + ' updates';
      }
    };
  };

  /* ------------------------------------------------------------------ mounting */
  function mount(host) {
    var name = host.getAttribute('data-fig'),
      svg, fig, ghost, w = 0,
      cur = still ? 1 : 0,
      raf = 0,
      seen = still;

    function build() {
      var nw = Math.round(host.clientWidth);
      if (!nw || nw === w) return;
      w = nw;
      if (svg) svg.remove();
      svg = el('svg', {
        width: w,
        'class': 'tf',
        role: 'img',
        'font-family': '"Libre Franklin", system-ui, sans-serif'
      }, host);
      ghost = null;
      if (!still && name !== 'klpg') {
        ghost = el('g', {
          'aria-hidden': 'true'
        }, svg);
        F[name](ghost, w).frame(1);
      }
      fig = F[name](el('g', {}, svg), w);
      svg.setAttribute('viewBox', '0 0 ' + w + ' ' + f(fig.h));
      svg.setAttribute('height', f(fig.h));
      svg.setAttribute('aria-label', fig.label);
      draw(cur);
    }

    function draw(t) {
      fig.frame(t);
      if (ghost) show(ghost, .24 * (1 - clamp((t - .88) / .12, 0, 1)));
    }

    function play() {
      cancelAnimationFrame(raf);
      var t0 = 0;
      raf = requestAnimationFrame(function tick(now) {
        if (!t0) t0 = now;
        cur = Math.min(1, (now - t0) / fig.ms);
        draw(cur);
        if (cur < 1) raf = requestAnimationFrame(tick);
      });
    }
    host.build = build;
    build();
    if (document.fonts && !document.fonts.check(FACE)) document.fonts.load(FACE).then(function () {
      w = 0;
      build();
    }); // labels are measured once more in their own typeface
    if (window.ResizeObserver) new ResizeObserver(function () {
      build();
    }).observe(host);
    if (still) return;
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (e) {
        if (e[0].isIntersecting && !seen) {
          seen = true;
          io.disconnect();
          play();
        }
      }, {
        threshold: .45
      });
      io.observe(host);
    } else {
      cur = 1;
      draw(1);
    }
    host.style.cursor = 'pointer';
    host.title = 'Click to play again';
    host.addEventListener('click', function () {
      if (cur >= 1) play();
    });
    addEventListener('beforeprint', function () {
      cancelAnimationFrame(raf);
      cur = 1;
      draw(1);
    });
  }
  document.querySelectorAll('[data-fig]').forEach(mount);
})();
