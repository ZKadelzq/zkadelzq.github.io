/* Zhiqi Liang · homepage
   The bar, the portrait, the list of papers, and the contents line beside the list.
   hero.js draws the first screen, figures.js the figures of the works without a published one.
   Add ?static=1 to the address to see the page without motion. */
(function () {
  'use strict';
  var doc = document;
  var $ = function (sel, ctx) { return (ctx || doc).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); };
  var still = /[?&]static\b/.test(location.search) || matchMedia('(prefers-reduced-motion: reduce)').matches || !Element.prototype.animate;

  /* --------------------------------------------------------------- the bar
     It gets a ground as soon as the words of the first screen reach it ("on"),
     and the small name once the large one has gone by ("past"). */
  var bar = $('.bar'), words = $$('.hero h1, .hero .legend');
  function ground() {
    var h = bar.offsetHeight;
    bar.classList.toggle('on', words.some(function (w) { return w.getBoundingClientRect().top < h + 6; }));
    bar.classList.toggle('past', words[0].getBoundingClientRect().bottom < h);
  }
  ground();
  addEventListener('scroll', ground, { passive: true });
  addEventListener('resize', ground);

  /* ------------------------------------ the drawings beside the papers have a dark version */
  function drawings() {
    var dark = doc.documentElement.getAttribute('data-theme') === 'dark';
    $$('.thumb img').forEach(function (img) {
      var src = img.getAttribute('src').replace('draw/dark/', 'draw/');
      if (dark) src = src.replace('draw/', 'draw/dark/');
      if (src !== img.getAttribute('src')) img.setAttribute('src', src);
    });
  }
  drawings();
  addEventListener('themechange', drawings);

  /* ---------------------------------------------------------- the portrait
     A card that turns over to the next photo. The next one looks out from behind it, faint and
     at a slight angle, so that a reader sees there is something to turn. Any number of photos:
     add an <img> to .turn in index.html, nothing else. */
  (function () {
    var deck = $('.deck');
    if (!deck) return;
    var card = $('.turn', deck), photos = $$('img', card), n = photos.length, now = 0, busy = false;
    if (n < 2) { deck.disabled = true; return; }

    var peek = doc.createElement('span');
    peek.className = 'peek';
    peek.setAttribute('aria-hidden', 'true');
    var behind = photos.map(function (img) {
      var copy = img.cloneNode();
      copy.alt = '';
      peek.appendChild(copy);
      return copy;
    });
    deck.insertBefore(peek, card);

    function show(list, i) { list.forEach(function (img, j) { img.classList.toggle('on', j === i); }); }
    function name() { deck.setAttribute('aria-label', photos[now].alt + '. Photo ' + (now + 1) + ' of ' + n + ', show the next one'); }
    show(photos, 0);
    show(behind, 1);
    name();
    deck.classList.add('js');

    deck.addEventListener('click', function () {
      if (busy) return;
      var from = photos[now], to = photos[(now + 1) % n], after = (now + 2) % n;
      now = (now + 1) % n;
      name();
      if (still) { show(photos, now); show(behind, after); return; }
      busy = true;
      deck.classList.add('turning');                                   // the one behind straightens up
      var time = { duration: 860, easing: 'cubic-bezier(.5,.06,.16,1)' };
      from.animate([{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }], time);
      to.animate([{ opacity: 0 }, { opacity: 0, offset: 0.5 }, { opacity: 1, offset: 0.5 }, { opacity: 1 }], time);
      card.animate([[0, 0], [90, 0.5], [-90, 0.5], [0, 1]].map(function (k) {
        return { transform: 'perspective(1100px) rotateY(' + k[0] + 'deg)', offset: k[1] };
      }), time).onfinish = function () {
        show(photos, now);
        show(behind, after);
        busy = false;
        deck.classList.remove('turning');                              // and the next one looks out
      };
    });

    // on the first visit the second photo slides out once the card is in view
    if (!still && 'IntersectionObserver' in window) {
      deck.classList.add('turning');
      var io = new IntersectionObserver(function (seen) {
        if (!seen[0].isIntersecting) return;
        io.disconnect();
        setTimeout(function () { if (!busy) deck.classList.remove('turning'); }, 700);
      }, { threshold: 0.5 });
      io.observe(deck);
    }
  })();

  /* ---------------------------------------------------- the list of papers
     A row opens and closes; one switch does it for all of them; a link from the research overview,
     or an address ending in #w-…, opens the row it leads to. */
  var list = $('.papers'), all = $('.all');
  if (!list || !all) return;
  var rows = $$('.row', list), topics = $$('.filter button');
  all.hidden = false;

  function shown() { return rows.filter(function (r) { return !r.hidden; }); }
  function isOpen(r) { return r.open && !r.classList.contains('shut'); }     // "shut" while a row is closing

  function set(r, open, smooth) {
    var h0 = r.getBoundingClientRect().height, h1;
    if (r.run) { r.run.onfinish = null; r.run.cancel(); r.run = null; r.style.overflow = ''; }
    r.classList.toggle('shut', !open);
    if (!smooth || still) {
      r.open = open;
      r.classList.remove('shut');
      state();
      return;
    }
    r.open = true;
    $$('[data-fig]', r).forEach(function (f) { if (f.build) f.build(); });     // so that the height is the final one
    h1 = open ? r.getBoundingClientRect().height : $('summary', r).getBoundingClientRect().height + 1;
    r.style.overflow = 'hidden';
    r.run = r.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], { duration: Math.min(560, 240 + Math.abs(h1 - h0) * 0.4), easing: 'cubic-bezier(.3,.7,.2,1)' });
    r.run.onfinish = function () {
      r.run = null;
      r.style.overflow = '';
      if (!open) { r.open = false; r.classList.remove('shut'); }
      state();
    };
    state();
  }

  function setAll(open) {
    // the row being read keeps its place on the screen
    var line = innerHeight * 0.3, reading = null, y = 0;
    shown().forEach(function (r) { if (r.getBoundingClientRect().top <= line) reading = r; });
    if (reading) y = Math.max(reading.getBoundingClientRect().top, 96);
    shown().forEach(function (r) { set(r, open, false); });
    if (reading) scrollTo({ left: 0, top: scrollY + reading.getBoundingClientRect().top - y, behavior: 'instant' });
    track();
  }

  function state() {
    var s = shown(), every = s.length > 0 && s.every(isOpen);
    all.setAttribute('aria-expanded', every ? 'true' : 'false');
    all.firstChild.textContent = every ? 'Collapse all' : 'Expand all';
    track();
  }

  rows.forEach(function (r) {
    $('summary', r).addEventListener('click', function (e) { e.preventDefault(); set(r, !isOpen(r), true); });
    r.addEventListener('toggle', state);
  });
  all.addEventListener('click', function () { setAll(all.getAttribute('aria-expanded') !== 'true'); });

  function filter(topic) {
    topics.forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-topic') === topic ? 'true' : 'false'); });
    rows.forEach(function (r) { r.hidden = topic !== 'all' && r.getAttribute('data-topics').split(', ').indexOf(topic) < 0; });
    state();
  }
  topics.forEach(function (b) { b.addEventListener('click', function () { filter(b.getAttribute('data-topic')); }); });

  function reach(id) {
    var r = id && doc.getElementById(id);
    if (!r || rows.indexOf(r) < 0) return;
    if (r.hidden) filter('all');
    if (!isOpen(r)) set(r, true, false);
  }
  doc.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (a) reach(a.getAttribute('href').slice(1));
  });
  addEventListener('hashchange', function () { reach(location.hash.slice(1)); });

  /* ----------------------------------------------------- the contents line
     While at least three rows are open it stands at the right edge, and its point goes down with the reader. */
  var rail = doc.createElement('nav'), ol = doc.createElement('ol'), point = doc.createElement('i'), close = doc.createElement('button'), names;
  rail.className = 'rail';
  rail.setAttribute('aria-label', 'Papers in this list');
  ol.innerHTML = rows.map(function (r) { return '<li><a href="#' + r.id + '">' + r.getAttribute('data-short') + '</a></li>'; }).join('');
  ol.appendChild(point);
  close.type = 'button';
  close.textContent = 'Collapse all';
  close.addEventListener('click', function () { setAll(false); all.focus({ preventScroll: true }); });
  rail.appendChild(ol);
  rail.appendChild(close);
  list.parentNode.appendChild(rail);
  names = $$('a', ol);

  function middle(i) { var li = names[i].parentNode; return li.offsetTop + li.offsetHeight / 2; }
  function track() {
    if (!names) return;
    var s = shown(), box = list.getBoundingClientRect(), vh = innerHeight, line = vh * 0.34, at = 0, part = 0;
    var on = s.filter(isOpen).length > 2 && box.top < vh * 0.55 && box.bottom > vh * 0.45;
    rows.forEach(function (r, i) { names[i].parentNode.hidden = r.hidden; });
    rail.classList.toggle('on', on);
    if (!on) return;
    s.forEach(function (r, i) {
      var q = r.getBoundingClientRect();
      if (q.top <= line) { at = i; part = Math.min(1, (line - q.top) / q.height); }
    });
    // the point rests beside a name and moves on while the next row comes up; the name next to it is the one in ink
    part = Math.max(0, (part - 0.68) / 0.32);
    part = part * part * (3 - 2 * part);
    var i = rows.indexOf(s[at]), j = at + 1 < s.length ? rows.indexOf(s[at + 1]) : i;
    point.style.transform = 'translateY(' + (middle(i) + (middle(j) - middle(i)) * part).toFixed(1) + 'px)';
    var current = part > 0.5 ? j : i;
    names.forEach(function (a, k) {
      a.classList.toggle('on', k === current);
      if (k === current) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }
  var waiting = false;
  function soon() {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(function () { waiting = false; track(); });
  }
  addEventListener('scroll', soon, { passive: true });
  addEventListener('resize', soon);

  reach(location.hash.slice(1));
  state();
})();
