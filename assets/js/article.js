/* Zhiqi Liang · research blogs and study notes
   Table-of-contents highlighting, math rendering, and small helpers for long-form pages. */
(function () {
  'use strict';
  var doc = document;
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); };

  var still = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || /[?&]static\b/.test(location.search);

  /* ------------------------------------------------------------------ math */
  var MATH = {
    delimiters: [
      { left: '$$', right: '$$', display: true },
      { left: '\\(', right: '\\)', display: false }
    ],
    ignoredClasses: ['bibbox', 'no-math', 'chart', 'math-later'],
    throwOnError: false
  };
  /* Formulas inside a closed fold are typeset once the page is up: a fold at a time while the browser
     is idle, or at once if the fold is opened first. A long page of notes then loads like a short one. */
  var later = [];
  function typeset(el) {
    if (!window.renderMathInElement) return;
    el.classList.remove('math-later');
    $$('.math-later', el).forEach(function (n) { n.classList.remove('math-later'); });
    window.renderMathInElement(el, MATH);
    scanScroll(el);                                    // typeset math is narrower than its source
  }
  function drainLater(deadline) {
    var did = 0, el;
    while (later.length && (!did || (deadline && deadline.timeRemaining && deadline.timeRemaining() > 10))) {
      el = later.shift();
      if (el.classList.contains('math-later')) { typeset(el); did++; }
    }
    if (later.length) scheduleLater();
  }
  function scheduleLater() {
    if (window.requestIdleCallback) window.requestIdleCallback(drainLater, { timeout: 700 });
    else window.setTimeout(drainLater, 40);
  }
  function typesetAll() {
    var rest = later;
    later = [];
    rest.forEach(function (el) { if (el.classList.contains('math-later')) typeset(el); });
  }

  /* A formula, table or drawing wider than its column scrolls sideways. Mark it, so the stylesheet can fade the edge that hides the rest. */
  function markScroll(el) {
    if (!el.clientWidth) return;                       // inside a closed fold: measured when the fold opens
    var over = el.scrollWidth - el.clientWidth;
    el.classList.toggle('is-scroll', over > 4);
    el.classList.toggle('at-end', over > 4 && el.scrollLeft >= over - 3);
  }
  function scanScroll(root) {
    $$('.eq, .table-scroll, .schema-x', root).forEach(function (el) {
      if (!el._watched) {
        el._watched = true;
        el.addEventListener('scroll', function () { markScroll(el); }, { passive: true });
      }
      markScroll(el);
    });
  }
  function mathReady() {
    if (!still) {
      $$('details:not([open]) > .inner').forEach(function (n) {
        if (n.parentElement.closest('.math-later')) return;       // a fold inside a deferred fold goes with it
        n.classList.add('math-later');
        later.push(n);
      });
    }
    if (window.renderMathInElement) window.renderMathInElement(doc.body, MATH);
    scanScroll(doc);
    $$('details').forEach(function (d) {
      var sum = d.querySelector('summary');
      var now = function () { $$('.math-later', d).forEach(function (n) { typeset(n); }); };
      if (sum) sum.addEventListener('click', function () { if (!d.open) now(); });   // before the fold opens, so raw TeX never shows
      d.addEventListener('toggle', function () { if (d.open) { now(); scanScroll(d); } });
    });
    var pending = 0;
    window.addEventListener('resize', function () {
      window.clearTimeout(pending);
      pending = window.setTimeout(function () { scanScroll(doc); }, 150);
    });
    window.addEventListener('load', function () { scanScroll(doc); });   // widths settle once the math fonts are in
    if (later.length) window.setTimeout(scheduleLater, 700);             // after the first paint and the page's own start-up work
    window.addEventListener('beforeprint', typesetAll);
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', mathReady);
  else mathReady();

  /* ------------------------------------------------------ table of contents */
  var links = $$('.toc ol a[href^="#"]');          // the entries only; "Back to top" below them is not a section
  var targets = links
    .map(function (a) { return doc.getElementById(decodeURIComponent(a.getAttribute('href').slice(1))); });
  function spy() {
    var line = window.scrollY + 120, current = -1, i;
    for (i = 0; i < targets.length; i++) {
      if (!targets[i]) continue;
      var top = targets[i].getBoundingClientRect().top + window.scrollY;
      if (top <= line) current = i;
    }
    links.forEach(function (a, k) { a.classList.toggle('on', k === current); });
    // keep the active entry visible inside a scrolling TOC
    if (current >= 0) {
      var toc = links[current].closest('.toc');
      if (toc && toc.scrollHeight > toc.clientHeight) {
        var r = links[current].getBoundingClientRect(), tr = toc.getBoundingClientRect();
        if (r.top < tr.top + 30 || r.bottom > tr.bottom - 30) toc.scrollTop += r.top - tr.top - toc.clientHeight / 2;
      }
    }
  }
  if (links.length) {
    var ticking = false;
    window.addEventListener('scroll', function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () { ticking = false; spy(); });
    }, { passive: true });
    window.addEventListener('resize', spy);
    window.addEventListener('load', spy);
    spy();
  }

  /* ------------------------- open a folded section when a link points into it */
  function openForHash() {
    if (!location.hash) return;
    var t;
    try { t = doc.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) { t = null; }
    if (!t) return;
    var d = t.closest ? t.closest('details') : null;
    var ml = t.closest ? t.closest('.math-later') : null;
    if (ml) typeset(ml);
    var opened = false;
    while (d) { if (!d.open) { d.open = true; opened = true; } d = d.parentElement ? d.parentElement.closest('details') : null; }
    if (opened) t.scrollIntoView();
  }
  window.addEventListener('hashchange', openForHash);
  openForHash();

  /* --------------------------------- segmented controls: <div class="seg"> */
  $$('.seg').forEach(function (seg) {
    var buttons = $$('button', seg);
    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        buttons.forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
        seg.dispatchEvent(new CustomEvent('seg', { detail: b.getAttribute('data-v') }));
      });
    });
  });

  /* ------------------------------------ bars grow in when they scroll into view */
  if ('IntersectionObserver' in window && !still) {
    $$('.hbars').forEach(function (el) {
      el.classList.add('anim');
      var io = new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) { io.disconnect(); el.classList.add('in'); }
      }, { threshold: 0.3 });
      io.observe(el);
    });
  }

  /* ------------------------------------------------------------------ print
     On paper nothing can be opened or scrolled sideways: every fold is printed open, and a display
     formula wider than the printed column is set smaller, so that it is neither cut off nor makes
     the browser shrink the whole page. Both are undone after printing. */
  var PAGE = 688;                                      // just under the text width of an A4 page at a browser's default margins (698 CSS px); Letter is wider
  var shut = [], shrunk = [];
  function naturalWidth(el) {                          // width of a formula set on one line, however wide its box is
    var r = doc.createRange();
    r.selectNodeContents(el);
    return r.getBoundingClientRect().width;
  }
  window.addEventListener('beforeprint', function () {
    typesetAll();
    shut = $$('details:not([open])');
    shut.forEach(function (d) { d.open = true; });
    var col = doc.querySelector('.prose');
    if (!col || !col.clientWidth) return;
    $$('.katex-display', col).forEach(function (el) {
      var body = el.querySelector('.katex-html'), box = el.closest('.eq') || el.parentElement;
      if (!body || !box.clientWidth) return;
      var room = PAGE - (col.clientWidth - box.clientWidth);     // the box keeps its indents on paper
      var need = naturalWidth(body);
      if (need > room && room > 120) {
        shrunk.push([el, el.style.fontSize]);
        el.style.fontSize = Math.max(55, Math.floor(room / need * 100)) + '%';
      }
    });
  });
  window.addEventListener('afterprint', function () {
    shrunk.forEach(function (p) { p[0].style.fontSize = p[1]; });
    shut.forEach(function (d) { d.open = false; });
    shrunk = []; shut = [];
  });
})();
