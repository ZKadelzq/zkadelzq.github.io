/* Charts and the animated schematic for
   "When the Task Outgrows Any Context Window: From Context Management to Session Management".
   Every number below is quoted in the text of the post. */
(function () {
  'use strict';
  var C = window.Charts ? Charts.palette : {}, K = window.Charts ? Charts.inks : {};
  var BLUE = C.blue, ORANGE = C.orange, TEAL = C.teal, MUTE = '#8b95a7';
  var still = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || /[?&]static\b/.test(location.search);

  /* ---- Figure 2: scores by benchmark and method ---- */
  if (window.Charts && document.getElementById('c-scores')) {
    var wall = 'run ends when the context reaches the budget';
    Charts.xy('c-scores', {
      title: 'Relay matches or beats in-place context editing on all five benchmarks',
      subtitle: 'Score by benchmark and method with Qwen3.8-27B; higher is better. TBLite and ProgramBench are scored from 0 to 1 and shown here × 100.',
      alt: 'Lollipop chart of scores for Base, Summary, CLM and Relay on TBLite, LongBench v2, EdgeBench, BrowseComp-Plus and the ProgramBench pilot. Relay is at or above CLM on every benchmark.',
      height: 400, aspect: 0.52, endLabels: false, crosshair: false,
      x: { type: 'point', values: ['tb', 'lb', 'eb', 'bc', 'pb'], pad: 0.6, name: 'Benchmark',
        ticks: [
          { v: 'tb', label: 'TBLite', sub: 'coding', subNarrow: '' },
          { v: 'lb', label: 'LongBench v2', sub: 'long documents', narrow: 'Long\nBench v2' },
          { v: 'eb', label: 'EdgeBench', sub: 'open-ended, 12 h', narrow: 'Edge\nBench' },
          { v: 'bc', label: 'BrowseComp-Plus', sub: 'browsing', narrow: 'Browse\nComp+' },
          { v: 'pb', label: 'ProgramBench', sub: 'coding, pilot', narrow: 'Program\nBench' }
        ],
        tip: function (v) { return { tb: 'TBLite (30K budget, 40 tasks)', lb: 'LongBench v2 (32K, 100 questions)', eb: 'EdgeBench (64K, 12 h, mean of 2 runs)', bc: 'BrowseComp-Plus (32K, 50 questions)', pb: 'ProgramBench pilot (64K, 4 tasks)' }[v]; } },
      y: { domain: [0, 100], ticks: [0, 25, 50, 75, 100], digits: 1, tickDigits: 0, label: 'score (0–100)', name: 'Score' },
      series: [
        { name: 'Base', color: MUTE, ink: '#626d80', marker: 'circle', hollow: true, stems: true, line: false, r: 4.6, offset: -30, offsetNarrow: -15,
          points: [
            { x: 'tb', y: 79.0, note: 'Base ran with no context budget on TBLite' },
            { x: 'lb', y: 63.0, note: 'Base: ' + wall }, { x: 'eb', y: 30.6, note: 'Base: ' + wall }, { x: 'bc', y: 12.0, note: 'Base: ' + wall }
          ] },
        { name: 'Summary', color: TEAL, ink: K.teal, marker: 'square', stems: true, line: false, r: 4.6, offset: -10, offsetNarrow: -5,
          points: [{ x: 'tb', y: 86.3 }, { x: 'lb', y: 75.0 }, { x: 'eb', y: 53.6 }, { x: 'bc', y: 70.0 }, { x: 'pb', y: 4 }] },
        { name: 'CLM', color: ORANGE, ink: K.orange, marker: 'triangle', stems: true, line: false, r: 5, offset: 10, offsetNarrow: 5,
          points: [{ x: 'tb', y: 81.5 }, { x: 'lb', y: 73.0 }, { x: 'eb', y: 55.2 }, { x: 'bc', y: 66.0 }, { x: 'pb', y: 49 }] },
        { name: 'Relay', color: BLUE, ink: K.blue, marker: 'circle', stems: true, line: false, r: 5.4, stemWidth: 3, offset: 30, offsetNarrow: 15,
          points: [
            { x: 'tb', y: 85.5, label: '85.5', anchor: 'start', dx: 9, dy: 4, strong: true, hideNarrow: true },
            { x: 'lb', y: 77.0, label: '77.0', anchor: 'start', dx: 9, dy: 4, strong: true, hideNarrow: true },
            { x: 'eb', y: 58.5, label: '58.5', anchor: 'start', dx: 9, dy: 4, strong: true, hideNarrow: true },
            { x: 'bc', y: 67.0, label: '67.0', anchor: 'start', dx: 9, dy: 4, strong: true, hideNarrow: true },
            { x: 'pb', y: 63, label: '63', anchor: 'start', dx: 9, dy: 4, strong: true, hideNarrow: true }
          ] }
      ]
    });
  }

  /* ---- top figure: reveal the two lanes from left to right ---- */
  var root = document.getElementById('s-relay');
  if (root) {
    var items = Array.prototype.slice.call(root.querySelectorAll('[data-t]'));
    var last = items.reduce(function (m, el) { return Math.max(m, +el.getAttribute('data-t')); }, 0);
    var btn = document.getElementById('rl-replay');
    var timer = null;
    var show = function (t) {
      items.forEach(function (el) {
        if (+el.getAttribute('data-t') <= t) el.classList.add('on'); else el.classList.remove('on');
      });
    };
    // back to the first frame at once, without fading the finished figure out
    var reset = function () {
      root.classList.add('anim');
      root.classList.add('notrans');
      show(0);
      root.getBoundingClientRect();
      root.classList.remove('notrans');
    };
    var played = false;
    var play = function () {
      played = true;
      if (timer) window.clearTimeout(timer);
      reset();
      var t = 0;
      var tick = function () {
        t += 1;
        show(t);
        timer = t < last ? window.setTimeout(tick, 300) : null;
      };
      timer = window.setTimeout(tick, 450);
    };
    // on a phone the figure is wider than the screen and scrolls sideways: show it whole instead of revealing parts that are off screen
    var small = window.matchMedia && window.matchMedia('(max-width: 760px)').matches;
    if (still || small) {
      if (btn) btn.hidden = true;
    } else {
      // hide everything that is revealed later, then play once when the figure is on screen
      reset();
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (en) {
          if (!en[0].isIntersecting) return;
          io.disconnect();
          play();
        }, { threshold: 0.35 });
        io.observe(root);
      } else {
        play();
      }
      // never leave the figure half hidden if the observer does not fire
      window.setTimeout(function () { if (!played) play(); }, 6000);
      if (btn) btn.addEventListener('click', play);
    }
  }
})();
