/* The agenda table's SHOW-MORE (user, 13 Oct: "have a max height, and show
   more like button basically to expand the list").
   Progressive: the markup ships the FULL day and this script adds the
   collapsed state, so with it off nothing is hidden. Collapsed = the first
   six rows (.is-cut hides the rest in CSS). Under the table sits sv-table's
   range line in place of a pager (9 Dec): "Showing 6 of 21 sessions" on the
   left, read out politely when it changes, and the one button on the right,
   carrying aria-expanded and flipping to "Show less". No animation, nothing
   to guard for reduced motion. */
(function () {
  'use strict';

  var MIN = 6;

  document.querySelectorAll('[data-agenda]').forEach(function (wrap) {
    var rows = wrap.querySelectorAll('tbody tr');
    /* Not worth a button for one or two hidden rows. */
    if (rows.length <= MIN + 2) return;

    var foot = document.createElement('div');
    foot.className = 'evagenda__foot';

    var count = document.createElement('p');
    count.className = 'evagenda__count';
    count.setAttribute('aria-live', 'polite');

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn--secondary btn--sm';
    btn.setAttribute('aria-expanded', 'false');

    function render(cut) {
      count.textContent = cut
        ? 'Showing ' + MIN + ' of ' + rows.length + ' sessions'
        : 'Showing all ' + rows.length + ' sessions';
      btn.textContent = cut ? 'Show the full day' : 'Show less';
      btn.setAttribute('aria-expanded', String(!cut));
    }

    wrap.classList.add('is-cut');
    render(true);
    foot.appendChild(count);
    foot.appendChild(btn);
    wrap.appendChild(foot);

    btn.addEventListener('click', function () {
      render(wrap.classList.toggle('is-cut'));
    });
  });
})();
