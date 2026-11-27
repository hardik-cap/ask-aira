/* The navbar and footer are written into every page AT THE EDGE (26 Nov,
   technical audit, High: "Navigation and footer exist only after
   JavaScript runs"). Until now each page shipped two empty placeholders that
   js/components.js filled by fetching /components/*.html in the browser, so
   any crawler that does not run JavaScript (GPTBot, ClaudeBot,
   PerplexityBot, CCBot and most other AI crawlers) saw no site navigation:
   /about and /terms-and-conditions had no inbound link at all.

   This Pages Function runs in front of every HTML response and fills
   #navbar-placeholder and #footer-placeholder with the component files
   before the page leaves Cloudflare. There is still no build step: the
   components stay the single source and an edit to them reaches every page
   on the next deploy. components.js needs no change, because it already
   leaves a placeholder alone when it has children; it keeps the behaviour
   (dropdowns, drawer, scroll, dark sync, tour bar dismiss).

   FAILS OPEN: if anything here throws, the page goes out as it was and
   components.js injects the components in the browser exactly as before.

   Three things the audit's snippet missed, each a regression it would ship:

   1. THE TOUR BAR. It ships hidden inside navbar.html and components.js
      moves it out of the sticky placeholder and shows it. Served inside the
      placeholder, the page would paint without it and then jump 38px when
      JS ran (global.css only reserves that room while the placeholder is
      :empty, which it no longer is). So the bar is placed here, before the
      placeholder and already visible, on every page that shows it, and
      left out on the events pages, which never show it. components.js's
      move is then a no-op; a session-dismissed bar is still removed by JS.

   2. THE DARK NAV ON THE EVENTS PAGES. The events hub and the eight event
      pages open on a dark band behind the bar. components.js turns the bar
      dark, but only once it runs, so a bar painted from the server would
      flash light first. On those pages it is served already dark.

   3. CACHING. HTML is revalidated on every view (max-age=0) with the page
      file's own ETag. That tag knows nothing about the components, so after
      a nav or footer edit a browser holding an unchanged page would get a
      304 and keep the OLD nav. The tag is extended with a hash of both
      components and conditional requests are answered here against it.

   ROUTING: _routes.json at the repo root keeps static files (assets, css,
   js, components) from invoking any Function, so only pages and /api/* do.

   Component comments are stripped on the way in: they are developer notes,
   about half of each file's bytes, and every page would otherwise carry
   them. The files themselves keep them. */

let parts = null; // per isolate, so per deployment: a deploy starts fresh

async function loadParts(env, origin) {
  if (parts) return parts;
  const get = async (name) => {
    // Extensionless: Pages answers /components/navbar.html with a 308 to
    // /components/navbar, so ask for the final URL and skip the hop.
    const r = await env.ASSETS.fetch(new URL('/components/' + name, origin));
    if (!r.ok) throw new Error(name + ': HTTP ' + r.status);
    return (await r.text()).replace(/<!--[\s\S]*?-->/g, '').trim();
  };
  const [navbar, footer] = await Promise.all([get('navbar'), get('footer')]);

  // Split the tour bar off the front of the navbar (see 1 above). If the
  // markup ever changes shape, fall back to serving the navbar whole and
  // let components.js handle the bar as it always has.
  const cut = navbar.indexOf('<header');
  const hasBar = cut > 0 && navbar.lastIndexOf('data-tourbar', cut) !== -1;
  const tourbar = hasBar ? navbar.slice(0, cut).trim().replace(/(data-tourbar)\s+hidden/, '$1') : '';
  const nav = hasBar ? navbar.slice(cut) : navbar;
  const navDark = nav.replace(/<header class="nav"/, '<header class="nav nav-dark"');

  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(navbar + footer));
  const version = Array.from(new Uint8Array(digest).slice(0, 6))
    .map((b) => b.toString(16).padStart(2, '0')).join('');

  parts = { tourbar, nav, navDark, footer, version, hasBar };
  return parts;
}

/* ONE HOST (26 Nov, technical audit, High: "The www host is a complete
   duplicate of the site"). www.askaira.ai served every page with a 200, so
   search engines held two copies of the site and Semrush already ranked the
   www homepage. Every www request is sent to the apex, path and query kept.
   301 for GET and HEAD; 308 for anything else, so a POST stays a POST.
   THIS IS THE SAFETY NET, not the main fix: the audit's Cloudflare Redirect
   Rule (Rules > Redirect Rules, http.host eq "www.askaira.ai") answers
   before Pages, covers static files that _routes.json keeps away from this
   Function, and saves a hop on http://www. With the rule in place this
   branch simply never sees a www request. Exact host match, so *.pages.dev
   previews and local dev are untouched. */
