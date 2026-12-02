#!/usr/bin/env bash
# aiRA, Cloudflare Pages build (29 Nov, technical audit, Medium: "Four
# render-blocking stylesheets carry 362 KB of unminified CSS").
#
# Pages settings: Build command `bash tools/build.sh`, output directory `dist`.
#
# WHAT IT DOES: copies the site into dist/ and minifies every stylesheet
# there. The repo keeps its readable, commented CSS; only the deployed copy
# is minified. Local preview still serves the repo root (scratch/serve.py),
# so nothing about day-to-day work changes. HTML ships as is; JS is minified too.
# functions/ is read by Pages from the project root, not from dist/, so it
# is left out of the copy (and so is not served as a static file).
#
# WHY NOT THE AUDIT'S OTHER TWO SUGGESTIONS:
# - Inlining the hero's critical CSS into each page: it would be a second
#   copy of the hero styles living in every page's <head>, which goes stale
#   the next time the hero changes, and it breaks the house rule of one
#   stylesheet per page with no large inline <style>.
# - Loading the page stylesheet with media="print" + onload swap: the page
#   would paint unstyled for a moment before its own sheet arrives (a flash
#   of unstyled content), which costs more than it saves.
# Cloudflare already compresses CSS on the wire; minifying on top of that
# is the safe part of the win.
set -euo pipefail

cd "$(dirname "$0")/.."
rm -rf dist
mkdir dist

# Copy what git ships (tracked files, plus new files not yet committed
# that .gitignore allows), so a local build matches Cloudflare's checkout.
# functions/ and tools/ stay out: Pages reads functions/ from the root.
git ls-files -z --cached --others --exclude-standard \
  | grep -zv -e '^functions/' -e '^tools/' -e '^\.gitignore$' \
  | while IFS= read -r -d '' f; do [ -f "$f" ] && printf '%s\0' "$f"; done \
  | tar --null -T - -cf - | tar -xf - -C dist

# Pinned version: a deploy should never pick up a new minifier by surprise.
find dist/style -name '*.css' -print0 \
  | xargs -0 npx -y esbuild@0.24.2 --minify --log-level=warning \
      --allow-overwrite --outdir=dist/style --outbase=dist/style

# JS MINIFY (30 Nov re-check, audit: "JavaScript is versioned but not
# minified"). Same pinned esbuild, comments and whitespace only: no
# renaming of globals beyond esbuild's safe local mangling, no bundling,
# so every script still loads and behaves as written. js/vendor is left
# alone (already minified third-party code). Runs BEFORE the ?v= hashing
# below so the hash is of what actually ships.
find dist/js -maxdepth 1 -name '*.js' -print0 \
  | xargs -0 npx -y esbuild@0.24.2 --minify --log-level=warning \
      --allow-overwrite --outdir=dist/js --outbase=dist/js

# AVIF / WebP FOR PLAIN <img>s (29 Nov, technical audit, Medium: "Images
# are JPEG and PNG"). tools/make-image-variants.py (run on a Mac when photos
# change) writes name.avif / name.webp beside each JPEG/PNG. Here, every
# <img> outside a hand-built <picture> whose src AND srcset candidates all
# have a variant is wrapped in <picture data-auto> with an AVIF and/or WebP
# <source>; the original stays as the <img> fallback. global.css gives
# picture[data-auto] display: contents, so layout is untouched.
node --input-type=module - <<'NODE'
import fs from 'node:fs';
import path from 'node:path';

const DIST = 'dist';
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const attr = (tag, name) => { const m = tag.match(new RegExp(`\\s${name}="([^"]*)"`)); return m ? m[1] : null; };
const variant = (url, ext) => {
  if (!/^\/assets\/.+\.(jpe?g|png)$/i.test(url)) return null;
  const v = url.replace(/\.(jpe?g|png)$/i, '.' + ext);
  return fs.existsSync(path.join(DIST, v)) ? v : null;
};

