#!/usr/bin/env python3
"""aiRA, AVIF + WebP copies of the site's JPEG/PNG photos (29 Nov, technical
audit, Medium: "Images are JPEG and PNG").

Run on a Mac from the repo root after adding or replacing a photo:
    python3 tools/make-image-variants.py

For every JPEG/PNG an <img> on a shipped page points at (src or srcset),
outside an existing <picture>, it writes <name>.avif (macOS sips) and
<name>.webp (cwebp, `brew install webp`) beside the original, keeping each
only if it is clearly smaller. tools/build.sh then wraps those <img>s in a
<picture> at deploy, so page markup stays a plain <img>.

Skipped: files under 20 KB (no real saving), and any variant that already
exists: the script never overwrites one (some were made by hand). WHEN YOU
REPLACE A PHOTO, DELETE ITS .avif AND .webp FIRST, then re-run, or the old
picture keeps shipping in AVIF/WebP browsers.
"""
import os, re, subprocess, sys, html as htmllib

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
MIN_BYTES = 20_000
AVIF_Q, WEBP_Q = '55', '78'
KEEP_RATIO = {'avif': 0.85, 'webp': 0.90}

files = subprocess.check_output(['git', 'ls-files', '-co', '--exclude-standard', '*.html']).decode().split('\n')
files = [f for f in files if f and not f.startswith(('archive/', 'tools/')) and os.path.exists(f)]

wanted = set()
for f in files:
    s = open(f, encoding='utf-8').read()
    for m in re.finditer(r'<img\b[^>]*>', s):
        i = m.start()
        if s.rfind('<picture', 0, i) > s.rfind('</picture>', 0, i):
            continue  # already hand-built <picture>
        tag = m.group(0)
        urls = []
        src = re.search(r'\ssrc="([^"]+)"', tag)
        if src: urls.append(src.group(1))
        ss = re.search(r'\ssrcset="([^"]+)"', tag)
        if ss: urls += [c.strip().split()[0] for c in htmllib.unescape(ss.group(1)).split(',') if c.strip()]
        for u in urls:
            if re.match(r'^/assets/.+\.(jpe?g|png)$', u, re.I):
                wanted.add(u.lstrip('/'))

made = {'avif': 0, 'webp': 0}; saved = 0; skipped = []
for path in sorted(wanted):
    if not os.path.exists(path):
        skipped.append(f'missing {path}'); continue
    size = os.path.getsize(path)
    if size < MIN_BYTES:
        continue
    base = re.sub(r'\.(jpe?g|png)$', '', path, flags=re.I)
    for kind in ('avif', 'webp'):
        out = f'{base}.{kind}'
        if os.path.exists(out):
            continue
        tmp = out + '.tmp'
        if kind == 'avif':
            # sips TRAP (30 Nov): at some ODD heights (1067, 1333 seen) it
            # writes an AVIF that decodes but PAINTS NOTHING in Chrome, so a
            # <picture> shows an empty box. Encode from a copy cropped to even
            # sides; one pixel off a cover-fitted photo is invisible.
            src_for_avif = path
            dims = subprocess.run(['sips', '-g', 'pixelWidth', '-g', 'pixelHeight', path],
                                  capture_output=True, text=True).stdout
            w = int(re.search(r'pixelWidth: (\d+)', dims).group(1))
            h = int(re.search(r'pixelHeight: (\d+)', dims).group(1))
            if w % 2 or h % 2:
                src_for_avif = tmp + '.even' + os.path.splitext(path)[1]
                subprocess.run(['sips', '--cropToHeightWidth', str(h - h % 2), str(w - w % 2),
                                path, '--out', src_for_avif], capture_output=True)
            cmd = ['sips', '-s', 'format', 'avif', '-s', 'formatOptions', AVIF_Q, src_for_avif, '--out', tmp]
        else:
            cmd = ['cwebp', '-quiet', '-q', WEBP_Q, '-m', '6', '-metadata', 'none', path, '-o', tmp]
        r = subprocess.run(cmd, capture_output=True)
        if kind == 'avif' and src_for_avif != path and os.path.exists(src_for_avif):
            os.remove(src_for_avif)
        if r.returncode or not os.path.exists(tmp):
            skipped.append(f'{kind} failed {path}'); continue
        n = os.path.getsize(tmp)
        if n <= size * KEEP_RATIO[kind]:
            os.replace(tmp, out); made[kind] += 1
            if kind == 'avif': saved += size - n
        else:
            os.remove(tmp); skipped.append(f'{kind} not smaller {path} ({size//1024}->{n//1024} KB)')

print(f'{len(wanted)} referenced JPEG/PNG; wrote {made["avif"]} AVIF, {made["webp"]} WebP; '
      f'AVIF saves {saved//1024} KB over the originals')
for s in skipped: print('  skip:', s)
