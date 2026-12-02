#!/usr/bin/env bash
# Builds reachwork-core to WebAssembly for the Cloudflare Worker (worker/src/core).
set -euo pipefail
cd "$(dirname "$0")/../.."
cargo build -p reachwork-core --release --target wasm32-unknown-unknown --features wasm
wasm-bindgen target/wasm32-unknown-unknown/release/reachwork_core.wasm \
  --out-dir worker/src/core --target bundler --remove-name-section --remove-producers-section