let wrapped = 0, pages = 0;
for (const f of walk(DIST).filter((f) => f.endsWith('.html'))) {
  const src = fs.readFileSync(f, 'utf8');
  let out = '', last = 0, n = 0;
  for (const m of src.matchAll(/<img\b[^>]*>/g)) {
    const i = m.index, tag = m[0];
    if (src.lastIndexOf('<picture', i) > src.lastIndexOf('</picture>', i)) continue;
    const s = attr(tag, 'src'); if (!s) continue;
    const srcset = attr(tag, 'srcset'), sizes = attr(tag, 'sizes');
    const sources = [];
    for (const [ext, type] of [['avif', 'image/avif'], ['webp', 'image/webp']]) {
      let set;
      if (srcset) {
        const parts = srcset.split(',').map((c) => c.trim()).filter(Boolean).map((c) => {
          const [u, ...d] = c.split(/\s+/); const v = variant(u, ext);
          return v ? [v, ...d].join(' ') : null;
        });
        if (parts.some((p) => !p)) continue;
        set = parts.join(', ');
      } else {
        set = variant(s, ext); if (!set) continue;
      }
      sources.push(`<source type="${type}" srcset="${set}"${sizes ? ` sizes="${sizes}"` : ''}>`);
    }
    if (!sources.length) continue;
    out += src.slice(last, i) + `<picture data-auto>${sources.join('')}${tag}</picture>`;
    last = i + tag.length; n++;
  }
  if (n) { fs.writeFileSync(f, out + src.slice(last)); wrapped += n; pages++; }
}
console.log(`images: ${wrapped} <img> given AVIF/WebP sources in ${pages} pages`);
NODE

# VERSIONED CSS AND JS LINKS (29 Nov, technical audit, Low: "Static assets
# are cached for four hours with weak ETags"). Every /style/*.css and
# /js/*.js reference in the shipped HTML (and the one JS import chain,
# globe.js -> vendor/cobe.js -> vendor/phenomenon.js) gets ?v=<content hash>,
# so a changed file gets a new URL. That is what makes it safe to cache
# /style and /js for a year, and those two rules are appended to
# dist/_headers HERE, never to the repo's _headers: deployed without this
# step, unversioned files must not be cached long. Images keep the default
# 4 hours (too many places reference them to stamp reliably).
node --input-type=module - <<'NODE'
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const DIST = 'dist';
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const REF = /(["'])(\/(?:style|js)\/[^"'?#\s]+\.(?:css|js))(["'])/g;
const hash = (buf) => crypto.createHash('sha256').update(buf).digest('hex').slice(0, 10);
const urlOf = (f) => '/' + path.relative(DIST, f).split(path.sep).join('/');

const assets = [...walk(path.join(DIST, 'style')), ...walk(path.join(DIST, 'js'))]
  .filter((f) => /\.(css|js)$/.test(f));
const version = new Map();               // URL -> hash, filled leaves first
const stamp = (text) => text.replace(REF, (m, q1, url, q2) =>
  version.has(url) ? `${q1}${url}?v=${version.get(url)}${q2}` : m);

// A file is hashed only after everything it references has been, so an
// importer's hash changes whenever an import's does.
let pending = assets.slice();
while (pending.length) {
  const ready = pending.filter((f) => {
    const refs = [...fs.readFileSync(f, 'utf8').matchAll(REF)].map((m) => m[2]);
    return refs.every((u) => version.has(u) || !assets.some((a) => urlOf(a) === u));
  });
  if (!ready.length) throw new Error('circular asset references: ' + pending.join(', '));
  for (const f of ready) {
    const out = stamp(fs.readFileSync(f, 'utf8'));
    fs.writeFileSync(f, out);
    version.set(urlOf(f), hash(out));
  }
  pending = pending.filter((f) => !ready.includes(f));
}

let pages = 0, refs = 0;
for (const f of walk(DIST).filter((f) => f.endsWith('.html'))) {
  const src = fs.readFileSync(f, 'utf8');
  const out = stamp(src);
  if (out !== src) { pages++; refs += (out.match(/\?v=[0-9a-f]{10}/g) || []).length; fs.writeFileSync(f, out); }
}

fs.appendFileSync(path.join(DIST, '_headers'),
  '\n# Added by tools/build.sh: every link to these is content-versioned.\n' +
  '/style/*\n  Cache-Control: public, max-age=31536000, immutable\n' +
  '/js/*\n  Cache-Control: public, max-age=31536000, immutable\n');
console.log(`versioned ${version.size} assets, ${refs} links in ${pages} pages`);
NODE

echo "build: $(find dist -type f | wc -l | tr -d ' ') files, CSS $(cat dist/style/*.css dist/style/pages/*.css | wc -c | tr -d ' ') bytes"