const WWW = 'www.askaira.ai';
const APEX = 'https://askaira.ai';

/* RETIRED URLS (26 Nov, technical audit, High: "Eight retired URLs are
   still indexed and return 404"). Pages from the previous site that Bing
   (and so ChatGPT search and Copilot) still lists with titles and snippets,
   plus /qsr-restaurants (ranking for "qsr analytics") and /customers/nascar
   (has backlinks). Each goes to its live successor with a 301, so the
   indexed entry, ranking and link equity carry over instead of decaying.
   /solutions is not in the audit: it was the old Solutions hub, and the
   booking thank-you page still linked to it; there is no hub now, so it
   goes to the homepage's industry section.
   HERE, NOT IN _redirects: Cloudflare does not apply _redirects to requests
   that a Function serves, and with this middleware on /* that is every page.
   Keys are matched after lower-casing and dropping ".html" and a trailing
   slash, so /Retail.html, /retail and /retail/ all land. No live page
   normalises onto a key. The visitor's query string is carried over. */
const RETIRED = {
  '/retail': '/solutions/retail',
  '/travel-hospitality': '/solutions/travel-hospitality',
  '/telecom': '/solutions/telecom',
  '/health-wellness': '/solutions/retail/health-beauty',
  '/dtc-ecommerce': '/product',
  '/catalysing-growth': '/',
  '/qsr-restaurants': '/solutions/restaurants-qsr',
  '/customers/nascar': '/',
  '/solutions': '/#industries'
};

function retiredTarget(path) {
  const key = path.toLowerCase().replace(/\.html$/, '').replace(/\/+$/, '') || '/';
  return Object.prototype.hasOwnProperty.call(RETIRED, key) ? RETIRED[key] : null;
}

export async function onRequest({ request, next, env }) {
  const method = request.method;
  const url = new URL(request.url);
  // One hop for both cases: a retired URL on www goes straight to its
  // successor on the apex, not via the apex copy of the dead URL.
  const moved = retiredTarget(url.pathname);
  if (moved || url.hostname === WWW) {
    // The visitor's path is only ever SET AS A PATH, never resolved as a
    // URL: resolving "//evil.com" against the apex would leave the site.
    let dest;
    if (moved) {
      dest = new URL(moved, APEX); // our own constants
    } else {
      dest = new URL(APEX);
      dest.pathname = url.pathname;
    }
    dest.search = url.search;
    const status = method === 'GET' || method === 'HEAD' ? 301 : 308;
    return new Response(null, { status, headers: { Location: dest.toString() } });
  }

  if (method !== 'GET' && method !== 'HEAD') return next();

  // Ask for the full page, never a 304: whether the visitor's copy is still
  // current depends on the components too, which is decided below.
  const headers = new Headers(request.headers);
  const ifNoneMatch = headers.get('If-None-Match');
  headers.delete('If-None-Match');
  headers.delete('If-Modified-Since');
  const res = await next(new Request(request, { headers }));

  if (!(res.headers.get('content-type') || '').includes('text/html')) return res;

  let p;
  try {
    p = await loadParts(env, new URL(request.url).origin);
  } catch (err) {
    console.error('[aira] edge components unavailable, serving placeholders', err);
    return res;
  }

  const out = new Headers(res.headers);
  out.delete('Last-Modified');
  out.delete('Content-Length');
  const base = (res.headers.get('ETag') || '').replace(/^W\//, '').replace(/"/g, '');
  const etag = base ? 'W/"' + base + '-' + p.version + '"' : '';
  if (etag) out.set('ETag', etag); else out.delete('ETag');

  if (etag && ifNoneMatch && ifNoneMatch.split(',').some((t) => t.trim() === etag)) {
    if (res.body) res.body.cancel();
    return new Response(null, { status: 304, headers: out });
  }

  let eventsPage = false;
  return new HTMLRewriter()
    // <body> opens before the placeholders, so its class is known in time.
    .on('body', {
      element(el) {
        eventsPage = /\bpage-events?\b/.test(el.getAttribute('class') || '');
      }
    })
    .on('#navbar-placeholder', {
      element(el) {
        if (p.hasBar && !eventsPage) el.before(p.tourbar, { html: true });
        el.setInnerContent(eventsPage ? p.navDark : p.nav, { html: true });
      }
    })
    .on('#footer-placeholder', {
      element(el) { el.setInnerContent(p.footer, { html: true }); }
    })
    .transform(new Response(res.body, { status: res.status, statusText: res.statusText, headers: out }));
}
