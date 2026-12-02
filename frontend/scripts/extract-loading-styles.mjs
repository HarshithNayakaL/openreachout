// Collects loading.dev spinner CSS into a static file; the app CSP blocks injected <style> tags.
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
import {writeFileSync} from 'node:fs';
import {Radar,BouncingDots,Arc} from 'loading-dev';
const css=[Radar,BouncingDots,Arc].map(C=>{const html=renderToStaticMarkup(createElement(C));return [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map(m=>m[1]).join('\n');}).join('\n');
writeFileSync(new URL('../src/components/loading/loading-dev.css',import.meta.url),'/* Extracted from loading-dev (MIT) by scripts/extract-loading-styles.mjs */\n'+css.replace(/&gt;/g,'>').replace(/&quot;/g,'"'));
console.log(css.length);
