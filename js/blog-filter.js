/* ==========================================================================
   aiRA - /blog category filter (8 Dec). The /events filter's mechanics:
   aria-pressed carries the state, one .bfilter__pill is measured off the
   pressed button and slid there (CSS animates it), .is-live hands the fill
   from the button to the pill, and a polite live region reports the count.
   ?category=<cat> picks a filter on load and is kept in the URL, so a post's
   category chip can link straight to its filtered list.
   Progressive: the bar ships `hidden`, so with the script off every post
   shows and no dead control is drawn.
   ========================================================================== */

(function () {
  'use strict';

  var bar = document.querySelector('[data-blog-filter]');
  var grid = document.querySelector('[data-blog-grid]');
  if (!bar || !grid) return;

  var pill = bar.querySelector('.bfilter__pill');
  var count = document.querySelector('[data-blog-count]');
  var btns = Array.prototype.slice.call(bar.querySelectorAll('[data-cat]'));
  var cards = Array.prototype.slice.call(grid.querySelectorAll('.bcard[data-cat]'));
  var cats = btns.map(function (b) { return b.getAttribute('data-cat'); });

  var want = new URLSearchParams(location.search).get('category');
  if (cats.indexOf(want) === -1) want = 'all';

  function place() {
    var on = bar.querySelector('[aria-pressed="true"]');
    if (!pill || !on) return;
    bar.style.setProperty('--pill-x', on.offsetLeft + 'px');
    bar.style.setProperty('--pill-w', on.offsetWidth + 'px');
  }

  function apply(fromClick) {
    var shown = 0;
    btns.forEach(function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-cat') === want ? 'true' : 'false');
    });
    cards.forEach(function (c) {
      var ok = want === 'all' || c.getAttribute('data-cat') === want;
      c.hidden = !ok;
      if (ok) shown++;
    });
    if (count && fromClick) count.textContent = shown === 1 ? '1 post' : shown + ' posts';
    place();
    /* Keep the scroll row's pressed button in view on a phone. Move THIS
       row's scrollLeft only: scrollIntoView would scroll the page too. */
    var on = bar.querySelector('[aria-pressed="true"]');
    if (on && bar.scrollWidth > bar.clientWidth) {
      var l = on.offsetLeft - (bar.clientWidth - on.offsetWidth) / 2;
      bar.scrollLeft = Math.max(0, l);
    }
  }

  btns.forEach(function (b) {
    b.addEventListener('click', function () {
      want = b.getAttribute('data-cat');
      apply(true);
      var url = new URL(location.href);
      if (want === 'all') url.searchParams.delete('category');
      else url.searchParams.set('category', want);
      history.replaceState(null, '', url);
    });
  });

  bar.hidden = false;
  apply(false);
  /* First placement without a slide, then hand over to the pill. */
  requestAnimationFrame(function () { bar.classList.add('is-live'); });
  window.addEventListener('resize', place);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
})();
