/* Zhiqi Liang · personal site
   Shared by every page: the e-mail link, enlarged figures, BibTeX boxes with a copy button, long lists of authors.
   No dependencies. The only network request is the visit count at the end. */
(function () {
  'use strict';
  var doc = document;
  var $ = function (sel, ctx) { return (ctx || doc).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); };

  /* ---------------------------------------------------------------- e-mail
     The address is put together here, so that it does not stand in the page for programs that collect addresses. */
  $$('[data-u][data-d]').forEach(function (a) {
    var addr = a.getAttribute('data-u') + '@' + a.getAttribute('data-d');
    a.setAttribute('href', 'mailto:' + addr);
    if (a.hasAttribute('data-show')) a.textContent = addr;
  });

  /* ---------------------------------------------------------- light or dark
     The page follows the system until the reader chooses otherwise; choosing what the system has goes back to following it.
     A line in the <head> of every page does the same before anything is drawn. */
  var theme = $('.theme'), root = doc.documentElement, system = window.matchMedia('(prefers-color-scheme: dark)');
  function chosen() { try { return localStorage.getItem('theme'); } catch (e) { return null; } }
  function dress() {
    var want = chosen(), dark = want ? want === 'dark' : system.matches, was = root.getAttribute('data-theme') === 'dark';
    if (dark) root.setAttribute('data-theme', 'dark'); else root.removeAttribute('data-theme');
    if (theme) {
      theme.title = dark ? 'Switch to light' : 'Switch to dark';
      theme.setAttribute('aria-label', theme.title);
    }
    if (dark !== was) window.dispatchEvent(new Event('themechange'));
  }
  dress();
  if (theme) theme.addEventListener('click', function () {
    var dark = root.getAttribute('data-theme') !== 'dark';
    try {
      if (dark === system.matches) localStorage.removeItem('theme');
      else localStorage.setItem('theme', dark ? 'dark' : 'light');
    } catch (e) {}
    dress();
  });
  if (system.addEventListener) system.addEventListener('change', dress);
  window.addEventListener('storage', dress);                           // chosen in another tab
  window.addEventListener('pageshow', function (e) { if (e.persisted) dress(); });     // or on the page one comes back from

  /* ------------------------------------------------------- enlarged figure
     Anything with data-full opens that picture, with data-cap or else the caption of its figure below it. */
  var lb = $('#lb');
  if (lb) {
    var lbImg = $('#lbImg'), lbCap = $('#lbCap'), lbClose = $('#lbClose'), before = null;
    var closeLb = function () {
      if (!lb.classList.contains('open')) return;
      lb.classList.remove('open');
      lb.hidden = true;
      lbImg.removeAttribute('src');
      doc.body.style.overflow = '';
      if (before && before.focus) before.focus({ preventScroll: true });
    };
    doc.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-full]') : null;
      if (!t || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      var img = $('img', t), figure = t.closest('figure'), caption = figure && $('figcaption', figure);
      before = doc.activeElement;
      lbImg.setAttribute('src', t.getAttribute('data-full'));
      lbImg.setAttribute('alt', img ? img.getAttribute('alt') : '');
      lbCap.textContent = t.hasAttribute('data-cap') ? t.getAttribute('data-cap') : caption ? caption.textContent : '';
      lb.hidden = false;
      lb.classList.add('open');
      doc.body.style.overflow = 'hidden';
      lbClose.focus();
    });
    lb.addEventListener('click', function (e) { if (e.target !== lbCap) closeLb(); });
    doc.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeLb();
      if (e.key === 'Tab' && lb.classList.contains('open')) { e.preventDefault(); lbClose.focus(); }
    });
  }

  /* ---------------------------------------------------------------- BibTeX */
  $$('[data-bib]').forEach(function (btn) {
    var box = doc.getElementById(btn.getAttribute('data-bib'));
    if (!box) return;
    btn.addEventListener('click', function () {
      box.hidden = !box.hidden;
      btn.setAttribute('aria-expanded', box.hidden ? 'false' : 'true');
    });
  });
  function copyText(text, done) {
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, function () { copyOld(text, done); });
    else copyOld(text, done);
  }
  function copyOld(text, done) {
    var ta = doc.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    doc.body.appendChild(ta);
    ta.select();
    try { doc.execCommand('copy'); done(); } catch (e) {}
    doc.body.removeChild(ta);
  }
  $$('.copy').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var pre = $('pre', btn.parentNode);
      if (!pre) return;
      copyText(pre.textContent, function () {
        btn.textContent = 'Copied';
        window.setTimeout(function () { btn.textContent = 'Copy'; }, 1400);
      });
    });
  });

  /* ------------------------------------------------- long lists of authors */
  $$('.authors .more').forEach(function (btn) {
    var rest = $('.rest', btn.parentNode), label = btn.textContent;
    if (!rest) return;
    btn.addEventListener('click', function () {
      rest.hidden = !rest.hidden;
      btn.textContent = rest.hidden ? label : 'show fewer';
      btn.setAttribute('aria-expanded', rest.hidden ? 'false' : 'true');
    });
  });

  /* ---------------------------------------------------------- visit count
     One small request per page view: the page and the link that led here. No cookies. Only on the published site.
     Opening any page once with ?me=1 leaves this browser out of the count, ?me=0 puts it back. */
  var COUNT_AT = 'https://visits.zkadelzq.workers.dev';
  function countVisit() {
    var from = doc.referrer.indexOf(location.origin + '/') === 0 ? '' : doc.referrer;
    fetch(COUNT_AT + '/v', {
      method: 'POST', mode: 'no-cors', credentials: 'omit', keepalive: true,
      body: JSON.stringify({ p: location.pathname, r: from })
    }).catch(function () {});
  }
  try {
    var me = /[?&]me=([01])(&|$)/.exec(location.search);
    if (me && me[1] === '1') localStorage.setItem('me', '1');
    if (me && me[1] === '0') localStorage.removeItem('me');
    if (COUNT_AT && location.hostname === 'zkadelzq.github.io' && !localStorage.getItem('me')) {
      if (doc.prerendering) doc.addEventListener('prerenderingchange', countVisit, { once: true });
      else countVisit();
    }
  } catch (e) {}
})();
