#!/bin/sh
# usage: research/bench.sh <candidate dir> <train seed> [cpu seconds=120] [eval offset=1000000] [games=100]
set -e
here=$(cd "$(dirname "$0")" && pwd)
dir=$(cd "$1" && pwd); shift
out=$(mktemp -d)
cat > "$out/vite.config.mjs" <<CFG
export default { root: '$here', logLevel: 'error', resolve: { alias: { '@cand': '$dir' } },
  build: { ssr: '$here/harness.ts', outDir: '$out/dist', minify: false } };
CFG
(cd "$here/.." && npx vite build -c "$out/vite.config.mjs" >/dev/null)
node "$out"/dist/harness.*js "$@"
rm -rf "$out"
