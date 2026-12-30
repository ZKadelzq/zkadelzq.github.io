/* Zhiqi Liang · personal site
   Shared by every page: the e-mail link, enlarged figures, BibTeX boxes with a copy button, long lists of authors.
   No dependencies, no network requests. */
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
})();
