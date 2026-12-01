// Generate the actual template for static Hallmark inspection, without driving a browser.
import {writeFile} from 'node:fs/promises';
import {landingMarkup} from '../web/landing/landing.js';
await writeFile('.hallmark/audit.html',`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>OpenReachOut</title><meta name="description" content="Research B2B leads and draft personal introductions."><link rel="stylesheet" href="../web/landing/landing.css"></head><body>${landingMarkup()}</body></html>`);
