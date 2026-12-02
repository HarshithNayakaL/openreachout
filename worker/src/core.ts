// Shared Rust rules (crates/reachwork-core) compiled to WebAssembly.
import wasmModule from './core/reachwork_core_bg.wasm';
import * as core from './core/reachwork_core.js';

core.initSync({ module: wasmModule });

export default core;
