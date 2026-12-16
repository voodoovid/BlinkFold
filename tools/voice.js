#!/usr/bin/env node
/* Renders every line the House speaks into loud, pre-processed audio, so the game does not depend on the phone's own (quiet) speech voice.
   Needs ffmpeg with libmp3lame, a Python 3.12 venv with chatterbox-tts and faster-whisper (see tools/chatterbox_batch.py), and the voice model (see MODEL below). Run by hand after changing any spoken line:  node tools/voice.js
   Writes voice/<group>.<hash>.mp3 (one file per room, plus "common") and voice/lines.js (text -> [group, start, seconds]).
   Lines are found in game.js: everything inside a room's R.line, Voice.say('..') literals, BETWEEN, IDLE, forceDark lines, and the calm/dawn word tables.
   A line with no recording falls back to the device voice, so a miss here is quiet, not broken.
   To change the voice, change tools/voice-ref.wav or EX/CFG in chatterbox_batch.py; nothing else knows how the audio was made. */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), cp = require('child_process'), os = require('os');
const root = path.join(__dirname, '..'), src = fs.readFileSync(path.join(root, 'game.js'), 'utf8');
// The voice: Chatterbox (Resemble AI, MIT licence, so it can ship in a paid game), copying the sound of tools/voice-ref.wav (Kokoro's bf_isabella,
// Apache 2.0) with its acting turned down: Thomas's pick, Dec 12, 2026 ("natural 2"). Setup and the recogniser check are in tools/chatterbox_batch.py.
// No effects: he found every echo, rasp and pitch effect hard to understand. Only a gentle level so all lines sit at the same loudness.
// About half a minute a line on a 4-core CPU; lines are cached in tools/.cache/voice, so only new or changed lines are rendered again.
const PY = process.env.VOICE_PY || path.join(__dirname, '.venv', 'bin', 'python'), REF = path.join(__dirname, 'voice-ref.wav'), CACHE = path.join(__dirname, '.cache', 'voice');
const CHAIN = 'highpass=f=60,acompressor=threshold=-20dB:ratio=2.5:attack=10:release=150:makeup=2,loudnorm=I=-14:TP=-1.5:LRA=9';
const RATE = 24000, GAP = .3;

const LIT = /'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"/g;
const lits = code => (code.match(LIT) || []).map(l => Function('return ' + l)()).filter(t => t.length > 3 && /[ .?!]/.test(t));
const table = name => { const m = new RegExp('const ' + name + ' = (\\{[\\s\\S]*?\\n  \\});').exec(src); return m ? Function('return ' + m[1])() : {}; };
const CALM = table('CALM_WORDS'), DAWN = table('DAWN_WORDS'), GENTLE = table('DAWN_GENTLE');
const PHASES = Function('return ' + /const PHASES = (\[[^\]]*\])/.exec(src)[1])();
const ROOMS = /const ROOMS = \[([^\]]*)\]/.exec(src)[1].split(',').map(s => s.trim());
// what is actually said for a line, in a given phase (mirrors tr() in game.js)
const said = (t, p) => p === 'night' ? [t] : p === 'dawn' ? [GENTLE[t], DAWN[t] || CALM[t] || t].filter(Boolean) : [CALM[t] || t];
const groups = {};   // group -> ordered unique texts
const add = (g, t) => { (groups[g] || (groups[g] = [])); if (!Object.values(groups).some(L => L.includes(t))) groups[g].push(t); };

