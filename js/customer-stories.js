/* Customer-story cards (.cstory, 30 Nov): the homepage card and the "More
   customer stories" card on each /customers/<slug> page. Turns the stacked
   stories in each [data-hstory] into one panel at a time under a row of logo
   tabs. The open tab's bar fills across its top edge and, when it finishes
   (animationend), the next story opens.
   - Hover or focus inside the card pauses the bar; it resumes on leave.
   - Off screen, or on a hidden browser tab, it pauses too.
   - A click anywhere in the card (a tab, the film, a link) stops it for the
     rest of the visit, so nothing moves the story out from under a reader.
   - Arrow keys, Home and End walk the tabs (the APG tabs pattern).
   - Under prefers-reduced-motion there is no timer at all.
   Script off: the tab row stays [hidden] and the stories stack. */
(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  [].forEach.call(document.querySelectorAll('[data-hstory]'), function (root, n) {
    var panels = [].slice.call(root.querySelectorAll('[data-hstory-panel]'));
    var tabs = [].slice.call(root.querySelectorAll('[data-hstory-tab]'));
    var list = root.querySelector('[role="tablist"]');
    if (!panels.length || panels.length !== tabs.length || !list) return;

    var cycling = !reduce;
    var current = 0;
    var hovered = false, focused = false, visible = false;

    tabs.forEach(function (t, i) {
      t.setAttribute('role', 'tab');
      t.id = 'cs-tab-' + n + '-' + i;
      panels[i].setAttribute('role', 'tabpanel');
      panels[i].setAttribute('aria-labelledby', t.id);
    });

    function sync() {
      var paused = !cycling || hovered || focused || !visible || document.hidden;
      root.classList.toggle('is-paused', paused);
    }

    function select(i, moveFocus) {
      current = (i + tabs.length) % tabs.length;
      tabs.forEach(function (t, k) {
        var on = k === current;
        t.setAttribute('aria-selected', on ? 'true' : 'false');
        t.tabIndex = on ? 0 : -1;
        t.classList.toggle('is-on', on);
        panels[k].classList.toggle('is-on', on);
        if (on) { panels[k].removeAttribute('inert'); panels[k].removeAttribute('aria-hidden'); }
        else { panels[k].setAttribute('inert', ''); panels[k].setAttribute('aria-hidden', 'true'); }
      });
      // Restart the bar: drop the running class, force a style flush, add it back.
      root.classList.remove('is-running');
      void root.offsetWidth;
      if (cycling) root.classList.add('is-running');
      if (moveFocus) tabs[current].focus();
    }

    function stop() {
      if (!cycling) return;
      cycling = false;
      root.classList.remove('is-running');
      root.classList.add('is-stopped');
      sync();
    }

    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { stop(); select(i); });
      var bar = t.querySelector('[data-hstory-bar]');
      if (bar) bar.addEventListener('animationend', function () {
        if (cycling && i === current) select(current + 1);
      });
    });

    list.addEventListener('keydown', function (e) {
      var k = e.key, to = null;
      if (k === 'ArrowRight' || k === 'ArrowDown') to = current + 1;
      else if (k === 'ArrowLeft' || k === 'ArrowUp') to = current - 1;
      else if (k === 'Home') to = 0;
      else if (k === 'End') to = tabs.length - 1;
      if (to === null) return;
      e.preventDefault();
      stop();
      select(to, true);
    });

    // Any click in the card stops the cycle (the film and the links included).
    root.addEventListener('click', stop);

    root.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { hovered = true; sync(); } });
    root.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { hovered = false; sync(); } });
    root.addEventListener('focusin', function () { focused = true; sync(); });
    root.addEventListener('focusout', function (e) {
      if (!root.contains(e.relatedTarget)) { focused = false; sync(); }
    });
    document.addEventListener('visibilitychange', sync);

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        sync();
      }, { threshold: 0.35 }).observe(root);
    } else {
      visible = true;
    }

    list.hidden = false;
    root.classList.add('is-live');
    if (reduce) root.classList.add('is-stopped');
    select(0);
    sync();
  });
})();
