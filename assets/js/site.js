/* Zhiqi Liang · personal site
   Shared behaviour for every page: navigation, reveal on scroll, figure lightbox,
   copy buttons, and (on the homepage) topic filters, the side rail of the paper
   list, the research map, and the player for the drawn thumbnails.
   No dependencies, no network requests. */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var $ = function (sel, ctx) { return (ctx || doc).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); };
  var reduceMotion = (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) || /[?&]static\b/.test(location.search);

  /* ------------------------------------------------------------ navigation */
  var nav = $('#nav');
  var navToggle = $('#navToggle');
  var navLinks = $$('.nav-links a[data-sec]');
  var sections = navLinks
    .map(function (a) { return doc.getElementById(a.getAttribute('data-sec')); })
    .filter(Boolean);

  function onScroll() {
    if (nav && !nav.hasAttribute('data-solid')) nav.classList.toggle('solid', window.scrollY > 8);
    if (!sections.length) return;
    var line = window.scrollY + (nav ? nav.offsetHeight : 0) + 90;
    var current = sections[0].id;
    for (var i = 0; i < sections.length; i++) {
      if (sections[i].offsetTop <= line) current = sections[i].id;
    }
    // the very bottom of the page belongs to the last section
    if (window.innerHeight + window.scrollY >= doc.body.scrollHeight - 4) current = sections[sections.length - 1].id;
    navLinks.forEach(function (a) { a.classList.toggle('on', a.getAttribute('data-sec') === current); });
  }
  var ticking = false;
  window.addEventListener('scroll', function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () { ticking = false; onScroll(); });
  }, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  if (nav && navToggle) {
    var setMenu = function (open) {
      nav.classList.toggle('open', open);
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    };
    navToggle.addEventListener('click', function () { setMenu(!nav.classList.contains('open')); });
    $$('.nav-links a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    doc.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  }

  /* ----------------------------------------------------------------- email */
  $$('[data-u][data-d]').forEach(function (a) {
    var addr = a.getAttribute('data-u') + '@' + a.getAttribute('data-d');
    a.setAttribute('href', 'mailto:' + addr);
    if (a.hasAttribute('data-show')) a.textContent = addr;
  });

  /* ---------------------------------------------------------------- reveal */
  var revealEls = $$('.rv');
  if (revealEls.length) {
    if (reduceMotion || !('IntersectionObserver' in window)) {
      revealEls.forEach(function (el) { el.classList.add('in'); });
    } else {
      root.classList.add('rv-on');
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
        });
      }, { rootMargin: '0px 0px -6% 0px', threshold: 0.04 });
      revealEls.forEach(function (el) { io.observe(el); });
      // safety net: never leave content hidden
      window.setTimeout(function () {
        revealEls.forEach(function (el) {
          var r = el.getBoundingClientRect();
          if (r.top < window.innerHeight && r.bottom > 0) el.classList.add('in');
        });
      }, 1200);
    }
  }
  if (reduceMotion) {
    $$('svg').forEach(function (s) { if (s.pauseAnimations) { try { s.pauseAnimations(); } catch (e) {} } });
  }

  /* -------------------------------------------------------------- lightbox */
  var lb = $('#lb');
  if (lb) {
    var lbImg = $('#lbImg');
    var lbCap = $('#lbCap');
    var lbClose = $('#lbClose');
    var lastFocus = null;
    var openLb = function (src, cap, alt) {
      lastFocus = doc.activeElement;
      lbImg.setAttribute('src', src);
      lbImg.setAttribute('alt', alt || '');
      lbCap.textContent = cap || '';
      lb.hidden = false;
      lb.classList.add('open');
      doc.body.style.overflow = 'hidden';
      lbClose.focus();
    };
    var closeLb = function () {
      if (!lb.classList.contains('open')) return;
      lb.classList.remove('open');
      lb.hidden = true;
      lbImg.removeAttribute('src');
      doc.body.style.overflow = '';
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    };
    doc.addEventListener('click', function (e) {
      var t = e.target.closest ? e.target.closest('[data-full]') : null;
      if (!t) return;
      e.preventDefault();
      var img = $('img', t);
      openLb(t.getAttribute('data-full'), t.getAttribute('data-cap'), img ? img.getAttribute('alt') : '');
    });
    lb.addEventListener('click', function (e) { if (e.target !== lbImg && e.target !== lbCap) closeLb(); });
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
      var show = box.hidden;
      box.hidden = !show;
      btn.setAttribute('aria-expanded', show ? 'true' : 'false');
    });
  });
  function copyText(text, done) {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
    } else {
      fallbackCopy(text, done);
    }
  }
  function fallbackCopy(text, done) {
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
        var old = btn.textContent;
        btn.textContent = 'Copied';
        window.setTimeout(function () { btn.textContent = old; }, 1400);
      });
    });
  });

  /* ---------------------------------------------------- long author lists */
  $$('.authors .more').forEach(function (btn) {
    var rest = $('.rest', btn.parentNode);
    if (!rest) return;
    var label = btn.textContent;
    btn.addEventListener('click', function () {
      var show = rest.hidden;
      rest.hidden = !show;
      btn.textContent = show ? 'show fewer' : label;
      btn.setAttribute('aria-expanded', show ? 'true' : 'false');
      if (show) rest.insertAdjacentText('afterend', ' ');
    });
  });

  /* ---------------------------------------------- topic filters (homepage) */
  var works = $$('#works .work');
  var chips = $$('.filters .chip');
  var emptyMsg = $('#worksEmpty');
  var activeFilter = 'all';

  function tagsOf(el) { return (el.getAttribute('data-tags') || '').split(/\s+/).filter(Boolean); }

  function applyFilter(f) {
    activeFilter = f;
    var shown = 0;
    var first = null;
    works.forEach(function (w) {
      var ok = f === 'all' || tagsOf(w).indexOf(f) !== -1;
      w.hidden = !ok;
      w.classList.remove('first');
      if (ok) { shown++; if (!first) first = w; w.classList.add('in'); }
    });
    if (first) first.classList.add('first');
    chips.forEach(function (c) { c.setAttribute('aria-pressed', c.getAttribute('data-f') === f ? 'true' : 'false'); });
    if (emptyMsg) emptyMsg.hidden = shown !== 0;
    updateRail();
  }

  /* ------------------- side rail: which entry of the list is being read */
  var rail = null, railItems = [], railCount = null;
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function updateRail() {
    if (!rail) return;
    var vh = window.innerHeight;
    var box = $('#works').getBoundingClientRect();
    rail.classList.toggle('show', box.top < vh * 0.62 && box.bottom > vh * 0.42);
    var line = vh * 0.42, shown = 0, current = null, place = 0;
    railItems.forEach(function (it) {
      it.li.hidden = it.work.hidden;
      if (it.work.hidden) return;
      shown++;
      if (!current || it.work.getBoundingClientRect().top <= line) { current = it; place = shown; }
    });
    railItems.forEach(function (it) {
      it.a.classList.toggle('on', it === current);
      if (it === current) it.a.setAttribute('aria-current', 'true'); else it.a.removeAttribute('aria-current');
    });
    railCount.innerHTML = '<b>' + two(place) + '</b><span> / ' + two(shown) + '</span>';
  }
  if (works.length) {
    rail = doc.createElement('nav');
    rail.className = 'rail';
    rail.setAttribute('aria-label', 'Selected papers');
    railCount = doc.createElement('p');
    railCount.className = 'rail-n';
    railCount.setAttribute('aria-hidden', 'true');
    rail.appendChild(railCount);
    var ol = doc.createElement('ol');
    railItems = works.map(function (w) {
      var li = doc.createElement('li'), a = doc.createElement('a');
      a.href = '#' + w.id;
      a.textContent = w.getAttribute('data-short') || $('h3', w).textContent;
      li.appendChild(a);
      ol.appendChild(li);
      return { work: w, li: li, a: a };
    });
    rail.appendChild(ol);
    $('#works').parentNode.appendChild(rail);
    var railTick = false;
    var onRail = function () {
      if (railTick) return;
      railTick = true;
      window.requestAnimationFrame(function () { railTick = false; updateRail(); });
    };
    window.addEventListener('scroll', onRail, { passive: true });
    window.addEventListener('resize', onRail);
    window.addEventListener('load', onRail);
    updateRail();
  }

  if (works.length && chips.length) {
    chips.forEach(function (c) {
      var f = c.getAttribute('data-f');
      var n = f === 'all' ? works.length : works.filter(function (w) { return tagsOf(w).indexOf(f) !== -1; }).length;
      var badge = $('.n', c);
      if (!badge) { badge = doc.createElement('span'); badge.className = 'n'; c.appendChild(badge); }
      badge.textContent = n;
      c.addEventListener('click', function () { applyFilter(activeFilter === f ? 'all' : f); });
    });
    $$('.work .tag[data-t]').forEach(function (t) {
      t.setAttribute('title', 'Show everything tagged ' + t.textContent.trim());
      t.addEventListener('click', function () {
        applyFilter(t.getAttribute('data-t'));
        var head = $('#work');
        if (head) head.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      });
    });
    works[0].classList.add('first');
  }

  /* --------------------------------------------------- drawn thumbnails
     The markup of an svg[data-loop] is the finished picture. data-a on an element says when it
     enters during the loop (fractions of the loop's length); see ref/tools/plates.py for the list.
     A loop runs only while it is on screen, and never with reduced motion or on paper. */
  var ease = 'cubic-bezier(.4,.1,.25,1)';
  var enter = {
    fade: function (a, b) { return [{ opacity: 0, offset: 0 }, { opacity: 0, offset: a }, { opacity: 1, offset: b }, { opacity: 1, offset: 1 }]; },
    draw: function (a, b) {
      return [{ strokeDashoffset: '1px', opacity: 0, offset: 0 }, { strokeDashoffset: '1px', opacity: 0, offset: a },
        { strokeDashoffset: '1px', opacity: 1, offset: a }, { strokeDashoffset: '0px', opacity: 1, offset: b }, { strokeDashoffset: '0px', opacity: 1, offset: 1 }];
    },
    grow: function (a, b) { return [{ transform: 'scaleX(0)', offset: 0 }, { transform: 'scaleX(0)', offset: a }, { transform: 'scaleX(1)', offset: b }, { transform: 'scaleX(1)', offset: 1 }]; },
    pop: function (a, b) {
      return [{ transform: 'scale(.2)', opacity: 0, offset: 0 }, { transform: 'scale(.2)', opacity: 0, offset: a, easing: 'cubic-bezier(.3,1.5,.5,1)' },
        { transform: 'scale(1)', opacity: 1, offset: b }, { transform: 'scale(1)', opacity: 1, offset: 1 }];
    },
    from: function (a, b, p) {
      var away = 'translate(' + p[0] + 'px,' + p[1] + 'px)';
      return [{ transform: away, opacity: 0, offset: 0 }, { transform: away, opacity: 0, offset: a }, { transform: away, opacity: 1, offset: a, easing: ease },
        { transform: 'translate(0px,0px)', opacity: 1, offset: b }, { transform: 'translate(0px,0px)', opacity: 1, offset: 1 }];
    },
    pass: function (a, b, p) {
      var s = 'translate(' + p[0] + 'px,' + p[1] + 'px)', e = 'translate(' + p[2] + 'px,' + p[3] + 'px)';
      return [{ transform: s, opacity: 0, offset: 0 }, { transform: s, opacity: 0, offset: a }, { transform: s, opacity: 1, offset: a, easing: ease },
        { transform: e, opacity: 1, offset: b }, { transform: e, opacity: 0, offset: b }, { transform: e, opacity: 0, offset: 1 }];
    },
    walk: function (a, b, p) {
      var out = [], step = (b - a) / p.length;
      p.forEach(function (x, i) {
        var at = 'translate(' + x + 'px,0px)';
        out.push({ transform: at, offset: i ? a + i * step : 0 });
        out.push({ transform: at, offset: a + (i + 0.72) * step, easing: ease });
      });
      out[out.length - 1].offset = 1;
      return out;
    }
  };
  function player(svg) {
    var time = parseFloat(svg.getAttribute('data-loop')) * 1000;
    var set = [];
    var add = function (el, frames) {
      var an = el.animate(frames, { duration: time, iterations: Infinity });
      an.pause();
      an.currentTime = time * 0.82;                         // the first thing anyone sees is the finished picture
      set.push(an);
    };
    $$('.loop', svg).forEach(function (g) { add(g, [{ opacity: 0, offset: 0 }, { opacity: 1, offset: 0.015 }, { opacity: 1, offset: 0.97 }, { opacity: 0, offset: 1 }]); });
    $$('[data-a]', svg).forEach(function (el) {
      var w = el.getAttribute('data-a').split(/\s+/), v = w.slice(1).map(Number);
      if (w[0] === 'grow') { el.style.transformBox = 'fill-box'; el.style.transformOrigin = '0 50%'; }
      if (w[0] === 'pop') { el.style.transformBox = 'fill-box'; el.style.transformOrigin = '50% 50%'; }
      add(el, enter[w[0]](v[0], v[1], v.slice(2)));
    });
    return {
      play: function () { set.forEach(function (an) { an.play(); }); },
      pause: function () { set.forEach(function (an) { an.pause(); }); },
      finish: function () { set.forEach(function (an) { an.pause(); an.currentTime = time * 0.82; }); }
    };
  }
  var loops = $$('svg[data-loop]');
  if (loops.length && !reduceMotion && Element.prototype.animate && 'IntersectionObserver' in window) {
    var players = loops.map(function (svg) { return { svg: svg, on: false, run: player(svg) }; });
    var watch = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        players.forEach(function (p) {
          if (p.svg !== en.target) return;
          p.on = en.isIntersecting;
          if (p.on) p.run.play(); else p.run.pause();
        });
      });
    }, { threshold: 0.35 });
    loops.forEach(function (svg) { watch.observe(svg); });
    window.addEventListener('beforeprint', function () { players.forEach(function (p) { p.run.finish(); }); });
    window.addEventListener('afterprint', function () { players.forEach(function (p) { if (p.on) p.run.play(); }); });
  }

  /* ------------------------------------- research map → entry in the list */
  function flash(el) {
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
    window.setTimeout(function () { el.classList.remove('flash'); }, 2200);
  }
  $$('a[href^="#w-"]').forEach(function (a) {
    a.addEventListener('click', function () {
      var target = doc.getElementById(a.getAttribute('href').slice(1));
      if (!target) return;
      if (target.hidden) applyFilter('all');
      target.classList.add('in');
      window.setTimeout(function () { flash(target); }, 80);
    });
  });
  if (location.hash && location.hash.indexOf('#w-') === 0) {
    var initial = doc.getElementById(location.hash.slice(1));
    if (initial) { initial.classList.add('in'); window.setTimeout(function () { flash(initial); }, 400); }
  }
})();
