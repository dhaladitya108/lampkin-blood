#!/bin/sh
# Turns the .blood files into src/lampkin.wasm.
set -eu
cd "$(dirname "$0")"
export PATH="$HOME/.blood/bin:$PATH"
if [ -z "${BLOOD_WASM_LD:-}" ] && ! command -v wasm-ld >/dev/null; then
  if [ ! -x .tools/bin/wasm-ld ]; then
    echo "Blood needs wasm-ld to build for the web. See README.md." >&2
    exit 1
  fi
  export BLOOD_WASM_LD="$PWD/.tools/bin/wasm-ld"
fi
cd blood
blood build lampkin.root -o ../src/lampkin.wasm --emit cdylib --target wasm32-unknown-unknown </dev/null
