/* Charts for "Does Regularization-to-Convergence Beat Oracle Early Stopping?"
   Every number below is taken from the tables in the post. */
(function () {
  'use strict';
  if (!window.Charts) return;
  var C = Charts.palette, K = Charts.inks, f = Charts.fmt;
  var TEAL = C.teal, ORANGE = C.orange, BLUE = C.blue, MUTE = '#a3a1ad';

  /* Table 3: validation loss at each protocol's best weight decay (P0, shared 29,280-step budget). */
  var T3 = [
    { D: 1,  dn: '0.07', ep: 976, oracle: 6.514, annealed: 6.496, constant: [6.868, '12.8'], cosine: [10.477, '25.6⁺'], decode: [7.655, '12.8'] },
    { D: 2,  dn: '0.14', ep: 480, oracle: 6.234, annealed: 6.193, constant: [6.307, '6.4'],  cosine: [7.799, '25.6⁺'],  decode: [6.297, '25.6'] },
    { D: 4,  dn: '0.29', ep: 240, oracle: 5.907, annealed: 5.790, constant: [5.872, '3.2'],  cosine: [6.482, '25.6⁺'],  decode: [5.759, '12.8'] },
    { D: 8,  dn: '0.58', ep: 120, oracle: 5.500, annealed: 5.375, constant: [5.534, '1.6'],  cosine: [5.636, '12.8'],        decode: [5.264, '3.2'] },
    { D: 16, dn: '1.16', ep: 60,  oracle: 5.229, annealed: 5.110, constant: [5.267, '0.4'],  cosine: [5.055, '3.2'],         decode: [4.980, '1.6'] },
    { D: 64, dn: '4.64', ep: 15,  oracle: 4.852, annealed: 4.768, constant: [5.005, '0.2'],  cosine: [4.741, '0.8'],         decode: [4.730, '0.2'] }
  ];
  var dTicks = T3.map(function (r) { return { v: r.D, label: r.D + 'M', sub: 'D/N ' + r.dn }; });
  var signed = function (v) { return f(v, 3, true); };

  function gapSeries(key, base) {
    return T3.map(function (r) {
      var v = Array.isArray(r[key]) ? r[key][0] : r[key];
      var gap = +(r[base] - v).toFixed(3);
      var note = 'loss ' + v.toFixed(3) + (Array.isArray(r[key]) ? ' at λ* = ' + r[key][1] : '') + ' · baseline ' + r[base].toFixed(3);
      return { x: r.D, y: gap, note: note };
    });
  }

  /* ---- hero: every protocol against the annealed oracle ---- */
  Charts.xy('c-hero', {
    title: 'Which protocol beats the early-stopping oracle?',
    subtitle: 'Gap to the annealed oracle in validation loss (nats). Above zero, regularization wins.',
    alt: 'Gap to the annealed early-stopping oracle for three protocols across six data budgets. Only stationary decoding is above zero from 4M to 64M tokens.',
    height: 400, aspect: 0.5, rightPad: 150,
    x: { type: 'log', domain: [0.82, 78], ticks: dTicks, label: 'training tokens D, with tokens per parameter D/N', name: 'Data budget' },
    y: { domain: [-0.46, 0.2], ticks: [-0.4, -0.3, -0.2, -0.1, 0, 0.1, 0.2], digits: 3, tickDigits: 1, signed: true, label: 'annealed oracle − protocol' },
    bands: [{ y0: 0, y1: 0.2, fill: 'rgba(29,95,214,.07)', label: 'beats the oracle', labelColor: K.blue }],
    refs: [{ y: 0, label: 'early-stopping oracle + its own anneal', below: true, hideNarrow: true }],
    series: [
      { name: 'Oracle without the anneal', color: MUTE, ink: '#6b6974', dash: '5 5', marker: 'none', endLabel: false, points: gapSeries('oracle', 'annealed') },
      { name: 'Constant, read at convergence', color: TEAL, ink: K.teal, marker: 'square', endLabel: 'Constant', points: gapSeries('constant', 'annealed') },
      { name: 'Cosine endpoint', color: ORANGE, ink: K.orange, marker: 'triangle', endLabel: 'Cosine', points: gapSeries('cosine', 'annealed') },
      { name: 'Stationary decoding', color: BLUE, ink: K.blue, width: 2.6, r: 5, endLabel: 'Stationary decoding', points: gapSeries('decode', 'annealed') }
    ]
  });

  /* ---- 4.1: constant LR against the raw oracle ---- */
  var constPts = gapSeries('constant', 'oracle');
  constPts.forEach(function (p) { p.label = signed(p.y); p.anchor = 'middle'; p.dy = p.y > 0 ? -12 : 20; p.strong = p.y > 0; });
  Charts.xy('c-constant', {
    title: 'At a constant rate, the plateau wins at one data budget',
    subtitle: 'Oracle loss minus the plateau L∞(λ*), in nats. Above zero, regularization-to-convergence wins.',
    height: 320, aspect: 0.46, endLabels: false, legend: false, crosshair: false,
    x: { type: 'log', domain: [0.82, 78], ticks: dTicks, label: 'training tokens D, with tokens per parameter D/N', name: 'Data budget' },
    y: { domain: [-0.42, 0.12], ticks: [-0.4, -0.3, -0.2, -0.1, 0, 0.1], digits: 3, tickDigits: 1, signed: true },
    bands: [{ y0: 0, y1: 0.12, fill: 'rgba(11,148,136,.08)' }],
    refs: [{ y: 0, label: 'oracle early stopping', labelAt: 32, below: true, hideNarrow: true }],
    series: [{ name: 'Constant, read at convergence', color: TEAL, stems: true, line: false, marker: 'square', r: 5.5, points: constPts }]
  });

  /* ---- 4.1: the best weight decay per protocol ---- */
  var law = function (x) { return 0.928 / x; };
  Charts.xy('c-lambda', {
    title: 'The best weight decay falls with tokens per parameter',
    subtitle: 'λ* at each data budget, P0. Both axes are logarithmic.',
    height: 380, aspect: 0.56, rightPad: 150, tipAll: false,
    x: { type: 'log', domain: [0.055, 21], ticks: [{ v: 0.07, label: '0.07' }, { v: 0.14, label: '0.14', hideNarrow: true }, { v: 0.29, label: '0.29' }, { v: 0.58, label: '0.58', hideNarrow: true }, { v: 1.16, label: '1.16' }, { v: 2.32, label: '2.32', hideNarrow: true }, { v: 4.64, label: '4.64' }, { v: 9.28, label: '9.28', hideNarrow: true }, { v: 15.5, label: '15.5' }], label: 'tokens per parameter D/N', name: 'D/N', tip: function (v) { return 'D/N = ' + v; } },
    y: { type: 'log', domain: [0.13, 40], ticks: [0.2, 0.4, 0.8, 1.6, 3.2, 6.4, 12.8, 25.6], tickFmt: function (v) { return String(v); }, fmt: function (v) { return 'λ* = ' + v; }, label: 'best weight decay λ*' },
    curves: [{ fn: law, from: 0.055, to: 6.4, color: TEAL, dash: '5 5', label: 'λ* = 0.93 / (D/N)', labelAt: 0.4, dx: -16, dy: 30, anchor: 'end', hideNarrow: true }],
    series: [
      { name: 'Constant, read at convergence', color: TEAL, ink: K.teal, marker: 'square', line: false, endLabel: false,
        points: [{ x: 0.07, y: 12.8 }, { x: 0.14, y: 6.4 }, { x: 0.29, y: 3.2 }, { x: 0.58, y: 1.6 }, { x: 1.16, y: 0.4, note: 'the one budget off the law' }, { x: 4.64, y: 0.2 }] },
      { name: 'Cosine endpoint', color: ORANGE, ink: K.orange, marker: 'triangle', endLabel: 'Cosine',
        points: [{ x: 0.07, y: 25.6, hollow: true, note: 'pinned to the edge of the grid' }, { x: 0.14, y: 25.6, hollow: true, note: 'pinned to the edge of the grid' }, { x: 0.29, y: 25.6, hollow: true, note: 'pinned to the edge of the grid' }, { x: 0.58, y: 12.8 }, { x: 1.16, y: 3.2 }, { x: 2.32, y: 0.8 }, { x: 4.64, y: 0.8 }, { x: 9.28, y: 0.4 }, { x: 15.5, y: 0.4 }] },
      { name: 'Stationary decoding', color: BLUE, ink: K.blue, endLabel: 'Stationary decoding',
        points: [{ x: 0.07, y: 12.8 }, { x: 0.14, y: 25.6 }, { x: 0.29, y: 12.8 }, { x: 0.58, y: 3.2 }, { x: 1.16, y: 1.6 }, { x: 4.64, y: 0.2 }] }
    ]
  });

  /* ---- 4.2: cosine endpoint against the oracle (Tables 3 and 5) ---- */
  var cosD = [
    { D: 1, ep: 976, gap: +(6.514 - 10.477).toFixed(3) }, { D: 2, ep: 480, gap: +(6.234 - 7.799).toFixed(3) },
    { D: 4, ep: 240, gap: -0.578, note: 'best checkpoint along the way: +0.09 to +0.10' }, { D: 8, ep: 120, gap: -0.137, note: 'best checkpoint along the way: +0.09 to +0.10' },
    { D: 16, ep: 60, gap: 0.175 }, { D: 32, ep: 30, gap: 0.137 }, { D: 64, ep: 15, gap: 0.048 }, { D: 128, ep: 7.5, gap: 0.038 }, { D: 213.9, ep: 4.5, gap: 0.023 }
  ];
  Charts.xy('c-cosine', {
    title: 'Under cosine, the endpoint wins once the epochs are few enough',
    subtitle: 'Oracle loss minus the cosine endpoint at λ*, in nats. Above zero, regularization-to-convergence wins.',
    height: 340, aspect: 0.48, endLabels: false, legend: false, crosshair: false,
    x: { type: 'log', domain: [0.8, 270], ticks: cosD.map(function (r) { return { v: r.D, label: (r.D === 213.9 ? '214' : r.D) + 'M', sub: r.ep + ' ep', hideNarrow: (r.D === 2 || r.D === 8 || r.D === 32 || r.D === 128) }; }), label: 'training tokens D, with epochs in the 29,280-step budget', name: 'Data budget' },
    y: { domain: [-0.7, 0.25], ticks: [-0.6, -0.4, -0.2, 0, 0.2], digits: 3, tickDigits: 1, signed: true },
    bands: [{ y0: 0, y1: 0.25, fill: 'rgba(238,154,18,.08)' }],
    refs: [{ y: 0, label: 'oracle early stopping', labelAt: 60, below: true }],
    notes: [{ x: 5.7, y: -0.36, text: 'at 4M and 8M the best checkpoint\nalong the way still wins by 0.09–0.10', anchor: 'start', dx: 26, hideNarrow: true }],
    series: [{ name: 'Cosine endpoint', color: ORANGE, ink: K.orange, stems: true, line: false, marker: 'triangle', r: 5.5,
      points: cosD.map(function (r) { return { x: r.D, y: r.gap, note: r.note, label: r.gap > -0.7 ? signed(r.gap) : null, anchor: 'middle', dy: r.gap > 0 ? -12 : 21, hideNarrow: r.D === 32 || r.D === 128 }; }) }]
  });

  /* ---- 4.3: anneal gain against weight decay (Table 4) ---- */
  var lam = ['0', '0.2', '0.4', '0.8', '1.6', '3.2', '6.4', '12.8'];
  function gain(vals) {
    var out = [], first = true;
    vals.forEach(function (v, i) {
      if (v === null) return;
      var p = { x: lam[i], y: v };
      if (i === 0) { p.hollow = true; p.note = 'the unregularized baseline'; }
      else if (first) { p.gapBefore = true; first = false; }
      out.push(p);
    });
    return out;
  }
  Charts.xy('c-anneal', {
    title: 'The more weight decay, the more a short anneal releases',
    subtitle: 'Change in validation loss from a 10% anneal of the same weights (nats; lower means a larger gain).',
    height: 330, aspect: 0.5, rightPad: 84, table: false,
    x: { type: 'point', values: lam, label: 'weight decay λ', name: 'λ', tip: function (v) { return 'λ = ' + v; } },
    y: { domain: [-0.8, 0], ticks: [-0.8, -0.6, -0.4, -0.2, 0], digits: 2, tickDigits: 1 },
    series: [
      { name: 'D = 16M', color: BLUE, ink: K.blue, points: gain([-0.12, -0.09, -0.21, -0.33, -0.47, -0.63, -0.75, null]) },
      { name: 'D = 8M', color: ORANGE, ink: K.orange, marker: 'triangle', points: gain([-0.12, null, null, -0.03, -0.20, -0.42, -0.64, -0.74]) }
    ]
  });

  /* ---- 4.4: both models under cosine (Table 5) ---- */
  Charts.xy('c-scale', {
    title: 'A model 2.2× larger: the same shape, larger gaps',
    subtitle: 'Oracle loss minus the cosine endpoint at λ*, in nats, against tokens per parameter. Above zero, regularization wins.',
    height: 360, aspect: 0.52, rightPad: 118, tipAll: false,
    x: { type: 'log', domain: [0.1, 21], ticks: [{ v: 0.125, label: '0.125' }, { v: 0.25, label: '0.25' }, { v: 0.5, label: '0.5' }, { v: 1, label: '1' }, { v: 2, label: '2' }, { v: 4, label: '4' }, { v: 8, label: '8' }, { v: 16, label: '16' }], label: 'tokens per parameter D/N', name: 'D/N', tip: function (v) { return 'D/N = ' + v; } },
    y: { domain: [-0.7, 0.3], ticks: [-0.6, -0.4, -0.2, 0, 0.2], digits: 3, tickDigits: 1, signed: true },
    bands: [{ y0: 0, y1: 0.3, fill: 'rgba(29,95,214,.06)' }],
    refs: [{ y: 0, label: 'oracle early stopping', labelAt: 1.9, below: true, hideNarrow: true }],
    series: [
      { name: 'P0 · 13.8M parameters', color: ORANGE, ink: K.orange, marker: 'triangle', endLabel: 'P0 · 13.8M',
        points: [{ x: 0.29, y: -0.578, note: '4M tokens, 240 epochs' }, { x: 0.58, y: -0.137, note: '8M tokens, 120 epochs' }, { x: 1.16, y: 0.175, note: '16M tokens, 60 epochs' }, { x: 2.32, y: 0.137, note: '32M tokens, 30 epochs' }, { x: 4.64, y: 0.048, note: '64M tokens, 15 epochs' }, { x: 9.28, y: 0.038, note: '128M tokens, 7.5 epochs' }, { x: 15.5, y: 0.023, note: 'full pool, 4.5 epochs' }] },
      { name: 'S1 · 30.1M parameters', color: BLUE, ink: K.blue, endLabel: 'S1 · 30.1M',
        points: [{ x: 0.13, y: -0.632, note: '4M tokens, 240 epochs' }, { x: 0.27, y: 0.092, note: '8M tokens, 120 epochs' }, { x: 0.53, y: 0.249, note: '16M tokens, 60 epochs' }, { x: 1.06, y: 0.238, note: '32M tokens, 30 epochs' }, { x: 2.12, y: 0.148, note: '64M tokens, 15 epochs' }, { x: 4.25, y: 0.040, note: '128M tokens, 7.5 epochs' }, { x: 7.10, y: -0.029, note: 'full pool, 4.5 epochs' }] }
    ]
  });

  /* ---- Figure 9: branch-point toggle ---- */
  var seg = document.getElementById('seg-branch');
  if (seg) {
    var X = function (step) { return 60 + step / 34.8 * 656; };   // steps in thousands
    var set = function (k) {
      var xb = X(k), xe = X(k * 1.1);
      document.getElementById('s-lr').setAttribute('d', 'M' + xb.toFixed(1) + ' 52 ' + xe.toFixed(1) + ' 104');
      document.getElementById('s-loss').setAttribute('d', 'M' + xb.toFixed(1) + ' 205C' + (xb + (xe - xb) * 0.35).toFixed(1) + ' 206 ' + (xb + (xe - xb) * 0.55).toFixed(1) + ' 262 ' + xe.toFixed(1) + ' 262');
      document.getElementById('s-mark').setAttribute('d', 'M' + xe.toFixed(1) + ' 254 ' + (xe + 8).toFixed(1) + ' 262 ' + xe.toFixed(1) + ' 270 ' + (xe - 8).toFixed(1) + ' 262Z');
      document.getElementById('s-drop').setAttribute('d', 'M' + xb.toFixed(1) + ' 52V205');
      var val = document.getElementById('s-val');
      val.textContent = k === 18 ? '4.985' : '4.980';
      val.setAttribute('x', (xe - 6).toFixed(1));
      val.setAttribute('text-anchor', 'middle');
      var st = document.getElementById('s-step');
      st.textContent = 'branch at step ' + k + 'k';
      st.setAttribute('x', xb.toFixed(1));
      return xe;
    };
    // On a phone the drawing is cropped to its plot area and scrolls sideways; pan just far enough to show the chosen branch.
    var scroller = seg.parentNode.parentNode.querySelector('.schema-x');
    var drawing = scroller ? scroller.querySelector('svg') : null;
    var phone = window.matchMedia ? window.matchMedia('(max-width: 640px)') : null;
    var box = [0, 780];
    var crop = function () {
      box = (phone && phone.matches) ? [54, 668] : [0, 780];
      if (drawing) drawing.setAttribute('viewBox', box[0] + ' 0 ' + box[1] + ' 330');
    };
    var reveal = function (xe) {
      if (!scroller || scroller.scrollWidth <= scroller.clientWidth + 4) return;
      var left = (xe + 30 - box[0]) / box[1] * scroller.scrollWidth - scroller.clientWidth;
      scroller.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
    };
    crop();
    if (phone) {
      var onPhone = function () { crop(); };
      if (phone.addEventListener) phone.addEventListener('change', onPhone); else if (phone.addListener) phone.addListener(onPhone);
    }
    seg.addEventListener('seg', function (e) { reveal(set(+e.detail)); });
    set(18);
  }
})();
