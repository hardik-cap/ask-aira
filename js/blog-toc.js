/* ==========================================================================
   aiRA - a blog post's "On this page" (8 Dec). Built from the article's own
   h2s, because a CMS body carries no contents list: each h2 gets an id (its
   slug) if it has none, and a link in the aside. The current section is the
   last h2 whose top has passed a line a third down the screen; read on a
   rAF-throttled scroll, not an IntersectionObserver (the nav sync's lesson
   on iOS). Ships `hidden`; with the script off, or under two headings, the
   list never shows.
   ========================================================================== */

/* WIDE TABLES SCROLL IN THEIR OWN BOX (9 Dec): a CMS body hands over bare
   <table>s, so each one is wrapped in the shared .dtable-wrap here, a
   scroller with edge shadows (components.css). Script off, the table still
   takes the shared style and simply wraps its text. */
(function () {
  'use strict';
  var prose = document.querySelector('[data-blog-prose]');
  if (!prose) return;
  prose.querySelectorAll('table').forEach(function (t) {
    if (t.parentElement.classList.contains('dtable-wrap')) return;
    var wrap = document.createElement('div');
    wrap.className = 'dtable-wrap';
    t.parentNode.insertBefore(wrap, t);
    wrap.appendChild(t);
  });
})();

(function () {
  'use strict';

  var toc = document.querySelector('[data-blog-toc]');
  var prose = document.querySelector('[data-blog-prose]');
  if (!toc || !prose) return;

  var heads = Array.prototype.slice.call(prose.querySelectorAll('h2'));
  if (heads.length < 2) return;

  var list = toc.querySelector('.btoc__list');
  var used = {};
  var links = heads.map(function (h) {
    if (!h.id) {
      var base = h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section';
      var id = base, n = 2;
      while (used[id] || document.getElementById(id)) id = base + '-' + n++;
      h.id = id;
    }
    used[h.id] = true;
    var li = document.createElement('li');
    var a = document.createElement('a');
    a.href = '#' + h.id;
    a.textContent = h.textContent;
    li.appendChild(a);
    list.appendChild(li);
    return a;
  });
  toc.hidden = false;

  var current = -1;
  function mark() {
    var line = window.innerHeight / 3;
    var i = -1;
    heads.forEach(function (h, k) { if (h.getBoundingClientRect().top <= line) i = k; });
    if (i === -1) i = 0;
    if (i === current) return;
    if (current > -1) links[current].removeAttribute('aria-current');
    links[i].setAttribute('aria-current', 'true');
    current = i;
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () { ticking = false; mark(); });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  mark();
})();
