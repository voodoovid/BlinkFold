#!/usr/bin/env node
/* Writes version.json: a fingerprint of every file the game ships.
   Run by .github/workflows/stamp.yml on each push to main, so nobody has to bump a version by hand.
   The page (update.js) polls version.json and reloads itself, at a safe moment, when the fingerprint changes. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.join(__dirname, '..');
// Everything the browser loads. Add new shipped files here (or new folders to DIRS).
const FILES = ['index.html', 'update.js', 'sw.js', 'game.js', 'sound.js', 'art.js', 'three.min.js', 'manifest.webmanifest', 'voice/lines.js'];   // the voice audio is not listed: each file is named by its own hash in voice/lines.js and saved by sw.js the first time it is played
const DIRS = ['icons'];
for (const d of DIRS) for (const f of fs.readdirSync(path.join(root, d)).sort()) FILES.push(d + '/' + f);

const sha = buf => crypto.createHash('sha256').update(buf).digest('hex');
const files = {};
for (const f of FILES) files[f] = sha(fs.readFileSync(path.join(root, f)));
const version = sha(FILES.map(f => f + ':' + files[f]).join('\n')).slice(0, 12);

const out = path.join(root, 'version.json');
let old = null; try { old = JSON.parse(fs.readFileSync(out, 'utf8')); } catch (e) { }
if (old && old.version === version) { console.log('version.json already current: ' + version); process.exit(0); }
fs.writeFileSync(out, JSON.stringify({ version, built: new Date().toISOString().replace(/\.\d+Z$/, 'Z'), files }, null, 2) + '\n');
console.log('version.json stamped: ' + version);
