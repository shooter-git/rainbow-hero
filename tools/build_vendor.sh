#!/usr/bin/env bash
# Rebuild vendor/three.min.js: one offline-friendly ES module with three.js and the addons the game uses.
set -euo pipefail
VERSION="${THREE_VERSION:-0.186.1}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
cd "$WORK"
npm init -y >/dev/null
npm install --silent "three@$VERSION" esbuild >/dev/null
cat > entry.js <<'JS'
export * from 'three';
export { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
export { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
export { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
JS
npx esbuild entry.js --bundle --format=esm --minify --legal-comments=eof --outfile="$ROOT/vendor/three.min.js"
cp node_modules/three/LICENSE "$ROOT/vendor/THREE-LICENSE.txt"
echo "three.js $VERSION -> vendor/three.min.js"
