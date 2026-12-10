/* Cookie consent + tracking tags (1 Dec; Consent Mode 6 Dec).
   GOOGLE ANALYTICS LOADS ON EVERY PAGE under Google Consent Mode v2 (audit,
   5 Dec; user picked the region-based option): analytics_storage is GRANTED
   by default for visitors in the US and DENIED everywhere else, where GA
   sends cookieless pings only until Accept. Google resolves the region from
   the visitor's IP; the region-specific default wins whatever its order.
   Accept grants it anywhere, Decline denies it anywhere (a US visitor who
   declines is not tracked with cookies). Ad storage is always denied: the
   site runs no ads.
   RB2B IS ON BY DEFAULT FOR US VISITORS since 10 Dec (Hardik): the
   middleware stamps <html data-cc> with Cloudflare's country, and a US
   visitor who has not declined gets RB2B at once (RB2B's own guidance: the
   US needs no opt-in; it also lets RB2B's install checker see the script).
   Decline turns it off from the next page. Everywhere else RB2B waits for
   Accept. EVERY OTHER TAG IN TAGS STILL WAITS FOR ACCEPT, US included.
   Pending, waiting on IDs: Squid ID (SDK key), LinkedIn Insight Tag
   (Partner ID).
   The choice is kept in localStorage (aira_consent) for 12 months and can be
   changed from the footer's "Cookie settings" link ([data-consent-open]).
   Script off: no banner and no tags. */
(function () {
  var KEY = 'aira_consent';
  var US = document.documentElement.getAttribute('data-cc') === 'US';
  var YEAR = 365 * 24 * 3600 * 1000;
  var GA = 'G-52LS9WDVZX'; // askaira.ai, stream 16449572968

  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  var gtag = window.gtag;

  function analytics(state) {
    gtag('consent', 'update', { analytics_storage: state });
  }

  function startGA(choice) {
    var no = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' };
    gtag('consent', 'default', Object.assign({ analytics_storage: 'granted', region: ['US'] }, no));
    gtag('consent', 'default', Object.assign({ analytics_storage: 'denied' }, no));
    if (choice === 'accepted') analytics('granted');
    else if (choice === 'declined') analytics('denied');
    gtag('js', new Date());
    gtag('config', GA);
    // Lead event (audit, 5 Dec): Formspark redirects a booking to
    // /book/thanks, so landing there is the submission. Once per tab, so a
    // reload does not count the lead twice. Mark generate_lead as a key
    // event in GA4 (Admin > Events).
    if (location.pathname.replace(/\.html$/, '') === '/book/thanks') {
      var seen = false;
      try {
        seen = !!sessionStorage.getItem('aira_lead');
        sessionStorage.setItem('aira_lead', '1');
      } catch (e) {}
      if (!seen) gtag('event', 'generate_lead', { form_id: 'book_working_session' });
    }
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA;
    document.head.appendChild(s);
  }

  // RB2B visitor identification (account aiRA Team, domain askaira.ai)
  function rb2b() {
    !function (key) {
      if (window.reb2b) return;
      window.reb2b = { loaded: true };
      var s = document.createElement('script');
      s.async = true;
      s.src = 'https://ddwl4m2hdecbv.cloudfront.net/b/' + key + '/' + key + '.js.gz';
      document.head.appendChild(s);
    }('EN4M0HJMGGOM');
  }

  // Accept-only tags (Squid, LinkedIn Insight go here when their IDs land).
  var TAGS = [];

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
    rb2b();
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
      '<p class="consent__t">' + (US
        ? 'We use cookies to see how the site is used and which companies visit. ' +
          'Decline to turn them off; the site works the same. '
        : 'We use analytics cookies to see how the site is used. ' +
          'Accept to also let us see which companies visit. Decline and analytics stays anonymous, ' +
          'with no cookies; the site works the same. ') +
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
      analytics(v === 'accepted' ? 'granted' : 'denied');
      if (v === 'accepted') run();
    });
    document.body.appendChild(bar);
  }

  document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('[data-consent-open]')) { e.preventDefault(); open(); }
  });

  function start() {
    var c = read();
    startGA(c);
    if (c === 'accepted') run();
    else if (c === null) {
      if (US) rb2b();
      open();
    }
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
