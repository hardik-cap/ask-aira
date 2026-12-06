/* Cookie consent + tracking tags (1 Dec). Nothing below loads until the
   visitor clicks Accept; Decline (or no choice) loads nothing. The choice is
   kept in localStorage (aira_consent) for 12 months and can be changed from
   the footer's "Cookie settings" link ([data-consent-open]).
   TAGS: add a loader to TAGS and it runs on accept. Pending, waiting on IDs:
   Squid ID (SDK key), LinkedIn Insight Tag (Partner ID).
   Script off: no banner and no tags. */
(function () {
  var KEY = 'aira_consent';
  var YEAR = 365 * 24 * 3600 * 1000;

  var TAGS = [
    // Google Analytics 4 (askaira.ai, stream 16449572968)
    function () {
      var id = 'G-52LS9WDVZX';
      var s = document.createElement('script');
      s.async = true;
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
      document.head.appendChild(s);
      window.dataLayer = window.dataLayer || [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', id);
      // Lead event (audit, 5 Dec): Formspark redirects a booking to
      // /book/thanks, so landing there is the submission. Once per tab, so
      // a reload does not count the lead twice. Mark generate_lead as a key
      // event in GA4 (Admin > Events).
      if (location.pathname.replace(/\.html$/, '') === '/book/thanks') {
        try {
          if (sessionStorage.getItem('aira_lead')) return;
          sessionStorage.setItem('aira_lead', '1');
        } catch (e) {}
        window.gtag('event', 'generate_lead', { form_id: 'book_working_session' });
      }
    },
    // RB2B visitor identification (account aiRA Team, domain askaira.ai)
    function () {
      !function (key) {
        if (window.reb2b) return;
        window.reb2b = { loaded: true };
        var s = document.createElement('script');
        s.async = true;
        s.src = 'https://ddwl4m2hdecbv.cloudfront.net/b/' + key + '/' + key + '.js.gz';
        document.head.appendChild(s);
      }('EN4M0HJMGGOM');
    }
  ];

  function read() {
    try {
      var v = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (v && v.t && Date.now() - v.t < YEAR) return v.c;
    } catch (e) {}
    return null;
  }
  function write(c) {
    try { localStorage.setItem(KEY, JSON.stringify({ c: c, t: Date.now() })); } catch (e) {}
  }

  var ran = false;
  function run() {
    if (ran) return;
    ran = true;
    TAGS.forEach(function (t) { try { t(); } catch (e) {} });
  }

  var bar;
  function close() { if (bar) { bar.remove(); bar = null; } }

  function open() {
    if (bar) return;
    bar = document.createElement('div');
    bar.className = 'consent';
    bar.setAttribute('role', 'dialog');
    bar.setAttribute('aria-label', 'Cookie preferences');
    bar.innerHTML =
      '<p class="consent__t">We use cookies for analytics and to understand which companies visit. ' +
      'Accept to allow them, or decline and the site works the same. ' +
      '<a href="/privacy-policy#website-cookies">Privacy policy</a></p>' +
      '<div class="consent__b">' +
      '<button type="button" class="btn btn--secondary btn--sm" data-c="declined">Decline</button>' +
      '<button type="button" class="btn btn--primary btn--sm" data-c="accepted">Accept</button>' +
      '</div>';
    bar.addEventListener('click', function (e) {
      var c = e.target.closest && e.target.closest('[data-c]');
      if (!c) return;
      var v = c.getAttribute('data-c');
      write(v);
      close();
      if (v === 'accepted') run();
    });
    document.body.appendChild(bar);
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-consent-open]')) { e.preventDefault(); open(); }
  });

  function start() {
    var c = read();
    if (c === 'accepted') run();
    else if (c === null) open();
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
