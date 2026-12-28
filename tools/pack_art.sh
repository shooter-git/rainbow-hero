#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$here/assets/blender-art"
for source in "$here"/assets/blender-art/source/*.png; do
  name="$(basename "${source%.png}")"
  convert "$source" -quality 84 "$here/assets/blender-art/$name.webp"
done
