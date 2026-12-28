"""Refresh the offline file list in sw.js from what's on disk, and bump the cache name.

Run after changing any game file, before publishing:  python3 tools/update_sw.py
(Browsers only fetch a new version when sw.js changes.)  --check just says whether it's up to date.
"""
from pathlib import Path
import hashlib
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
SW = ROOT / "sw.js"

patterns = [
    "index.html", "manifest.webmanifest", "vendor/three.min.js",
    "src/**/*.js", "src/**/*.css",
    "assets/hero-head.png", "assets/hero-head-back.png", "assets/gingerbread*.webp", "assets/fonts/*.woff2", "assets/icon-*.png",
    "assets/models/*.glb", "assets/audio/audio-sources.json",
    # Sound effects are small, so both formats are stored up front. Music (~12 MB) is cached
    # the first time each track plays, so installing the app stays quick on a phone.
    "assets/audio/*.ogg", "assets/audio/sfx/*.ogg", "assets/audio/sfx/*.mp3",
    # The classic 2D game stays playable offline too.
    "classic.html", "game.js", "styles.css", "assets/blender-art/*.webp",
]
files = []
for p in patterns:
    files += sorted(str(f.relative_to(ROOT)) for f in ROOT.glob(p) if f.is_file())
files = list(dict.fromkeys(files))

digest = hashlib.sha1()
for f in files:
    digest.update(f.encode())
    digest.update((ROOT / f).read_bytes())
version = digest.hexdigest()[:10]

listing = ",\n".join(f"  './{f}'" for f in files)
src = SW.read_text()
src = re.sub(r"const CACHE = '[^']*';", f"const CACHE = 'rainbow-hero-3d-{version}';", src)
src = re.sub(r"const CORE = \[.*?\n\];", f"const CORE = [\n  './',\n{listing},\n];", src, flags=re.S)
if "--check" in sys.argv:
    if src != SW.read_text():
        sys.exit("sw.js is out of date: run python3 tools/update_sw.py")
    sys.exit(0)
SW.write_text(src)
print(f"sw.js: {len(files) + 1} files, cache rainbow-hero-3d-{version}")