// Lines that R.line builds from pieces at run time. Each entry lists every line the room can build, so all of them get recorded.
// Any other R.line return that is not plain text is reported below (UNHANDLED) so a new room cannot slip through silently.
const arr = (body, name) => Function('return ' + new RegExp('\\b' + name + ' = (\\[[^\\]]*\\])').exec(body)[1])();
const DYNAMIC = {
  // "That time, your back was to the door that now stands by <the clock|...>. Go and find it."
  roomTurn: body => arr(body, 'NAMES').map(n => 'That time, your back was to the door that now stands by ' + n + '. Go and find it.'),
  // "This time it is the one on the <far wall, left|...>. Would I lie about family?"
  roomPortraits: body => arr(body, 'WHERE').map(w => 'This time it is the one on the ' + w + '. Would I lie about family?'),
  // the spot-the-difference loop's verdicts, said in the dark (forceDark in roomLoop)
  roomLoop: body => [...arr(body, 'SAY_OK'), 'No. Nothing had changed. You imagined it. From the beginning.', ...arr(body, 'WHAT').map(w => 'No. ' + w + ' You walked straight past it. From the beginning.')],
  // v9.8: Hide and Seek's lie on the third find: "I can see him from here. He is behind <the wardrobe|...>. I would not lie about a game."
  roomHide: body => arr(body, 'NM').map(n => 'I can see him from here. He is behind ' + n + '. I would not lie about a game.'),
  // the hot/cold room's last nudge: "Oh, come along. It is <at the far end, |about the middle, ><on the left|on the right> as you came in."
  roomWarm: () => [].concat(...['at the far end, ', 'about the middle, '].map(a => ['on the left as you came in.', 'on the right as you came in.'].map(b => 'Oh, come along. It is ' + a + b))),
  // the safe's three clues, for every code of three different digits 1 to 9 (mirrors TELL in roomSafe)
  roomSafe: body => { const WORDS = arr(body, 'WORDS'), out = new Set();
    for (let a = 1; a < 10; a++) for (let b = 1; b < 10; b++) for (let c = 1; c < 10; c++) { if (a === b || b === c || a === c) continue;
      const d2 = b - a, d3 = c - a - b;
      out.add('The first number is ' + WORDS[a] + '.');
      out.add('The second number is the first, ' + (d2 > 0 ? 'and ' + WORDS[d2] + ' more.' : 'less ' + WORDS[-d2] + '.'));
      out.add('The third number is the first two added together' + (d3 > 0 ? ', and ' + WORDS[d3] + ' more.' : d3 < 0 ? ', less ' + WORDS[-d3] + '.' : '. Nothing more.')); }
    return [...out]; },
};
const perRoom = [];
ROOMS.forEach((fn, i) => {
  const a = src.indexOf('function ' + fn + '()'), b = src.indexOf('\n  }\n', a), body = src.slice(a, b);
  let found = [];
  const m = /R\.line = [\s\S]*?\n    \};/.exec(body); if (m) found = found.concat(lits(m[0]));
  body.replace(/Voice\.say\(('(?:[^'\\]|\\.)*')\)/g, (_, l) => { found.push(Function('return ' + l)()); });
  // lines set while you play and handed to R.line through R.say (the hot/cold room, the origami table)
  body.replace(/R\.say = [\s\S]*?;/g, m => { found.push(...lits(m)); });
  if (DYNAMIC[fn]) found.push(...DYNAMIC[fn](body));
  else if (m) for (const r of m[0].matchAll(/return \[[^,]+,([^\n]*)\];/g)) { const e = r[1].replace(LIT, "''"); if (/\+|\b[A-Z][A-Z_]*\[/.test(e)) console.warn('UNHANDLED: ' + fn + ' builds a line at run time; add it to DYNAMIC in tools/voice.js:' + r[1].slice(0, 90)); }
  perRoom.push([fn, [].concat(...found.map(t => said(t, PHASES[i])))]);
});
const common = [];
// a line spoken in more than one room lives in "common", which is always loaded
perRoom.forEach(([fn, L]) => L.forEach(t => { if (perRoom.filter(q => q[1].includes(t)).length > 1) common.push(t); }));
// BETWEEN and IDLE are all speech, so every string counts, however short ("Mm." was skipped by the length filter and fell back to the phone voice)
[/const BETWEEN = \[[\s\S]*?\];/, /const IDLE = \[[^\]]*\];/].forEach(re => { const m = re.exec(src); if (m) common.push(...(m[0].match(LIT) || []).map(l => Function('return ' + l)())); });
src.replace(/forceDark\([^\n]*?,\s*('(?:[^'\\]|\\.)*')\)/g, (_, l) => { common.push(Function('return ' + l)()); });
for (const m of src.matchAll(/forceDark\([^\n]*/g)) { const a = m[0].replace(LIT, "''"); if (/,\s*[^,]*(\+|\b[A-Z][A-Z_]*\[)[^,]*\);?/.test(a) && !/roomLoop|SAY_OK|BETWEEN\[/.test(m[0]) && !/\},\s*'(?:[^'\\]|\\.)*'\)/.test(m[0])) console.warn('UNHANDLED: a forceDark line is built at run time; add it to DYNAMIC in tools/voice.js: ' + m[0].slice(0, 90)); }
common.push('I am the house.');
// v9.8: lines the House says through R.aside (spoken after the room's own line): what it says when a spare door is opened (SECRET_SAY),
// and the Ledger Room's three bargains (the third string of each cord). They were missed before, so they fell back to the phone voice.
{ const m = /const SECRET_SAY = (\{[^\n]*\});/.exec(src); if (m) common.push(...Object.values(Function('return ' + m[1])())); }
for (const m of src.matchAll(/\['[A-Z][A-Z ]+', '\w+', ('(?:[^'\\]|\\.)*')\]/g)) common.push(Function('return ' + m[1])());
common.forEach(t => ['day', 'night', 'dawn'].forEach(p => said(t, p).forEach(x => add('common', x))));
perRoom.forEach(([fn, L]) => L.forEach(t => add(fn, t)));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'shuteye-voice-')), ff = a => cp.execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y'].concat(a));
const outDir = path.join(root, 'voice'); fs.mkdirSync(outDir, { recursive: true });
// --add: keep every recording there already is and render only the lines that have none (for a machine without the render cache, where a full run
// takes hours). A room with a new line gets a new file: its old lines are cut out of its old file, the new ones are rendered. --list only names the missing lines.
const ADD = process.argv.includes('--add'), LIST = process.argv.includes('--list');
const old = (() => { try { const w = {}; Function('window', fs.readFileSync(path.join(outDir, 'lines.js'), 'utf8'))(w); return w.ShutEyeVoice; } catch (e) { return { files: {}, lines: {} }; } })();
const have = t => ADD && old.lines[t] && old.files[old.lines[t][0]] && fs.existsSync(path.join(root, old.files[old.lines[t][0]]));
if (LIST) { Object.keys(groups).forEach(g => groups[g].forEach(t => { if (!old.lines[t]) console.log(g + ': ' + t); })); process.exit(0); }
if (!ADD) fs.readdirSync(outDir).forEach(f => fs.unlinkSync(path.join(outDir, f)));
const index = { files: {}, lines: {} }; let n = 0, total = 0;
const clean = t => t.replace(/’/g, "'"), all = [].concat(...Object.values(groups)), rawOf = t => path.join(tmp, 'raw' + all.indexOf(t) + '.wav');
{ const jobs = path.join(tmp, 'jobs.json'); fs.writeFileSync(jobs, JSON.stringify(all.filter(t => !have(t)).map(t => [clean(t), rawOf(t)]))); cp.execFileSync(PY, [path.join(__dirname, 'chatterbox_batch.py'), REF, CACHE, jobs], { stdio: 'inherit' }); }
for (const g of Object.keys(groups)) {
  const parts = []; let at = 0;
  if (ADD && old.files[g] && groups[g].every(t => have(t) && old.lines[t][0] === g) && Object.values(old.lines).filter(l => l[0] === g).length === groups[g].length) {   // nothing new here: keep the file
    index.files[g] = old.files[g]; groups[g].forEach(t => { index.lines[t] = old.lines[t]; n++; }); total += fs.statSync(path.join(root, old.files[g])).size; continue; }
  groups[g].forEach(text => {
    const raw = rawOf(text), wav = path.join(tmp, 'p' + (n++) + '.wav');
    if (have(text)) { const o = old.lines[text]; ff(['-i', path.join(root, old.files[o[0]]), '-ss', String(o[1]), '-t', String(o[2]), '-ar', String(RATE), '-ac', '1', '-c:a', 'pcm_s16le', wav]); }   // already recorded and levelled: cut it out as it is
    else ff(['-i', raw, '-af', CHAIN, '-ar', String(RATE), '-ac', '1', '-c:a', 'pcm_s16le', wav]);
    const dur = (fs.statSync(wav).size - 44) / 2 / RATE; index.lines[text] = [g, +at.toFixed(3), +dur.toFixed(3)]; at += dur + GAP; parts.push(wav);
  });
  const list = path.join(tmp, 'list.txt'), sil = path.join(tmp, 'sil.wav'), out = path.join(tmp, 'all.mp3');
  ff(['-f', 'lavfi', '-i', 'anullsrc=r=' + RATE + ':cl=mono', '-t', String(GAP), '-c:a', 'pcm_s16le', sil]);
  fs.writeFileSync(list, parts.map(p => "file '" + p + "'\nfile '" + sil + "'").join('\n') + '\n');
  ff(['-f', 'concat', '-safe', '0', '-i', list, '-c:a', 'libmp3lame', '-q:a', '6', '-ar', String(RATE), '-ac', '1', out]);
  const buf = fs.readFileSync(out), name = g + '.' + crypto.createHash('sha256').update(buf).digest('hex').slice(0, 8) + '.mp3';
  fs.writeFileSync(path.join(outDir, name), buf); index.files[g] = 'voice/' + name; if (ADD && old.files[g] && old.files[g] !== 'voice/' + name) fs.unlinkSync(path.join(root, old.files[g])); total += buf.length;
  console.log(g.padEnd(14), String(groups[g].length).padStart(3), 'lines', at.toFixed(0).padStart(4) + ' s', (buf.length / 1024).toFixed(0).padStart(5) + ' KB');
}
fs.writeFileSync(path.join(outDir, 'lines.js'), '/* Written by tools/voice.js. Do not edit by hand. */\nwindow.ShutEyeVoice = ' + JSON.stringify(index) + ';\n');
fs.rmSync(tmp, { recursive: true, force: true });
console.log(n + ' lines, ' + (total / 1048576).toFixed(1) + ' MB');
