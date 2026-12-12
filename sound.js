/* BlinkFold sound: room ambience, the theme, paper foley, puzzle cues and the night's few frights.
   Everything is synthesised here with Web Audio; there are no audio files and nothing sampled.
   game.js makes the audio context and the master gain (already mixed under the House's voice) and hands them over:
     const X = BlinkSound(ac, master, noiseBuffer, { phase, fright })
   Nothing in here touches the audio session, media elements or speech, so it cannot upset the phone's own voice.
   Every sound is scheduled against the context clock, so the same code renders offline for measuring (tools/qa/sound.js). */
(function () {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);

  // ---------------------------------------------------------------- the mix, in one place (all of it sits under game.js's master gain)
  const LEVEL = { amb: 1.4, music: .8, fx: 1, title: .06, phrase: .035, end: .05 };

  // ---------------------------------------------------------------- the theme: sixteen bars in three, written as scale steps so each time of day can bend it
  const TONIC = 587.33;                                                   // D5
  const SCALE = { day: [0, 2, 4, 5, 7, 9, 11], night: [0, 2, 3, 5, 7, 8, 11], dawn: [0, 2, 4, 6, 7, 9, 11] };   // major; harmonic minor; major with its fourth pushed sharp
  const _ = null;
  const MEL = [
    [4, _, 2, _, 0, _], [1, _, 2, 4, _, _], [5, _, 4, _, 2, _], [1, _, _, _, _, _],
    [4, _, 2, _, 0, _], [1, _, 2, 4, _, _], [5, _, 7, _, 6, 4], [7, _, _, _, _, _],
    [7, _, 9, _, 7, _], [8, _, 7, _, 5, _], [3, _, 4, 5, _, _], [4, _, _, _, _, _],
    [7, _, 9, _, 7, _], [8, _, 7, _, 5, _], [1, _, 2, _, -1, _], [0, _, _, _, _, _]];
  const ROOT = [0, 4, 5, 4, 0, 4, 3, 0, 0, 3, 1, 4, 0, 3, 4, 0];          // one chord a bar
  const EIGHTH = .34, BAR = EIGHTH * 6;
  const hz = (deg, mode, oct) => { const s = SCALE[mode] || SCALE.day, d = ((deg % 7) + 7) % 7; return TONIC * Math.pow(2, (s[d] + 12 * Math.floor(deg / 7)) / 12 + (oct || 0)); };

  // ---------------------------------------------------------------- what each room sounds like, on top of the bed for its time of day
  // air [lowpass Hz, level]   hum [Hz, level]   wind, water, rumble: level   ev: [kind, seconds between (about), level, flags]
  // flags: 'X' keeps exact time (a clock); 'F' is only heard when frights are on
  const BASE = {
    day: { ev: [['bird', 9, .5], ['creak', 40, .25]] },
    night: { wind: .5, ev: [['creak', 16, .6], ['moan', 22, .5], ['stepfar', 55, .4, 'F'], ['whisper', 75, .35, 'F']] },
    dawn: { ev: [['bird', 7, .5], ['creak', 45, .25], ['hum3', 60, .5, 'F']] }
  };
  const ROOM = {
    roomDesk: { ev: [['tick', 1, .5, 'X']] },
    roomKitchen: { hum: [100, .25], ev: [['drip', 6, .5]] },
    roomParlour: { ev: [['tick', 2, .45, 'X'], ['crackle', 3, .35]] },
    roomDining: { ev: [['clink', 19, .3]] },
    roomDrawers: { air: [600, .5], hum: [220, .2] },   // a soft held note and some air, nothing that could be taken for a knock
    roomHall: { wind: .3 },
    roomLanding: { ev: [['creak', 11, .5]] },
    roomLinen: { air: [250, .5], ev: [['rustle', 12, .35]] },
    roomNine: { wind: .7 },
    roomStairs: { wind: .4, ev: [['creak', 9, .5]] },
    roomAttic: { wind: .9, ev: [['creak', 10, .5], ['flutter', 25, .4]] },
    roomBox: { ev: [['rustle', 14, .3]] },
    roomLamps: { ev: [['clink', 14, .25]] },
    roomScales: { ev: [['clink', 16, .3]] },
    roomGates: { ev: [['pipe', 23, .3]] },
    roomClocks: { air: [300, .3] },
    roomBooks: { air: [300, .4], ev: [['rustle', 10, .4]] },
    roomPack: { ev: [['thump', 18, .3], ['rustle', 15, .3]] },
    roomGarden: { ev: [['bird', 4, .7], ['rustle', 9, .35]] },
    roomTurn: { ev: [['creak', 8, .5]] },
    roomWarm: { hum: [120, .15] },
    roomTwelve: { wind: .4 },
    roomBoiler: { rumble: .3, hum: [58, .3], ev: [['hiss', 7, .3], ['pipe', 9, .3]] },
    roomLift: { hum: [82, .3], ev: [['creak', 7, .5]] },
    roomDark: { air: [200, .3], ev: [['drip', 11, .3]] },
    roomPortraits: { ev: [['rustle', 13, .3]] },
    roomWatchers: { wind: .3 },
    roomPrints: { ev: [['rustle', 15, .3]] },
    roomDry: { wind: .8 },
    roomSettings: { ev: [['clink', 15, .3]] },
    roomSun: { ev: [['bird', 4, .7]] },
    roomBridge: { wind: 1, rumble: .3 },
    roomTide: { water: .8, ev: [['lap', 6, .5]] },
    roomPaper: { ev: [['rustle', 6, .45]] },
    roomMirror: { ev: [['clink', 25, .2]] },
    roomLedger: { ev: [['scratch', 9, .35], ['tick', 1.5, .4, 'X']] },
    roomShelf: { ev: [['clink', 21, .2]] },
    roomSafe: { air: [260, .4] },
    roomGallery: { air: [900, .25], ev: [['creak', 14, .4]] },
    roomHide: { ev: [['rustle', 11, .35], ['flutter', 30, .3]] },
    roomLoop: { wind: .25, ev: [['creak', 13, .4]] },
    roomSmall: { air: [220, .5] },
    roomView: { wind: .35 },
    roomSizes: { hum: [70, .15], ev: [['creak', 12, .45]] },
    roomEcho: { air: [1200, .2] },
    roomLate: { air: [1500, .22], hum: [147, .12], ev: [['clink', 30, .15]] },   // thin, glassy and cold: it is a photograph of a room
    roomTwin: { ev: [['tick', 1.2, .35, 'X']] },
    // Blink Floyd has music of its own: a slow pulse, long chords, a sliding lead that never plays the same line twice (all written here, nothing borrowed)
    roomFloyd: { air: [500, .2], ev: [['fheart', .96, .5, 'X', 1], ['fpad', 9.6, .6, 'X', .3], ['flead', 19.2, .5, 'X', 10.2], ['tick', 1.92, .3, 'X', 5]] }
  };
  // rooms whose puzzle is counted or listened to (room.beat) keep only sounds that cannot be mistaken for a count
  const PERCUSSIVE = { tick: 1, drip: 1, pipe: 1, clink: 1, thump: 1, stepfar: 1, crackle: 1 };
  const FLOOR = { roomTide: 'wet', roomPaper: 'paper', roomWax: 'wax' };
  // the night's frights: one per room at most, on a set blink, and every fourth room is left alone
  const FRIGHTS = ['slam', 'hush', 'behind', null];

  window.BlinkSound = function (ac, master, noise, env) {
    const amb = ac.createGain(), mus = ac.createGain(), fx = ac.createGain(), hush = ac.createGain();
    amb.gain.value = 0; mus.gain.value = LEVEL.music; fx.gain.value = LEVEL.fx; hush.gain.value = 1;
    amb.connect(hush); hush.connect(master); mus.connect(master); fx.connect(master);
    const log = [];                                                       // what was played, for the tests
    const mode = () => env.phase(), scary = () => !!env.fright();

    // ---- two primitives, both on the context clock
    function panned(dest, pan) { const g = ac.createGain(); if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); p.connect(dest); } else g.connect(dest); return g; }
    function rough(n, gain) { const a = new Float32Array(n); for (let i = 1; i < n - 1; i++) a[i] = Math.sin(Math.PI * i / (n - 1)) * (.35 + Math.random() * .65) * gain; return a; }
    function nz(t, o, dest) {
      const s = ac.createBufferSource(); s.buffer = noise; s.loop = true;
      const f = ac.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f0, t); if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur); f.Q.value = o.q || 1;
      const g = panned(dest || fx, o.pan);
      if (o.rough) g.gain.setValueCurveAtTime(rough(o.rough, o.gain), t, o.dur);
      else { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(o.gain, t + (o.att || .008)); g.gain.exponentialRampToValueAtTime(.0001, t + o.dur); }
      s.connect(f); f.connect(g); s.start(t, Math.random() * 1.5); s.stop(t + o.dur + .06);
    }
    function tone(t, o, dest) {
      const s = ac.createOscillator(); s.type = o.type || 'sine'; s.frequency.setValueAtTime(o.f, t); if (o.f1) s.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
      const g = panned(dest || fx, o.pan); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(o.gain, t + (o.att || .005)); g.gain.exponentialRampToValueAtTime(.0001, t + o.dur);
      let d = g; if (o.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.connect(g); d = f; }
      s.connect(d); s.start(t); s.stop(t + o.dur + .06);
    }

    // ---- the small sounds a house makes. Each takes a time, a level, a place between the ears and where to send it.
    let tk = 0;
    const birdSong = [[2650, 1.25], [3100, 1.2], [2650, 1.25], [2380, 1.3]];   // the dawn bird sings exactly this, every time
    // Blink Floyd's music. Four slow chords in D minor, a two-beat pulse, and a lead that wanders the pentatonic by chance with a slide into each note and two echoes.
    const FCH = [[73.42, 146.83, 174.61, 220, 261.63, 329.63], [58.27, 116.54, 146.83, 174.61, 220], [49, 98, 233.08, 293.66, 349.23], [55, 110, 220, 293.66, 329.63]], FPEN = [293.66, 349.23, 392, 440, 523.25, 587.33, 698.46];
    let fch = 0, fpos = 3;
    const EV = {
      fheart(t, g, p, d) { tone(t, { f: 56, f1: 40, dur: .2, gain: g * .16, att: .006 }, d); tone(t + .27, { f: 50, f1: 38, dur: .17, gain: g * .1, att: .006 }, d); },
      fpad(t, g, p, d) { const c = FCH[fch++ % FCH.length]; c.forEach((f, i) => { if (!i) { tone(t, { f, dur: 9.4, gain: g * .09, att: 1.2, lp: 300 }, d); return; }
        [-1, 1].forEach(sd => tone(t + i * .12, { type: i % 2 ? 'triangle' : 'sawtooth', f: f * (1 + sd * .0035), dur: 9.8, gain: g * (i % 2 ? .016 : .006), att: 3.2, lp: 900, pan: sd * (.35 + i * .1) }, d)); }); },
      flead(t, g, p, d) { const n = 3 + (Math.random() * 3 | 0); let a = t; for (let k = 0; k < n; k++) { fpos = Math.max(0, Math.min(FPEN.length - 1, fpos + [-2, -1, -1, 1, 1, 2][Math.random() * 6 | 0])); const f = FPEN[fpos], dur = k === n - 1 ? 3.4 : rnd(1.1, 2.1), from = f * (Math.random() < .6 ? .891 : 1.06);
          [[0, 1, -.25], [.48, .4, .6], [.96, .18, -.7]].forEach(e => { tone(a + e[0], { type: 'sawtooth', f: from, f1: f, dur: .22, gain: g * .028 * e[1], att: .03, lp: 1500, pan: e[2] }, d); tone(a + e[0] + .2, { type: 'sawtooth', f, f1: f * 1.004, dur, gain: g * .03 * e[1], att: .04, lp: 1300, pan: e[2] }, d); });
          a += dur * .8; } },
      tick(t, g, p, d) { tk ^= 1; tone(t, { f: tk ? 1250 : 950, dur: .045, gain: g * .05, att: .002, pan: p }, d); nz(t, { dur: .025, type: 'highpass', f0: 3000, gain: g * .05, pan: p }, d); },
      drip(t, g, p, d) { const f = rnd(800, 1300); tone(t, { f, f1: f * 1.7, dur: .07, gain: g * .08, att: .003, pan: p }, d); tone(t + .05, { f: f * .62, dur: .22, gain: g * .03, pan: p }, d); },
      creak(t, g, p, d) { const f = rnd(70, 120), dur = rnd(.5, .95); tone(t, { type: 'triangle', f, f1: f * rnd(1.15, 1.5), dur, gain: g * .06, att: .08, lp: 600, pan: p }, d); nz(t, { dur, f0: rnd(480, 800), f1: rnd(800, 1100), q: 6, gain: g * .05, att: .1, pan: p }, d); },
      bird(t, g, p, d) {
        if (mode() === 'dawn' && scary()) { birdSong.forEach((b, i) => tone(t + i * .19, { f: b[0], f1: b[0] * (i === 3 ? .7 : b[1]), dur: i === 3 ? .3 : .09, gain: g * .05, att: .012, pan: .55 }, d)); return; }   // too regular, and it droops at the end
        const f = rnd(2300, 3200), n = 2 + (Math.random() * 4 | 0); for (let k = 0; k < n; k++) tone(t + k * rnd(.11, .15), { f: f * (k % 2 ? 1.12 : 1), f1: f * 1.3, dur: .085, gain: g * .05, att: .01, pan: p }, d);
      },
      rustle(t, g, p, d) { nz(t, { dur: rnd(.25, .45), f0: rnd(2200, 3000), f1: rnd(1200, 1700), q: 1.1, gain: g * .12, pan: p, rough: 14 }, d); },
      pipe(t, g, p, d) { const f = rnd(300, 480), n = 1 + (Math.random() * 3 | 0); for (let k = 0; k < n; k++) { const a = t + k * rnd(.22, .4); [1, 2.76, 5.4].forEach((m, i) => tone(a, { f: f * m, dur: .3 - i * .07, gain: g * .07 / (1 + i * 1.5), att: .002, lp: 2400, pan: p }, d)); } },
      clink(t, g, p, d) { const f = rnd(2400, 3800); tone(t, { f, dur: .3, gain: g * .045, att: .002, pan: p }, d); tone(t, { f: f * 1.51, dur: .16, gain: g * .02, att: .002, pan: p }, d); },
      moan(t, g, p, d) { const dur = rnd(3, 5.5), f = rnd(280, 420); nz(t, { dur, f0: f, f1: f * rnd(1.2, 1.6), q: 5, gain: g * .16, att: dur * .45, pan: p }, d); },
      lap(t, g, p, d) { nz(t, { dur: 1.6, type: 'lowpass', f0: 380, f1: 240, gain: g * .12, att: .6, pan: p }, d); nz(t + .5, { dur: .7, f0: 900, f1: 1400, q: 2, gain: g * .03, att: .2, pan: -p, rough: 12 }, d); },
      hiss(t, g, p, d) { nz(t, { dur: rnd(.6, 1.3), type: 'highpass', f0: 4200, gain: g * .05, att: .12, pan: p }, d); },
      thump(t, g, p, d) { nz(t, { dur: .25, type: 'lowpass', f0: 130, gain: g * .5, pan: p }, d); tone(t, { f: 58, f1: 44, dur: .3, gain: g * .2, pan: p }, d); },
      flutter(t, g, p, d) { const n = 6 + (Math.random() * 4 | 0); for (let k = 0; k < n; k++) nz(t + k * .036, { dur: .03, f0: 1800, q: 1.5, gain: g * .06, pan: p + k * .03 }, d); },
      crackle(t, g, p, d) { const n = 2 + (Math.random() * 5 | 0); for (let k = 0; k < n; k++) nz(t + Math.random() * .6, { dur: .018, type: 'highpass', f0: rnd(2200, 3600), gain: g * rnd(.04, .1), pan: -.3 }, d); },
      scratch(t, g, p, d) { nz(t, { dur: .22, f0: 2500, q: 1.5, gain: g * .06, pan: p, rough: 10 }, d); nz(t + .3, { dur: .3, f0: 2700, q: 1.5, gain: g * .06, pan: p, rough: 12 }, d); },
      stepfar(t, g, p, d) { const n = 2 + (Math.random() * 2 | 0); for (let k = 0; k < n; k++) nz(t + k * .55, { dur: .14, type: 'lowpass', f0: 190, gain: g * .32, pan: p + k * .12 }, d); },
      whisper(t, g, p, d) { const side = p < 0 ? -.9 : .9; nz(t, { dur: .85, f0: 1800, f1: 2500, q: 3, gain: g * .07, pan: side, rough: 12 }, d); },
      hum3(t, g, p, d) { [4, 2, 0].forEach((dg, i) => tone(t + i * .62, { type: 'triangle', f: hz(dg, 'day', -2) * .982, dur: .7, gain: g * .03, att: .12, lp: 520, pan: -.6 }, d)); }   // somebody humming the tune, a little flat
    };

    // ---- a room's ambience: a few running layers and a list of things that happen now and then
    let scene = null, curName = '', curBeat = false, roomIx = 0, dark = false, playing = false;
    function recipe(name, beat) {
      const b = BASE[mode()] || BASE.day, r = ROOM[name] || {}, out = { air: r.air, hum: r.hum, wind: Math.max(b.wind || 0, r.wind || 0), water: r.water, rumble: r.rumble, ev: (b.ev || []).concat(r.ev || []) };
      out.ev = out.ev.filter(e => (e[3] !== 'F' || scary()) && !(beat && PERCUSSIVE[e[0]]));
      return out;
    }
    function loop(dest, type, f, q) { const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q || .7; const g = ac.createGain(); s.connect(fl); fl.connect(g); g.connect(dest); s.start(0, Math.random()); return { s, fl, g }; }
    function lfo(rate, depth, param) { const o = ac.createOscillator(); o.frequency.value = rate; const g = ac.createGain(); g.gain.value = depth; o.connect(g); g.connect(param); o.start(); return o; }
    function makeScene(name, beat, t) {
      const R = recipe(name, beat), g = ac.createGain(), live = []; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(1, t + 2.5); g.connect(amb);
      if (R.air) { const a = loop(g, 'lowpass', R.air[0]); a.g.gain.value = R.air[1] * .12; live.push(a.s); }
      if (R.hum) { [1, 2].forEach(m => { const o = ac.createOscillator(); o.frequency.value = R.hum[0] * m; const og = ac.createGain(); og.gain.value = R.hum[1] * (m === 1 ? .05 : .012); o.connect(og); og.connect(g); o.start(); live.push(o); }); }
      if (R.wind) { const w = loop(g, 'bandpass', 420, 3); w.g.gain.value = R.wind * .11; live.push(w.s, lfo(.07, 150, w.fl.frequency), lfo(.113, R.wind * .06, w.g.gain)); }
      if (R.water) { const w = loop(g, 'bandpass', 700, .7); w.g.gain.value = R.water * .035; live.push(w.s, lfo(.31, R.water * .02, w.g.gain)); }
      if (R.rumble) { const w = loop(g, 'lowpass', 90); w.g.gain.value = R.rumble * .5; live.push(w.s, lfo(.19, R.rumble * .15, w.g.gain)); }
      const gens = R.ev.map(e => ({ kind: e[0], every: e[1], gain: e[2], exact: e[3] === 'X', next: t + (e[4] != null ? e[4] : e[3] === 'X' ? e[1] : e[1] * rnd(.3, 1)) }));
      return { name, g, live, gens, end(at) { try { g.gain.cancelScheduledValues(at); g.gain.setValueAtTime(g.gain.value, at); g.gain.linearRampToValueAtTime(.0001, at + 2); } catch (e) { } live.forEach(n => { try { n.stop(at + 2.1); } catch (e) { } }); this.gens = []; } };
    }
    function setScene(name, beat) { const t = ac.currentTime; if (scene) scene.end(t); scene = makeScene(name, beat, t); curName = name; curBeat = !!beat; log.push(['scene', name, mode()]); }

    // ---- title music: the theme on a music box over a slow bass, round and round, bar by bar
    let title = null;
    function box(t, f, vol, dest) { tone(t, { f, dur: 1.3, gain: vol, att: .003 }, dest); tone(t, { f: f * 3, dur: .35, gain: vol * .14, att: .002 }, dest); }
    function bar(t, k, vol, m, o) {
      o = o || {}; const d = o.dest || mus, root = ROOT[k];
      MEL[k].forEach((dg, i) => { if (dg == null || (o.skip != null && o.skip === k * 6 + i)) return; let f = hz(dg, m); if (o.flat && k === 15) f *= .9439; box(t + i * EIGHTH + (o.limp && i % 2 ? .03 : 0), f, vol, d); });
      if (o.thin) return;
      tone(t, { type: 'triangle', f: hz(root, m, -2), dur: BAR * .95, gain: vol * .9, att: .03, lp: 500 }, d);
      [2, 4].forEach((b, j) => { tone(t + b * EIGHTH, { f: hz(root + 2, m, -1), dur: .5, gain: vol * .22, att: .01 }, d); tone(t + b * EIGHTH, { f: hz(root + 4, m, -1), dur: .5, gain: vol * .18, att: .01, pan: j ? .25 : -.25 }, d); });
    }

    // ---- the pump: looks a little way ahead on the context clock and schedules what falls inside
    function pump(horizon) {
      const now = ac.currentTime; horizon = horizon == null ? now + 1.2 : horizon;
      if (scene && playing) scene.gens.forEach(gn => {
        if (gn.next < now - .05) gn.next = now + (gn.exact ? gn.every : gn.every * rnd(.2, .8));   // the clock stood still (page hidden): do not play the backlog
        while (gn.next < horizon) { EV[gn.kind](gn.next, gn.gain, rnd(-.8, .8), scene.g); gn.next += gn.exact ? gn.every : gn.every * rnd(.55, 1.45); }
      });
      if (title) {
        if (title.next < now - .05) title.next = now + .1;
        while (title.next < horizon) { const k = title.bar % 16, lap = Math.floor(title.bar / 16); bar(title.next, k, LEVEL.title, 'day', { dest: title.g, flat: lap % 2 === 1 }); title.next += BAR; title.bar++; }   // every second time round, the last note lands a semitone low
      }
    }
    let timer = 0; if (!env.offline) timer = setInterval(() => { if (ac.state === 'running') pump(); }, 400);

    // ---- frights
    let fr = { slot: 0, kind: null, done: true }, hushed = false;
    function planFright(name, ix) { let h = 0; for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0; fr = { slot: 3 + h % 3, kind: FRIGHTS[ix % FRIGHTS.length], done: false }; }
    const FR = {
      slam(t) { const p = Math.random() < .5 ? -.7 : .7; nz(t, { dur: .4, type: 'lowpass', f0: 150, gain: 1.1, pan: p }); nz(t, { dur: .3, f0: 620, f1: 380, q: .8, gain: .55, pan: p }); nz(t, { dur: .05, type: 'highpass', f0: 1800, gain: .12, pan: p }); tone(t, { f: 64, f1: 40, dur: .55, gain: .5, pan: p }); [.12, .2, .31].forEach(d => nz(t + d, { dur: .05, f0: 900, q: 1, gain: .3, pan: p })); },
      behind(t) { const p = Math.random() < .5 ? -.9 : .9; nz(t, { dur: .1, type: 'lowpass', f0: 260, gain: .8, pan: p }); nz(t, { dur: .08, f0: 1300, q: 1.5, gain: .12, pan: p }); nz(t + .28, { dur: .75, f0: 600, f1: 1000, q: 1.3, gain: .36, pan: p, rough: 16 }); },
      hush(t) { hushed = true; hush.gain.cancelScheduledValues(t); hush.gain.setTargetAtTime(.04, t, .12); }
    };
    function unhush(t, thud) { if (!hushed) return; hushed = false; hush.gain.cancelScheduledValues(t); hush.gain.setTargetAtTime(1, t, .5); if (thud) { nz(t, { dur: .22, type: 'lowpass', f0: 110, gain: .45 }); tone(t, { f: 50, dur: .35, gain: .25 }); } }

    const api = {
      log, LEVEL, pump, EV, FR,
      get scene() { return scene && scene.name; }, get fright() { return fr; },
      // a new room has been folded: its air comes up while the eyes are still shut
      room(name, beat, ix) {
        roomIx = ix || 0; planFright(name, roomIx);
        if (playing) { setScene(name, beat); const t = ac.currentTime; [0, .22, .5, .86].forEach((d, i) => nz(t + d, { dur: .16, f0: 1700 + i * 260, f1: 900 + i * 200, q: 1.2, gain: .05, pan: i % 2 ? .4 : -.4, rough: 8 })); }
        else { curName = name; curBeat = !!beat; }
      },
      // the time of day or the Gentle setting changed under the same room
      skin() { if (playing && curName) setScene(curName, curBeat); },
      play(on) { playing = !!on; const t = ac.currentTime; amb.gain.cancelScheduledValues(t); amb.gain.setTargetAtTime(on ? LEVEL.amb * (dark ? 1.25 : 1) : 0, t, .6); if (on && curName && (!scene || scene.name !== curName)) setScene(curName, curBeat); },
      // eyes shut (v true) and open again: a sheet folding over, and the house a little nearer the ear in the dark
      fold(v, s) {
        const t = ac.currentTime; dark = !!v; s = s || {};
        if (playing) amb.gain.setTargetAtTime(LEVEL.amb * (v ? 1.25 : 1), t, .3);
        if (v) { nz(t, { dur: .2, f0: 1900, f1: 520, q: .9, gain: .13, rough: 9 }); nz(t + .16, { dur: .06, type: 'lowpass', f0: 200, gain: .12 }); }
        else nz(t, { dur: .17, f0: 700, f1: 2300, q: .9, gain: .1, rough: 8 });
        if (!v) unhush(t, true);
        if (!scary() || s.forced || fr.done || !playing) return;
        if (s.n + 1 >= fr.slot && v && fr.kind === 'hush') { fr.done = true; FR.hush(t); log.push(['fright', 'hush', curName]); }
        else if (s.n >= fr.slot && !v && fr.kind && fr.kind !== 'hush' && !curBeat) { fr.done = true; FR[fr.kind](t + .55); log.push(['fright', fr.kind, curName]); }
        else if (s.n >= fr.slot + 2) fr.done = true;
      },
      title(on) {
        const t = ac.currentTime;
        if (on && !title) { const g = ac.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(1, t + 1.2); g.connect(mus); title = { g, next: t + .15, bar: 0 }; log.push(['title', 1]); if (!env.offline) pump(); }
        else if (!on && title) { const g = title.g; title = null; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .5); setTimeout(() => { try { g.disconnect(); } catch (e) { } }, 4000); log.push(['title', 0]); }
      },
      // four bars of the theme between rooms; each room gets the next four. missing: a note the night leaves out.
      phrase(vol, missing, ix) { const t = ac.currentTime + .05, m = mode(), k0 = ((ix || 0) % 4) * 4; for (let k = 0; k < 4; k++) bar(t + k * BAR, k0 + k, vol || LEVEL.phrase, m, { thin: k % 2 === 1, skip: missing >= 0 && scary() ? k0 * 6 + [0, 2, 4, 6, 8, 9, 12][missing % 7] : null, limp: m === 'night' }); log.push(['phrase', k0, m]); },
      // the whole theme once, at the end of the shift
      theme(vol) { const t = ac.currentTime + .3; for (let k = 0; k < 16; k++) bar(t + k * BAR, k, vol || LEVEL.end, 'day', {}); log.push(['theme']); },
      // puzzle cues: the same two shapes everywhere, so they can be learnt
      solved() { const t = ac.currentTime + .12, m = mode(); [0, 2, 4, 7].forEach((dg, i) => box(t + i * .1, hz(dg, m), .035, fx)); log.push(['solved']); },
      locked() { const t = ac.currentTime + .05; tone(t, { type: 'triangle', f: 392, f1: 370, dur: .14, gain: .05, lp: 1200 }); tone(t + .15, { type: 'triangle', f: 330, f1: 300, dur: .22, gain: .05, lp: 1200 }); },
      page() { const t = ac.currentTime; nz(t, { dur: .32, f0: 2600, f1: 1300, q: 1, gain: .18, rough: 12, pan: -.2 }); nz(t + .27, { dur: .07, f0: 1500, q: 1.4, gain: .12, pan: .2 }); },
      // a door: the latch, and a moment later it closing behind you
      fold(p) { const t = ac.currentTime + .02; nz(t, { dur: .5, type: 'bandpass', f0: 1500, f1: 3600, q: 1.4, gain: .055, pan: p }); for (let k = 0; k < 4; k++) nz(t + .1 + k * .12, { dur: .05, type: 'highpass', f0: 2800 + k * 400, gain: .04, pan: p }); },
      foldAway(p) { const t = ac.currentTime + .02; nz(t, { dur: .3, type: 'bandpass', f0: 2400, f1: 700, q: 2, gain: .05, pan: p }); tone(t + .26, { f: 120, f1: 80, dur: .12, gain: .03, pan: p }); },
      foldUp(p) { const t = ac.currentTime + .02; nz(t, { dur: .42, type: 'bandpass', f0: 600, f1: 3000, q: 2.2, gain: .06, pan: p }); },
      foldOpen(p) { const t = ac.currentTime + .02; nz(t, { dur: .09, type: 'highpass', f0: 1800, gain: .09, pan: p }); tone(t, { f: 210, f1: 130, dur: .16, gain: .05, pan: p }); nz(t + .1, { dur: .5, type: 'bandpass', f0: 3200, f1: 1400, q: 1.2, gain: .04, pan: p }); for (let k = 0; k < 3; k++) nz(t + .42 + k * .3, { dur: .1, type: 'bandpass', f0: 2400 - k * 300, gain: .028 - k * .007, pan: p }); },
      doorShut() { const t = ac.currentTime + .95; nz(t, { dur: .2, type: 'lowpass', f0: 170, gain: .16 }); tone(t, { f: 72, f1: 52, dur: .25, gain: .07 }); nz(t + .07, { dur: .04, type: 'highpass', f0: 2400, gain: .05 }); tone(t + .08, { f: 410, f1: 300, dur: .09, gain: .04 }); },
      step() {
        const t = ac.currentTime, k = FLOOR[curName], v = rnd(.85, 1.15), p = (tk ^= 1) ? .08 : -.08;
        if (k === 'wet') { nz(t, { dur: .16, f0: 900, f1: 500, q: .8, gain: .2 * v, pan: p, rough: 8 }); nz(t, { dur: .06, type: 'lowpass', f0: 240, gain: .2 }); return; }
        if (k === 'paper') { nz(t, { dur: .1, f0: 2400 * v, f1: 1400, q: 1, gain: .14, pan: p, rough: 7 }); nz(t, { dur: .06, type: 'lowpass', f0: 260, gain: .2 }); return; }
        nz(t, { dur: .07, type: 'lowpass', f0: 300 * v, gain: .6, pan: p }); nz(t + .06, { dur: .05, f0: 650 * v, q: 1, gain: .25, pan: p });
        if (k === 'wax' && Math.random() < .35) tone(t + .03, { f: 1500 * v, f1: 1900 * v, dur: .07, gain: .012, att: .02 });
      },
      // just before a real fright the house holds its breath, so the hit lands in silence
      suck(secs) { const t = ac.currentTime; hush.gain.cancelScheduledValues(t); hush.gain.setValueAtTime(.02, t); hush.gain.setTargetAtTime(1, t + (secs || 1.4), .8); },
      // caught: your own pulse, slowing, while the room is folded back
      heart() { const t = ac.currentTime + 1.3; let at = 0; for (let k = 0; k < 6; k++) { const g = .2 * (1 - k * .12); tone(t + at, { f: 62, f1: 44, dur: .16, gain: g, att: .01 }); tone(t + at, { f: 186, f1: 120, dur: .12, gain: g * .5, att: .01 }); nz(t + at, { dur: .05, type: 'lowpass', f0: 380, gain: g * .5 }); tone(t + at + .17, { f: 54, f1: 40, dur: .2, gain: g * .7, att: .01 }); tone(t + at + .17, { f: 108, f1: 80, dur: .14, gain: g * .25, att: .01 }); at += .62 + k * .07; } log.push(['heart']); },
      stop() { clearInterval(timer); if (scene) scene.end(ac.currentTime); }
    };
    return api;
  };
  window.BlinkSound.ROOM = ROOM; window.BlinkSound.MEL = MEL; window.BlinkSound.LEVEL = LEVEL;
})();
