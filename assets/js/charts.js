/* Zhiqi Liang · personal site
   A small SVG chart helper for the research blogs. No dependencies.

   Charts.xy(element, config) draws lines, markers, stems or labelled scatter
   points on linear, log or categorical axes, with a legend, hover read-outs,
   direct labels, and a table view of the same numbers. */
(function () {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';
  var reduceMotion = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || /[?&]static\b/.test(location.search);
  var INK = '#26262c', INK2 = '#3b3b43', INK3 = '#6b6974', GRID = '#ebeaf0', AXIS = '#cbcad4';

  // a colour set as a style: on a dark page the table in site.css has another one for it (colours set as attributes: article.css)
  function tint(c) { return c && c.charAt(0) === '#' ? 'var(--f' + c.slice(1) + ', ' + c + ')' : c; }

  function svg(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    if (attrs) for (var k in attrs) if (attrs[k] !== null && attrs[k] !== undefined) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function html(name, cls, parent, text) {
    var n = document.createElement(name);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  function fmtNum(v, digits, signed) {
    if (v === null || v === undefined || isNaN(v)) return '—';
    var s = Math.abs(v).toFixed(digits === undefined ? 2 : digits);
    if (v < 0) return '−' + s;
    return (signed && v > 0 ? '+' : '') + s;
  }
  /* axis text; "10^-3" is drawn with a raised exponent */
  function setText(t, str) {
    str = String(str);
    var i = str.indexOf('^');
    if (i === -1) { t.textContent = str; return; }
    svg('tspan', null, t).textContent = str.slice(0, i);
    svg('tspan', { dy: -4.5, 'font-size': '0.74em' }, t).textContent = str.slice(i + 1);
  }
  /* the drawn box of a label, or null while the chart is not laid out (inside a closed fold, for instance) */
  function boxOf(n) {
    var b;
    try { b = n.getBBox(); } catch (e) { return null; }
    return (b && b.width > 0) ? b : null;
  }
  /* labels in one row, ordered left to right: drop those that would run into a neighbour, always keeping the first and the last */
  function thinRow(nodes) {
    if (nodes.length < 2) return;
    var box = nodes.map(boxOf), i;
    for (i = 0; i < box.length; i++) if (!box[i]) return;
    var hit = function (a, b) { return box[a].x + box[a].width + 5 > box[b].x; };
    var keep = [0], last = nodes.length - 1;
    for (i = 1; i < nodes.length; i++) if (!hit(keep[keep.length - 1], i)) keep.push(i);
    if (keep[keep.length - 1] !== last) {
      while (keep.length > 1 && hit(keep[keep.length - 1], last)) keep.pop();
      if (!hit(keep[keep.length - 1], last)) keep.push(last);
    }
    nodes.forEach(function (n, k) { if (keep.indexOf(k) === -1) n.parentNode.removeChild(n); });
  }
  function niceTicks(lo, hi, n) {
    var span = hi - lo, step = Math.pow(10, Math.floor(Math.log(span / n) / Math.LN10));
    var err = span / n / step;
    if (err >= 7.5) step *= 10; else if (err >= 3.5) step *= 5; else if (err >= 1.5) step *= 2;
    var out = [], v = Math.ceil(lo / step - 1e-9) * step;
    for (; v <= hi + 1e-9; v += step) out.push(Math.abs(v) < 1e-12 ? 0 : +v.toFixed(10));
    return out;
  }
  function markerPath(type, x, y, r) {
    switch (type) {
      case 'diamond': return 'M' + x + ' ' + (y - r * 1.25) + 'L' + (x + r * 1.25) + ' ' + y + 'L' + x + ' ' + (y + r * 1.25) + 'L' + (x - r * 1.25) + ' ' + y + 'Z';
      case 'square': return 'M' + (x - r) + ' ' + (y - r) + 'h' + 2 * r + 'v' + 2 * r + 'h' + (-2 * r) + 'Z';
      case 'triangle': return 'M' + x + ' ' + (y - r * 1.25) + 'L' + (x + r * 1.2) + ' ' + (y + r * 0.9) + 'L' + (x - r * 1.2) + ' ' + (y + r * 0.9) + 'Z';
      case 'star':
        var d = '', i, a, rr;
        for (i = 0; i < 10; i++) {
          a = -Math.PI / 2 + i * Math.PI / 5; rr = i % 2 ? r * 0.62 : r * 1.45;
          d += (i ? 'L' : 'M') + (x + rr * Math.cos(a)).toFixed(2) + ' ' + (y + rr * Math.sin(a)).toFixed(2);
        }
        return d + 'Z';
      default: return 'M' + (x - r) + ' ' + y + 'a' + r + ' ' + r + ' 0 1 0 ' + 2 * r + ' 0a' + r + ' ' + r + ' 0 1 0 ' + (-2 * r) + ' 0Z';
    }
  }

  /* legend key: the same line style and marker shape as the plotted series */
  function swatch(s) {
    var line = s.line !== false, w = line ? 30 : 16, h = 16;
    var el = svg('svg', { class: 'chart-swatch', width: w, height: h, viewBox: '0 0 ' + w + ' ' + h, 'aria-hidden': 'true', focusable: 'false' });
    if (line) svg('line', { x1: 1, x2: w - 1, y1: h / 2, y2: h / 2, stroke: s.color, 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-dasharray': s.dash ? '4 3.5' : null }, el);
    if (s.marker !== 'none') {
      var hollow = !!s.hollow;
      svg('path', { d: markerPath(s.marker, w / 2, h / 2, s.marker === 'star' ? 4.3 : (s.marker === 'diamond' || s.marker === 'triangle') ? 4.2 : 4.7), fill: hollow ? '#fff' : s.color, stroke: hollow ? s.color : '#fff', 'stroke-width': hollow ? 1.7 : 1, 'stroke-linejoin': 'round' }, el);
    }
    return el;
  }

  /* an arrow or plain segment between two data points, stopping short of the markers */
  function drawLink(parent, L, sx, sy, color, clip) {
    var x1 = sx(L.from[0]), y1 = sy(L.from[1]), x2 = sx(L.to[0]), y2 = sy(L.to[1]);
    var dx = x2 - x1, dy = y2 - y1, len = Math.sqrt(dx * dx + dy * dy);
    if (len < 4) return null;
    var ux = dx / len, uy = dy / len;
    var g0 = L.startGap === undefined ? 8 : L.startGap, g1 = L.gap === undefined ? 9 : L.gap;
    if (len <= g0 + g1 + 6) return null;
    var ax = x1 + ux * g0, ay = y1 + uy * g0, bx = x2 - ux * g1, by = y2 - uy * g1;
    var c = L.color || color, w = L.width || 1.6;
    var g = svg('g', { class: 'c-link', 'clip-path': clip ? 'url(#' + clip + ')' : null }, parent);
    var bend = L.bend || 0, d;
    if (bend) {
      var mx = (ax + bx) / 2 - uy * bend, my = (ay + by) / 2 + ux * bend;
      d = 'M' + ax.toFixed(1) + ' ' + ay.toFixed(1) + 'Q' + mx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + bx.toFixed(1) + ' ' + by.toFixed(1);
      var tx = bx - mx, ty = by - my, tl = Math.sqrt(tx * tx + ty * ty) || 1; ux = tx / tl; uy = ty / tl;
    } else {
      d = 'M' + ax.toFixed(1) + ' ' + ay.toFixed(1) + 'L' + bx.toFixed(1) + ' ' + by.toFixed(1);
    }
    svg('path', { d: d, fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', 'stroke-dasharray': L.dash || null, opacity: L.opacity === undefined ? 0.9 : L.opacity }, g);
    if (L.arrow !== false) {
      var hl = 7.5, hw = 3.6;
      var px = bx - ux * hl, py = by - uy * hl;
      svg('path', { d: 'M' + bx.toFixed(1) + ' ' + by.toFixed(1) + 'L' + (px - uy * hw).toFixed(1) + ' ' + (py + ux * hw).toFixed(1) + 'L' + (px + uy * hw).toFixed(1) + ' ' + (py - ux * hw).toFixed(1) + 'Z', fill: c, opacity: L.opacity === undefined ? 0.9 : L.opacity }, g);
    }
    if (L.label) {
      var atStart = L.labelAt === 'start';
      var lx = (atStart ? ax : (ax + bx) / 2) + (L.labelDx || 0), ly = (atStart ? ay : (ay + by) / 2) + (L.labelDy === undefined ? -7 : L.labelDy);
      var t = svg('text', { x: lx.toFixed(1), y: ly.toFixed(1), 'text-anchor': L.anchor || (atStart ? 'start' : 'middle'), class: 'c-note' }, g);
      t.textContent = L.label;
      if (L.labelColor) t.style.fill = tint(L.labelColor);
    }
    return g;
  }

  function XY(root, cfg) {
    this.root = root;
    this.cfg = cfg;
    this.off = {};
    this.drawn = false;
    this.build();
  }

  XY.prototype.build = function () {
    var self = this, cfg = this.cfg, root = this.root;
    root.classList.add('chart');
    root.innerHTML = '';
    if (cfg.title || cfg.subtitle) {
      var head = html('div', 'chart-head', root);
      if (cfg.title) html('div', 'chart-title', head, cfg.title);
      if (cfg.subtitle) html('div', 'chart-sub', head, cfg.subtitle);
    }
    if (cfg.legend !== false && cfg.series.length > 1) {
      var lg = html('div', 'chart-legend', root);
      lg.setAttribute('role', 'group');
      lg.setAttribute('aria-label', 'Series');
      cfg.series.forEach(function (s, i) {
        if (s.legend === false) return;
        var b = html('button', 'chart-key', lg);
        b.type = 'button';
        b.setAttribute('aria-pressed', 'true');
        b.title = 'Show or hide this series';
        b.appendChild(swatch(s));
        html('span', '', b, s.name);
        b.addEventListener('click', function () {
          self.off[i] = !self.off[i];
          b.setAttribute('aria-pressed', self.off[i] ? 'false' : 'true');
          self.render(false);
        });
        b.addEventListener('mouseenter', function () { self.focusSeries(i); });
        b.addEventListener('mouseleave', function () { self.focusSeries(-1); });
      });
    }
    this.holder = html('div', 'chart-plot', root);
    this.tip = html('div', 'chart-tip', this.holder);
    this.tip.hidden = true;
    if (cfg.table !== false) {
      var foot = html('div', 'chart-foot', root);
      var btn = html('button', 'chart-toggle', foot, 'Show the numbers');
      btn.type = 'button';
      btn.setAttribute('aria-expanded', 'false');
      var box = html('div', 'chart-data', root);
      box.hidden = true;
      this.buildTable(box);
      btn.addEventListener('click', function () {
        box.hidden = !box.hidden;
        btn.textContent = box.hidden ? 'Show the numbers' : 'Hide the numbers';
        btn.setAttribute('aria-expanded', box.hidden ? 'false' : 'true');
      });
      if (cfg.tableOpen) { box.hidden = false; btn.textContent = 'Hide the numbers'; btn.setAttribute('aria-expanded', 'true'); }
      if (cfg.source) html('span', 'chart-source', foot, cfg.source);
    }
    var pending = null;
    var rerender = function () {
      if (pending) return;
      pending = window.requestAnimationFrame(function () { pending = null; self.render(false); });
    };
    if ('ResizeObserver' in window) {
      var last = 0;
      new ResizeObserver(function (entries) {
        var w = Math.round(entries[0].contentRect.width);
        if (w !== last) { last = w; rerender(); }
      }).observe(this.holder);
    } else {
      window.addEventListener('resize', rerender);
    }
    if ('IntersectionObserver' in window && !reduceMotion) {
      var io = new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) { io.disconnect(); self.seen = true; self.render(true); }
      }, { threshold: 0.25 });
      io.observe(this.holder);
      this.render(false);
    } else {
      this.seen = true;
      this.render(false);
    }
  };

  XY.prototype.xLabel = function (v) {
    var x = this.cfg.x, i;
    if (x.tip) return x.tip(v);
    if (x.ticks) for (i = 0; i < x.ticks.length; i++) if (x.ticks[i].v === v) return x.ticks[i].label + (x.ticks[i].sub ? ' (' + x.ticks[i].sub + ')' : '');
    return String(v);
  };
  XY.prototype.yLabel = function (v, p) {
    var y = this.cfg.y;
    if (p && p.text) return p.text;
    return y.fmt ? y.fmt(v) : fmtNum(v, y.digits, y.signed);
  };

  XY.prototype.buildTable = function (box) {
    var cfg = this.cfg, self = this, xs = [], seen = {};
    cfg.series.forEach(function (s) {
      if (s.table === false) return;
      s.points.forEach(function (p) { var k = String(p.x); if (!seen[k]) { seen[k] = 1; xs.push(p.x); } });
    });
    if (cfg.x.type !== 'point') xs.sort(function (a, b) { return a - b; });
    else if (cfg.x.values) xs.sort(function (a, b) { return cfg.x.values.indexOf(a) - cfg.x.values.indexOf(b); });
    var wrap = html('div', 'table-scroll', box);
    var t = html('table', 'data', wrap), thead = html('thead', '', t), tr = html('tr', '', thead);
    html('th', '', tr, cfg.x.name || cfg.x.label || '');
    var cols = cfg.series.filter(function (s) { return s.table !== false; });
    cols.forEach(function (s) { html('th', 'num', tr, s.name); });
    if (cfg.scatterTable) {
      // one row per labelled point: name, x, y
      t.innerHTML = '';
      thead = html('thead', '', t); tr = html('tr', '', thead);
      html('th', '', tr, cfg.scatterTable); html('th', 'num', tr, cfg.x.name || cfg.x.label); html('th', 'num', tr, cfg.y.name || cfg.y.label);
      var tb0 = html('tbody', '', t);
      cols.forEach(function (s) {
        s.points.forEach(function (p) {
          var r = html('tr', '', tb0);
          html('td', '', r, p.name || p.label || s.name);
          html('td', 'num', r, cfg.x.fmt ? cfg.x.fmt(p.x) : fmtNum(p.x, cfg.x.digits));
          html('td', 'num', r, self.yLabel(p.y, p));
        });
      });
      return;
    }
    var tb = html('tbody', '', t);
    xs.forEach(function (xv) {
      var r = html('tr', '', tb);
      html('td', '', r, self.xLabel(xv));
      cols.forEach(function (s) {
        var hit = null;
        s.points.forEach(function (p) { if (p.x === xv) hit = p; });
        html('td', 'num', r, hit ? self.yLabel(hit.y, hit) : '—');
      });
    });
  };

  XY.prototype.focusSeries = function (i) {
    if (!this.groups) return;
    this.groups.forEach(function (g, k) { if (g) g.style.opacity = (i === -1 || i === k) ? '' : '0.18'; });
  };

  XY.prototype.render = function (animate) {
    var self = this, cfg = this.cfg, holder = this.holder;
    var W = Math.max(280, Math.round(holder.clientWidth || 720));
    var narrow = W < 520;
    var H = Math.round(Math.max(narrow ? 250 : 280, Math.min(cfg.height || 380, W * (cfg.aspect || 0.56))));
    var hasSub = cfg.x.ticks && cfg.x.ticks.some(function (t) { return t.sub || (narrow && t.narrow && String(t.narrow).indexOf('\n') !== -1); });
    var endLabels = cfg.endLabels !== false && !narrow && cfg.series.some(function (s) { return s.endLabel !== false && s.line !== false; });
    var m = {
      l: cfg.y.label ? 60 : 46,
      r: endLabels ? (cfg.rightPad || 128) : (cfg.rightPadNarrow || 18),
      t: cfg.topPad || 16,
      b: (cfg.x.label ? 42 : 26) + (hasSub ? 15 : 0)
    };
    if (narrow) m.l -= 8;
    var pw = W - m.l - m.r, ph = H - m.t - m.b;

    var old = holder.querySelector('svg');
    if (old) holder.removeChild(old);
    var root = svg('svg', { width: W, height: H, viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': cfg.alt || cfg.title || 'Chart' });
    holder.insertBefore(root, this.tip);

    /* ---- scales ---- */
    var X = cfg.x, Y = cfg.y, sx, sy;
    if (X.type === 'point') {
      var vals = X.values, pad = X.pad === undefined ? 0.5 : X.pad;
      sx = function (v) { var i = vals.indexOf(v); return m.l + (i + pad) / (vals.length - 1 + 2 * pad) * pw; };
    } else if (X.type === 'log') {
      var l0 = Math.log(X.domain[0]), l1 = Math.log(X.domain[1]);
      sx = function (v) { return m.l + (Math.log(v) - l0) / (l1 - l0) * pw; };
    } else {
      sx = function (v) { return m.l + (v - X.domain[0]) / (X.domain[1] - X.domain[0]) * pw; };
    }
    var y0 = Y.domain[0], y1 = Y.domain[1];
    if (Y.type === 'log') {
      var ly0 = Math.log(y0), ly1 = Math.log(y1);
      sy = function (v) { return m.t + ph - (Math.log(v) - ly0) / (ly1 - ly0) * ph; };
    } else {
      sy = function (v) { return m.t + ph - (v - y0) / (y1 - y0) * ph; };
    }
    var clampY = function (v) { return Math.max(Math.min(v, Math.max(y0, y1)), Math.min(y0, y1)); };

    /* ---- defs ---- */
    var uid = 'c' + Math.random().toString(36).slice(2, 8);
    var defs = svg('defs', null, root);
    var cp = svg('clipPath', { id: uid }, defs);
    svg('rect', { x: m.l - 1, y: m.t - 1, width: pw + 2, height: ph + 2 }, cp);

    /* ---- bands (shaded regions) ---- */
    (cfg.bands || []).forEach(function (b) {
      var ya = sy(b.y0 === undefined ? y0 : b.y0), yb = sy(b.y1 === undefined ? y1 : b.y1);
      var xa = b.x0 === undefined ? m.l : sx(b.x0), xb = b.x1 === undefined ? m.l + pw : sx(b.x1);
      svg('rect', { x: Math.min(xa, xb), y: Math.min(ya, yb), width: Math.abs(xb - xa), height: Math.abs(yb - ya), fill: b.fill || '#eaf3ff', 'clip-path': 'url(#' + uid + ')' }, root);
      if (b.label && !(narrow && b.hideNarrow)) {
        var t = svg('text', {
          x: b.labelX === 'right' ? Math.max(xa, xb) - 8 : Math.min(xa, xb) + 8,
          y: b.labelY === 'bottom' ? Math.max(ya, yb) - 8 : Math.min(ya, yb) + 15,
          'text-anchor': b.labelX === 'right' ? 'end' : 'start', class: 'c-band'
        }, root);
        t.textContent = b.label;
        if (b.labelColor) t.style.fill = tint(b.labelColor);
      }
    });

    /* ---- grid and axes ---- */
    var yt = Y.ticks || niceTicks(Math.min(y0, y1), Math.max(y0, y1), narrow ? 4 : 5);
    yt.forEach(function (v) {
      var yy = sy(v);
      svg('line', { x1: m.l, x2: m.l + pw, y1: yy, y2: yy, stroke: GRID, 'stroke-width': 1 }, root);
      var t = svg('text', { x: m.l - 9, y: yy + 4, 'text-anchor': 'end', class: 'c-tick' }, root);
      setText(t, Y.tickFmt ? Y.tickFmt(v) : fmtNum(v, Y.tickDigits === undefined ? (Y.digits === undefined ? 2 : Y.digits) : Y.tickDigits, Y.signed));
    });
    svg('line', { x1: m.l, x2: m.l + pw, y1: m.t + ph, y2: m.t + ph, stroke: AXIS, 'stroke-width': 1 }, root);
    var xt = X.ticks || (X.type === 'point' ? X.values.map(function (v) { return { v: v, label: String(v) }; }) : niceTicks(X.domain[0], X.domain[1], narrow ? 4 : 6).map(function (v) { return { v: v, label: X.tickFmt ? X.tickFmt(v) : String(v) }; }));
    var tickText = [], tickSub = [];
    xt.forEach(function (tk, i) {
      if (narrow && tk.hideNarrow) return;
      var xx = sx(tk.v);
      if (X.grid) svg('line', { x1: xx, x2: xx, y1: m.t, y2: m.t + ph, stroke: GRID, 'stroke-width': 1 }, root);
      svg('line', { x1: xx, x2: xx, y1: m.t + ph, y2: m.t + ph + 5, stroke: AXIS, 'stroke-width': 1 }, root);
      // a tick may carry a shorter label for small screens; "\n" splits it over two lines
      var lines = String((narrow && tk.narrow !== undefined) ? tk.narrow : tk.label).split('\n');
      var t = svg('text', { x: xx, y: m.t + ph + 19, 'text-anchor': 'middle', class: 'c-tick' }, root);
      if (lines.length === 1) setText(t, lines[0]);
      else lines.forEach(function (ln, k) { var ts = svg('tspan', { x: xx, dy: k ? 13 : 0 }, t); ts.textContent = ln; });
      tickText.push(t);
      var sub = (narrow && tk.subNarrow !== undefined) ? tk.subNarrow : tk.sub;
      if (sub && lines.length === 1) {
        var t2 = svg('text', { x: xx, y: m.t + ph + 33, 'text-anchor': 'middle', class: 'c-tick sub' }, root);
        t2.textContent = sub;
        tickSub.push(t2);
      }
    });
    thinRow(tickText);
    thinRow(tickSub);
    if (X.label) {
      var xl = svg('text', { x: m.l + pw / 2, y: H - 6, 'text-anchor': 'middle', class: 'c-axis' }, root);
      xl.textContent = X.label;
    }
    if (Y.label) {
      var yl = svg('text', { x: 14, y: m.t + ph / 2, 'text-anchor': 'middle', class: 'c-axis', transform: 'rotate(-90 14 ' + (m.t + ph / 2) + ')' }, root);
      yl.textContent = Y.label;
    }

    /* ---- reference lines ---- */
    (cfg.refs || []).forEach(function (r) {
      var line, t;
      if (r.y !== undefined) {
        var yy = sy(r.y);
        line = svg('line', { x1: m.l, x2: m.l + pw, y1: yy, y2: yy, stroke: r.color || INK, 'stroke-width': r.width || 1.4, 'stroke-dasharray': r.dash || null }, root);
        if (r.label && !(narrow && r.hideNarrow)) {
          var rx = r.labelAt !== undefined ? sx(r.labelAt) : (r.labelX === 'left' ? m.l + 8 : m.l + pw - 8);
          var ra = r.labelAt !== undefined ? (r.anchor || 'middle') : (r.labelX === 'left' ? 'start' : 'end');
          t = svg('text', { x: rx, y: yy + (r.below ? 15 : -7), 'text-anchor': ra, class: 'c-ref' }, root);
          t.textContent = r.label;
        }
      } else {
        var xx = sx(r.x);
        line = svg('line', { x1: xx, x2: xx, y1: m.t, y2: m.t + ph, stroke: r.color || INK3, 'stroke-width': r.width || 1.2, 'stroke-dasharray': r.dash || '4 4' }, root);
        if (r.label && !(narrow && r.hideNarrow)) {
          var left = r.labelSide === 'left';
          t = svg('text', { x: xx + (left ? -7 : 7), y: r.labelY === 'bottom' ? m.t + ph - 9 : m.t + 12, 'text-anchor': left ? 'end' : 'start', class: 'c-ref' }, root);
          String(r.label).split('\n').forEach(function (ln, k) { var ts = svg('tspan', { x: t.getAttribute('x'), dy: k ? 14 : 0 }, t); ts.textContent = ln; });
          if (r.labelColor) t.style.fill = tint(r.labelColor);
        }
      }
    });

    /* ---- function curves ---- */
    (cfg.curves || []).forEach(function (c) {
      var d = '', n = 60, i, xv, a = c.from, b = c.to;
      for (i = 0; i <= n; i++) {
        xv = X.type === 'log' ? Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * i / n) : a + (b - a) * i / n;
        d += (i ? 'L' : 'M') + sx(xv).toFixed(1) + ' ' + sy(c.fn(xv)).toFixed(1);
      }
      svg('path', { d: d, fill: 'none', stroke: c.color || INK3, 'stroke-width': c.width || 1.5, 'stroke-dasharray': c.dash || '5 5', 'clip-path': 'url(#' + uid + ')' }, root);
      if (c.label && !(narrow && c.hideNarrow)) {
        var lx = c.labelAt === undefined ? b : c.labelAt;
        var t = svg('text', { x: sx(lx) + (c.dx || 0), y: sy(c.fn(lx)) + (c.dy || -8), 'text-anchor': c.anchor || 'end', class: 'c-note' }, root);
        t.textContent = c.label;
      }
    });

    /* ---- free links (arrows between data points) ---- */
    (cfg.links || []).forEach(function (L) {
      if (narrow && L.hideNarrow) return;
      drawLink(root, L, sx, sy, INK3, uid);
    });

    /* ---- series ---- */
    var hits = [];
    var ends = [];
    var overs = [];
    this.groups = [];
    cfg.series.forEach(function (s, si) {
      if (self.off[si]) { self.groups.push(null); return; }
      var g = svg('g', { class: 'c-series' }, root);
      self.groups.push(g);
      var pts = s.points.filter(function (p) { return p.y !== null && p.y !== undefined; });
      var r = s.r || 4.5;
      var ox = (narrow && s.offsetNarrow !== undefined) ? s.offsetNarrow : (s.offset || 0);
      (s.links || []).forEach(function (L) {
        if (narrow && L.hideNarrow) return;
        drawLink(g, L, sx, sy, s.color, uid);
      });
      if (s.stems) {
        pts.forEach(function (p) {
          svg('line', { x1: sx(p.x) + ox, x2: sx(p.x) + ox, y1: sy(s.stemFrom === undefined ? 0 : s.stemFrom), y2: sy(clampY(p.y)), stroke: p.color || s.color, 'stroke-width': s.stemWidth || 2.5, 'stroke-linecap': 'round', 'clip-path': 'url(#' + uid + ')' }, g);
        });
      }
      if (s.line !== false && pts.length > 1) {
        // break the line where a point is flagged with gapBefore
        var d = '';
        pts.forEach(function (p, i) { d += ((i === 0 || p.gapBefore) ? 'M' : 'L') + (sx(p.x) + ox).toFixed(1) + ' ' + sy(p.y).toFixed(1); });
        var path = svg('path', { d: d, fill: 'none', stroke: s.color, 'stroke-width': s.width || 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'stroke-dasharray': s.dash || null, 'clip-path': 'url(#' + uid + ')' }, g);
        if (animate && !s.dash) {
          var len = path.getTotalLength();
          path.style.strokeDasharray = len + ' ' + len;
          path.style.strokeDashoffset = len;
          path.getBoundingClientRect();
          path.style.transition = 'stroke-dashoffset 1.1s cubic-bezier(.3,.6,.2,1) ' + (si * 0.12) + 's';
          path.style.strokeDashoffset = '0';
          window.setTimeout(function () { path.style.transition = ''; path.style.strokeDasharray = ''; path.style.strokeDashoffset = ''; }, 1500 + si * 120);
        }
      }
      pts.forEach(function (p, pi) {
        var over = (Y.type !== 'log') && (p.y > Math.max(y0, y1) || p.y < Math.min(y0, y1));
        var px = sx(p.x) + ox, py = sy(clampY(p.y));
        var mk;
        if (over) {
          var up = p.y > Math.max(y0, y1) ? (y1 > y0) : !(y1 > y0);
          var yy = up ? m.t + 7 : m.t + ph - 7, dir = up ? -1 : 1;
          mk = svg('path', { d: 'M' + px + ' ' + (yy + dir * 7) + 'L' + (px + 5.5) + ' ' + (yy - dir * 2) + 'L' + (px - 5.5) + ' ' + (yy - dir * 2) + 'Z', fill: s.color, stroke: '#fff', 'stroke-width': 1.5, 'stroke-linejoin': 'round' }, g);
          var ot = svg('text', { x: px + (p.overDx === undefined ? 9 : p.overDx), y: yy + (up ? 9 : -3), class: 'c-over', 'text-anchor': p.overAnchor || 'start' }, g);
          ot.textContent = self.yLabel(p.y, p);
          ot.style.fill = tint(s.ink || s.color);
          overs.push(ot);
          py = yy;
        } else if (s.marker !== 'none') {
          var hollow = s.hollow || p.hollow;
          mk = svg('path', { d: markerPath(p.marker || s.marker, px, py, p.r || r), fill: hollow ? '#fff' : (p.color || s.color), stroke: hollow ? (p.color || s.color) : '#fff', 'stroke-width': hollow ? 2 : 1.6, 'stroke-linejoin': 'round' }, g);
        }
        if (mk && animate) {
          mk.style.opacity = '0';
          mk.style.transition = 'opacity .35s ease ' + (0.25 + si * 0.12 + pi * 0.05) + 's';
          mk.getBoundingClientRect();
          mk.style.opacity = '1';
        }
        if (p.label && s.pointLabels !== false && !(narrow && p.hideNarrow)) {
          var a = p.anchor || 'start';
          var lab = (narrow && p.labelNarrow !== undefined) ? p.labelNarrow : p.label;
          var lt = svg('text', { x: px + (p.dx === undefined ? (a === 'end' ? -10 : a === 'middle' ? 0 : 10) : p.dx), y: py + (p.dy === undefined ? 4 : p.dy), 'text-anchor': a, class: 'c-label' + (p.strong ? ' strong' : '') }, g);
          if (lab.indexOf('\n') === -1) lt.textContent = lab;
          else lab.split('\n').forEach(function (ln, k) { var ts = svg('tspan', { x: lt.getAttribute('x'), dy: k ? 13 : 0 }, lt); ts.textContent = ln; });
        }
        hits.push({ x: px, y: py, s: s, p: p, si: si });
      });
      if (endLabels && s.endLabel !== false && s.line !== false && pts.length) {
        var lp = pts[pts.length - 1];
        ends.push({ y: sy(clampY(lp.y)), x: sx(lp.x) + ox, s: s, text: s.endLabel || s.name });
      }
    });

    /* ---- values beyond the axis: if their numbers would run into each other, keep the arrows and leave the numbers to the tooltip and the table ---- */
    if (overs.length > 1) {
      var ob = overs.map(boxOf), clash = false, oi, oj;
      for (oi = 0; oi < ob.length; oi++) {
        for (oj = oi + 1; oj < ob.length; oj++) {
          if (ob[oi] && ob[oj] && Math.abs(ob[oi].y - ob[oj].y) < 12 && ob[oi].x < ob[oj].x + ob[oj].width + 4 && ob[oj].x < ob[oi].x + ob[oi].width + 4) clash = true;
        }
      }
      if (clash) overs.forEach(function (n) { n.parentNode.removeChild(n); });
    }

    /* ---- direct end labels with simple collision avoidance ---- */
    if (ends.length) {
      ends.sort(function (a, b) { return a.y - b.y; });
      // spread labels that sit too close, moving both neighbours apart, then keep them inside the plot
      var gap = 17, i, it;
      for (it = 0; it < 8; it++) {
        for (i = 1; i < ends.length; i++) {
          var dd = ends[i].y - ends[i - 1].y;
          if (dd < gap) { var push = (gap - dd) / 2; ends[i - 1].y -= push; ends[i].y += push; }
        }
      }
      var under = (m.t + 4) - ends[0].y;
      if (under > 0) for (i = 0; i < ends.length; i++) ends[i].y += under;
      var overflow = ends[ends.length - 1].y - (m.t + ph);
      if (overflow > 0) for (i = 0; i < ends.length; i++) ends[i].y -= overflow;
      ends.forEach(function (e) {
        var t = svg('text', { x: e.x + 12, y: e.y + 4, class: 'c-end' }, root);
        t.textContent = e.text;
        t.style.fill = tint(e.s.ink || e.s.color);
      });
    }

    /* ---- free annotations ---- */
    (cfg.notes || []).forEach(function (n) {
      if (narrow && n.hideNarrow) return;
      var nx = sx(n.x) + (n.dx || 0), ny = sy(n.y) + (n.dy || 0);
      if (n.line) svg('path', { d: 'M' + sx(n.x) + ' ' + sy(n.y) + 'L' + (nx - (n.anchor === 'end' ? -4 : 4)) + ' ' + (ny - 4), stroke: AXIS, 'stroke-width': 1, fill: 'none' }, root);
      var t = svg('text', { x: nx, y: ny, 'text-anchor': n.anchor || 'start', class: 'c-note' + (n.strong ? ' strong' : '') }, root);
      if (n.color) t.style.fill = tint(n.color);
      String(n.text).split('\n').forEach(function (ln, k) { var ts = svg('tspan', { x: nx, dy: k ? 14 : 0 }, t); ts.textContent = ln; });
    });

    /* ---- hover ---- */
    var ring = svg('circle', { r: 8.5, fill: 'none', stroke: INK, 'stroke-width': 1.5, opacity: 0 }, root);
    var vline = svg('line', { y1: m.t, y2: m.t + ph, stroke: INK3, 'stroke-width': 1, 'stroke-dasharray': '3 3', opacity: 0 }, root);
    var tip = this.tip;
    var show = function (ev) {
      var rect = root.getBoundingClientRect();
      var mx = ev.clientX - rect.left, my = ev.clientY - rect.top;
      var best = null, bd = 1e9;
      hits.forEach(function (h) {
        var d = (h.x - mx) * (h.x - mx) + (h.y - my) * (h.y - my) * (cfg.hoverX ? 0.15 : 1);
        if (d < bd) { bd = d; best = h; }
      });
      if (!best || bd > 90 * 90) { hide(); return; }
      ring.setAttribute('cx', best.x); ring.setAttribute('cy', best.y); ring.setAttribute('opacity', 1);
      if (cfg.crosshair !== false && cfg.series.some(function (s) { return s.line !== false; })) {
        vline.setAttribute('x1', best.x); vline.setAttribute('x2', best.x); vline.setAttribute('opacity', 0.6);
      }
      tip.innerHTML = '';
      var h1 = html('div', 'tip-x', tip, best.p.tipTitle || (cfg.scatterTable ? (best.p.name || best.p.label || best.s.name) : self.xLabel(best.p.x)));
      var rows = [];
      if (cfg.scatterTable) {
        rows.push([null, cfg.x.name || cfg.x.label, cfg.x.fmt ? cfg.x.fmt(best.p.x) : fmtNum(best.p.x, cfg.x.digits)]);
        rows.push([null, cfg.y.name || cfg.y.label, self.yLabel(best.p.y, best.p)]);
      } else if (cfg.tipAll !== false && X.type !== 'linear') {
        cfg.series.forEach(function (s, si) {
          if (self.off[si] || s.tip === false) return;
          s.points.forEach(function (p) { if (p.x === best.p.x && p.y !== null && p.y !== undefined) rows.push([s, s.name, self.yLabel(p.y, p), s === best.s]); });
        });
      } else {
        rows.push([best.s, best.s.name, self.yLabel(best.p.y, best.p), true]);
      }
      rows.forEach(function (r) {
        var row = html('div', 'tip-row' + (r[3] ? ' on' : ''), tip);
        if (r[0]) { var sw = html('i', '', row); sw.style.background = tint(r[0].color); }
        html('span', '', row, r[1]);
        html('b', '', row, r[2]);
      });
      if (best.p.note) html('div', 'tip-note', tip, best.p.note);
      tip.hidden = false;
      var tw = tip.offsetWidth, th = tip.offsetHeight;
      var tx = best.x + 14, ty = best.y - th - 12;
      if (tx + tw > W - 4) tx = best.x - tw - 14;
      if (tx < 4) tx = 4;
      if (ty < 2) ty = best.y + 14;
      tip.style.transform = 'translate(' + Math.round(tx) + 'px,' + Math.round(ty) + 'px)';
    };
    var hide = function () { tip.hidden = true; ring.setAttribute('opacity', 0); vline.setAttribute('opacity', 0); };
    root.addEventListener('pointermove', show);
    root.addEventListener('pointerdown', show);
    root.addEventListener('pointerleave', hide);
    this.drawn = true;
  };

  window.Charts = {
    xy: function (el, cfg) { if (typeof el === 'string') el = document.getElementById(el); if (!el) return null; return new XY(el, cfg); },
    fmt: fmtNum,
    palette: { blue: '#2a74ea', orange: '#ee9a12', teal: '#17998c', violet: '#7a5be2', rose: '#f4573a', gold: '#d9960f', ink: '#34343c', mute: '#a3a1ad' },
    inks: { blue: '#1a5fd0', orange: '#a86a00', teal: '#0f766c', violet: '#5c3fc4', rose: '#c43d24', gold: '#a86a00' }
  };
})();
