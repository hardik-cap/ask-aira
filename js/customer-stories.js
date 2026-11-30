/* Customer-story cards (.cstory, 30 Nov): the homepage card and the "More
   customer stories" card on each /customers/<slug> page. Turns the stacked
   stories in each [data-hstory] into one panel at a time under a row of logo
   tabs. CLICK ONLY since latest 30 Nov (user: "remove progress timer, fine on
   click only"): no auto-advance, no timer; the open tab carries a static
   white rule along its top.
   - Arrow keys, Home and End walk the tabs (the APG tabs pattern).
   Script off: the tab row stays [hidden] and the stories stack. */
(function () {
  [].forEach.call(document.querySelectorAll('[data-hstory]'), function (root, n) {
    var panels = [].slice.call(root.querySelectorAll('[data-hstory-panel]'));
    var tabs = [].slice.call(root.querySelectorAll('[data-hstory-tab]'));
    var list = root.querySelector('[role="tablist"]');
    if (!panels.length || panels.length !== tabs.length || !list) return;

    var current = 0;

    tabs.forEach(function (t, i) {
      t.setAttribute('role', 'tab');
      t.id = 'cs-tab-' + n + '-' + i;
      panels[i].setAttribute('role', 'tabpanel');
      panels[i].setAttribute('aria-labelledby', t.id);
      t.addEventListener('click', function () { select(i); });
    });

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
      if (moveFocus) tabs[current].focus();
    }

    list.addEventListener('keydown', function (e) {
      var k = e.key, to = null;
      if (k === 'ArrowRight' || k === 'ArrowDown') to = current + 1;
      else if (k === 'ArrowLeft' || k === 'ArrowUp') to = current - 1;
      else if (k === 'Home') to = 0;
      else if (k === 'End') to = tabs.length - 1;
      if (to === null) return;
      e.preventDefault();
      select(to, true);
    });

    list.hidden = false;
    root.classList.add('is-live');
    select(0);
  });
})();
