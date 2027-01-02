#!/bin/bash
# Build, bake, compress: bash tools/space.sh <space> [--draft|--layout]   (log in .tmp/logs/<space>.txt)
set -eo pipefail
mkdir -p .tmp/logs
"/c/Program Files/Blender Foundation/Blender 5.2/blender.exe" -b -P tools/blender/build_$1.py -- $2 > .tmp/logs/$1.txt 2>&1 || true
if grep -qE "Traceback|^Error" .tmp/logs/$1.txt; then grep -A25 -E "Traceback|^Error" .tmp/logs/$1.txt | head -40; exit 1; fi
grep -E "^\[lib" .tmp/logs/$1.txt | tail -6
if [ "$2" = "--layout" ]; then cp assets/build/$1.json public/spaces/$1.json; else node tools/optimize.mjs $1 $([ "$2" = "--draft" ] && echo --webp) 2>&1 | tail -2; fi
node tools/bot.ts $1 --write
