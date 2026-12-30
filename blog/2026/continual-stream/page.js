/* Charts for "Can One Model Keep Learning from a Stream of Pretraining and Post-Training Data?"
   Every number below is quoted in the text of the post. */
(function () {
  'use strict';
  var C = window.Charts ? Charts.palette : {}, K = window.Charts ? Charts.inks : {};
  var BLUE = C.blue, ORANGE = C.orange, TEAL = C.teal, INK = C.ink, MUTE = '#a3a1ad';
  var still = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || /[?&]static\b/.test(location.search);

  if (window.Charts) {
    var webTicks = function (a, b) {
      var out = [], v;
      for (v = a; v <= b + 1e-9; v += 0.2) out.push({ v: +v.toFixed(1), label: v.toFixed(1) });
      return out;
    };

    /* ---- hero: every release at k = 41 ---- */
    Charts.xy('c-hero', {
      title: 'After 41 cycles: where each release lands',
      subtitle: 'Web loss against instruction loss at cycle 41, in nats. Lower left is better. Hollow markers are releases after weight interpolation.',
      alt: 'Scatter plot of web loss against instruction loss at cycle 41. The retrained oracle has the lowest instruction loss at a high web loss. Interpolated and jointly trained continual releases sit to the lower left of the raw continual release.',
      height: 450, aspect: 0.54, scatterTable: 'Release', crosshair: false, endLabels: false, rightPadNarrow: 14,
      x: { type: 'linear', domain: [3.98, 5.74], ticks: webTicks(4.0, 5.6), grid: true, digits: 3, label: 'web loss (mean held-out NLL over the 41 crawls)', name: 'Web loss' },
      y: { domain: [1.735, 1.968], ticks: [1.75, 1.80, 1.85, 1.90, 1.95], digits: 3, tickDigits: 2, label: 'instruction loss', name: 'Instruction loss' },
      refs: [{ x: 4.052, label: 'pretraining only: 4.052', color: MUTE, dash: '4 4', hideNarrow: true }],
      links: [{ from: [4.31, 1.773], to: [4.17, 1.751], color: MUTE, startGap: 0, gap: 0, width: 1.4, label: 'better on both', labelAt: 'start', labelDx: 8, labelDy: 2, hideNarrow: true }],
      series: [
        { name: 'Retrain at every release', color: INK, ink: INK, marker: 'star', line: false, r: 6,
          links: [{ from: [5.437, 1.753], to: [4.953, 1.872], dash: '3 4', width: 1.3, opacity: 0.6, gap: 11 }, { from: [5.534, 1.772], to: [5.048, 1.886], dash: '3 4', width: 1.3, opacity: 0.6, gap: 10 }],
          points: [
            { x: 5.437, y: 1.753, name: 'Retrained oracle', label: 'Retrained oracle', anchor: 'end', dx: -14, dy: 5, strong: true, note: 'from scratch on all 41 crawls, then SFT on all 41 slices' },
            { x: 5.534, y: 1.772, name: 'Full-history redo', marker: 'diamond', r: 5, label: 'Full-history redo', anchor: 'start', dx: 12, dy: 5, hideNarrow: true, note: 'pretraining-only trunk, then SFT on all 41 slices' },
            { x: 4.953, y: 1.872, name: 'Oracle, interpolated (α = 0.75)', hollow: true, label: 'oracle, interpolated', anchor: 'end', dx: -13, dy: 5, hideNarrow: true },
            { x: 5.048, y: 1.886, name: 'Redo, interpolated (α = 0.75)', marker: 'diamond', r: 5, hollow: true, label: 'redo, interpolated', anchor: 'start', dx: 8, dy: -11, hideNarrow: true }
          ] },
        { name: 'Naive continual', color: ORANGE, ink: K.orange, marker: 'circle', line: false, r: 5.8,
          links: [{ from: [5.040, 1.948], to: [4.500, 1.847], width: 1.7 }, { from: [4.500, 1.847], to: [4.590, 1.801], width: 1.7, startGap: 9, gap: 10 }],
          points: [
            { x: 5.040, y: 1.948, name: 'Naive continual, raw release', label: 'Naive continual, raw release', labelNarrow: 'raw release', anchor: 'start', dx: 12, dy: 5, strong: true },
            { x: 4.500, y: 1.847, name: 'Naive + interpolation (α = 0.5)', hollow: true, label: '+ interpolation', anchor: 'end', dx: -11, dy: 14, hideNarrow: true },
            { x: 4.590, y: 1.801, name: 'Naive + LAWA + interpolation', hollow: true, label: '+ LAWA + interpolation', labelNarrow: 'merged', anchor: 'start', dx: 12, dy: 5, strong: true }
          ] },
        { name: 'Replay', color: TEAL, ink: K.teal, marker: 'square', line: false, r: 5.1,
          links: [{ from: [4.414, 1.927], to: [4.255, 1.823], width: 1.7 }],
          points: [
            { x: 4.414, y: 1.927, name: 'Two-way replay (NX), raw release', label: 'Two-way replay, raw', anchor: 'start', dx: 12, dy: 5, hideNarrow: true, note: 'NRX, with more old web data, lands at (4.415, 1.929)' },
            { x: 4.255, y: 1.823, name: 'Two-way replay (NX), merged', hollow: true, label: 'Two-way replay, merged', anchor: 'start', dx: 12, dy: 5, hideNarrow: true },
            { x: 4.553, y: 1.780, name: 'Instruction replay (NB), merged', hollow: true, label: 'Instruction replay, merged', anchor: 'start', dx: 12, dy: 5, hideNarrow: true }
          ] },
        { name: 'Joint training', color: BLUE, ink: K.blue, marker: 'triangle', line: false, r: 5.8,
          points: [
            { x: 4.104, y: 1.858, name: 'Joint training (NJ)', label: 'Joint training', anchor: 'start', dx: 9, dy: -12, strong: true, hideNarrow: true },
            { x: 4.147, y: 1.841, name: 'Joint training, 3× peak learning rate (NJ3)', label: '3× peak LR', anchor: 'middle', dx: 0, dy: 23, hideNarrow: true }
          ] }
      ]
    });

    /* ---- 3.1: old crawls against a future crawl, at k = 41 ---- */
    Charts.xy('c-fixed', {
      title: 'Continuing to pretrain helps future web text and leaves old crawls where they were',
      subtitle: 'Change in loss at cycle 41 relative to the frozen first model, on fixed evaluation sets (nats). Below zero means improved.',
      height: 300, aspect: 0.44, endLabels: false, crosshair: false,
      x: { type: 'point', values: ['old', 'future'], pad: 0.55, ticks: [{ v: 'old', label: 'First 17 crawls', sub: 'already seen' }, { v: 'future', label: 'A 2025-26 crawl', sub: 'never seen' }], name: 'Evaluation set' },
      y: { domain: [-0.1, 0.035], ticks: [-0.10, -0.05, 0], digits: 3, tickDigits: 2, signed: true },
      refs: [{ y: 0, label: 'frozen first model', labelX: 'left', hideNarrow: true }],
      series: [
        { name: 'Pretraining only (C)', color: BLUE, ink: K.blue, stems: true, line: false, marker: 'circle', r: 5.4, offset: -26,
          points: [{ x: 'old', y: 0.018, label: '+0.018', anchor: 'end', dx: -11, note: '4.042 → 4.060' }, { x: 'future', y: -0.055, label: '−0.055', anchor: 'end', dx: -11, note: '3.943 → 3.888' }] },
        { name: 'Retrained oracle', color: INK, ink: INK, stems: true, line: false, marker: 'star', r: 6, offset: 26,
          points: [{ x: 'old', y: -0.070, label: '−0.070', anchor: 'start', dx: 12 }, { x: 'future', y: -0.084, label: '−0.084', anchor: 'start', dx: 12, note: '3.943 → 3.859' }] }
      ]
    });

    /* ---- 3.2: the interpolation path of the naive release ---- */
    Charts.xy('c-merge', {
      title: 'Halfway back toward the pretraining weights is better on both losses',
      subtitle: 'The naive model at cycle 41 at three interpolation weights α, with the retrain-style references (nats). Lower left is better.',
      alt: 'Scatter plot of the interpolation path of the naive continual model at cycle 41, from alpha 0 to alpha 1, together with the retrained oracle and the full-history redo and their interpolated versions.',
      height: 420, aspect: 0.56, scatterTable: 'Point', crosshair: false, endLabels: false, rightPadNarrow: 14,
      x: { type: 'linear', domain: [4.14, 5.76], ticks: webTicks(4.2, 5.6), grid: true, digits: 3, label: 'web loss', name: 'Web loss' },
      y: { domain: [1.73, 2.03], ticks: [1.75, 1.80, 1.85, 1.90, 1.95, 2.00], digits: 3, tickDigits: 2, label: 'instruction loss', name: 'Instruction loss' },
      series: [
        { name: 'Naive continual, along α', color: ORANGE, ink: K.orange, marker: 'circle', dash: '5 5', width: 1.8, r: 5.8,
          points: [
            { x: 4.285, y: 2.004, name: 'α = 0 · before the instruction step', label: 'α = 0 · before the instruction step', labelNarrow: 'α = 0', anchor: 'start', dx: 12, dy: 5 },
            { x: 4.500, y: 1.847, name: 'α = 0.5', label: 'α = 0.5', anchor: 'end', dx: -12, dy: 9, strong: true },
            { x: 5.040, y: 1.948, name: 'α = 1 · raw release', label: 'α = 1 · raw release', labelNarrow: 'α = 1', anchor: 'start', dx: 12, dy: 5 }
          ] },
        { name: 'LAWA + interpolation', color: ORANGE, ink: K.orange, marker: 'circle', hollow: true, line: false, r: 5.8,
          points: [{ x: 4.590, y: 1.801, name: 'LAWA (last 4) + interpolation', label: 'LAWA + interpolation', labelNarrow: 'LAWA', anchor: 'start', dx: 12, dy: 5, strong: true }] },
        { name: 'Retrain at every release', color: INK, ink: INK, marker: 'star', line: false, r: 6,
          links: [{ from: [5.437, 1.753], to: [4.953, 1.872], dash: '3 4', width: 1.3, opacity: 0.6, gap: 11 }, { from: [5.534, 1.772], to: [5.048, 1.886], dash: '3 4', width: 1.3, opacity: 0.6, gap: 10 }],
          points: [
            { x: 5.437, y: 1.753, name: 'Retrained oracle', label: 'Retrained oracle', anchor: 'end', dx: -14, dy: 5 },
            { x: 5.534, y: 1.772, name: 'Full-history redo', marker: 'diamond', r: 5, label: 'Full-history redo', anchor: 'start', dx: 12, dy: 5, hideNarrow: true },
            { x: 4.953, y: 1.872, name: 'Oracle, interpolated (α = 0.75)', hollow: true, label: 'oracle, α = 0.75', anchor: 'end', dx: -13, dy: 5, hideNarrow: true },
            { x: 5.048, y: 1.886, name: 'Redo, interpolated (α = 0.75)', marker: 'diamond', r: 5, hollow: true, label: 'redo, α = 0.75', anchor: 'start', dx: 8, dy: -11, hideNarrow: true }
          ] }
      ]
    });

    /* ---- 3.3: plasticity relative to the pretraining-only model ---- */
    var arms = ['N', 'NX', 'NJ', 'OB', 'OA'];
    var sgn = function (v) { return Charts.fmt(v, 3, true); };
    var probe = function (vals, base, anchor, dx) {
      var out = [];
      vals.forEach(function (v, i) {
        if (v === null) return;
        var d = +(v - base).toFixed(3);
        // on a phone the five groups sit close together, so only the large differences keep their numbers
        out.push({ x: arms[i], y: d, label: sgn(d), anchor: anchor, dx: dx, dy: Math.abs(d) < 0.02 ? -7 : 4, hideNarrow: Math.abs(d) < 0.1, note: 'probe mean ' + v.toFixed(3) + ' · pretraining only ' + base.toFixed(3) });
      });
      return out;
    };
    Charts.xy('c-plast', {
      title: 'Instruction history hurts adapting to books and helps adapting to code',
      subtitle: 'Mean loss over the 400-step probe at cycle 41, minus the same mean for the pretraining-only model (nats). Below zero: adapts better.',
      height: 360, aspect: 0.5, endLabels: false, crosshair: false,
      x: { type: 'point', values: arms, pad: 0.6, name: 'Model',
        ticks: [{ v: 'N', label: 'Naive', sub: 'continual' }, { v: 'NX', label: 'Two-way', sub: 'replay' }, { v: 'NJ', label: 'Joint', sub: 'training' }, { v: 'OB', label: 'Oracle', sub: 'before instruction stage', subNarrow: 'before' }, { v: 'OA', label: 'Oracle', sub: 'after instruction stage', subNarrow: 'after' }] },
      y: { domain: [-0.33, 0.43], ticks: [-0.2, 0, 0.2, 0.4], digits: 3, tickDigits: 1, signed: true },
      refs: [{ y: 0 }],
      series: [
        { name: 'PG-19 books', color: ORANGE, ink: K.orange, marker: 'triangle', stems: true, line: false, r: 5.2, offset: -10,
          points: probe([3.796, 3.750, 3.700, 3.654, 4.065], 3.692, 'end', -11) },
        { name: 'Pile GitHub code', color: BLUE, ink: K.blue, marker: 'circle', stems: true, line: false, r: 5.2, offset: 10,
          points: probe([2.111, null, 2.117, 2.338, 2.121], 2.373, 'start', 11) }
      ]
    });

    /* ---- 3.5: update frequency ---- */
    Charts.xy('c-freq', {
      title: 'Updating the instruction side every one or two dumps keeps web loss lowest',
      subtitle: 'Lowest web loss among release points with instruction loss at most 1.95, at cycle 16 (nats).',
      height: 310, aspect: 0.44, endLabels: false, legend: false,
      x: { type: 'point', values: ['1', '2', '4', '8', '16'], label: 'dumps between instruction updates, P', name: 'P', tip: function (v) { return v === '1' ? 'every dump' : 'every ' + v + ' dumps'; } },
      y: { domain: [4.2, 5.5], ticks: [4.2, 4.6, 5.0, 5.4], digits: 3, tickDigits: 1, label: 'lowest web loss' },
      series: [{ name: 'Lowest web loss with instruction loss ≤ 1.95', color: BLUE, ink: K.blue, r: 5,
        points: [{ x: '1', y: 4.390, label: '4.390', anchor: 'middle', dy: -12 }, { x: '2', y: 4.377, label: '4.377', anchor: 'middle', dy: -12 }, { x: '4', y: 4.618, label: '4.618', anchor: 'middle', dy: -12 }, { x: '8', y: 4.711, label: '4.711', anchor: 'end', dx: -4, dy: -12 }, { x: '16', y: 5.324, label: '5.324', anchor: 'end', dx: -10, dy: -6, strong: true }] }]
    });
  }

  /* ---- Figure 1: step through the stream ---- */
  var seg = document.getElementById('seg-stream'), root = document.getElementById('s-stream');
  if (seg && root) {
    var EDGE = [272, 340, 408, 512];
    var SAY = [
      'Cycle 1. All three arms have seen the same data: one large crawl and, for two of them, one instruction slice.',
      'Cycle 2. The continual arms train on the new crawl and the new slice only. The oracle starts over on both crawls and both slices.',
      'Cycle 3. The continual arms again pay only for what is new. The oracle retrains on three crawls and three slices.',
      'Cycle 41. The continual arms have added one piece at a time. An oracle released at this cycle retrains on all 41 crawls and then on all 41 slices.'
    ];
    var each = function (sel, fn) { Array.prototype.forEach.call(root.querySelectorAll(sel), fn); };
    var buttons = seg.querySelectorAll('button');
    var set = function (s) {
      each('.st-blk', function (el) {
        var i = +el.getAttribute('data-i');
        el.style.opacity = s === 3 ? '' : (i < s ? '0.5' : (i === s ? '1' : '0.13'));
      });
      each('.st-or', function (g) { g.style.display = (+g.getAttribute('data-s') === s) ? '' : 'none'; });
      var nd = document.getElementById('st-nd');
      if (nd) nd.setAttribute('transform', 'translate(' + (EDGE[s] + 14) + ' 147)');
      var say = document.getElementById('st-say');
      if (say) say.textContent = SAY[s];
      Array.prototype.forEach.call(buttons, function (b) { b.setAttribute('aria-pressed', +b.getAttribute('data-v') === s ? 'true' : 'false'); });
      // on a phone the drawing scrolls sideways: keep the current cycle in view
      var sc = root.querySelector('.schema-x');
      if (sc && sc.scrollWidth > sc.clientWidth + 4) {
        sc.scrollTo({ left: Math.max(0, (EDGE[s] + 40) / 780 * sc.scrollWidth - sc.clientWidth), behavior: still ? 'auto' : 'smooth' });
      }
    };
    var timer = null;
    var stop = function () { if (timer) { window.clearTimeout(timer); timer = null; } };
    seg.addEventListener('seg', function (e) { stop(); set(+e.detail); });
    // play through the four cycles once, the first time the figure is seen
    if ('IntersectionObserver' in window && !still) {
      var io = new IntersectionObserver(function (en) {
        if (!en[0].isIntersecting) return;
        io.disconnect();
        var s = 0;
        var tick = function () {
          set(s);
          if (s < 3) { s += 1; timer = window.setTimeout(tick, 1500); } else { timer = null; }
        };
        timer = window.setTimeout(tick, 350);
      }, { threshold: 0.6 });
      io.observe(root);
    }
  }
})();
