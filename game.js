/* BlinkFold (working title was ShutEye; save keys and globals keep the old name on purpose): Chapter 1, the ground floor. One law: while your eyes are open, nothing moves. */
(function () {
  'use strict';
  const T = THREE, A = window.Art, $ = id => document.getElementById(id);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const now = () => performance.now() / 1000;
  const VERSION = 'v9.15';   // shown in the game; bump on every release
  const TOUCH = window.matchMedia && matchMedia('(pointer:coarse)').matches;

  // ------------------------------------------------------------------ state
  const G = { played: {}, ix: 0, wrong: 0, ledger: 0, blinks: 0, caught: 0, elapsed: 0, mode: 'title', hasKey: false,
    yaw: 0, pitch: 0, x: 0, z: 0, walk: null, pending: null, bob: 0, stepAcc: 0, last: null, gaze: null, gazeT: 0,
    opts: { sound: true, sub: true, voice: 'airy', gentle: false }, heard: [], moths: {}, done: {} };
  // One shift, three phases: day (calm), night (eerie), dawn (calm again, but not quite right). One entry per room.
  const PHASES = ['day', 'day', 'day', 'day', 'day', 'day', 'night', 'night', 'night', 'dawn', 'dawn', 'day', 'day', 'day', 'day', 'night', 'night', 'night', 'night', 'night', 'dawn', 'dawn', 'dawn', 'day', 'day', 'day', 'day', 'day', 'day', 'day', 'day', 'day', 'night', 'night', 'night', 'night', 'night', 'night', 'dawn', 'dawn', 'dawn', 'dawn', 'day', 'day', 'day', 'day', 'day', 'day', 'day', 'day', 'night', 'night', 'night', 'night', 'night', 'night', 'night', 'night', 'night', 'dawn', 'dawn', 'dawn', 'dawn', 'dawn', 'dawn', 'dawn'];   // ground floor, then upstairs
  const phase = () => PHASES[G.ix] || 'day';
  const gentle = () => !!G.opts.gentle;                                   // the Gentle setting softens the frights
  const light = () => phase() !== 'night';                                // daylight look and sound
  const fright = () => phase() !== 'day' && !gentle();                    // stings, creeping, wrong details
  const torn = () => phase() === 'night' || (phase() === 'dawn' && !gentle()); // the tall figure is the Tenant, not the Lodger
  // Thomas (v9.12): the wallpaper stays plain for the first twelve rooms, then gets a step stranger every twelve rooms (0 to 5)
  const weird = () => G.ix < 12 ? 0 : Math.min(5, 1 + Math.floor((G.ix - 12) / 12));
  const lookKey = () => phase() + (phase() === 'dawn' && gentle() ? '-gentle' : '');
  const lookKey2 = () => lookKey() + ':' + weird() + (gentle() ? 'g' : '');   // what the textures were drawn for
  const src = { key: false, btn: false, palm: false, face: false };
  const B = { phase: 'open', t: 0, shutT: 0, target: null, stepped: false, spoke: false, creepAt: 7, forced: 0, onDark: null, line: null, caught: false, lineId: null, lineT: 0, heard: null };
  const keys = {}, RAD = Math.PI / 180;
  const P = { sx: 0, sy: 0, ax: 0, ay: 0 };   // which way the house is being tipped by a swipe or a key, for Pour
  let room = null;

  function save() { try { localStorage.setItem('shuteye.v1', JSON.stringify({ v: 2, ix: G.ix, rid: ROOM_IDS[G.ix], wrong: G.wrong, ledger: G.ledger, blinks: G.blinks, caught: G.caught, elapsed: Math.round(G.elapsed), opts: G.opts, moths: G.moths, done: G.done, aims: G.aims, cats: G.cats, keeps: G.keeps, played: G.played })); } catch (e) { } }
  function load() { try { return JSON.parse(localStorage.getItem('shuteye.v1') || 'null'); } catch (e) { return null; } }

  // ------------------------------------------------------------------ how each phase is lit, and what the House says in it
  const DAY = { clear: 0xf3ead8, theme: '#f3ead8', hemi: [0xfff6e6, 0xcdb898, .27, 1], spot: [0xffedc8, .72], pt: .45, glow: 0xfff0c0, glow2: 0xfff0c0, glowK: .5, beyond: 0xfff3d0 };
  const DAWN = Object.assign({}, DAY, { clear: 0xf4e4d8, theme: '#f4e4d8', hemi: [0xffe6da, 0xc4aaa0, .22, 1], spot: [0xffdcc4, .7] });
  const SKIN = {
    day: DAY,
    night: { clear: 0x0a0806, theme: '#0e0b09', hemi: [0x8d7c68, 0x2a1c12, 0, 1], spot: [0xffe0ad, 1], pt: 1, glow: 0xb7cc66, glow2: 0x9bb34a, glowK: 1, beyond: 0x000000 },
    dawn: Object.assign({}, DAWN, { glow: 0xb7cc66, glow2: 0x9bb34a, glowK: .8, beyond: 0x0a0806 }), // what is behind the door has not caught up with the morning
    'dawn-gentle': DAWN
  };
  const sk = () => SKIN[lookKey()];
  // The calm House says the same things at the same moments, in a kinder voice. Keyed by the night line.
  const CALM_WORDS = {
    'There you are. Keep them shut a moment. I can only stretch when nobody is watching.': 'Good morning. Keep them closed a moment, and breathe. I like to stretch while your eyes are closed.',
    'Take your key and walk your floor. I have bills to send.': 'There is your key. Take your time. Though the afternoons here are short.',
    'Something came closer. Things in this house are fond of attention.': 'Something came closer. Things here lean toward whoever looked at them last.',
    'You are the new caretaker. The last one never learned to close his eyes properly.': 'You are the new caretaker. There is nothing to hurry for. Look, then close your eyes.',
    'Nothing in here ignores a good long look.': 'Choose one thing. Look at it kindly, then close your eyes.',
    'Whatever you saw last misses you the most.': 'Whatever you saw last will come a little nearer.',
    'The House speaks only in the dark. Stay shut to listen.': 'The House speaks only while your eyes are closed. Close them, and listen.',
    'That was the Lodger. After dark it becomes the Tenant, and it is not so friendly.': 'That is the Lodger. It folded itself, years ago, and stayed.',
    'Closer. You asked for that, you know.': 'It came closer. It likes being looked at.',
    'It will want that back.': 'It does not mind. It was keeping the key warm for you.',
    'It cannot move while you stare at it. Nor can I. We have that in common.': 'It only moves while your eyes are closed. So do I. We are both a little shy.',
    'I do not want it to reach you. I only want your rounds done by morning.': 'Leave it a little room. It nestles, and then I have to tidy up.',
    'Closer. It cannot move while you watch it.': 'A little closer. It holds still while you watch.',
    'The key, off its neck. It did not move.': 'The key, from around its neck. It held still for you.',
    'It is standing in the doorway.': 'The Lodger is standing in the doorway.',
    'Locked. The key hangs around its neck.': "Locked. The key hangs around the Lodger's neck.",
    'The Long Hall. The way out is at the far end. It has always been at the far end.': 'The Long Hall. The door is far away. Let it come to you.',
    'Oh. It came along. Those two were glued together once.': 'Oh, the Lodger came along. It wanted to see you off.',
    'You have moved it before. It comes when it is looked at.': 'You know how to move it. Look, then close your eyes.',
    'It is here. Open your eyes. Open the door.': 'It is here. Open your eyes when you are ready.',
    'There. Doors are loyal to whoever looked at them last.': 'There. The door heard you. Each breath brings it closer.',
    'Do you hear a second sheet of paper? No. Neither do I.': 'In. And out. The hall is folding itself shorter.',
    'I want nothing from you but your rounds. Believe that.': 'Almost. You are doing nothing, and doing it well.',
    'You cannot walk to it. So do not walk.': 'You cannot walk to it. So stop walking, and close your eyes.',
    'The floor is torn away. The door is a long way off.': 'The floor stops here. The door is a long way off.',
    'Ground floor, walked. The guest rooms are upstairs. Do try to look at everything.': 'Ground floor, walked. The guest rooms are upstairs, whenever you are ready.',
    'Too close. Let me fold that back for you. I have kept one small thing for my trouble.': 'It has nestled right up to you. Let me set the room back. One of the portraits has dozed off, I see.',
    'Again.': 'Breathe in.', 'I am still here.': 'And out.', 'Go on.': 'No hurry.', 'I am the house.': 'Good morning. I am the house.'
  };
  // Dawn: the House is kind again, and slightly off. Gentle takes the edge off the door.
  const DAWN_WORDS = {
    'The Long Hall. The way out is at the far end. It has always been at the far end.': 'Morning again. See, nothing happened. The door is at the far end. Let it come to you.',
    'There. Doors are loyal to whoever looked at them last.': 'There. Each breath brings it closer. Just like yesterday.',
    'Do you hear a second sheet of paper? No. Neither do I.': 'In. And out. That rustling is only the Lodger. It is only ever the Lodger.',
    'I want nothing from you but your rounds. Believe that.': 'Almost. You are doing so well. You hardly need your eyes at all.',
    'It is here. Open your eyes. Open the door.': 'It is here. Open your eyes when you are ready. Open the door.',
    'Oh. It came along. Those two were glued together once.': 'Oh. It has not folded itself back yet. Give it a moment. Close your eyes once more.',
    'Do not keep your eyes closed for long. It takes that as an invitation.': 'Do not close your eyes too long. It has not finished being the Tenant.',
    'Ground floor, walked. The guest rooms are upstairs. Do try to look at everything.': 'Ground floor, walked. A lovely morning. The guest rooms are upstairs. They have not had their morning yet.',
    'Too close. Let me fold that back for you. I have kept one small thing for my trouble.': 'It only wanted to nestle. It has forgotten how. Let me set the room back.',
    'I am still here.': 'I am still here.'
  };
  const DAWN_GENTLE = {
    'Oh. It came along. Those two were glued together once.': 'Oh, the Lodger came along. It is itself again. It wanted to see you off.',
    'Too close. Let me fold that back for you. I have kept one small thing for my trouble.': 'It has nestled right up to you. Let me set the room back.',
    'Ground floor, walked. The guest rooms are upstairs. Do try to look at everything.': 'Ground floor, walked. A lovely morning. The guest rooms are upstairs, whenever you are ready.'
  };
  const tr = text => { const p = phase(); if (p === 'night') return text; return (p === 'dawn' && ((gentle() && DAWN_GENTLE[text]) || DAWN_WORDS[text])) || CALM_WORDS[text] || text; };

  // ------------------------------------------------------------------ sound (all synthesised)
  const Snd = (function () {
    const MIX = .4, DUCK = .6;   // music and effects sit permanently under the House's voice (about 8 dB down); while it speaks they only dip a little more
    let ac = null, master, duckG, noise, ambGain, busE, busC, padGain, duckT = 0, duckOn = false, X = null, pend = null;   // X: sound.js (room ambience, theme, foley, frights), made once the audio is
    const bedE = () => !light() ? 1 : fright() ? .3 : 0; // at dawn the night's hum has not quite left
    // iOS stops the audio clock whenever a system sheet comes up (the motion-sensor question, a call, the app switcher) and does not always start it again
    // v9.4.4: nothing plays while the game is out of sight (app switched away, screen locked); it all comes back on return
    let away = false;
    function goAway() {
      if (away) return; away = true;
      try { if (ac && ac.state === 'running') { const p = ac.suspend(); p && p.catch && p.catch(() => { }); } } catch (e) { }
      try { if (window.speechSynthesis && (speechSynthesis.speaking || speechSynthesis.pending)) speechSynthesis.pause(); } catch (e) { }
    }
    function comeBack() {
      if (!away || document.hidden) return; away = false; lastClock = -1; stalls = 0; wakeAudio();
      try { if (window.speechSynthesis && speechSynthesis.paused) speechSynthesis.resume(); } catch (e) { }
    }
    document.addEventListener('visibilitychange', () => { if (document.hidden) goAway(); else comeBack(); });
    window.addEventListener('pagehide', goAway); document.addEventListener('freeze', goAway);
    window.addEventListener('pageshow', () => { if (!document.hidden) comeBack(); });
    function wakeAudio(e) { if (away || document.hidden) return; if (ac && ac.state !== 'running' && stalls >= 3 && e && e.type) { rebuildAudio(); return; }   // a touch, and it has stayed stopped: start again from nothing, inside the touch
      if (ac && ac.state !== 'running') { try { const p = ac.resume(); p && p.catch && p.catch(() => { }); } catch (e) { } } }
    ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'keydown'].forEach(ev => document.addEventListener(ev, wakeAudio, true));
    window.addEventListener('pageshow', wakeAudio); window.addEventListener('focus', wakeAudio);
    // v6.4: Thomas lost all sound mid-session on iPhone until he restarted the game. A watchdog: if the audio clock has stopped (or the context was
    // closed) while the game is in front, first suspend and resume it; if it is still stopped, throw the whole sound graph away and build a new one.
    let lastClock = -1, stalls = 0;
    function rebuildAudio() { try { ac.onstatechange = null; if (ac.state !== 'closed') { const p = ac.close(); p && p.catch && p.catch(() => { }); } } catch (e) { } ac = null; X = null; vOut = null; stalls = 0; lastClock = -1; Snd.rebuilt = (Snd.rebuilt || 0) + 1; init(); wakeAudio(); }
    setInterval(() => {
      if (!ac || document.hidden || away) return; const t = ac.currentTime;
      if (ac.state !== 'closed' && t !== lastClock) { lastClock = t; stalls = 0; return; }
      stalls++;
      if (ac.state === 'closed' || (stalls >= 3 && ac.state === 'running')) { rebuildAudio(); return; }   // merely suspended: only a touch may restart it (see wakeAudio)
      try { const p = ac.state === 'running' ? ac.suspend().then(() => ac.resume()) : ac.resume(); p && p.catch && p.catch(() => { }); } catch (e) { }
    }, 1500);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) wakeAudio(); });
    function init() {
      if (ac) { wakeAudio(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      ac = new AC(); ac.onstatechange = () => { if (ac.state !== 'running' && !document.hidden && !away) setTimeout(wakeAudio, 250); }; master = ac.createGain(); master.gain.value = G.opts.sound ? MIX : 0;
      const comp = ac.createDynamicsCompressor(); duckG = ac.createGain(); master.connect(duckG); duckG.connect(comp); comp.connect(ac.destination);
      const len = ac.sampleRate * 2; noise = ac.createBuffer(1, len, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const s = ac.createBufferSource(); s.buffer = noise; s.loop = true; const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 170;
      busE = ac.createGain(); busE.gain.value = bedE(); busE.connect(master); busC = ac.createGain(); busC.gain.value = light() ? 1 : 0; busC.connect(master);
      ambGain = ac.createGain(); ambGain.gain.value = .22; s.connect(lp); lp.connect(ambGain); ambGain.connect(busE); s.start();
      const o = ac.createOscillator(); o.frequency.value = 51; const og = ac.createGain(); og.gain.value = .018; o.connect(og); og.connect(busE); o.start();
      // calm bed: soft air and a slow open chord that swells while your eyes are closed
      const s2 = ac.createBufferSource(); s2.buffer = noise; s2.loop = true; const lp2 = ac.createBiquadFilter(); lp2.type = 'lowpass'; lp2.frequency.value = 520; const ag = ac.createGain(); ag.gain.value = .035; s2.connect(lp2); lp2.connect(ag); ag.connect(busC); s2.start();
      padGain = ac.createGain(); padGain.gain.value = .55; const plp = ac.createBiquadFilter(); plp.type = 'lowpass'; plp.frequency.value = 1400; padGain.connect(plp); plp.connect(busC);
      [[146.83, .05, .07], [220, .04, .11], [293.66, .032, .05], [369.99, .02, .09], [440, .014, .13]].forEach((v, i) => {
        const po = ac.createOscillator(); po.type = i < 2 ? 'triangle' : 'sine'; po.frequency.value = v[0]; po.detune.value = (i % 2 ? 4 : -4);
        const pg = ac.createGain(); pg.gain.value = v[1]; const lfo = ac.createOscillator(); lfo.frequency.value = v[2]; const lg = ac.createGain(); lg.gain.value = v[1] * .6; lfo.connect(lg); lg.connect(pg.gain);
        po.connect(pg); pg.connect(padGain); po.start(); lfo.start();
      });
      try { X = window.BlinkSound ? window.BlinkSound(ac, master, noise, { phase, fright }) : null; if (X && pend) X.room(pend[0], pend[1], pend[2]); } catch (e) { X = null; }
    }
    function out(pan) { const g = ac.createGain(); if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = clamp(pan || 0, -1, 1); g.connect(p); p.connect(master); } else g.connect(master); return g; }
    function rough(n) { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = Math.sin(Math.PI * i / (n - 1)) * (.35 + Math.random() * .65); a[0] = 0; a[n - 1] = 0; return a; }
    function nz(o) {
      if (!ac) return; const t = ac.currentTime + (o.t || 0) + .01, s = ac.createBufferSource(); s.buffer = noise; s.loop = true;
      const f = ac.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.f0, t); if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur); f.Q.value = o.q || 1;
      const g = out(o.pan);
      if (o.rough) { const c = rough(o.rough); for (let i = 0; i < c.length; i++) c[i] *= o.gain; g.gain.setValueCurveAtTime(c, t, o.dur); }
      else { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(o.gain, t + (o.att || .008)); g.gain.exponentialRampToValueAtTime(.0001, t + o.dur); }
      s.connect(f); f.connect(g); s.start(t, Math.random() * 1.5); s.stop(t + o.dur + .06);
    }
    function tone(o) {
      if (!ac) return; const t = ac.currentTime + (o.t || 0) + .01, s = ac.createOscillator(); s.type = o.type || 'sine'; s.frequency.setValueAtTime(o.f, t); if (o.f1) s.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
      const g = out(o.pan); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(o.gain, t + (o.att || .005)); g.gain.exponentialRampToValueAtTime(.0001, t + o.dur);
      let dest = g; if (o.lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = o.lp; f.connect(g); dest = f; }
      s.connect(dest); s.start(t); s.stop(t + o.dur + .06);
    }
    const near = d => clamp(1.5 / (1 + d * .3), .22, 1);
    const E5 = 659.26, F5 = 698.46, G5 = 783.99, A5 = 880, B5 = 987.77, C6 = 1046.5, D6 = 1174.66, E6 = 1318.51;
    const TUNE = [E5, A5, C6, B5, A5, E5, G5, F5, E5, A5, C6, E6, D6, B5, A5];
    const D5 = 587.33, Fs5 = 739.99, TUNE_C = [D5, Fs5, A5, B5, A5, Fs5, E5, D5, Fs5, A5, D6, B5, A5, Fs5, D5];
    let vOut = null;
    return {
      init,
      get ctx() { return ac; }, wake: () => wakeAudio(), get x() { return X; }, get beds() { return [busE, busC]; },
      // sound.js, by name: Snd.fx('page'). Quietly does nothing before the first tap or if the file is missing.
      fx(name, a, b, c) { if (name === 'room') pend = [a, b, c]; if (!X || !X[name]) return false; try { X[name](a, b, c); } catch (e) { } return true; },
      // the recorded voice has its own way out: above everything else, never ducked, with a gentle limiter that only catches peaks (v7.7: eased from 2.2 and a hard limiter, which made it harsh)
      voiceOut() { if (!vOut) { vOut = ac.createGain(); vOut.gain.value = 1.4; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = .003; lim.release.value = .15; vOut.connect(lim); lim.connect(ac.destination); } return vOut; },
      // while the House is speaking, everything else drops well back so the voice carries. secs is a backstop in case the device never says it has finished.
      ducked() { return !!duckOn; },
      duck(v, secs) { duckOn = !!v; clearTimeout(duckT); if (!ac) return; duckG.gain.setTargetAtTime(v ? DUCK : 1, ac.currentTime, v ? .06 : .35); if (v) duckT = setTimeout(() => this.duck(false), (secs || 6) * 1000); },
      flick(pan) { nz({ dur: .14, f0: 2100, f1: 900, q: 1.2, gain: .06, pan }); },
      setOn(v) { if (ac) master.gain.setTargetAtTime(v ? MIX : 0, ac.currentTime, .05); },
      setSkin() { if (!ac) return; busE.gain.setTargetAtTime(bedE(), ac.currentTime, .4); busC.gain.setTargetAtTime(light() ? 1 : 0, ac.currentTime, .4); if (X) X.skin(); },
      dark(v) { if (ac) { ambGain.gain.setTargetAtTime(v ? .6 : .22, ac.currentTime, .25); padGain.gain.setTargetAtTime(v ? 1 : .55, ac.currentTime, .9); if (X) X.fold(v, { n: room ? room.n : 0, forced: now() < B.forced || G.mode !== 'play' }); } },
      slide(pan, d) { const g = near(d) * (light() ? .32 : .55); nz({ dur: .78, f0: 650, f1: 2700, q: .9, gain: g, pan, rough: 26 }); for (let k = 0; k < 5; k++) nz({ t: .45 + Math.random() * .45, dur: .03, type: 'highpass', f0: 3400, gain: g * .5, pan }); },
      strain(pan) { nz({ dur: .22, f0: 500, f1: 800, q: 2, gain: .12, pan }); },
      drag(pan, d) { const g = near(d);
        if (!torn()) { nz({ dur: .9, f0: 900, f1: 1900, q: .8, gain: g * .3, pan, rough: 22 }); [0, .16, .3].forEach(t => nz({ t: .25 + t, dur: .09, f0: 1500, q: 1.2, gain: g * .16, pan })); return; }
        nz({ dur: 1.25, type: 'lowpass', f0: 520, f1: 240, q: 2, gain: g * .8, pan, rough: 34 }); tone({ f: 60, f1: 41, dur: 1.0, gain: g * .4, pan }); for (let k = 0; k < 7; k++) nz({ t: .1 + Math.random() * 1, dur: .04, type: 'bandpass', f0: 1500, q: 3, gain: g * .35, pan }); },
      haul(pan, d) { const g = near(d * .5) * (light() ? .55 : 1); nz({ dur: 1.7, type: 'lowpass', f0: 150, f1: 90, q: 1, gain: g * 1.1, pan, rough: 30 }); nz({ dur: 1.3, f0: 500, f1: 1800, q: .8, gain: g * .35, pan, rough: 30 }); nz({ t: .3, dur: 1.1, type: 'lowpass', f0: 380, q: 3, gain: g * .28, pan: -pan * .5, rough: 22 }); },
      step() { if (X) { X.step(); return; } nz({ dur: .07, type: 'lowpass', f0: 280, gain: .13 }); },
      ping() { tone({ f: 2093, dur: .7, gain: .12 }); tone({ t: .09, f: 3136, dur: .9, gain: .1 }); },
      rattle() { if (X) X.locked(); [0, .09, .2].forEach(t => nz({ t, dur: .06, type: 'lowpass', f0: 520, gain: .3 })); },
      creak() { if (light()) { tone({ type: 'triangle', f: 110, f1: 150, dur: .6, gain: .04, lp: 700 }); nz({ dur: .5, f0: 700, f1: 1000, q: 5, gain: .035 }); return; } tone({ type: 'sawtooth', f: 88, f1: 172, dur: .75, gain: .09, lp: 900 }); nz({ dur: .7, f0: 700, f1: 1200, q: 6, gain: .08 }); },
      sting() { if (!fright()) { [D5, Fs5, A5, D6].forEach((f, i) => { tone({ t: i * .11, f, dur: 2.4, gain: .07, att: .01, pan: i % 2 ? .3 : -.3 }); tone({ t: i * .11, f: f * 2, dur: .8, gain: .012, att: .01 }); }); return; } if (X) X.suck(1.2); [110, 116.5, 233.1, 659, 698].forEach((f, i) => tone({ type: 'sawtooth', f, f1: f * .97, dur: 1.7, gain: .13, att: .004, lp: 2400, pan: i % 2 ? .4 : -.4 })); nz({ dur: .55, f0: 1400, f1: 300, q: .6, gain: .9, rough: 16 }); tone({ f: 46, dur: 1.4, gain: .5 }); },
      latch(up) { if (up && X) X.solved(); nz({ dur: .08, type: 'lowpass', f0: 420, gain: .4 }); tone({ t: .07, f: up ? 520 : 310, f1: up ? 790 : 200, dur: .3, gain: .1 }); nz({ t: .1, dur: .05, type: 'highpass', f0: 2600, gain: .08 }); },
      // the House has finished speaking: for anyone lying face-down, who cannot see that it has
      done() { tone({ t: .25, f: 1318.5, dur: .5, gain: .05, att: .01 }); tone({ t: .37, f: 987.8, dur: .7, gain: .04, att: .01 }); },
      swap(a, b) { nz({ dur: .5, f0: 700, f1: 2600, q: .9, gain: .3, pan: a, rough: 20 }); nz({ t: .12, dur: .5, f0: 2600, f1: 700, q: .9, gain: .3, pan: b, rough: 20 }); tone({ t: .5, f: 880, dur: .5, gain: .05 }); },
      // the lock that is a clock, heard in the dark: loud enough to count under the House's talk
      bell(f) { tone({ f, dur: 1.1, gain: .34, att: .003 }); tone({ f: f * 2.76, dur: .5, gain: .08, att: .002 }); },
      knock(f) { tone({ type: 'triangle', f, f1: f * .82, dur: .22, gain: .6, att: .002 }); nz({ dur: .05, type: 'lowpass', f0: f * 1.5, gain: .45 }); },
      tock() { tone({ f: 620, f1: 480, dur: .12, gain: .55, att: .002 }); nz({ dur: .04, type: 'highpass', f0: 2400, gain: .4 }); },
      foot(pan, d) { const g = near(d); nz({ t: .35, dur: .16, type: 'lowpass', f0: 240, gain: g * .5, pan }); nz({ t: .42, dur: .3, f0: 1400, q: 2, gain: g * .12, pan, rough: 10 }); },
      // the house leans, and whatever is loose goes to the low side and fetches up against something
      lean(pan, far) { tone({ type: 'sawtooth', f: 70, f1: 52, dur: 1.1, gain: .12, lp: 500, pan: pan * .5 }); if (!far) { nz({ dur: .25, f0: 500, q: 2, gain: .1, pan }); return; } const T = Math.min(1.3, .3 + far * .22); nz({ dur: T, type: 'lowpass', f0: 300, f1: 160, q: 1, gain: .9, pan, rough: 28 }); nz({ dur: T, f0: 900, f1: 1900, q: .8, gain: .3, pan, rough: 28 }); nz({ t: T, dur: .14, type: 'lowpass', f0: 200, gain: 1.1, pan }); tone({ t: T, f: 58, dur: .4, gain: .5, pan }); },
      tick() { tone({ f: 1900, dur: .05, gain: .07, att: .002 }); nz({ dur: .03, type: 'highpass', f0: 3000, gain: .08 }); },
      // something made of paper, breathing: only ever in one ear
      breath(pan, vol) { nz({ dur: .95, f0: 480, f1: 900, q: 1.3, gain: .13 * vol, pan, rough: 18 }); nz({ t: 1.15, dur: 1.05, f0: 820, f1: 420, q: 1.3, gain: .09 * vol, pan, rough: 18 }); },
      snip(at) { const pan = at == null ? Math.random() * 1.6 - .8 : at;
        if (light() && !(fright() && Math.random() < .3)) { const f = 2300 + Math.random() * 900, n = 2 + (Math.random() * 3 | 0); for (let k = 0; k < n; k++) tone({ t: k * .13, f: f * (k % 2 ? 1.12 : 1), f1: f * 1.3, dur: .09, gain: .022, att: .01, pan }); return; }
        nz({ dur: .05, f0: 4200, q: 9, gain: .07, pan }); nz({ t: .13, dur: .05, f0: 3700, q: 9, gain: .06, pan }); },
      scratch() { nz({ dur: .4, f0: 2500, q: 1.5, gain: .2, rough: 14 }); },
      box(vol, missing) { if (X) { X.phrase(vol, missing, G.ix); return; } const c = light(); (c ? TUNE_C : TUNE).forEach((f, i) => { if (i === missing && fright()) return; const t = c ? i * .52 : i * .43 + (i % 2) * .03; tone({ t, f, dur: 1.2, gain: vol, att: .003 }); tone({ t, f: f * 3, dur: .35, gain: vol * .14, att: .002 }); }); }
    };
  })();
  function buzz(p) { try { navigator.vibrate && navigator.vibrate(fright() ? p : 15); } catch (e) { } }

  // ------------------------------------------------------------------ the House's voice: heard only in the dark
  // Recorded lines (voice/lines.js, made by tools/voice.js): the optional "Natural" House voice, used only when G.opts.natural is true; the phone's own voice is the default and the fallback. one audio file per room, fetched as the room is folded, played through Web Audio.
  const Rec = (function () {
    const I = window.ShutEyeVoice || null, bufs = {}, wait = {}; let cur = null, want = [];
    function need(g) {
      const ac = Snd.ctx; if (!I || !I.files[g] || bufs[g] || wait[g] || !ac || G.opts.natural !== true) return;   // nothing is downloaded unless the Natural voice is chosen
      wait[g] = fetch(I.files[g]).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(a => new Promise((ok, no) => ac.decodeAudioData(a, ok, no))).then(b => { delete wait[g]; if (want.indexOf(g) >= 0) bufs[g] = b; }).catch(() => { delete wait[g]; });
    }
    function stop() { if (cur) { const s = cur; cur = null; try { s.stop(); } catch (e) { } } }
    return {
      ok: !!I, stop, get busy() { return !!cur; }, has: t => !!(I && I.lines[t]), missed: [], played: 0, stalled: 0,
      keep(list) { if (list) want = list; Object.keys(bufs).forEach(g => { if (want.indexOf(g) < 0) delete bufs[g]; }); want.forEach(need); },
      play(text, onend, stalled) {
        const L = I && I.lines[text], ac = Snd.ctx; if (I && !L && this.missed.indexOf(text) < 0) { this.missed.push(text); console.warn('[voice] no Natural recording, phone voice used: ' + text + ' (re-run node tools/voice.js)'); }
        if (!L || !ac || !bufs[L[0]]) { if (L) need(L[0]); return false; }
        if (ac.state !== 'running') { Snd.wake(); return false; }
        stop(); const s = ac.createBufferSource(); s.buffer = bufs[L[0]]; s.connect(Snd.voiceOut());   // always at her own speed (the night slow-down lowered and dragged the recorded voice)
        s.onended = () => { if (cur === s) { cur = null; onend(); } }; s.start(0, Math.max(0, L[1] - .03), L[2] + .08); cur = s; this.played++;
        const t0 = ac.currentTime; setTimeout(() => { if (cur === s && ac.currentTime - t0 < .1) { stop(); this.stalled++; if (stalled) stalled(text); } }, 450);   // started, but the clock is not moving: nothing is coming out
        return true;
      }
    };
  })();
  const Voice = (function () {
    // Hosted outside Claude, the House speaks with the device's own speech voice. Inside a Claude artifact it still uses Claude's.
    let tts = null, waiting = false, cur = null, unlocked = false; const sub = $('sub');
    const SS = window.speechSynthesis && window.SpeechSynthesisUtterance ? window.speechSynthesis : null;
    try { if (window.claude && window.claude.use) { waiting = true; window.claude.use('tts').then(t => { tts = t; waiting = false; }).catch(() => { waiting = false; }); } } catch (e) { waiting = false; }
    const LIKED = ['Daniel', 'Arthur', 'Malcolm', 'Oliver', 'Google UK English Male', 'Moira', 'Karen', 'Samantha'];
    function list() {
      if (!SS) return [];
      let v = []; try { v = SS.getVoices().filter(x => /^en/i.test(x.lang)); } catch (e) { }
      const rank = x => { const k = LIKED.findIndex(n => x.name.indexOf(n) === 0); return (k < 0 ? 50 : k) + (/GB/i.test(x.lang) ? 0 : 10) + (/compact|eloquence/i.test(x.voiceURI || '') ? 100 : 0); };
      return v.sort((a, b) => rank(a) - rank(b)).slice(0, 8);
    }
    function chosen() { const v = list(); return v.find(x => x.name === G.opts.sysVoice) || v[0] || null; }
    if (SS) { try { SS.getVoices(); SS.addEventListener && SS.addEventListener('voiceschanged', () => { if (window.__syncVoice) window.__syncVoice(); }); } catch (e) { } }
    // v8.0: a line is never cut off by the eyes opening, a room loading or the next line. One line speaks at a time.
    // v9.15 (Thomas: "some text was not being spoken"): lines that arrive while one is speaking wait in a queue, in order, and every one is spoken
    // (it used to keep only the newest, so a quick second blink threw a line away while its words were still shown). Only stop() cuts: a new build, the voice switch.
    let pend = [], gen = 0, poll = null, keep = null;
    const est = t => 1.4 + t.length * .085;   // seconds a line takes at the House's slow rate: the fallback when the device never says it has finished
    function finished(g) {
      if (g !== gen) return; gen++; cur = null; clearInterval(poll); poll = null; Snd.duck(false); if (B.phase === 'shut') Snd.done();
      while (pend.length && performance.now() - pend[0].t > 45000) pend.shift();   // only something left waiting very long (a paused game) is dropped
      const p = pend.shift(); if (p && G.opts.sound) play(p.text);
    }
    function busy() { return !!cur || Rec.busy; }
    function speak(text, vol) {
      try {
        if (vol === 0) { const u = new SpeechSynthesisUtterance(text); u.volume = 0; keep = u; SS.speak(u); return; }   // the silent unlock: not a line
        if (SS.speaking || SS.pending) SS.cancel();   // only something of ours that already finished (or a stuck engine) can be left here
        const u = new SpeechSynthesisUtterance(text), v = chosen(), g = ++gen;
        if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-GB';
        u.rate = light() ? .8 : .82; u.pitch = !light() ? .6 : fright() ? .86 : 1; u.volume = vol == null ? 1 : vol; cur = u; // keep a reference: Safari drops utterances that get collected
        Snd.duck(true, 2.5 + text.length * .11); u.onend = u.onerror = () => { if (cur === u) finished(g); };
        // iOS Safari does not always send onend: watch the engine, and give up well past the line's own length
        const t0 = performance.now(), lim = est(text) * 2000 + 3000; let heard = false; clearInterval(poll);
        poll = setInterval(() => { if (cur !== u) { clearInterval(poll); return; } const on = SS.speaking || SS.pending; if (on) heard = true; const el = performance.now() - t0; if ((heard && !on && el > 600) || (!heard && el > 2500) || el > lim) finished(g); }, 300);
        SS.speak(u);
      } catch (e) { finished(gen); }
    }
    function play(text) {
      sub.textContent = text; sub.classList.toggle('on', document.body.classList.contains('shut'));   // a line that waited into open eyes is shown again in the room, not in the dark
      if (G.opts.natural === true) {
        const g = ++gen; cur = { rec: text };
        if (Rec.play(text, () => finished(g), t => { if (g !== gen) return; if (!tts && !waiting && SS) { cur = null; speak(t); } else finished(g); })) { Snd.duck(true, 30); return; }
        cur = null; gen++;
      }
      if (tts) { const g = ++gen; cur = { tts: text }; Snd.duck(true, 2 + text.length * .09); try { const p = tts.speak(text, { voice: G.opts.voice, rate: light() ? .85 : .9, language: 'en' }); p && p.then ? p.then(() => finished(g), () => finished(g)) : setTimeout(() => finished(g), est(text) * 1000); } catch (e) { finished(g); } }
      else if (!waiting && SS) speak(text);
    }
    return {
      get system() { return !tts && !waiting && !!SS; },
      get claude() { return !!tts || waiting; },
      get busy() { return busy(); }, get waiting() { return pend.length ? pend[pend.length - 1].text : null; },
      list, chosen,
      unlock() { if (unlocked || !this.system) return; unlocked = true; speak(' ', 0); }, // iOS only lets a page speak after a tap has started it once
      sample(rec) { if (!G.opts.sound) return; this.stop(); const t = tr('I am the house.'); if (rec) { Rec.play(t, () => { }); return; } if (this.system) speak(t); },
      say(text) {
        text = tr(text);
        if (!G.opts.sound) { sub.textContent = text; sub.classList.add('on'); return; }
        if (busy()) { if (!pend.some(p => p.text === text)) pend.push({ text, t: performance.now() }); if (pend.length > 4) pend.shift(); return; }   // wait in turn for the line being spoken
        play(text);
      },
      release() { sub.classList.remove('on'); },   // eyes open: the dark's subtitle goes (the words are shown again in the room), the voice carries on
      stop() {
        sub.classList.remove('on'); pend = []; gen++; cur = null; clearInterval(poll); poll = null; Snd.duck(false); Rec.stop();
        try { if (tts) { const p = tts.stop(); p && p.catch && p.catch(() => { }); } } catch (e) { }
        try { SS && SS.cancel(); } catch (e) { }
      }
    };
  })();

  // ------------------------------------------------------------------ renderer
  let canvas = $('view');
  // v9.4.3: on an iPad Home Screen app the first WebGL context can come back already lost (WebKit bug: getShaderPrecisionFormat
  // returns null). A canvas keeps a lost context for good, so every try gets a fresh canvas, and WebGL 1 is tried too.
  let renderer = null;
  const fresh = () => { const c = canvas.cloneNode(false); canvas.parentNode.replaceChild(c, canvas); canvas = c; return c; };
  const TRIES = [{ antialias: true, powerPreference: 'high-performance' }, { antialias: true }, { antialias: false, gl1: true }, { antialias: false, powerPreference: 'low-power', gl1: true }];
  TRIES.forEach((o, i) => {
    if (renderer) return;
    const c = i ? fresh() : canvas, opt = Object.assign({}, o); delete opt.gl1;
    try {
      let ctx = null;
      if (o.gl1) { ctx = c.getContext('webgl', Object.assign({ alpha: false, depth: true, stencil: true, premultipliedAlpha: true, preserveDrawingBuffer: false }, opt)) || c.getContext('experimental-webgl', opt); if (!ctx || ctx.isContextLost()) throw new Error('WebGL 1 context ' + (ctx ? 'lost' : 'refused')); }
      renderer = new T.WebGLRenderer(Object.assign({ canvas: c }, opt, ctx ? { context: ctx } : {}));
    } catch (e) { if (window.__bootErr) window.__bootErr('WebGL try ' + (i + 1) + ': ' + (e && e.message || e)); }
  });
  if (!renderer && window.__glFail) window.__glFail();
  if (renderer && window.__bootErrClear) window.__bootErrClear();
  renderer.outputEncoding = T.sRGBEncoding; renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; 
  const scene = new T.Scene(); scene.fog = new T.Fog(0x000000, 7, 24);
  const cam = new T.PerspectiveCamera(66, 1, .05, 60); cam.rotation.order = 'YXZ';
  const ray = new T.Raycaster();
  function resize() {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.fov = w < h ? 80 : 62; cam.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  // ------------------------------------------------------------------ shared textures and builders
  let Tex = null; const mkTex = () => ({ wall: A.wall(3), wall2: A.wall(8, '#b9b08e', 'rgba(111,127,58,.24)'), wall3: A.wall(12, '#c2ae8e', 'rgba(110,44,24,.22)'), wall4: A.wall(15, '#b9b08e', 'rgba(162,71,42,.20)'), wall5: A.wall(18, '#c2ae8e', 'rgba(111,127,58,.24)'), wall6: A.wall(21, '#cbbd99', 'rgba(111,127,58,.22)'), wall7: A.wall(24, '#b9b08e', 'rgba(110,44,24,.20)'), wall8: A.wall(27, '#c2ae8e', 'rgba(162,71,42,.20)'), glow: A.glow(), blob: A.blob(), mote: A.mote(), floor: A.floor(5), ceil: A.ceiling(), bone: A.card('#d8ccae', 4), wood: A.card('#7a5334', 6), panel: A.panel(), torn: A.tornEdge(), crease: A.crease() });
  let artCache = {};
  // put the chosen skin on everything that is drawn or lit. The room itself is rebuilt by whoever calls this.
  let curLook = null;
  function applySkin() {
    const k = light() ? 'calm' : 'eerie', S = sk(); curLook = lookKey2();
    if (Tex) { Object.keys(Tex).forEach(n => Tex[n].dispose()); Object.keys(artCache).forEach(n => artCache[n].tex.dispose()); }
    A.setSkin(k, { fig: torn() ? 'torn' : 'lodger', wrong: phase() === 'night' || fright() ? 'holes' : 'asleep', open: phase() === 'dawn' && fright(), weird: weird(), eyes: !gentle() }); Tex = mkTex(); artCache = {};
    renderer.setClearColor(S.clear); scene.fog.color.set(S.clear).convertSRGBToLinear();
    dustSkin(); document.body.dataset.phase = phase();
    document.body.classList.toggle('calm', k === 'calm'); $('themeColor').setAttribute('content', S.theme);
    $('begin').textContent = G.ix > 0 ? 'Go back on shift' : 'Begin the day shift';
    Snd.setSkin();
  }
  function art(name, arg) { const k = name + (arg == null ? '' : ':' + arg); return artCache[k] || (artCache[k] = A[name](arg)); }
  function rep(t, rx, ry) { const c = t.clone(); c.needsUpdate = true; c.wrapS = c.wrapT = T.RepeatWrapping; c.repeat.set(rx, ry || 1); return c; }
  function mat(map, o) { return new T.MeshPhongMaterial(Object.assign({ map, specular: 0x000000, shininess: 0, side: T.DoubleSide }, o || {})); }
  function cutMesh(a, shadow) {
    const geo = new T.PlaneGeometry(a.W, a.H); geo.translate(0, a.H / 2 - a.pad, 0);
    const m = new T.Mesh(geo, mat(a.tex, { alphaTest: .5 }));
    if (shadow !== false) { m.castShadow = true; m.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: a.tex, alphaTest: .5 }); }
    return m;
  }
  function addWall(g, x1, z1, x2, z2, tex, h) {
    h = h || 3; const len = Math.hypot(x2 - x1, z2 - z1), m = new T.Mesh(new T.PlaneGeometry(len, h), mat(rep(tex, len / 3, 1)));
    m.position.set((x1 + x2) / 2, h / 2, (z1 + z2) / 2); m.rotation.y = -Math.atan2(z2 - z1, x2 - x1); m.receiveShadow = true; g.add(m); return m;
  }
  function flat(g, w, d, x, y, z, map, up) { const m = new T.Mesh(new T.PlaneGeometry(w, d), mat(map)); m.rotation.x = up ? Math.PI / 2 : -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = !up; g.add(m); return m; }
  function shell(g, x0, x1, z0, z1, tex) {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    flat(g, w, d, cx, 0, cz, rep(Tex.floor, w / 2, d / 2)); flat(g, w, d, cx, 3, cz, rep(Tex.ceil, w / 2, d / 2), true);
    addWall(g, x0, z0, x1, z0, tex); addWall(g, x1, z0, x1, z1, tex); addWall(g, x1, z1, x0, z1, tex); addWall(g, x0, z1, x0, z0, tex);
    [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].forEach(p => { const s = new T.Mesh(new T.BoxGeometry(.05, 3, .05), mat(Tex.bone)); s.position.set(p[0], 1.5, p[1]); g.add(s); });
  }
  function deco(g, a, x, y, z, rot, shadow) { const m = cutMesh(a, !!shadow); m.userData.a = a; m.position.set(x, y, z); m.rotation.y = rot || 0; m.userData.h = a.H - a.pad * 2; g.add(m); return m; }
  function standing(a, rot) {
    const n = new T.Group(), m = cutMesh(a); m.rotation.y = rot || 0; n.add(m);
    const b = new T.Mesh(new T.CircleGeometry(Math.min(.28, a.W * .4), 18), mat(Tex.bone)); b.rotation.x = -Math.PI / 2; b.position.y = .006; b.scale.y = .6; b.rotation.z = rot || 0; b.receiveShadow = true; n.add(b);
    n.add(under(Math.max(.5, a.W * 1.25), Math.max(.34, a.W * .6), rot));
    return n;
  }
  // Soft shadows that cost nothing: a blurred patch under anything that stands, and a slip of shade behind anything hung on a wall.
  // Neither can be looked at or touched, so they never change what a tap or a glance lands on.
  const noHit = () => { };
  function under(w, d, rot) {
    const m = new T.Mesh(new T.PlaneGeometry(w, d), new T.MeshBasicMaterial({ map: Tex.blob, transparent: true, depthWrite: false, opacity: light() ? .34 : .6 }));
    m.rotation.x = -Math.PI / 2; m.rotation.z = rot || 0; m.position.y = .004; m.renderOrder = 1; m.raycast = noHit; return m;
  }
  function slip(m) {
    const a = m.userData.a; if (!a || a.W * a.H > 6) return m;
    const s = new T.Mesh(m.geometry, new T.MeshBasicMaterial({ map: a.tex, color: 0x1a0f06, transparent: true, alphaTest: .05, depthWrite: false, opacity: light() ? .2 : .42 }));
    s.position.set(.022, -.034, -.021); s.renderOrder = 1; s.raycast = noHit; m.add(s); return m;
  }
  function hanging(a, y) {
    const n = new T.Group(), m = cutMesh(a); m.position.y = y; n.add(m);
    const len = 3 - (y + a.H - a.pad * 2), th = new T.Mesh(new T.BoxGeometry(.012, len, .012), new T.MeshBasicMaterial({ color: 0x1d1712 })); th.position.y = 3 - len / 2; n.add(th);
    return n;
  }
  function lights(g, o) {
    const S = sk();
    g.add(new T.HemisphereLight(S.hemi[0], S.hemi[1], (o.amb == null ? .5 : o.amb) * S.hemi[3] + S.hemi[2]));
    const s = new T.SpotLight(S.spot[0], (o.spot[6] || 1.1) * S.spot[1], 16, o.spot[7] || 1.05, .65, 1.1); s.position.set(o.spot[0], o.spot[1], o.spot[2]); s.target.position.set(o.spot[3], o.spot[4], o.spot[5]);
    s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -.0015; s.shadow.camera.near = .5; s.shadow.camera.far = 16; g.add(s); g.add(s.target); g.userData.lamp = s; s.userData.base = s.intensity;
    (o.points || []).forEach(p => { const l = new T.PointLight(light() && p[3] === 0x9bb34a ? S.glow : p[3], p[4] * S.pt, p[5], 1.6); l.position.set(p[0], p[1], p[2]); g.add(l); });
  }
  // ---- dressing helpers
  const H2 = Math.PI / 2;
  // things hung flat on the four walls of a box room: n/s take x, e/w take z, then the height of the bottom edge
  function walls(g, x0, x1, z0, z1) {
    return { n: (a, x, y) => slip(deco(g, a, x, y, z0 + .03, 0)), s: (a, x, y) => slip(deco(g, a, x, y, z1 - .03, Math.PI)), e: (a, z, y) => slip(deco(g, a, x1 - .03, y, z, -H2)), w: (a, z, y) => slip(deco(g, a, x0 + .03, y, z, H2)) };
  }
  function glow(g, x, y, z, size, k) {
    const m = new T.Sprite(new T.SpriteMaterial({ map: Tex.glow, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: (light() ? .2 : .7) * (k || 1), fog: false }));
    m.scale.set(size, size, 1); m.position.set(x, y, z); g.add(m); return m;
  }
  function table(g, x, z, w, d, h) {
    const top = new T.Mesh(new T.BoxGeometry(w, .06, d), mat(Tex.wood)); top.position.set(x, h, z); top.castShadow = top.receiveShadow = true; g.add(top);
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(c => { const l = new T.Mesh(new T.BoxGeometry(.08, h, .08), mat(Tex.wood)); l.position.set(x + c[0] * (w / 2 - .08), h / 2, z + c[1] * (d / 2 - .08)); l.castShadow = true; g.add(l); });
  }
  function lay(g, a, x, y, z, rot) { const m = new T.Mesh(new T.PlaneGeometry(a.W, a.H), mat(a.tex, { alphaTest: .5 })); m.rotation.set(-H2, 0, rot || 0); m.position.set(x, y, z); m.receiveShadow = true; m.userData.flat = true; g.add(m); return m; }
  function blocker(R, x, z, r) { return thing(R, { id: 'block', node: new T.Group(), x, z, r, lookable: false }); }
  // A loose board wired to a door latch: the door (in the north wall) stands open only while something heavy is on the board.
  function boardPuzzle(R, o) {
    const g = R.group, a = art('door', o.num), hw = a.W / 2 - a.pad; lay(g, art('board'), o.x, .012, o.z, o.rot || 0);
    const back = new T.Mesh(new T.PlaneGeometry(a.W - a.pad * 2 - .06, a.H - a.pad * 2 - .04), new T.MeshBasicMaterial({ color: sk().beyond })); back.position.set(o.dx, (a.H - a.pad * 2) / 2, o.dz + .012); g.add(back);
    const hinge = new T.Group(), leaf = cutMesh(a, false); leaf.position.x = hw; hinge.add(leaf); hinge.position.set(o.dx - hw, 0, o.dz + .035); g.add(hinge);
    const d = { id: 'door', lookable: false, x: o.dx, z: o.dz, reach: 2.0, solid: false, far: 'The door at the far end.',
      use() { if (!R.weighted) { Snd.rattle(); caption(o.latched, 4200); return; } Snd.creak(); if (R.id === 'kitchen') G.ledger = Math.max(G.ledger, 1); if (R.id === 'stairs') G.ledger = Math.max(G.ledger, 4); nextRoom(); } };
    [leaf, back].forEach(m => { m.userData.thing = d; R.hits.push(m); });
    const on = p => Math.hypot(p.x - o.x, p.z - o.z) < .62; let ang = 0, cap = null, wasLight = false;
    R.tick = () => {
      const me = on(G), it = o.heavy.some(t => !t.gone && on(t)), w = me || it, lt = !w && o.light.some(on);
      if (w !== !!R.weighted) { R.weighted = w; Snd.latch(w); cap = w ? (it ? o.sayIt : o.sayMe) : o.sayOff; }
      if (lt && !wasLight) cap = o.tooLight; wasLight = lt;
      R.itOn = it; if (it) R.wasOn = true; if (me && !it) R.meOn = true;
      if (cap && B.phase === 'open' && G.mode === 'play') { caption(cap, 4200); cap = null; }
      ang += ((R.weighted ? -1.5 : 0) - ang) * .14; hinge.rotation.y = ang;
    };
  }
  function newRoom(id) { return { id, group: new T.Group(), things: [], hits: [], walk: [], n: 0, said: {}, tenant: null, idle: 0 }; }
  function thing(R, o) {
    const t = Object.assign({ lookable: true, step: 1.3, min: .95, reach: 1.7, moved: 0, hang: false, r: .3, solid: true }, o);
    t.node.position.x = t.x; t.node.position.z = t.z; if (!t.node.parent) R.group.add(t.node);
    (t.hitNodes || [t.node]).forEach(n => n.traverse(m => { if (m.isMesh && !m.userData.thing) { m.userData.thing = t; R.hits.push(m); } }));
    R.things.push(t); return t;
  }
  function trail(R, x0, z0, x1, z1) {
    const L = Math.hypot(x1 - x0, z1 - z0), m = new T.Mesh(new T.PlaneGeometry(.42, L), new T.MeshBasicMaterial({ map: rep(Tex.crease, 1, L / .9), transparent: true, depthWrite: false, opacity: light() ? .5 : .75, color: 0xb4a48c }));
    m.rotation.x = -Math.PI / 2; const p = new T.Group(); p.add(m); p.position.set((x0 + x1) / 2, .012 + R.things.length * .0001, (z0 + z1) / 2); p.rotation.y = Math.atan2(x1 - x0, z1 - z0); R.group.add(p);
  }
  const posOf = t => t.host || t;
  const distTo = t => { const p = posOf(t); return Math.hypot(p.x - G.x, p.z - G.z); };
  const panOf = t => { const p = posOf(t), dx = p.x - G.x, dz = p.z - G.z, d = Math.hypot(dx, dz) || 1; return (dx * Math.cos(G.yaw) - dz * Math.sin(G.yaw)) / d; };
  function faceMe(t) { t.node.rotation.y = Math.atan2(G.x - t.x, G.z - t.z); }
  function makeTenant(R, x, z, parent) {
    const n = new T.Group(); n.add(cutMesh(art('tenant')));
    if (parent) parent.add(n);
    const t = { id: 'tenant', isTenant: true, active: !parent, node: n, x, z, step: 1.5, min: .55, r: .5 };
    return t;
  }

  // ------------------------------------------------------------------ the one rule in this chapter: Approach
  function approach(t) {
    if (!t || t.gone || t.fixed || t.ng === 2) return 0;
    let nx = t.x, nz = t.z;
    if (t.rail) nz = Math.min(t.stopZ, t.z + t.step);
    else {
      const dx = G.x - t.x, dz = G.z - t.z, d = Math.hypot(dx, dz); let mv = Math.min(t.step, d - t.min); t.bumped = null; if (mv < .05) return 0;
      (t.bumps || []).forEach(o => {   // v8.4: a thing stops against another thing, or (o.pushed) shoves it along ahead of itself, never onto the guest
        if (o.gone) return; const rr = t.r + o.r, ox = o.x - t.x, oz = o.z - t.z, b = (ox * dx + oz * dz) / d, c = ox * ox + oz * oz - rr * rr, q = b * b - c;
        let hit; if (c <= 0) { if (b <= 0) return; hit = 0; } else { if (q < 0 || b < 0) return; hit = b - Math.sqrt(q); }
        if (hit >= mv) return; t.bumped = o; let push = 0;
        if (o.pushed) { const od = Math.hypot(G.x - o.x, G.z - o.z); push = Math.max(0, Math.min(mv - hit, od - o.pushed)); if (push > .02) { o.x += dx / d * push; o.z += dz / d * push; const w0 = room.walk && room.walk[0]; if (w0) { o.x = Math.max(w0.x0 + .1, Math.min(w0.x1 - .1, o.x)); o.z = Math.max(w0.z0 + .1, Math.min(w0.z1 - .1, o.z)); } o.node.position.x = o.x; o.node.position.z = o.z; o.moved++; t.shoved = o; } else push = 0; }
        mv = Math.max(0, hit) + push;
      });
      if (mv < .05) return 0; nx += dx / d * mv; nz += dz / d * mv;
    }
    const moved = Math.hypot(nx - t.x, nz - t.z); if (moved < .05) return 0;
    if (!t.hang && !t.rail) trail(room, t.x, t.z, nx, nz);
    t.x = nx; t.z = nz; t.node.position.x = nx; t.node.position.z = nz; t.moved++;
    return moved;
  }

  // ------------------------------------------------------------------ upstairs, the House has more rules
  // Neglect: whatever you have not had in view since your eyes last opened goes pale, then is put away, leaving its outline.
  // Have the outline in view when you blink and it is back.
  const NG_OP = [1, .5, .16];
  function setNg(t, n) {
    const was = t.ng || 0; if (was === n) return; t.ng = n;
    t.node.traverse(m => {
      if (!m.isMesh) return; const M = m.material, u = m.userData;
      if (u.at == null) { u.at = M.alphaTest || 0; u.sh = m.castShadow; u.op = M.opacity; }
      M.transparent = n > 0 || u.op < 1; M.opacity = u.op * NG_OP[n]; M.alphaTest = n ? Math.min(u.at, .06) : u.at; M.depthWrite = n < 2; m.castShadow = u.sh && n < 2; M.needsUpdate = true;
    });
    if (t.isTenant) t.active = n < 2;
  }
  function inView(t) { const p = posOf(t); v3.set(p.x, t.eyeY == null ? 1.1 : t.eyeY, p.z).project(cam); return v3.z < 1 && Math.abs(v3.x) < .96 && Math.abs(v3.y) < 1.05; }
  function neglectUpdate() { const L = room.things; for (let i = 0; i < L.length; i++) { const t = L[i]; if (t.ngOn && !t.seen && inView(t)) t.seen = true; } }
  function neglectStep(R) {
    let went = 0, back = 0;
    R.things.forEach(t => { if (!t.ngOn || t.gone) return; const was = t.ng || 0, n = t.seen ? 0 : Math.min(2, was + 1); if (n === 2 && was !== 2) went++; if (n === 0 && was === 2) { back++; t.cameBack = (t.cameBack || 0) + 1; } setNg(t, n); t.seen = false; });
    if (went) { Snd.flick(0); R.went = (R.went || 0) + went; } if (back) { Snd.slide(0, 2); R.back = (R.back || 0) + back; }
  }
  function ngd(R, m) { return thing(R, { id: 'dress', node: m, x: m.position.x, z: m.position.z, lookable: false, solid: false, ngOn: true, eyeY: m.position.y + (m.userData.h || .6) / 2 }); }
  // Exchange: the last two things you looked at (of the ones that can be muddled) trade places.
  function swap(a, b) {
    const ax = a.x, az = a.z; a.x = b.x; a.z = b.z; b.x = ax; b.z = az;
    [a, b].forEach(t => { t.node.position.x = t.x; t.node.position.z = t.z; t.moved++; });
  }
  // Pour: the house leans the way the device leans, and whatever is loose slides until something stops it.
  function pour(R, dx, dz) {
    const L = R.things.filter(t => t.loose && !t.gone), Bx = R.pourBox; let far = 0;
    L.sort((a, b) => (b.x * dx + b.z * dz) - (a.x * dx + a.z * dz));   // the ones furthest downhill go first
    L.forEach(t => {
      let d = 0; const ox = t.x, oz = t.z;
      for (; d < 14; d += .05) {
        const nx = t.x + dx * .05, nz = t.z + dz * .05;
        if (nx < Bx.x0 + t.r || nx > Bx.x1 - t.r || nz < Bx.z0 + t.r || nz > Bx.z1 - t.r) break;
        if (R.things.some(o => o !== t && o.solid && !o.gone && !o.hang && Math.hypot(nx - o.x, nz - o.z) < t.r + o.r)) break;
        t.x = nx; t.z = nz;
      }
      if (d > .1) { t.node.position.x = t.x; t.node.position.z = t.z; t.moved++; far = Math.max(far, d); if (t.solid !== false) trail(R, ox, oz, t.x, t.z); }
    });
    return far;
  }
  function pourUpdate(ts) {
    let dx = 0, dy = 0;
    if (P.sx || P.sy) { dx = P.sx; dy = P.sy; P.sx = P.sy = 0; }
    else if (room.tilt && !room.slideDark && tiltLive() && B.lean0 && ts > .5) {
      // v9.7 (Waxed Floor): eyes held shut with the button: how far the phone has been leaned since the eyes shut. Worked out from where
      // gravity sits in the plane of the screen, so a small lean is enough. A lean has to be held a moment to count, and counts once.
      const l = leanNow(); let dr = l.roll - B.lean0.roll, dp = l.pitch - B.lean0.pitch; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); dp = Math.atan2(Math.sin(dp), Math.cos(dp));
      dx = dr / (11 * RAD); dy = dp / (15 * RAD);
      const m = Math.hypot(dx, dy); if (m < 1) { if (m < .55) B.pourKey = B.cand = ''; return; }
      const key = Math.abs(dx) > Math.abs(dy) ? 'x' + Math.sign(dx) : 'y' + Math.sign(dy);
      if (key === B.pourKey) return; if (key !== B.cand) { B.cand = key; B.candT = now(); return; } if (now() - B.candT < .4) return; B.pourKey = key;
    } else return;
    if (G.slideHint) { G.slideHint = false; coachPoint(''); } if (!G.opts.slid) { G.opts.slid = true; save(); }
    if (room.slideDark) { room.slideDark(dx, dy); return; }
    const sy = Math.sin(G.yaw), cy = Math.cos(G.yaw), wx = -sy * dy + cy * dx, wz = -cy * dy - sy * dx;
    const ax = Math.abs(wx) > Math.abs(wz) ? { x: Math.sign(wx), z: 0 } : { x: 0, z: Math.sign(wz) }, key = ax.x + ',' + ax.z;
    const self = !!room.pourSelf, far = self ? room.pourSelf(ax.x, ax.z) : room.pourMove ? room.pourMove(ax.x, ax.z) : pour(room, ax.x, ax.z); Snd.lean(clamp(dx * 3, -1, 1), far); buzz(far ? [30, 60, 30] : 10);
    const way = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'to your right' : 'to your left') : (dy > 0 ? 'away from you' : 'towards you');
    B.pourSaid = 'You tipped the room ' + way + '. ' + (self ? (far ? 'You slid that way until something stopped you. The marks on the floor show where from.' : 'You did not move: you were already up against something.') : far ? 'What was loose slid that way. The marks on the floor show where.' : 'Nothing slid: everything loose was already up against something.'); tip('The room tips ' + way + '.' + (self ? (far ? ' You slide.' : ' You stay put.') : far ? ' Something heavy slides.' : ' Nothing moves.'));
    room.pours = (room.pours || 0) + 1; if (far) room.slid = (room.slid || 0) + 1;
  }
  // v9.7: tilt is back, as an option, in the rooms that set R.tilt (Waxed Floor, Sloping Shelf). Nothing else reads the phone's motion.
  const tiltLive = () => G.sensor && !G.opts.noTilt && G.beta != null;
  function leanNow() { const b = G.beta * RAD, g = G.gamma * RAD, gx = Math.cos(b) * Math.sin(g), gy = Math.sin(b), gz = Math.cos(b) * Math.cos(g); return { roll: Math.atan2(gx, gy), pitch: Math.atan2(gz, gy) }; }
  function tip(text) { const e = $('tip'); if (!text) { e.classList.remove('on'); return; } e.textContent = text; e.classList.add('on'); }

  // ------------------------------------------------------------------ spare doors, and what is behind them
  // A door painted on a wall can be opened where it stands: the leaf folds aside and there is a shallow cupboard behind it.
  function openDoor(g, m, what, id) {
    const a = m.userData.a, ry = m.rotation.y, nx = Math.sin(ry), nz = Math.cos(ry), tx = Math.cos(ry), tz = -Math.sin(ry), h = a.H - a.pad * 2, w = a.W - a.pad * 2, px = m.position.x, py = m.position.y, pz = m.position.z;
    const back = new T.Mesh(new T.PlaneGeometry(w * .86, h * .94), new T.MeshBasicMaterial({ color: what === 'bricks' ? 0x6a4329 : 0x0a0806 })); back.position.set(px + nx * .006, py + h * .47, pz + nz * .006); back.rotation.y = ry; g.add(back);
    m.scale.x = .13; m.position.x = px - tx * w * .47 + nx * .02; m.position.z = pz - tz * w * .47 + nz * .02; Snd.creak();
    const put = (k, sc, y) => { const i = cutMesh(art.apply(null, [].concat(k)), false); i.scale.set(sc, sc, 1); i.position.set(px + nx * .014, py + (y || 0), pz + nz * .014); i.rotation.y = ry; g.add(i); return i; };
    if (what === 'bricks') { for (let r = 0; r < 9; r++) { const l = new T.Mesh(new T.PlaneGeometry(w * .86, .012), new T.MeshBasicMaterial({ color: 0x3b2a1d })); l.position.set(px + nx * .01, py + .2 + r * .22, pz + nz * .01); l.rotation.y = ry; g.add(l); } return null; }
    if (what === 'tenant') { put('tenant', .82); if (fright()) { setTimeout(() => { Snd.sting(); buzz([120, 50, 220]); }, 200); } return null; }
    if (what === 'mirror') { put('mirror', 1, .7); return null; }
    if (what === 'cat') { put('cat', 1, 0); return null; }
    if (what === 'eye') { put('eye', 2, 1.15); return null; }
    if (what === 'doors') { put(['door', 1], .62, 0); put(['door', 1], .3, 0).position.y += .001; return null; }
    if (what === 'echo') { put('echo', .95, 0); return null; }
    if (what === 'coats') { put('coatHooks', .7, 1.0); put('boots', .8, 0); return null; }
    if (what === 'moth') return G.moths[id] ? null : put('moth', 1, 1.15);
    return null;
  }
  const MOTHS = ['desk', 'parlour', 'dining', 'linen', 'stairs', 'attic', 'box', 'lamps', 'twelve', 'drawers', 'scales', 'boiler', 'music', 'gates', 'garden', 'bridge', 'hide', 'sizes'];
  const mothCount = () => MOTHS.filter(k => G.moths[k]).length;
  function takeMoth(id, mesh) { const firstMoth = !mothCount(); G.moths[id] = 1; if (firstMoth) doorFind('moth'); mesh.visible = false; save(); Snd.ping(); buzz(20); caption('A paper moth. It folds itself into your pocket. ' + mothCount() + ' of ' + MOTHS.length + '.', 4500); }
  const SECRET_SAY = { moth: 'You opened one of my spare doors. Nobody opens those. Put that back.', tenant: 'That cupboard was occupied. Do knock.', bricks: 'Bricks. I keep meaning to finish that one.', mirror: 'That one only has you in it.', cat: 'So that is where it goes.', eye: 'That one is mine. I was only looking.', doors: 'Doors behind doors. I had some left over.', echo: 'That is a spare of you. In case.', coats: 'Those are not yours. I am not sure whose they are. They were here when I was built.' };
  const SECRET_CAP = { tenant: 'Somebody is standing in the cupboard.', bricks: 'Bricks, behind the door.', eye: 'An eye, behind the door. It closes before yours do.', doors: 'Another door behind the door, and a smaller one painted on that.', echo: 'A paper cut-out, exactly your height. Somebody has been taking measurements.', mirror: 'A mirror, behind the door.', cat: 'The cat is in the cupboard. It looks at you as if you were the one in a cupboard.', coats: 'Coats and a pair of boots. Still damp.' };
  // e: an odd() door that comes and goes with the blinks. While it is there it can be opened, and then it stays.
  function secret(R, e, what, id) {
    const m = e.m; let open = false, item = null; e.secret = true;
    const d = { id: 'secret', lookable: false, solid: false, reach: 2.1, moved: 0, far: 'A door that was not there before.', get x() { return m.position.x; }, get z() { return m.position.z; },
      use() {
        if (open) { if (item && item.visible) takeMoth(id, item); else caption(what === 'moth' ? 'An empty cupboard. A little paper dust.' : SECRET_CAP[what]); return; }
        open = true; R.odds.splice(R.odds.indexOf(e), 1); R.opened = (R.opened || 0) + 1;
        const fx = d.x, fz = d.z; d.far = 'An open cupboard.'; Object.defineProperty(d, 'x', { value: fx }); Object.defineProperty(d, 'z', { value: fz });
        item = openDoor(R.group, m, what, id); if (item) { item.userData.thing = d; R.hits.push(item); }
        if (what !== 'moth') doorFind(what);
        R.aside = SECRET_SAY[what]; caption(what === 'moth' ? (item ? 'A cupboard. Something small is pinned inside.' : 'A cupboard. Empty. You have been here before.') : SECRET_CAP[what], 4200);
      } };
    m.userData.thing = d; R.hits.push(m); return d;
  }

  // ------------------------------------------------------------------ the House fidgets
  // Things that are there one blink and gone the next: dressing only. Nothing here can be used, looked into moving, or bumped into,
  // and nothing a puzzle needs is ever on the list. o: spots [[x,y,z,rot]..] it may move between, flip (may hang upside down),
  // off (starts away), shy (only ever in the corner of your eye), fig (a figure: frights only).
  function odd(R, m, o) {
    const e = Object.assign({ m, at: 0, fl: false }, o || {}); if (!e.spots) e.spots = [[m.position.x, m.position.y, m.position.z, m.rotation.y]];
    if (e.off || e.shy) m.visible = false; if (e.roam) pose(e); (R.odds || (R.odds = [])).push(e); return e;
  }
  function pose(e) { const s = e.spots[e.at], m = e.m; m.position.set(s[0], s[1] + (e.fl ? m.userData.h || 0 : 0), s[2]); if (m.userData.flat) return; m.rotation.y = s[3] || 0; m.rotation.z = e.fl ? Math.PI : 0; }
  function fidget(R) {
    const L = R.odds; if (!L) return;
    L.forEach(e => { if (e.roam && R.n >= 1) { e.at = (e.at + 1 + (Math.random() * (e.spots.length - 1) | 0)) % e.spots.length; pose(e); } });   // the cat
    if (R.n < 2 || (R.still && R.still())) return;   // the first blinks are left alone (v9.5: and the whole walk-through at the front desk): the rule has to be learned in a room that holds still
    const p = phase(), n = p === 'day' ? 1 : p === 'night' ? 3 : 2;
    const pool = L.filter(e => !e.shy && !e.roam && e !== R.lastOdd);
    const sd = pool.filter(e => e.secret && !e.m.visible)[0]; if (sd && Math.random() < .4) { sd.m.visible = true; pool.splice(pool.indexOf(sd), 1); R.lastOdd = sd; R.fidgets = (R.fidgets || 0) + 1; }
    for (let i = 0; i < n && pool.length; i++) {
      const e = pool.splice(Math.random() * pool.length | 0, 1)[0], m = e.m, ways = ['vis'];
      if (m.visible && e.spots.length > 1) ways.push('move'); if (m.visible && e.flip) ways.push('flip');
      const w = ways[Math.random() * ways.length | 0];
      if (w === 'vis') m.visible = !m.visible; else if (w === 'flip') e.fl = !e.fl; else e.at = (e.at + 1 + (Math.random() * (e.spots.length - 1) | 0)) % e.spots.length;
      if (w !== 'vis') pose(e); R.lastOdd = e; R.fidgets = (R.fidgets || 0) + 1;
    }
    L.forEach(e => { if (!e.shy) return; e.at = Math.random() * e.spots.length | 0; pose(e); e.seenT = 0; e.m.visible = (!e.fig || fright()) && Math.random() < (p === 'day' ? .45 : .75); });
  }
  // the shy ones go the moment you look straight at them
  const v3 = new T.Vector3();
  function shyUpdate(dt) {
    const L = room.odds; if (!L) return;
    for (let i = 0; i < L.length; i++) {
      const e = L[i]; if (!e.shy || !e.m.visible) continue;
      v3.set(e.m.position.x, 1.2, e.m.position.z).project(cam);
      if (v3.z < 1 && Math.abs(v3.x) < .5 && Math.abs(v3.y) < .8) { e.seenT += dt; if (e.seenT > .09) { e.m.visible = false; const s = e.spots[e.at]; Snd.flick(panOf({ x: s[0], z: s[2] })); } }
    }
  }

  // ------------------------------------------------------------------ rooms
  function caption(text, ms) { const c = $('caption'); c.textContent = tr(text); c.classList.add('on'); clearTimeout(caption.t); caption.t = setTimeout(() => c.classList.remove('on'), ms || 3200); }
  function hint(text, ms) { const h = $('hint'); clearTimeout(hint.t); if (!text) { h.classList.remove('on'); return; } h.textContent = tr(text); h.classList.add('on'); topRoom(); if (ms) hint.t = setTimeout(() => h.classList.remove('on'), ms); }
  // the hint and the House's replayed line both sit at the top of the screen: when both are up, the line goes underneath the hint
  function topRoom() { const co = $('coach'), h = co && co.classList.contains('on') ? co : $('hint'), s = $('said'); s.style.top = h.classList.contains('on') && s.classList.contains('on') ? Math.round(h.getBoundingClientRect().bottom + 10) + 'px' : s.classList.contains('on') ? s.style.top : ''; }
  // What the House said in the dark, shown again once your eyes are open: face-down, nobody can read the dark.
  function replay(text) { const e = $('said'); clearTimeout(replay.t); if (!text) { e.classList.remove('on'); return; } e.textContent = '\u201C' + text + '\u201D'; e.style.top = ''; e.classList.add('on'); topRoom(); replay.t = setTimeout(() => e.classList.remove('on'), 4000 + text.length * 75); }
  const RULES = [['Approach', ''], ['Neglect', 'What nobody watches is put away.'], ['Exchange', 'The last two things looked at trade places.'], ['Pour', 'The house leans the way you push it.'], ['Duration', 'The longer the dark, the more happens.'], ['Bargain', 'One rule bent, once, for a price.'], ['Fold', 'What is paper can be creased. The House may finish a fold while you watch.']];
  const IDLE = ['Mm.', 'Again.', 'I am still here.', 'Go on.'];
  // v8.3 (Thomas: "slow down the hints from the house voice"): a spoken hint (said-key h, h1, h2 ...) waits until you have been in the
  // room HINT_FIRST seconds, and the next one HINT_GAP seconds after that. While held, the room's line() is asked as if that hint had
  // been said, so it falls through to its other lines; the hint itself comes on a later blink once its time is up.
  // The Long Hall's h1 to h6 are story beats, not hints, so they are never held.
  const HINT_FIRST = 75, HINT_GAP = 60, isHintKey = k => typeof k === 'string' && /^h\d?$/.test(k);
  function hintPaced(ask) {
    if (!room || room.id === 'hall') return ask();
    const t = now(); room.hintT0 = room.hintT0 || room.t0 || t;
    const early = G.ix < 3, first = early ? 20 : HINT_FIRST, gap = early ? 20 : HINT_GAP;   // v9.15: the first three rooms teach, so their hints come sooner
    const held = t - room.hintT0 < first || (room.hintLast && t - room.hintLast < gap);
    const real = room.said;
    if (held) room.said = new Proxy(real, { get: (o, k) => isHintKey(k) ? true : o[k] });
    let l; try { l = ask(); } finally { room.said = real; }
    if (l && isHintKey(l[0])) room.hintLast = t;
    return l;
  }

  // Room 1: the front desk. Teaches Approach, and (v9.5) the controls: a walk-through built into the room, one step at a time.
  // Each step stays on screen until the player has done it; anything done early skips ahead. Nothing here is spoken, so no recordings are needed.
  function coachShow(text, n, of) {
    const c = $('coach'); if (!c) return; if (!text) { c.classList.remove('on'); topRoom(); return; }
    const t = tr(text); if (c.dataset.t !== t) { c.dataset.t = t; $('coachN').textContent = n ? 'Step ' + n + ' of ' + of : ''; $('coachT').textContent = t; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
    c.classList.add('on'); topRoom();
  }
  // what the walk-through points at: 'look' and 'hold' are a ghost fingertip showing the gesture, 'eye' rings the eye button with an arrow
  // (and, with spot, dims everything else), 'swipe' is a fingertip running along a dotted line
  function coachPoint(kind, spot) {
    const b = document.body; ['Look', 'Hold', 'Eye', 'Spot', 'Swipe', 'Dark'].forEach(k => b.classList.toggle('coach' + k, k === 'Spot' ? kind === 'eye' && !!spot : k.toLowerCase() === kind));
    if (kind === 'eye') { const r = $('eye').getBoundingClientRect(), st = document.documentElement.style; st.setProperty('--ex', (r.left + r.width / 2) + 'px'); st.setProperty('--ey', (r.top + r.height / 2) + 'px'); st.setProperty('--er', (r.width / 2) + 'px'); }
  }
  function roomDesk() {
    const R = newRoom('desk'), g = R.group;
    shell(g, -3, 3, -4, 3.4, Tex.wall); flap(R, -2.98, 1.5, 1.5, H2);   // v7.2: a square of wall that folds down
    const top = new T.Mesh(new T.BoxGeometry(6, .07, .8), mat(Tex.wood)); top.position.set(0, 1.05, -1.62); top.castShadow = top.receiveShadow = true; g.add(top);
    const front = new T.Mesh(new T.PlaneGeometry(6, 1.02), mat(rep(Tex.panel, 6, 1))); front.position.set(0, .51, -1.27); front.receiveShadow = true; g.add(front);
    const H = Math.PI / 2;
    deco(g, art('deskLamp'), -1.75, 1.09, -1.6, 0, true); odd(R, deco(g, art('bell'), .6, 1.09, -1.45, 0, true), { spots: [[.6, 1.09, -1.45, 0], [-.9, 1.09, -1.5, 0]] }); odd(R, deco(g, art('bills'), 1.55, 1.09, -1.6, -.1, true));
    deco(g, art('keyBoard'), -.5, 1.5, -3.97);
    odd(R, deco(g, art('clock'), 1.75, 1.95, -3.97), { spots: [[1.75, 1.95, -3.97, 0], [2.97, 1.95, 1.2, -H]] });
    odd(R, deco(g, art('portrait', G.wrong ? 1 : 0), -2.25, 1.55, -3.97), { spots: [[-2.25, 1.55, -3.97, 0], [-2.97, 1.55, 1.62, H]] });
    odd(R, deco(g, art('portrait', G.wrong ? 1 : 0), 2.97, 1.55, -.85, -H), { off: true });
    odd(R, deco(g, art('chair'), -1.7, 0, -2.7, .5, true), { off: true });        // behind the desk, where nobody can walk
    odd(R, deco(g, art('coatStand'), 2.3, 0, -3.1, -.2, true), { off: true });
    odd(R, deco(g, art('door', 1), 0, 0, 3.37, Math.PI), { shy: true, spots: [[-1.3, 0, 3.37, Math.PI], [1.4, 0, 3.37, Math.PI]] });   // a door in the wall behind you, when you are not looking
    const W = walls(g, -3, 3, -4, 3.4);
    secret(R, odd(R, W.e(art('door', 0), -.1, 0), { off: true, spots: [[2.97, 0, 2.1, -H]] }), 'moth', 'desk');
    W.n(art('pigeonholes'), .85, 1.2); deco(g, art('telephone'), -.45, 1.09, -1.5, .2, true); odd(R, deco(g, art('books'), 2.35, 1.09, -1.55, -.2, true)); odd(R, deco(g, art('vase'), -2.55, 1.09, -1.6, 0, true), { spots: [[-2.55, 1.09, -1.6, 0], [1.05, 1.09, -1.55, 0]] });
    W.w(art('bookshelf'), -2.9, 0); deco(g, art('longClock', 2), 2.55, 0, -3.93, 0, true); glow(g, -1.75, 1.42, -1.5, 1.5);
    odd(R, W.w(art('picture', 0), .95, 1.6), { flip: true }); W.w(art('mirror'), 2.3, 1.3); W.e(art('noticeboard'), .1, 1.25); odd(R, W.e(art('picture', 4), 1.2, 1.2), { flip: true }); W.e(art('sconce'), 3.05, 1.7); glow(g, 2.9, 2.0, 3.05, 1.0);
    W.s(art('windowMoon'), -2.38, .95); W.s(art('windowMoon'), 2.38, .95); W.s(art('coatHooks'), .05, 1.0); odd(R, W.s(art('picture', 1), -1.0, 1.5), { flip: true });
    deco(g, art('umbrellas'), -.75, 0, 3.28, 2.9, true); deco(g, art('plant'), .85, 0, 3.26, 3.3); deco(g, art('boots'), 2.78, 0, -.6, -.5); deco(g, art('plant', 1), -2.75, 0, -3.5, .3);
    lay(g, art('letters'), -.5, .012, 2.75, .5); const pl = hanging(art('pendant'), 2.4); pl.position.set(0, 0, .3); g.add(pl); glow(g, 0, 2.45, .3, 1.5);
    thing(R, { id: 'trunk', node: standing(art('trunk'), -2.6), x: -2.2, z: 2.6, r: .42 });
    const rug = deco(g, art('rug'), 0, .008, 1.9); rug.rotation.x = -Math.PI / 2; rug.receiveShadow = true;
    lights(g, { spot: [.9, 2.95, 2.0, -.3, 0, -1.3, 1.15], points: [[-1.75, 1.6, -1.3, 0xf1b765, .95, 6.5]], amb: .5 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -.85, z1: 3.1 }]; R.start = { x: 0, z: 2.4, yaw: 0 }; R.fog = [8, 26];

    const key = thing(R, { id: 'key', node: hanging(art('key'), 1.22), x: -.52, z: -3.6, hang: true, solid: false, step: 1.3, min: .8, reach: 1.5,
      far: 'Out of reach. The desk is in the way.',
      use() { key.gone = true; key.node.visible = false; G.hasKey = true; $('inv').classList.add('on'); Snd.ping(); buzz(20); caption('The key to the ground floor.'); if (G.last === key) G.last = null; } });
    thing(R, { id: 'chair', node: standing(art('chair'), -.9), x: 2.2, z: 1.7 });
    thing(R, { id: 'coat', node: standing(art('coatStand'), -.35), x: 2.35, z: -.35 });
    const door = thing(R, { id: 'door', node: standing(art('door', 1), H), x: -2.94, z: -1.0, r: .4, reach: 1.9, solid: false,   // v9.8: flat against the left wall (it stood out in the room)
      use() { if (!G.hasKey) { Snd.rattle(); caption('Locked. The keys hang behind the desk.'); return; } Snd.creak(); G.ledger = Math.max(G.ledger, 1); nextRoom(); } });
    const lod = thing(R, { id: 'lodger', node: standing(A.lodger(), -.25), x: 1.15, z: -.3, r: .32 });
    R.line = () => {
      const s = R.said;
      if (!s.v) return ['v', 'There you are. I only speak while your eyes are closed. Close them whenever you want a word.'];   // v9.8: Thomas asked that the House says this at the very start
      if (lod.moved && !s.lm) return ['lm', 'The Lodger came closer. It likes to be looked at. It is quite safe, by day.'];
      if (key.moved && !s.k) return ['k', 'Something came closer. Things in this house are fond of attention.'];
      if (s.b && s.k && !s.l) return ['l', 'The tall one is the Lodger. It folded itself, years ago, and stayed.'];
      if (G.hasKey && !s.k2) return ['k2', 'Take your key and walk your floor. I have bills to send.'];
      if (!s.b) return ['b', 'You are the new caretaker. The last one never learned to close his eyes properly.'];
      if (R.fidgets >= 2 && !s.f) return ['f', 'I tidy up while your eyes are closed. If something has gone, I have only put it away.'];
      if (R.n >= 5 && !key.moved && !s.h1) return ['h1', 'Nothing in here ignores a good long look.'];
      if (R.n >= 8 && !key.moved && !s.h2) return ['h2', 'Whatever you saw last misses you the most.'];
      return null;
    };
    // v9.5 the walk-through. step = the first thing not yet done; note = a short correction after a blink that fetched nothing
    const halo = glow(key.node, 0, 1.22 + .2, .02, .95), halo2 = glow(lod.node, 0, 1.25, .12, 1.9); halo.visible = halo2.visible = false;
    const C = R.coach = { lock: 0, lt: 0, look: 0, walk: 0, step: 0, note: '', noteT: 0, px: null, pz: 0, py: 0, pp: 0 };
    const near = () => Math.hypot(key.x - G.x, key.z - G.z) <= key.reach, EYE = TOUCH ? 'hold the eye button' : 'hold Space';
    const STEPS = [
      () => TOUCH ? 'Drag a finger across the screen to look around.' : 'Drag the mouse to look around.',
      () => TOUCH ? 'Now hold a finger down on the room. You walk the way you are facing. Let go to stop.' : 'Now hold the mouse button down to walk the way you are facing. W A S D work too.',
      () => 'See the tall paper bird? Put the dot in the middle of the screen on it, and hold it there until the ring fills.',
      () => 'Keep the dot there. Now ' + EYE + ' to close your eyes. The House only speaks while they are closed. Count to two, then let go.',
      () => 'It came closer! Whatever you looked at last comes closer when you close your eyes. Now fetch the key that hangs behind the desk: dot on the key, then ' + EYE + '.',
      () => 'The key is coming. Walk up to the desk, put the dot on the key and close your eyes again, until it is in reach.',
      () => TOUCH ? 'In reach. Tap the key to take it.' : 'In reach. Click the key to take it.',
      () => (TOUCH ? 'You have the key, and the door on your left stands open. Tap the door to go through it.' : 'You have the key, and the door on your left stands open. Click the door to go through it.') + ' In every room, tap drawers, cupboards and lids: some hide keepsakes.'
    ];
    // looking and walking are asked for first, even though the room opens facing the key
    const stepNow = () => G.hasKey ? 7 : near() ? 6 : key.moved ? 5 : R.fetched ? 4 : C.look < .8 && C.step < 1 ? 0 : C.walk < 1.1 && C.step < 2 ? 1 : (C.lock >= 1 && (G.gaze === lod || G.gaze === key || G.last)) ? 3 : 2;
    R.still = () => !G.hasKey; R.crTold = true;   // the walk-through has the floor: no word yet about the dashed line on the wall
    R.tick = () => {
      if (G.mode !== 'play' || G.glide) { coachShow(''); coachPoint(''); return; }
      const open = B.phase === 'open';
      if (open) {
        if (C.px != null) { C.walk += Math.hypot(G.x - C.px, G.z - C.pz); C.look += Math.abs(G.yaw - C.py) + Math.abs(G.pitch - C.pp); }
        C.px = G.x; C.pz = G.z; C.py = G.yaw; C.pp = G.pitch;
        // v9.8 (Thomas: "you only had to pass over the Lodger"): the dot has to be HELD on the bird (or the key) for a second; a ring round the dot fills, and empties if you slip off
        const t1 = now(), ddt = Math.min(.1, t1 - (C.lt || t1)); C.lt = t1;
        if (C.step === 2 && C.lock < 1) C.lock = (G.gaze === lod || G.gaze === key) ? Math.min(1, C.lock + ddt / 1.0) : 0;
        const st = stepNow(); if (st !== C.step) { if (st > C.step) Snd.tick(); C.step = st; C.note = ''; }
      }
      const beat = Math.sin(now() * 5), pk = C.step >= 4 && C.step <= 5 && !key.gone, pl2 = C.step === 2 || C.step === 3;   // whatever is to be looked at next beats, in a halo
      key.node.children[0].scale.setScalar(pk ? 1.3 + .16 * beat : 1); halo.visible = pk; halo.material.opacity = .55 + .25 * beat; halo2.visible = pl2; halo2.material.opacity = .4 + .2 * beat;
      if (open) faceMe(key);
      const aimed = G.last && (C.step === 3 || ((C.step === 4 || C.step === 5) && G.last === key));
      coachPoint(!open ? '' : C.step === 0 ? 'look' : C.step === 1 ? 'hold' : aimed ? 'eye' : '', C.step === 3 && !R.n);   // the first time, everything but the eye button goes dim
      const rt = $('reticle'), lk = open && C.step === 2 ? C.lock : 0; rt.style.setProperty('--lock', lk); rt.classList.toggle('lock', lk > 0);
      if (C.note && now() > C.noteT) C.note = '';
      coachShow(C.note || STEPS[C.step](), C.step + 1, STEPS.length);
    };
    R.onShut = () => { if (!key.moved) tip('Your eyes are shut. The House moves things now, and speaks. ' + (TOUCH ? 'Let go to open them.' : 'Let go of Space to open them.')); };
    R.onStep = (t, moved) => {
      if (G.hasKey) return; if (moved) R.fetched = true;
      if (C.step < 2) { C.note = 'That shut your eyes. More on that in a moment.'; C.noteT = now() + 4; return; }
      const next = R.fetched ? 'the key' : 'the paper bird';
      C.note = t === key || (t && moved && !key.moved && C.step <= 4) ? '' : t && moved ? 'That came closer, because it was the last thing you looked at. Now put the dot on the key, and shut your eyes.' : t ? 'That is as close as it comes. Put the dot on ' + next + ', then shut your eyes.' : 'Nothing came: you were not looking at anything. Put the dot on ' + next + ' first, then shut your eyes.';
      C.noteT = now() + 9;
    };
    return R;
  }

  // Room 2: the skittle alley (day, v9.5). One idea, and a noise for it: a fetched thing comes STRAIGHT at where you stand, through whatever is in
  // the way. Six skittles and a ball that cannot be touched. From the door the ball rolls past them (the first try misses, and shows why);
  // stand so the skittles are between you and the ball. One line never takes all six, so the ball has to be called again from another side.
  // It sets up the Kitchen, where a fetched stool has to shove the flour.
  function roomSkittles() {
    const R = newRoom('skittles'), g = R.group, W = walls(g, -3, 3, -4, 3.5);
    shell(g, -3, 3, -4, 3.5, Tex.wall2);
    const lane = lay(g, art('runner'), 0, .01, -.4, 0); lane.scale.set(1.25, 1.5, 1);
    W.n(art('noticeboard'), -1.9, 1.25); odd(R, W.n(art('clock'), 1.7, 1.95)); odd(R, W.n(art('picture', 3), 2.45, 1.0), { flip: true });
    W.w(art('windowMoon'), -1.6, .95); W.w(art('coatHooks'), .6, 1.0); odd(R, W.w(art('picture', 1), 2.2, 1.5), { flip: true });
    W.e(art('bookshelf', 1), -2.4, 0); W.e(art('windowMoon'), .2, .95); odd(R, W.e(art('picture', 4), 2.1, 1.5), { spots: [[2.97, 1.5, 2.1, -H2], [2.97, 1.1, 2.1, -H2]] });
    W.s(art('picture', 2), -1.7, 1.5); odd(R, W.s(art('portrait', G.wrong ? 1 : 0), 1.6, 1.55), { flip: true });
    deco(g, art('crate'), 2.55, 0, -3.5, -.6, true); deco(g, art('plant'), -2.7, 0, 3.15, .5); deco(g, art('stool'), 2.6, 0, 3.0, -.4, true); odd(R, deco(g, art('boots'), -2.75, 0, -1.2, .6));
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[2.5, 0, 1.2, -.9], [-2.6, 0, .6, .9], [2.3, 0, -2.2, -.6]] });
    pendant(g, 0, -.4); glow(g, 0, 2.45, -.4, 1.5);
    lights(g, { spot: [.4, 2.95, 1.4, 0, 0, -.8, 1.15, 1.1], points: [[0, 1.6, -.4, 0xf1b765, .8, 6]], amb: .52 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -3.3, z1: 3.1 }]; R.start = { x: 0, z: 2.8, yaw: 0 }; R.fog = [8, 26];

    const SPOTS = [[0, .1], [-.25, -.33], [.25, -.33], [-.5, -.76], [0, -.76], [.5, -.76]];
    // v9.14: the skittles never block you (Thomas: a tester kept getting stuck on them). The ball never stopped for them either.
    const pins = SPOTS.map((q, i) => thing(R, { id: 'pin' + i, node: standing(art('skittle'), 0), x: q[0], z: q[1], r: .1, lookable: false, fixed: true, solid: false }));
    const ball = thing(R, { id: 'ball', name: 'the ball', node: standing(art('ball'), 0), x: -2.3, z: -2.9, r: .2, step: 2.4, min: 1.0, reach: 1.4, far: 'A wooden ball. It is not to be touched.',
      use() { Snd.tick(); caption('The House will not let you touch it. It comes when you look at it.', 4000); } });
    const door = thing(R, { id: 'door', node: standing(art('door', 2), 0), x: 0, z: -3.75, r: .4, reach: 1.8, solid: false, lookable: false, far: 'The door at the far end.',
      use() { if (!R.open) { Snd.rattle(); caption('Latched. ' + left() + (left() === 1 ? ' skittle is' : ' skittles are') + ' still standing.', 4200); return; } Snd.creak(); nextRoom(); } });
    const left = () => pins.filter(p => !p.gone).length, NUM = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
    let from = null, cap = '';
    R.onShut = () => { from = { x: ball.x, z: ball.z }; };
    R.onStep = (t, moved) => {
      if (t !== ball || !moved || !from) return; R.rolls = (R.rolls || 0) + 1;
      const ax = from.x, az = from.z, dx = ball.x - ax, dz = ball.z - az, L2 = dx * dx + dz * dz || 1, L = Math.sqrt(L2), pan = panOf(ball); let hit = 0;
      pins.forEach(p => {
        if (p.gone) return; const u = clamp(((p.x - ax) * dx + (p.z - az) * dz) / L2, 0, 1), d = Math.hypot(p.x - ax - dx * u, p.z - az - dz * u); if (d > .36) return;
        // down it goes, thrown a little way on along the ball's line; it lies where it fell and is out of the game
        p.gone = true; p.solid = false; hit++; const side = ((p.x - ax) * dz - (p.z - az) * dx) < 0 ? 1 : -1, k = .35 + Math.random() * .5, m = p.node.children[0];
        p.x = clamp(p.x + dx / L * k + dz / L * side * .22, -2.6, 2.6); p.z = clamp(p.z + dz / L * k - dx / L * side * .22, -3.2, 3.0); p.node.position.x = p.x; p.node.position.z = p.z;
        m.rotation.set(-Math.PI / 2, 0, Math.random() * 6.28); m.position.y = .02 + hit * .002; p.node.rotation.y = 0; for (let c = 1; c < p.node.children.length; c++) p.node.children[c].visible = false;
        setTimeout(() => { Snd.knock(250 + Math.random() * 160); buzz(25); }, 380 + hit * 110 + Math.random() * 60);
      });
      Snd.haul(pan, distTo(ball)); R.down = 6 - left(); if (hit) R.hitsN = (R.hitsN || 0) + 1; else R.missed = (R.missed || 0) + 1;
      cap = !hit ? 'The ball rolled past. ' + NUM[left()] + ' still standing.' : left() ? NUM[hit] + ' down. ' + NUM[left()] + ' still standing.' : 'All six are down. Across the room, a latch lifts.';
      if (!left() && !R.open) { R.open = true; setTimeout(() => Snd.latch(true), 1200); }
    };
    R.onOpen = () => { if (cap && G.mode === 'play') { caption(cap, 4600); cap = ''; } };
    R.tick = () => {
      if (B.phase === 'open') { faceMe(ball); pins.forEach(p => { if (!p.gone) faceMe(p); }); }
      if (R.open && !door.portal && G.mode === 'play' && B.phase === 'open') openLook(door);
      // the one thing the room says in writing: what is wanted, until the ball has been fetched once
      // v9.15: written hints that follow along (Thomas: more early hints), and a plain word when the door opens
      const TAP = TOUCH ? 'Tap it' : 'Click it';
      if (G.mode !== 'play' || G.glide) coachShow('');
      else if (R.open) coachShow('The door at the far end is open. ' + TAP + ' to go through.');
      else if (!R.rolls) coachShow('Knock all six skittles down to unlatch the door. The ball cannot be touched. Put the dot on the ball and close your eyes to fetch it.');
      else if (!R.hitsN) coachShow('The ball rolls straight at you. Stand so the skittles are between you and the ball, then fetch it again.');
      else coachShow(NUM[left()] + ' still standing. Walk round so the rest are between you and the ball, and fetch it again.');
    };
    R.line = () => {
      const s = R.said;
      if (R.open && !s.w) return ['w', 'All down. Forty years I have waited to hear that. The door is off its latch.'];
      if (!s.a) return ['a', 'The skittle alley. The last caretaker left a game standing. Knock them all down and I shall unlatch the door. No hands. You know how things are fetched.'];
      if (R.hitsN && !s.f) return ['f', 'A hit. The ball does not go round things. It comes straight to you, through whatever stands in the way.'];
      if (R.missed && !R.hitsN && !s.m) return ['m', 'Missed. It rolled straight to where you were standing, and stopped a step short. It always will. So stand somewhere better.'];
      if (R.n >= 2 && !s.p) return ['p', 'One more thing. Try the drawers and cupboards in my rooms. Lids, too. Some of them have kept a little something for you.'];   // v9.8: Thomas asked that players are told to try cabinets and drawers
      if (R.down >= 3 && left() && R.rolls >= 3 && !s.s) return ['s', 'A split. The last caretaker stopped there too. Walk round it, and call the ball from the other side.'];
      if (R.fidgets >= 2 && !s.c) return ['c', 'The cat keeps score. It does not share it.'];
      if (R.n >= 3 && !R.hitsN && !s.h) return ['h', 'Put the skittles between yourself and the ball. Then look at the ball, and close your eyes.'];
      return null;
    };
    return R;
  }

  // Room 2: the parlour. The Tenant obeys the rule too, and it holds the key.
  function roomParlour() {
    const R = newRoom('parlour'), g = R.group;
    shell(g, -3.5, 3.5, -5.6, 4, Tex.wall2);
    addWall(g, -3.5, -3, -.62, -3, Tex.wall2); addWall(g, .62, -3, 3.5, -3, Tex.wall2);
    const lint = new T.Mesh(new T.PlaneGeometry(1.24, .75), mat(Tex.bone)); lint.position.set(0, 2.625, -3); g.add(lint);
    [-.62, .62].forEach(x => { const s = new T.Mesh(new T.BoxGeometry(.07, 2.25, .09), mat(Tex.wood)); s.position.set(x, 1.125, -3); s.castShadow = true; g.add(s); });
    const fp = deco(g, art('fireplace'), -3.47, 0, -.9, Math.PI / 2); fp.receiveShadow = true;
    const H = Math.PI / 2, pt = () => art('portrait', G.wrong ? 1 : 0);
    odd(R, deco(g, art('windowMoon'), 3.47, .95, 1.1, -H), { spots: [[3.47, .95, 1.1, -H], [-1.6, .95, 3.97, Math.PI], [-3.47, .95, 2.3, H]] });
    odd(R, deco(g, pt(), -2.1, 1.55, -2.97), { flip: true }); const clockM = deco(g, art('clock', 9), 2.2, 1.95, -2.97);
    // the pictures breed in the dark
    [[-3.47, 1.55, 2.2, H], [3.47, 1.55, -1.3, -H], [1.75, 1.55, 3.97, Math.PI], [-.15, 1.55, 3.97, Math.PI], [-1.9, 1.55, 3.97, Math.PI], [1.2, 1.55, -2.97, 0]].forEach(q => odd(R, deco(g, pt(), q[0], q[1], q[2], q[3]), { off: true, flip: true }));
    const side = deco(g, art('armchair'), 2.6, 1.9, 3.96, Math.PI); side.rotation.z = H; odd(R, side, { off: true });   // an armchair, sat on the wall
    secret(R, odd(R, deco(g, art('door', 2), -3.47, 0, -2.4, H), { off: true, spots: [[-3.47, 0, -2.4, H], [3.47, 0, 3.25, -H], [.72, 0, 3.97, Math.PI]] }), 'moth', 'parlour');   // a door where there was wallpaper
    odd(R, deco(g, art('tenant'), 0, 0, 0, 0, true), { shy: true, fig: true, spots: [[-3.3, 0, 3.8, 2.4], [3.3, 0, 3.8, -2.4], [3.3, 0, -2.8, -.8], [-3.3, 0, -2.8, .8]] });   // a second one, in the corner of your eye
    const W = walls(g, -3.5, 3.5, -5.6, 4);
    W.e(art('bookshelf', 2), -.3, 0); deco(g, art('sofa'), -1.3, 0, 3.93, Math.PI, true); deco(g, art('sideboard'), 2.2, 0, -2.94, 0, true);
    deco(g, art('candles'), 1.72, .9, -2.86, 0, true); glow(g, 1.72, 1.4, -2.8, 1.4); odd(R, deco(g, art('radio'), 2.7, .9, -2.86, 0, true), { spots: [[2.7, .9, -2.86, 0], [-1.45, .52, 1.2, .4]] });
    W.w(art('candles', 0), -1.5, 1.46); odd(R, W.w(art('vase', 1), -.28, 1.46)); const glassM = W.w(art('mirror'), -.9, 1.85); W.w(art('longClock', 11), 3.35, 0);
    odd(R, W.e(art('picture', 3), 2.35, 1.6), { flip: true }); W.s(art('picture', 5), 2.9, 1.5); odd(R, W.s(art('picture', 2), -2.9, 1.5), { flip: true });
    deco(g, art('plant'), 3.12, 0, 3.62, -.6); deco(g, art('stool'), -1.45, 0, 1.2, .3, true); blocker(R, -1.45, 1.2, .25); odd(R, deco(g, art('teaset'), -1.45, .52, 1.2, .3, true)); deco(g, art('books'), -2.75, 0, 1.6, .8);
    const pl = hanging(art('pendant'), 2.4); pl.position.set(0, 0, .8); g.add(pl); glow(g, 0, 2.45, .8, 1.5); glow(g, 2.5, 1.5, -1.5, 1.9);
    const web = W.s(art('cobweb'), 0, 2.2); web.position.x = 3.47 - .4; deco(g, art('cobweb'), -3.07, 2.2, -2.97);
    thing(R, { id: 'armchair2', node: standing(art('armchair'), -.7), x: 1.75, z: 1.7, r: .45 });
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[2.95, 0, 3.3, -.7], [-2.9, 0, -2.3, .8], [.95, 0, -2.3, 0], [-.6, 0, 3.5, 2.9], [-2.2, .62, .7, .7]] });
    const rug = deco(g, art('rug'), 0, .008, .6); rug.rotation.x = -Math.PI / 2; rug.receiveShadow = true; odd(R, rug);
    lights(g, { spot: [0, 2.95, 1.6, 0, 0, -1.6, 1.05, 1.1], points: [[2.5, 1.55, -1.5, 0xf1b765, .8, 6], [0, 2.3, -4.3, 0x9bb34a, .75, 5]], amb: .42 });
    R.walk = [{ x0: -3.1, x1: 3.1, z0: -2.55, z1: 3.6 }, { x0: -.42, x1: .42, z0: -4.3, z1: -2.55 }]; R.start = { x: 0, z: 3.1, yaw: 0 }; R.fog = [8, 26];

    thing(R, { id: 'armchair', node: standing(art('armchair'), .7), x: -2.2, z: .7, r: .45 });
    // a card on the mantel that only reads edge-on, and the clock it is about
    thing(R, { id: 'card', node: deco(g, art('noteCard'), -3.43, 1.46, -.9, Math.PI / 2, true), x: -3.43, z: -.9, lookable: false, solid: false, reach: 2.0, far: 'A card, stood on the mantel.', use() { openNote(); } });
    const ck = { id: 'clock', node: clockM, x: 2.2, z: -2.97, lookable: false, solid: false, reach: 2.1, far: 'A clock. It has stopped.', hour: 9,
      use() {
        ck.hour = ck.hour % 12 + 1; clockM.material.map = art('clock', ck.hour).tex; clockM.material.needsUpdate = true; Snd.tick(); buzz(10);
        if (ck.hour === 4) { R.asleep = true; setTimeout(() => Snd.ping(), 250); caption('Four. Something in the room lets go.', 4200); }
        else if (R.asleep) { R.asleep = false; caption('It stirs.'); }
      } };
    thing(R, ck);
    thing(R, { id: 'lamp', node: standing(art('floorLamp'), 0), x: 2.5, z: -1.5 });
    const ten = thing(R, makeTenant(R, 0, -3.05)); R.tenant = ten;
    const km = cutMesh(art('key'), false); km.scale.set(.6, .6, 1); km.position.set(.03, 1.02, .03); ten.node.add(km);
    const str = new T.Mesh(new T.BoxGeometry(.01, .42, .01), new T.MeshBasicMaterial({ color: 0x1d1712 })); str.position.set(.03, 1.52, .03); ten.node.add(str);
    // v8.4: it will not give up the key while it is facing you. Look at the glass over the mantel and blink, and it goes to its own reflection
    // instead of to you, with its back to the room: then the key comes off its neck from behind. (The clock at four still puts it to sleep.)
    const MP = { x: -2.75, z: -.9 }, glass = thing(R, { id: 'glass', name: 'the glass', node: glassM, x: glassM.position.x, z: glassM.position.z, fixed: true, solid: false, reach: 2.2,
      far: 'A glass over the mantel. The doorway is in it. So is what stands in the doorway.', use() { caption('The glass over the mantel. It shows the room behind you, and the thing in it. The thing seems to like that.', 4600); } });
    const behind = () => R.turned && (G.x - ten.x) * (MP.x - ten.x) + (G.z - ten.z) * (MP.z - ten.z) < 0;
    R.onStep = (t, moved) => {
      if (t === ten && moved) R.turned = false;
      if (t !== glass || R.asleep) return; const dx = MP.x - ten.x, dz = MP.z - ten.z, d = Math.hypot(dx, dz), mv = Math.min(ten.step, d - .7); R.turned = true; R.glassN = (R.glassN || 0) + 1;
      if (mv > .05) { trail(R, ten.x, ten.z, ten.x + dx / d * mv, ten.z + dz / d * mv); ten.x += dx / d * mv; ten.z += dz / d * mv; ten.node.position.x = ten.x; ten.node.position.z = ten.z; Snd.drag(panOf(ten), distTo(ten)); buzz([40, 40, 90]); }
    };
    const tk = { id: 'tkey', lookable: false, host: ten, reach: 1.6, far: 'Closer. It cannot move while you watch it.',
      use() { if (!R.asleep && !behind()) { R.snatch = (R.snatch || 0) + 1; Snd.rattle(); buzz(40); caption(R.turned ? 'It sees your hand in the glass, and covers the key. Not from this side.' : 'Its hand closes over the key. It will not give it up while it is looking at you.', 4600); return; }
        tk.gone = true; km.visible = str.visible = false; G.hasKey = true; $('inv').classList.add('on'); Snd.ping(); buzz(20); caption(R.asleep ? 'The key, off its neck. It did not move.' : 'The key, off its neck, from behind. It is busy with the glass.'); } };
    km.userData.thing = tk; R.hits.push(km);
    thing(R, { id: 'door', node: standing(art('door', 3), 0), x: 0, z: -5.0, r: .4, reach: 1.8, solid: false,
      far: 'It is standing in the doorway.',
      use() { if (!G.hasKey) { Snd.rattle(); caption('Locked. The key hangs around its neck.'); return; } Snd.creak(); nextRoom(); } });
    R.line = (t, moved) => {
      const s = R.said;
      if (!s.a) return ['a', 'That was the Lodger. After dark it becomes the Tenant, and it is not so friendly.'];
      if (R.crept && !s.c) return ['c', 'Do not keep your eyes closed for long. It takes that as an invitation.'];
      if (R.turned && !G.hasKey && !s.t) return ['t', 'There. It has found itself in the glass. It was handsome once. Let it look.'];
      if (R.snatch && !R.turned && !s.g) return ['g', 'It will not let go while it is looking at you. And it is always looking at you. It has nothing better to look at.'];
      if (ten.moved && !s.p) return ['p', 'Closer. You asked for that, you know.'];
      if (G.hasKey && !s.k) return ['k', 'It will want that back.'];
      if (R.asleep && !s.z) return ['z', 'Who told you about the clock? No matter. It only wanted a nap.'];
      if (!s.b) return ['b', 'It cannot move while you stare at it. Nor can I. We have that in common.'];
      if (R.n >= 4 && !R.asleep && !s.m) return ['m', 'Do not trouble with the card on the mantel. It was not written for you.'];
      if (R.fidgets >= 4 && !s.f) return ['f', 'Stop counting the pictures. There are as many as there need to be.'];
      if (!s.l) return ['l', 'I do not want it to reach you. I only want your rounds done by morning.'];
      if (R.n >= 8 && R.snatch && !R.turned && !R.asleep && !G.hasKey && !s.h) return ['h', 'It was vain, when it was the Lodger. I took down every glass but one.'];
      return null;
    };
    R.onOpen = () => { if (G.ledger && !G.ledgerSeen) { G.ledgerSeen = true; $('btnLedger').classList.add('new'); Snd.scratch(); } };
    return R;
  }

  // Room 3: the Long Hall. The exit never gets closer, until you stop looking.
  function roomHall() {
    const R = newRoom('hall'), g = R.group, tex = Tex.wall3;
    flat(g, 2.6, 7.5, 0, 0, .25, rep(Tex.floor, 1.3, 3.75)); flat(g, 2.6, 28, 0, 3, -10, rep(Tex.ceil, 2.6, 28), true);
    addWall(g, -1.3, 4, -1.3, -24, tex); addWall(g, 1.3, -24, 1.3, 4, tex); addWall(g, 1.3, 4, -1.3, 4, tex);
    const edge = new T.Mesh(new T.PlaneGeometry(2.6, .34), mat(Tex.torn, { alphaTest: .5 })); edge.rotation.x = -Math.PI / 2; edge.position.set(0, .004, -3.62); g.add(edge);
    const H = Math.PI / 2, pw = G.wrong || fright() ? 1 : 0; odd(R, deco(g, art('portrait', pw, 0), -1.27, 1.55, .6, H), { flip: true }); odd(R, deco(g, art('portrait', pw), 1.27, 1.55, -1.4, -H), { flip: true }); deco(g, art('sconce'), -1.27, 1.7, -2.3, H);
    // morning, and everything in its place, more or less
    [[1.27, 1.55, 2.0, -H], [-1.27, 1.55, -1.1, H], [.7, 1.55, 3.97, Math.PI]].forEach(q => odd(R, deco(g, art('portrait', pw), q[0], q[1], q[2], q[3]), { off: true, flip: true }));
    secret(R, odd(R, deco(g, art('door', 1), -1.27, 0, 2.3, H), { off: true, spots: [[-1.27, 0, 2.3, H], [1.27, 0, .3, -H], [-.55, 0, 3.97, Math.PI]] }), 'tenant');   // a door that was not there yesterday
    const up = deco(g, art('chair'), -.5, 3, -.6, .4); up.rotation.z = Math.PI; odd(R, up, { off: true });
    const up2 = deco(g, art('musicTable'), .4, 3, 1.9, -.3); up2.rotation.z = Math.PI; odd(R, up2, { off: true });
    odd(R, deco(g, art('windowMoon'), 1.27, .95, -2.4, -H), { off: true });
    odd(R, deco(g, art('tenant'), 0, 0, 3.85, Math.PI, true), { shy: true, fig: true, spots: [[.75, 0, 3.85, Math.PI], [-.75, 0, 3.85, Math.PI]] });
    lay(g, art('runner'), 0, .01, 1.9, 0); lay(g, art('runner'), 0, .011, -1.3, 0);
    deco(g, art('plant'), -1.02, 0, 3.78, .5); deco(g, art('umbrellas'), 1.05, 0, 3.72, -.4, true); lay(g, art('letters'), .3, .013, 3.3, 1.2);
    deco(g, art('picture', 0), 1.27, 1.6, 2.95, -H); odd(R, deco(g, art('picture', 2), -1.27, 1.55, -.25, H), { flip: true }); deco(g, art('mirror'), -1.27, 1.35, 1.35, H); odd(R, deco(g, art('picture', 4), 1.27, 1.6, -.55, -H), { flip: true });
    deco(g, art('picture', 1), -1.27, 1.5, 3.2, H); odd(R, deco(g, art('picture', 3), -1.27, 1.55, -3.05, H), { flip: true }); deco(g, art('sconce'), 1.27, 1.7, 1.0, -H); glow(g, 1.15, 2.0, 1.0, 1.0); glow(g, -1.15, 2.0, -2.3, 1.0);
    [1.9, -1.2].forEach(z => { const p = hanging(art('pendant'), 2.4); p.position.set(0, 0, z); g.add(p); glow(g, 0, 2.45, z, 1.4); });
    deco(g, art('stool'), -1.0, 0, -2.8, .3, true); odd(R, deco(g, art('vase'), -1.0, .52, -2.8, .3, true));
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[.85, 0, 3.5, -.5], [-.85, 0, .2, .6], [.85, 0, -2.9, -.4], [-.8, 0, 2.4, .7]] });
    lights(g, { spot: [0, 2.95, 1.8, 0, 0, -1.2, 1.1, .95], points: [[-1.05, 1.9, -2.3, 0xf1b765, .8, 7]], amb: .4 });
    const bad = Math.random() < .5 ? -1 : 1, DX = .62, DW = 1.1; // which door it waits behind: new every time
    R.walk = [{ x0: -1.0, x1: 1.0, z0: -3.3, z1: 3.6 }, { x0: -bad * DX - .36, x1: -bad * DX + .36, z0: -5.6, z1: -3.3, off: true }]; R.start = { x: 0, z: 2.6, yaw: 0 }; R.fog = [5, 21];
    R.bad = bad; R.birdPan = -bad * .92; // birdsong comes from the way out

    // the end wall, with two doors in it, and the floor it stands on. One is the way out. Something waits behind the other.
    const W = new T.Group();
    const strip = (w, x) => { const m = new T.Mesh(new T.PlaneGeometry(w, 3), mat(rep(tex, w / 3, 1))); m.position.set(x, 1.5, 0); m.material.fog = false; W.add(m); return m; };
    const pl = strip(.13, -1.235), pr = strip(.13, 1.235), pm = strip(.14, 0);
    const lint = new T.Mesh(new T.PlaneGeometry(2.6, .78), mat(Tex.bone)); lint.position.set(0, 2.61, .004); lint.material.fog = false; W.add(lint);
    const doors = [-1, 1].map(s => {
      const hinge = new T.Group(); hinge.position.set(s * DX - DW / 2, 0, .02); const a = art('door', 3), leaf = cutMesh(a); leaf.position.x = DW / 2; leaf.scale.x = DW / a.W; leaf.material.fog = false; hinge.add(leaf); W.add(hinge);
      const back = new T.Mesh(new T.PlaneGeometry(1.3, 3), new T.MeshBasicMaterial({ color: s === bad ? sk().beyond : SKIN.day.beyond })); back.position.set(s * .65, 1.5, -2.8); W.add(back);
      const d = { id: s < 0 ? 'doorL' : 'doorR', side: s, lookable: false, reach: 2.0, hinge, swing: 0, open: false, use() { openDoor(d); } };
      leaf.userData.thing = d; R.hits.push(leaf); return d;
    });
    const div = new T.Mesh(new T.PlaneGeometry(2.8, 3), new T.MeshBasicMaterial({ color: 0x4a3c30, side: T.DoubleSide })); div.rotation.y = Math.PI / 2; div.position.set(0, 1.5, -1.4); W.add(div);
    // for anyone without stereo: a little of its light leaks under its door
    const leak = new T.Mesh(new T.PlaneGeometry(.95, .3), new T.MeshBasicMaterial({ color: sk().glow, transparent: true, opacity: .32, depthWrite: false, fog: false })); leak.rotation.x = -Math.PI / 2; leak.position.set(bad * DX, .007, .17); W.add(leak);
    const ff = new T.Mesh(new T.PlaneGeometry(2.6, 8), mat(rep(Tex.floor, 1.3, 4))); ff.rotation.x = -Math.PI / 2; ff.position.set(0, 0, -4); W.add(ff);
    const cliff = new T.Mesh(new T.PlaneGeometry(2.6, 3), mat(Tex.wood)); cliff.position.set(0, -1.5, 0); W.add(cliff);
    const gl = new T.PointLight(sk().glow, 1.0 * sk().glowK, 9, 1); gl.position.set(0, 1.7, 1.9); W.add(gl);
    const gl2 = new T.PointLight(sk().glow2, .7 * sk().glowK, 4, 1.5); gl2.position.set(bad * DX, 2.2, -1.2); W.add(gl2);
    const ten = makeTenant(R, 0, -.65, W); ten.node.position.set(bad * DX, 0, -.65);
    const wall = thing(R, { id: 'endwall', node: W, hitNodes: [pl, pr, pm, lint], rail: true, step: 3, stopZ: -3.5, x: 0, z: -18.5, reach: 2.0, solid: false,
      far: 'The floor is torn away. The door is a long way off.', use() { if (wall.z < -3.6) caption(wall.far); } });
    doors.forEach(d => { d.host = wall; d.far = wall.far; });
    function openDoor(d) {
      if (wall.z < -3.6) { caption(wall.far); return; }
      if (d.open) return;
      d.open = true; d.swing = now(); Snd.creak();
      if (d.side !== bad) { R.walk[1].off = false; return; } // the way out: nothing behind it but morning
      R.open = true; leak.visible = false; setTimeout(() => { Snd.sting(); buzz([120, 50, 220]); }, 420);
      g.attach(ten.node); ten.x = ten.node.position.x; ten.z = ten.node.position.z; ten.active = true; thing(R, ten); R.tenant = ten; faceMe(ten);
    }
    // in the dark, with headphones: it breathes behind its door, in one ear, louder as the wall comes
    R.dark = ts => { if (R.open || ts < R.breathAt) return; R.breathAt = ts + 2.9; Snd.breath(bad * .95, clamp(.3 + (wall.z + 18.5) / 15 * .7, .3, 1)); };
    thing(R, { id: 'box', node: standing(art('musicTable'), -.3), x: .72, z: 1.2 });
    R.tick = () => {
      doors.forEach(d => { if (d.swing) { const k = clamp((now() - d.swing) / .5, 0, 1); d.hinge.rotation.y = -1.85 * (1 - Math.pow(1 - k, 3)); if (k >= 1) d.swing = 0; } });
      if (G.z < -4.9 && G.mode === 'play') nextRoom();
    };
    R.onStep = (t, moved) => { if (t === wall && moved) R.hauls = (R.hauls || 0) + 1; if (wall.z >= -3.6) edge.visible = false; };
    R.line = (t, moved) => {
      const s = R.said, h = R.hauls || 0;
      if (!s.a) return ['a', 'The Long Hall. The way out is at the far end. It has always been at the far end.'];
      if (R.open) {
        if (!s.o) return ['o', 'Oh. It came along. Those two were glued together once.'];
        if (R.crept && !s.c) return ['c', 'Do not keep your eyes closed for long. It takes that as an invitation.'];
        if (R.n - (R.openN || (R.openN = R.n)) >= 3 && !ten.moved && !s.oh) return ['oh', 'You have moved it before. It comes when it is looked at.'];
        return null;
      }
      if (wall.z >= -3.6 && !s.h5) return ['h5', fright() ? (bad < 0 ? 'It is here. Two doors. I would take the left one. Trust me.' : 'It is here. Two doors. I would take the right one. Trust me.') : (bad < 0 ? 'It is here. Two doors. The Lodger is behind the left one, to say goodbye. The other is the way out.' : 'It is here. Two doors. The Lodger is behind the right one, to say goodbye. The other is the way out.')];
      if (wall.z >= -3.6 && s.h5 && fright() && !s.h6) return ['h6', 'You are listening very hard. There is nothing to hear.'];
      if (h >= 1 && !s.h1) return ['h1', 'There. Doors are loyal to whoever looked at them last.'];
      if (h >= 3 && !s.h3) return ['h3', 'Do you hear a second sheet of paper? No. Neither do I.'];
      if (h >= 4 && !s.h4) return ['h4', 'I want nothing from you but your rounds. Believe that.'];
      if (R.fidgets >= 3 && !s.f) return ['f', 'Everything is exactly where it was. Everything.'];
      if (R.n >= 4 && !h && !s.x) return ['x', 'You cannot walk to it. So do not walk.'];
      return null;
    };
    return R;
  }
  // Room 2: the kitchen (day). Approach has an aim: things come straight at where you stand.
  function roomKitchen() {
    const R = newRoom('kitchen'), g = R.group, W = walls(g, -3, 3, -4, 3.5);
    shell(g, -3, 3, -4, 3.5, Tex.wall4); flap(R, -2.98, 1.5, 2.6, H2);   // v7.2: a square of wall that folds down
    deco(g, art('stove'), -2.0, 0, -3.94, 0, true); glow(g, -2.22, .62, -3.8, .9, .8);
    odd(R, W.n(art('potRack'), -.3, 1.72)); W.n(art('clock'), .55, 2.0); odd(R, W.n(art('picture', 2), -.95, .95), { flip: true });
    odd(R, W.w(art('shelfJars'), -2.5, 1.5), { spots: [[-2.97, 1.5, -2.5, H2], [-2.97, 2.0, -2.5, H2]] }); W.w(art('shelfJars', 1), -1.0, 1.9); W.w(art('windowMoon'), 1.3, .95);
    W.e(art('dresser'), -1.6, 0); W.e(art('windowMoon'), 1.7, .95); odd(R, W.e(art('picture', 0), .1, 1.6), { flip: true }); W.e(art('coatHooks'), 3.0, 1.0);
    W.s(art('noticeboard'), -1.6, 1.3); odd(R, W.s(art('picture', 5), .2, 1.5), { spots: [[.2, 1.5, 3.47, Math.PI], [.95, 1.5, 3.47, Math.PI]] }); W.s(art('shelfJars', 2), 1.9, 1.6);
    deco(g, art('mop'), -2.7, 0, .9, .5, true); deco(g, art('crate'), -2.6, 0, -1.7, .7, true); deco(g, art('plant', 1), 2.72, 0, 3.25, -.5);
    // the table, laid for nobody
    table(g, 1.3, .2, 1.7, .95, .78); blocker(R, .85, .2, .62); blocker(R, 1.75, .2, .62);
    deco(g, art('bowl'), .85, .81, .3, 0, true); odd(R, deco(g, art('bread'), 1.6, .81, .45, .2, true)); odd(R, deco(g, art('teaset'), 1.5, .81, -.05, -.1, true), { off: true });
    deco(g, art('chair'), 1.3, 0, -.5, 0, true); odd(R, deco(g, art('chair'), 2.45, 0, .2, -1.2, true));
    const pl = hanging(art('pendant'), 2.4); pl.position.set(1.3, 0, .2); g.add(pl); glow(g, 1.3, 2.45, .2, 1.5);
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[-.7, 0, -3.3, .3], [1.25, .81, .2, 0], [2.55, 0, 2.9, -.6], [-2.5, 0, .3, .9], [-.2, 0, 3.2, 2.8]] });
    const st2 = deco(g, art('stool'), -1.9, 3, 1.9, .4); st2.rotation.z = Math.PI; odd(R, st2, { off: true });   // a stool, sat on the ceiling
    odd(R, W.w(art('door', 0), 1.0, 0), { shy: true, spots: [[-2.97, 0, 1.0, H2], [-2.97, 0, -.2, H2]] });
    lay(g, art('letters'), -.4, .012, 2.6, .4);
    secret(R, odd(R, W.s(art('door', 5), -.4, 0), { off: true }), 'bricks');
    lights(g, { spot: [.2, 2.95, 1.6, -.2, 0, -.6, 1.15, 1.1], points: [[-2.1, 1.0, -3.2, 0xf1b765, .9, 5.5]], amb: .5 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -3.3, z1: 3.1 }]; R.start = { x: .3, z: 2.8, yaw: 0 }; R.fog = [8, 26];

    // v8.4: the board lies in the corner, where nobody can stand beyond it, and the flour keeps its distance from people (min 1.6): on its own it
    // always stops short of the board. The stool is not shy, and things shove things: get the stool behind the flour and fetch it, and it pushes the flour on.
    const sack = thing(R, { id: 'sack', node: standing(art('sack'), .2), x: -2.3, z: -2.8, r: .34, step: 1.3, min: 1.6 });
    const stool = thing(R, { id: 'stool', node: standing(art('stool'), 0), x: 1.9, z: 2.2, r: .25, min: .5 }); sack.bumps = [stool]; stool.bumps = [sack]; sack.pushed = .5;
    // v9.8 (Thomas: "loose board is too close to the wall and I can't get the flour close enough to be over it"): the board is out on the open floor, with
    // room to stand a good step beyond it, so the flour can be stopped on it (stand so the board is between you and the flour, a step in front of you). The stool's shove still works too.
    boardPuzzle(R, { x: -1.0, z: .7, dx: 1.7, dz: -4, num: 2, heavy: [sack], light: [stool],
      latched: 'Latched. A wire runs from the latch, under the floor, to the loose board.',
      sayMe: 'The board dips. Across the room, the latch lifts. Step off, and it drops.', sayIt: 'The board dips under the flour. Across the room, the latch lifts.', sayOff: 'The latch drops.', tooLight: 'Too light. The board does not notice a stool.' });
    // v9.15: written hints that follow along (Thomas: more early hints in the first rooms), and a plain word when the door is open
    const boardTick = R.tick;
    R.tick = () => {
      boardTick();
      const TAP = TOUCH ? 'Tap it' : 'Click it';
      if (G.mode !== 'play' || G.glide) coachShow('');
      else if (R.itOn) coachShow('The flour is holding the board down, so the far door is open. ' + TAP + ' to go through.');
      else if (R.meOn && R.weighted) coachShow('The door is open while you stand here. Step off and it shuts. Something heavy has to hold the board instead.');
      else if (!R.n) coachShow('The far door opens while something heavy holds down the loose board in the middle of the floor.');
      else if (!sack.moved) coachShow('The flour sack in the far corner is heavy. Put the dot on it and close your eyes to fetch it.');
      else if (!R.wasOn) coachShow('The flour stops a step short of you. Stand a long step past the board, so the board is between you and the flour, and fetch it again.');
      else coachShow('The flour went past the board. Stand closer to the board on the far side, and fetch it back.');
    };
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The kitchen. The far door is on a latch, and the latch is on a loose board, out in the middle of the floor. Houses are simple, really.'];
      if (R.itOn && !s.w) return ['w', 'There. The flour is holding the door for you. Polite of it.'];
      if (R.wasOn && !R.itOn && !s.o) return ['o', 'One look too many. It came on past the board. Things do not know when to stop.'];
      if (R.meOn && !s.m) return ['m', 'Yes. It opens while you stand there. You cannot be in two places. I can, but I am a house.'];
      if (stool.shoved && !R.wasOn && !s.b) return ['b', 'The stool gave the flour a shove. Furniture has no manners. It does not go round.'];
      if (sack.moved && !R.wasOn && !s.k) return ['k', 'The flour came. It comes straight at you, and stops a good step short. It is shy of people.'];
      if (R.n >= 2 && !sack.moved && !s.h) return ['h', 'Forty pounds of flour would hold a board down nicely. If only it would come when looked at.'];
      if (R.fidgets >= 2 && !s.f) return ['f', 'The cat is not mine. It moves when it likes. I find that rude.'];
      if (R.n >= 6 && !R.wasOn && !s.h2) return ['h2', 'The flour will not come nearer to you than that. It is shy of people. The stool is not shy of anything, and it does not go round.'];
      return null;
    };
    return R;
  }

  // Room 4: the dining room (night). The same board. The only thing heavy enough is the Tenant.
  function roomDining() {
    const R = newRoom('dining'), g = R.group, W = walls(g, -3.5, 3.5, -5, 4), pt = () => art('portrait', G.wrong ? 1 : 0);
    shell(g, -3.5, 3.5, -5, 4, Tex.wall5);
    // the long table, set for eight
    table(g, -2.3, .1, 1.3, 5.0, .78); const cl = flat(g, .7, 4.8, -2.3, .812, .1, rep(Tex.bone, 1, 5)); cl.receiveShadow = true;
    [-1.7, -.5, .7, 1.9].forEach((z, i) => { lay(g, art('plate'), -1.95, .815, z, -H2); lay(g, art('plate'), -2.65, .815, z, H2); const c = deco(g, art('chair'), -1.42, 0, z, -1.15 + (i % 2) * .12, true); if (i === 1) odd(R, c); deco(g, art('chair'), -3.15, 0, z, 1.2); });
    deco(g, art('chair'), -2.3, 0, 2.95, Math.PI, true); odd(R, lay(g, art('plate'), -2.3, .815, 2.35, Math.PI), { off: true });   // sometimes there is a ninth place
    deco(g, art('candles'), -2.3, .815, -1.1, 0, true); glow(g, -2.3, 1.3, -1.1, 1.5); deco(g, art('candles'), -2.3, .815, 1.3, 0, true); glow(g, -2.3, 1.3, 1.3, 1.5);
    odd(R, deco(g, art('cloche'), -2.3, .815, .1, 0, true), { spots: [[-2.3, .815, .1, 0], [-2.3, .815, -2.0, 0], [-2.3, .815, 2.0, 0]] }); deco(g, art('tableSet'), -2.25, .815, -.5, .3, true);
    const ch = hanging(art('chandelier'), 2.05); ch.position.set(-2.3, 0, .1); g.add(ch);
    deco(g, art('sideboard'), .2, 0, -4.94, 0, true); deco(g, art('candles'), -.25, .9, -4.86); glow(g, -.25, 1.4, -4.8, 1.3); odd(R, deco(g, art('vase', 1), .65, .9, -4.86), { spots: [[.65, .9, -4.86, 0], [.25, .9, -4.86, 0]] });
    odd(R, W.n(art('mirror'), .2, 1.45)); W.n(art('sconce'), -1.2, 1.7); glow(g, -1.2, 2.0, -4.9, 1.1); odd(R, W.n(art('picture', 3), 1.25, 1.55), { flip: true });
    W.e(art('windowMoon'), -2.2, .95); W.e(art('bookshelf', 1), .9, 0); odd(R, W.e(art('picture', 4), -.4, 1.6), { flip: true }); W.e(art('longClock', 8), 2.9, 0);
    [-1.6, .1, 1.8].forEach((z, i) => odd(R, W.w(pt(), z, 1.6), { flip: true })); [-.75, .95, 2.7, -2.5].forEach(z => odd(R, W.w(pt(), z, 1.6), { off: true, flip: true }));   // they breed here too
    const fp = W.s(art('fireplace'), 1.3, 0); fp.receiveShadow = true; W.s(art('candles', 0), 1.0, 1.46); odd(R, W.s(art('picture', 1), 2.7, 1.5), { flip: true }); W.s(art('picture', 5), -.2, 1.55);
    deco(g, art('plant'), 3.15, 0, 3.7, -.5); deco(g, art('trunk'), -.3, 0, 3.75, 2.9, true);
    const web = W.n(art('cobweb'), -3.1, 2.2); web.position.x = -3.47 + .4; const web2 = W.s(art('cobweb'), 3.1, 2.2); web2.position.x = 3.47 - .4;
    const side = deco(g, art('chair'), 3.46, 1.2, .2, -H2); side.rotation.z = H2; odd(R, side, { off: true });
    secret(R, odd(R, W.e(art('door', 9), 2.0, 0), { off: true, spots: [[3.47, 0, 2.0, -H2], [-1.05, 0, 3.97, Math.PI]] }), 'moth', 'dining');
    odd(R, deco(g, art('tenant'), 0, 0, 0, 0, true), { shy: true, fig: true, spots: [[3.3, 0, 3.8, -2.4], [3.3, 0, -4.7, -.8], [-.7, 0, 3.85, 2.8]] });
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[-2.3, .815, .7, 0], [2.9, 0, -3.9, -.5], [1.9, 0, 3.6, 2.6], [-2.3, .815, -1.9, 0], [2.95, 0, .1, -1.2]] });
    lights(g, { spot: [.6, 2.95, 1.4, .3, 0, -1.2, 1.05, 1.1], points: [[-2.3, 1.5, .1, 0xf1b765, .9, 6.5], [2.3, 2.2, -4.2, 0x9bb34a, .7, 5]], amb: .42 });
    R.walk = [{ x0: -1.0, x1: 3.1, z0: -4.4, z1: 3.6 }]; R.start = { x: 1.6, z: 3.2, yaw: .5 }; R.fog = [8, 26];

    const ten = thing(R, makeTenant(R, -2.3, -3.25)); R.tenant = ten; ten.node.rotation.y = .6;
    const armc = thing(R, { id: 'armchair', node: standing(art('armchair'), -.6), x: 2.5, z: 1.9, r: .45 });
    // v8.4: standing, it weighs nothing: the board does not dip under it. It has to SIT. Fetch it so that it walks into the armchair and it sits down
    // in it (and stays sat: it no longer comes for anyone). The chair with it in it is heavy, and can still be fetched, so there is no dead end.
    const BD = { x: .6, z: -.2 }, sat = { get x() { return armc.x; }, get z() { return armc.z; }, get gone() { return !R.sat; } }; ten.bumps = [armc];
    R.onStep = t => {
      R.msg = '';
      if (R.sat) { ten.x = armc.x; ten.z = armc.z; ten.node.position.x = ten.x; ten.node.position.z = ten.z; return; }
      if (t === ten && ten.bumped === armc) { R.sat = true; ten.fixed = true; ten.active = false; ten.lookable = false; ten.solid = false; ten.x = armc.x; ten.z = armc.z; ten.node.position.set(ten.x, 0, ten.z); ten.node.scale.set(1, .8, 1); ten.node.rotation.y = armc.node.children[0].rotation.y; Snd.latch(false); buzz([30, 30, 60]); R.msg = 'It walked into the armchair, and sat down in it. It looks as if it means to stay.'; return; }
      if (Math.hypot(ten.x - BD.x, ten.z - BD.z) < .62) { R.stoodOn = true; R.msg = 'It is standing on the loose board. The board has not dipped.'; }
    };
    R.onOpen = () => { if (R.msg) caption(R.msg, 4600); };
    boardPuzzle(R, { x: .6, z: -.2, dx: 2.3, dz: -5, num: 4, heavy: [sat], light: [armc], rot: .75,
      latched: 'Latched. The wire runs to a loose board, out in the middle of the floor.',
      sayMe: 'The board dips. The far door unlatches. It is a long way to run.', sayIt: 'The board dips under the chair and what sits in it. The far door unlatches.', sayOff: 'The latch drops.', tooLight: 'Too light. The board wants more than an empty armchair.' });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The dining room. Dinner is at eight. It has been eight for forty years. It is still at the table.'];
      if (R.itOn && !s.w) return ['w', gentle() ? 'Oh. That is clever. It weighs more than it looks, sat down. Go on, while it holds the door.' : 'Oh. That is clever. It is made of forty years of unpaid bills, and now it has put them down. Go on.'];
      if (R.sat && !R.itOn && !s.s) return ['s', 'It sat. It always did like that chair. It will not get up for you now. But the chair still comes when you look at it.'];
      if (R.stoodOn && !R.sat && !s.n) return ['n', 'It is on the board, and the board has not noticed. Standing, it weighs nothing. It has not put its weight down since dinner.'];
      if (R.crept && !s.c) return ['c', 'Do not keep your eyes closed for long. It takes that as an invitation.'];
      if (R.meOn && !s.m) return ['m', 'See, it opens. Now run for it. You are quicker than you think.'];
      if (!s.b) return ['b', 'The far door is on a latch. The latch is on a board. You have met my boards.'];
      if (ten.moved && !R.sat && !s.k) return ['k', 'It has left the table. It never leaves the table. What did you do?'];
      if (R.n >= 3 && !R.meOn && !s.l) return ['l', 'Stand on the board yourself, and run. I would not lie to you about a door.'];
      if (R.fidgets >= 4 && !s.f) return ['f', 'There were always nine chairs. Sit down.'];
      if (R.n >= 7 && !R.sat && !s.h) return ['h', 'Forty years at that table, and never once on its feet. It is the sitting that weighs.'];
      return null;
    };
    return R;
  }
  // ================================================================== upstairs: the guest rooms. Each room has a rule the ground floor did not.
  function partition(g, x0, x1, z, tex, hw) {
    hw = hw || .62; addWall(g, x0, z, -hw, z, tex); addWall(g, hw, z, x1, z, tex);
    const l = new T.Mesh(new T.PlaneGeometry(hw * 2, .75), mat(Tex.bone)); l.position.set(0, 2.625, z); g.add(l);
    [-hw, hw].forEach(x => { const s = new T.Mesh(new T.BoxGeometry(.07, 2.25, .09), mat(Tex.wood)); s.position.set(x, 1.125, z); s.castShadow = true; g.add(s); });
  }
  function takeKey(t, text) { t.gone = true; t.node.visible = false; G.hasKey = true; $('inv').classList.add('on'); Snd.ping(); buzz(20); caption(text); if (G.last === t) G.last = null; }
  function pendant(g, x, z) { const p = hanging(art('pendant'), 2.4); p.position.set(x, 0, z); g.add(p); glow(g, x, 2.45, z, 1.5); }

  // Room 6: the landing (day). Teaches Neglect: the wardrobe only stands in the doorway while somebody is looking at it.
  function roomLanding() {
    const R = newRoom('landing'), g = R.group, W = walls(g, -3, 3, -4, 3.5); R.neglect = true;
    shell(g, -3, 3, -4, 3.5, Tex.wall6); partition(g, -3, 3, -2, Tex.wall6, .7); flap(R, -2.98, 1.5, -.9, H2);   // v7.2: a square of wall that folds down
    [W.s(art('windowMoon'), -2.2, .95), W.s(art('windowMoon'), 2.2, .95), W.s(art('picture', 1), 0, 1.5), W.w(art('bookshelf'), .6, 0), W.w(art('picture', 3), 2.4, 1.55), W.e(art('mirror'), 1.2, 1.3), W.e(art('longClock', 3), -.5, 0), W.e(art('picture', 5), 2.6, 1.5),
      deco(g, art('plant'), 2.6, 0, -1.5, -.4), deco(g, art('trunk'), -2.3, 0, -1.3, .5, true), deco(g, art('umbrellas'), 2.6, 0, 3.1, -2.6, true), deco(g, art('plant', 1), -2.65, 0, 3.15, 2.6),
      deco(g, art('picture', 0), -1.9, 1.55, -1.97), deco(g, art('picture', 4), 1.9, 1.55, -1.97), lay(g, art('runner'), 0, .011, 1.0, 0)].forEach(m => ngd(R, m));
    pendant(g, 0, .8); deco(g, art('sconce'), -1.25, 1.7, -1.97); glow(g, -1.25, 2.0, -1.9, 1.0);
    lights(g, { spot: [.6, 2.95, 2.2, -.2, 0, -1.2, 1.15, 1.1], points: [[-1.25, 1.9, -1.6, 0xf1b765, .8, 6]], amb: .5 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -1.6, z1: 3.1 }, { x0: -.45, x1: .45, z0: -3.3, z1: -1.6 }]; R.start = { x: 0, z: 2.3, yaw: 0 }; R.fog = [8, 26];
    const chair = thing(R, { id: 'chair', name: 'the chair', node: standing(art('chair'), 2.4), x: -2.1, z: 2.3, ngOn: true, step: 1.0, min: .8, far: 'A chair. Sturdy enough to stand on.', use() { caption('A chair. Sturdy enough to stand on, if it were somewhere useful.', 4200); } });
    thing(R, { id: 'coat', node: standing(art('coatStand'), -2.6), x: 2.2, z: 2.2, ngOn: true });
    thing(R, { id: 'door', node: standing(art('door', 6), 0), x: 0, z: -3.6, r: .4, reach: 1.5, solid: false, lookable: false, far: 'The wardrobe stands across the doorway.',
      use() { if (!G.hasKey) { Snd.rattle(); R.locked = true; caption(key.gone ? 'Locked. And the key went wherever the wardrobe went.' : 'Locked. The key is on top of the wardrobe.', 4400); return; } Snd.creak(); G.ledger = Math.max(G.ledger, 2); nextRoom(); } });
    const ward = thing(R, { id: 'wardrobe', node: standing(art('wardrobe'), 0), x: 0, z: -1.72, r: .85, fixed: true, ngOn: true, eyeY: 1.2,
      use() { caption('A wardrobe, across the doorway. Far too heavy to shift. There is a key on top of it.', 4200); } });
    // v8.9: the door behind the wardrobe is locked and its key lies on top of the wardrobe, out of reach. The chair can be fetched to stand on,
    // but the wardrobe (and the key with it) is put away if nobody looks at it for two blinks, and so is the chair. Attention has to be shared out.
    const km = cutMesh(art('key')); km.position.y = 2.24; km.scale.set(.6, .6, 1);
    const key = thing(R, { id: 'key', name: 'the key', node: km, x: 0, z: -1.5, solid: false, hang: true, fixed: true, lookable: false, reach: 2.3, far: 'A key, on top of the wardrobe.',
      use() {
        if (chair.ng === 2 || Math.hypot(chair.x - ward.x, chair.z - ward.z) > 1.7) { R.tried = (R.tried || 0) + 1; Snd.tick(); caption('Too high. Your fingers stop a hand short of it.', 4000); return; }
        R.stood = true; takeKey(key, 'You stand on the chair. The key, from the top of the wardrobe.');
      } });
    R.tick = () => { const off = G.hasKey || ward.ng === 2; if (off && !key.gone && !G.hasKey) R.lost = (R.lost || 0) + 1; key.gone = off; km.visible = !off; };
    R.onStep = (t, moved) => { if (t === ward && !moved && ward.ng !== 2) R.strained = true; };
    R.debug = () => ({ ward: ward.ng || 0, chair: chair.ng || 0, cd: +Math.hypot(chair.x - ward.x, chair.z - ward.z).toFixed(2), key: !key.gone, lost: R.lost || 0 });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'Upstairs. The guest rooms. I keep them tidy. Whatever nobody is looking at, I put away.'];
      if (ward.ng === 2 && !G.hasKey && !s.g) return ['g', 'The wardrobe is put away, and what was on top of it. I left its outline, in case it is wanted. Look at the outline and close your eyes, and back it comes.'];
      if (ward.ng === 2 && G.hasKey && !s.g2) return ['g2', 'The wardrobe is put away. Nobody was looking at it. You had what you wanted from it.'];
      if (ward.cameBack && !s.r) return ['r', 'You looked at where it was, so I fetched it back. I thought you wanted it.'];
      if (R.went && !s.w) return ['w', 'There. Something behind you went pale, and then it went. Nobody was looking at it.'];
      if (R.strained && !s.k) return ['k', 'It will not come when you look at it. Some things up here do the opposite.'];
      if (R.tried && chair.ng === 2 && !s.c) return ['c', 'I have put the chair away as well. Nobody had looked at it in some time.'];
      if (R.n >= 4 && !G.hasKey && !s.h) return ['h', 'You are not tall. I mention it kindly. There are things up here a person might stand on.'];
      if (R.n >= 7 && !G.hasKey && !s.h2) return ['h2', 'I only put away what nobody has looked at lately. A glance is enough. I do count them.'];
      if (R.n >= 4 && G.hasKey && ward.ng !== 2 && !s.h3) return ['h3', 'That wardrobe only stands there because you keep looking at it.'];
      return null;
    };
    return R;
  }

  // Room 7: the linen room (day). Teaches Exchange: the last two things you look at trade places.
  function roomLinen() {
    const R = newRoom('linen'), g = R.group, W = walls(g, -3, 3, -3.6, 3.5); R.exchange = true;
    shell(g, -3, 3, -3.6, 3.5, Tex.wall7);
    W.w(art('linen'), -1.6, 0); W.w(art('linen', 1), 2.2, 0); odd(R, W.w(art('picture', 2), .9, 1.6), { flip: true }); W.e(art('windowMoon'), 1.6, .95); W.e(art('dresser'), -1.5, 0); odd(R, W.e(art('picture', 4), .1, 1.6), { flip: true });
    W.s(art('coatHooks'), -1.3, 1.0); odd(R, W.s(art('picture', 0), 1.2, 1.5), { flip: true }); W.n(art('shelfJars', 1), -1.6, 1.7); odd(R, W.n(art('picture', 1), -.2, 1.55), { flip: true });
    deco(g, art('crate'), 2.5, 0, 3.0, -.6, true); odd(R, deco(g, art('mop'), -2.7, 0, 3.1, .5, true)); deco(g, art('sack'), -2.5, 0, -3.0, .4, true); deco(g, art('plant', 1), 2.7, 0, -3.2, -.4);
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[2.4, 0, -1.9, -.8], [-2.5, 0, 2.2, .9], [.4, 0, 3.1, 2.9], [-.9, 0, -3.1, .2]] });
    pendant(g, 0, .3); lay(g, art('rug'), 0, .008, .6, 0);
    secret(R, odd(R, W.s(art('door', 3), -.2, 0), { off: true, spots: [[-.2, 0, 3.47, Math.PI], [2.97, 0, 2.85, -H2]] }), 'moth', 'linen');
    lights(g, { spot: [.4, 2.95, 1.8, 0, 0, -.6, 1.15, 1.1], points: [[0, 2.2, .3, 0xf1b765, .7, 6]], amb: .52 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -3.2, z1: 3.1 }]; R.start = { x: 0, z: 2.6, yaw: 0 }; R.fog = [8, 26];
    // v8.9: one low table with a glass dome, and two tall stands nobody can reach the top of. Muddling the key with the pear or the candle only
    // puts the key up high. The dome is a thing as well: look at its knob and it can be muddled away, leaving whatever it kept on the low table.
    const TOPS = [[-1.7, .2], [1.7, .9], [-.2, -2.5]], HT = [.95, 1.95, 1.95];
    TOPS.forEach((p, i) => { table(g, p[0], p[1], i ? .5 : .7, i ? .5 : .6, HT[i]); blocker(R, p[0], p[1], .42); });
    const at = t => { let b = 0; TOPS.forEach((p, i) => { if (Math.hypot(t.x - p[0], t.z - p[1]) < Math.hypot(t.x - TOPS[b][0], t.z - TOPS[b][1])) b = i; }); return b; };
    const dg = new T.Group(), dm = cutMesh(art('dome')); dm.position.z = .06; dg.add(dm);
    const knob = new T.Mesh(new T.BoxGeometry(.4, .24, .1), new T.MeshBasicMaterial({ visible: false })); knob.position.set(0, .44, .1); dg.add(knob);
    const dome = thing(R, { id: 'dome', name: 'the glass dome', node: dg, hitNodes: [knob], x: TOPS[0][0], z: TOPS[0][1], sw: true, fixed: true, solid: false, reach: 1.8, eyeY: 1.4, far: 'A glass dome, with a knob on top.',
      use() { Snd.tick(); R.lifted = (R.lifted || 0) + 1; caption(at(dome) ? 'The glass, up on the tall stand.' : 'The dome will not lift. Not for a hand, at any rate.', 4200); } });
    const glass = t => at(t) === at(dome), high = t => at(t) > 0;
    const small = (id, name, a, i, use) => { const m = cutMesh(a); if (id === 'key') m.scale.set(.6, .6, 1); return thing(R, { id, name, node: m, x: TOPS[i][0], z: TOPS[i][1], sw: true, fixed: true, solid: false, reach: 1.8, use }); };
    const key = small('key', 'the key', art('key'), 0, () => {
      if (glass(key)) { Snd.tick(); caption(high(key) ? 'A key, under glass, up on the tall stand.' : 'A key, under a glass dome. The dome will not lift.', 4200); }
      else if (high(key)) { Snd.tick(); R.reached = (R.reached || 0) + 1; caption('Out of the glass, and out of reach. The stand is taller than you are.', 4200); }
      else takeKey(key, 'The key to the linen room.'); });
    const pear = small('pear', 'the pear', art('pear'), 1, () => caption(high(pear) ? 'A pear, up on the tall stand.' : glass(pear) ? 'A pear under glass. It looks better there.' : 'A pear. Wax, I think.'));
    const cup = small('cup', 'the candle', art('candles', 0), 2, () => caption(high(cup) ? 'A candle, up on the tall stand.' : glass(cup) ? 'A candle under glass.' : 'A candle. Somebody has been reading up here.'));
    thing(R, { id: 'door', node: standing(art('door', 7), 0), x: 1.6, z: -3.15, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!G.hasKey) { Snd.rattle(); caption(glass(key) ? 'Locked. The key is under the glass.' : 'Locked. The key is up on the tall stand.'); return; } Snd.creak(); G.ledger = Math.max(G.ledger, 3); nextRoom(); } });
    const OFF = { key: -.13, pear: .13, cup: .13 };
    R.tick = () => { [key, pear, cup, dome].forEach(t => { if (t.gone) return; const i = at(t), n = [key, pear, cup].filter(q => !q.gone && at(q) === i).length; t.node.position.y = HT[i] + .035; t.node.position.x = t.x + (t !== dome && n > 1 ? OFF[t.id] : 0); }); };
    R.debug = () => ({ key: at(key), dome: at(dome), pear: at(pear), cup: at(cup) });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The linen room. I am absent-minded in here. The last two things you look at, I muddle up.'];
      if (G.hasKey && !s.k) return ['k', 'You have the key. And I have something else under my glass. I do not see the difference.'];
      if (R.swaps && !s.s) return ['s', 'There. I had those two the wrong way round. Or the right way. One of the two.'];
      if (high(key) && !glass(key) && !s.u) return ['u', 'There. Out from under the glass. And up where nobody can reach it. I am only being helpful.'];
      if (R.swaps >= 2 && glass(key) && !high(key) && !s.b) return ['b', 'The glass does not mind what it keeps. It does not much mind where it sits, either.'];
      if (R.n >= 6 && R.swaps >= 2 && !G.hasKey && !s.h2) return ['h2', 'You have looked at three things in here. I count four that are not nailed down.'];
      if (R.n >= 4 && !R.swaps && !s.h) return ['h', 'Look at one thing. Then look at another. Then close your eyes. I will do the muddling.'];
      if (R.fidgets >= 2 && !s.f) return ['f', 'The cat does not muddle. The cat knows exactly where it is.'];
      return null;
    };
    return R;
  }

  // Room 8: Room Nine (night). Neglect, and the House lying about it. One Tenant fills the doorway and will not come when looked at.
  // Another has already been put away: it is only an outline, behind you, until you look at it and blink.
  function roomNine() {
    const R = newRoom('nine'), g = R.group, W = walls(g, -3, 3, -5.8, 3.5); R.neglect = true;
    shell(g, -3, 3, -5.8, 3.5, Tex.wall8); partition(g, -3, 3, -2, Tex.wall8);
    [W.e(art('windowMoon'), 1.4, .95), W.w(art('picture', 2), 1.6, 1.55), W.e(art('picture', 3), -.4, 1.55), W.s(art('picture', 1), 1.7, 1.5), W.s(art('mirror'), -.6, 1.3),
      deco(g, art('bed'), -2.3, 0, -.4, H2, true), deco(g, art('bed'), 2.3, 0, 1.9, -H2, true), deco(g, art('stool'), -2.4, 0, 1.2, .3, true), deco(g, art('plant'), 2.65, 0, -1.6, -.4),
      deco(g, art('picture', 0), -1.9, 1.55, -1.97), deco(g, art('portrait', G.wrong ? 1 : 0), 1.9, 1.55, -1.97),
      W.w(art('bed'), -3.9, 0), W.e(art('bed'), -3.9, 0), W.n(art('picture', 4), -1.9, 1.55), W.n(art('portrait', G.wrong ? 1 : 0), 1.9, 1.55)].forEach(m => ngd(R, m));
    deco(g, art('candles'), -2.4, .52, 1.2, .3, true); glow(g, -2.4, 1.0, 1.2, 1.4); pendant(g, 0, .6); deco(g, art('sconce'), 0, 1.75, -5.77); glow(g, 0, 2.05, -5.6, 1.1);
    deco(g, art('cobweb'), -2.6, 2.2, -1.97); const web = W.s(art('cobweb'), 2.6, 2.2);
    lights(g, { spot: [0, 2.95, 1.8, 0, 0, -1.4, 1.05, 1.1], points: [[-2.4, 1.3, 1.2, 0xf1b765, .8, 6], [0, 2.3, -4.2, 0x9bb34a, .75, 5.5]], amb: .42 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -1.55, z1: 3.1 }, { x0: -.42, x1: .42, z0: -2.5, z1: -1.55 }, { x0: -2.7, x1: 2.7, z0: -5.3, z1: -2.5 }]; R.start = { x: 0, z: 2.0, yaw: 0 }; R.fog = [8, 26];
    thing(R, { id: 'armchair', node: standing(art('armchair'), -2.2), x: 2.2, z: -.6, r: .45, ngOn: true });
    thing(R, { id: 'trunk', node: standing(art('trunk'), 2.4), x: -2.2, z: 2.7, r: .42, ngOn: true });
    const ten = thing(R, makeTenant(R, 0, -1.98)); ten.ngOn = true; ten.eyeY = 1.2; ten.fixed = true; ten.active = false; ten.isTenant = false; ten.r = .55;
    ten.use = () => caption('It fills the doorway. It is not looking at anything.');
    const ten2 = thing(R, makeTenant(R, -1.9, 3.0)); ten2.ngOn = true; ten2.eyeY = 1.2; ten2.node.rotation.y = 2.6; R.tenant = ten2; setNg(ten2, 2);
    const door = thing(R, { id: 'door', node: standing(art('door', 9), 0), x: 0, z: -5.35, r: .4, reach: 1.8, solid: false, lookable: false, ngOn: true, eyeY: 1.1, ghostUse: true, far: 'It is standing in the doorway.',
      use() { if (door.ng === 2) { caption('Only the outline of a door. Nobody has looked at it lately.', 4200); return; } Snd.creak(); nextRoom(); } });
    R.onStep = (t, moved) => { if (t === ten && !moved && ten.ng !== 2) R.strained = true; };
    R.onOpen = () => { if (ten2.cameBack && !R.stung) { R.stung = true; faceMe(ten2); Snd.sting(); buzz([120, 50, 220]); } };
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'Room Nine. It is standing in the doorway again. Whatever you do, do not take your eyes off it.'];
      if (ten2.cameBack && !s.r) return ['r', 'Oh. You looked at where the other one used to be, so I put it back.'];
      if (R.crept && !s.c) return ['c', 'Do not keep your eyes closed for long. It takes that as an invitation.'];
      if (ten.ng === 2 && door.ng === 2 && G.z < -2.5 && !s.d) return ['d', 'There was a door in here. Nobody was looking, so I put it away. Do not stare at where it was and close your eyes.'];
      if (ten.ng === 2 && !s.g) return ['g', 'You have neglected it clean away. How careless. Do not go through there.'];
      if (ten.ng === 1 && !s.f) return ['f', 'It is going pale. Quick, look at it. You would not want to lose it.'];
      if (R.strained && !s.k) return ['k', 'It will not come when you look at it. Not any more. It learned that from you.'];
      if (R.n >= 5 && ten.ng === 0 && !s.h) return ['h', 'I only put away what nobody watches. So watch it. Watch it closely.'];
      if (R.n >= 9 && ten.ng === 0 && !s.h2) return ['h2', 'There is nothing to see on the side walls. Do not stand facing one with your eyes shut.'];
      return null;
    };
    return R;
  }

  // Room 9: the stairwell (night). Pour: with your eyes shut, the room leans the way the phone leans, and loose things slide until something stops them.
  function roomStairs() {
    const R = newRoom('stairs'), g = R.group, W = walls(g, -3, 3, -4, 3.6); R.pour = true; R.pourBox = { x0: -2.75, x1: 2.75, z0: -3.7, z1: 3.3 };
    shell(g, -3, 3, -4, 3.6, Tex.wall6);
    W.e(art('stairs'), .9, 0); odd(R, W.e(art('picture', 2), -2.6, 1.6), { flip: true }); W.w(art('windowMoon'), 1.6, .95); odd(R, W.w(art('picture', 5), -.9, 1.6), { flip: true }); W.w(art('longClock', 2), -2.6, 0);
    W.s(art('coatHooks'), -1.2, 1.0); odd(R, W.s(art('picture', 3), 1.2, 1.5), { flip: true }); W.n(art('sconce'), -2.0, 1.7); glow(g, -2.0, 2.0, -3.9, 1.1); odd(R, W.n(art('portrait', G.wrong ? 1 : 0), -.6, 1.55), { flip: true });
    [0, 2].forEach(i => odd(R, W.s(art('portrait', G.wrong ? 1 : 0), -2.4 + i * 2.4, 1.6), { off: true, flip: true }));
    odd(R, deco(g, art('tenant'), 0, 0, 0, 0, true), { shy: true, fig: true, spots: [[2.8, 0, 3.4, -2.4], [-2.8, 0, 3.4, 2.4]] });
    pendant(g, 0, 0); const web = W.n(art('cobweb'), 2.6, 2.2);
    secret(R, odd(R, W.w(art('door', 4), .4, 0), { off: true, spots: [[-2.97, 0, .4, H2], [.2, 0, 3.57, Math.PI]] }), 'moth', 'stairs');
    lights(g, { spot: [.3, 2.95, 1.8, 0, 0, -1.0, 1.05, 1.1], points: [[-2.0, 1.9, -3.4, 0xf1b765, .8, 6], [2.4, 2.2, 2.6, 0x9bb34a, .6, 5]], amb: .44 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -3.5, z1: 3.2 }]; R.start = { x: .6, z: 2.6, yaw: 0 }; R.fog = [8, 26];
    const post = (x, z) => thing(R, { id: 'post', node: standing(art('post'), 0), x, z, r: .3, lookable: false });
    post(-2.25, -1.0); post(-1.1, -3.25);
    const trunk = thing(R, { id: 'trunk', node: standing(art('trunk'), .3), x: -2.25, z: 2.2, r: .45, loose: true, fixed: true });
    const box = thing(R, { id: 'hatbox', node: standing(art('hatbox'), 0), x: 1.5, z: .5, r: .28, loose: true, fixed: true, solid: false });   // light enough that the trunk and your feet go straight past it
    boardPuzzle(R, { x: -.25, z: -3.25, dx: 1.7, dz: -4, num: 8, heavy: [trunk], light: [box],
      latched: 'Latched. The wire runs to a loose board by the wall, next to the post.',
      sayMe: 'The board dips. The latch lifts. Step off, and it drops.', sayIt: 'The board dips under the trunk. Across the room, the latch lifts.', sayOff: 'The latch drops.', tooLight: 'Too light. The board does not notice a hatbox.' });
    R.onStep = (t, moved) => { if ((t === trunk || t === box) && !moved) R.strained = true; };
    const boardTick = R.tick;   // the board and its latch live in this tick: keep it running
    R.tick = () => { boardTick(); };   // v8.3: no goal banner on entry (the aim is in the pause menu; the tilt how-to shows while the eyes are shut)
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The stairwell. While your eyes are shut, this part of me leans whichever way you tip it, and whatever is loose slides. The trunk wants to be on the loose board, by the door.'];
      if (R.itOn && !s.w) return ['w', 'The trunk is on the board. I did not think you had it in you.'];
      if (R.slid && !s.p) return ['p', 'Hear that? Everything loose went to the low side. I do love a good lean.'];
      if (R.strained && !s.k) return ['k', 'Looking will not fetch it. It is far too heavy to come when called. It only slides.'];
      if (R.n >= 2 && !R.pours && !s.t) return ['t', 'Tip me. Go on. Any way you like. Nothing in here is nailed down, except the posts.'];
      if (R.slid >= 2 && !R.wasOn && !s.l) return ['l', 'Pour it all at the door. Trust me. Everything ends up at the door in the end.'];
      if (R.slid >= 5 && !R.wasOn && !s.h) return ['h', 'A trunk slides until something stops it. The post by the board is there for a reason.'];
      if (R.fidgets >= 4 && !s.f) return ['f', 'The stairs go up. They have always gone up. Do not count them.'];
      return null;
    };
    return R;
  }

  // Room 10: the attic (night). Duration: the lock is a clock that runs only while your eyes are shut, one hour a tick, and runs back when you look.
  // It opens at twelve and says five. Something behind you takes a step on every tick.
  function roomAttic() {
    const R = newRoom('attic'), g = R.group, W = walls(g, -3, 3, -5, 4); R.beat = 1.6; R.noCreep = true; R.tries = 0;
    shell(g, -3, 3, -5, 4, Tex.wall7);
    const clockM = W.n(art('clock', 5), 1.15, 1.45); let hour = 5;
    const setHour = h => { hour = h; clockM.material.map = art('clock', h).tex; clockM.material.needsUpdate = true; };
    odd(R, W.w(art('picture', 1), -2.4, 1.6), { flip: true }); W.w(art('bookshelf', 2), .4, 0); W.e(art('windowMoon'), -1.2, .95); odd(R, W.e(art('picture', 0), 1.4, 1.6), { flip: true }); W.w(art('longClock', 7), 2.8, 0); W.e(art('longClock', 1), 2.9, 0);
    [-2.3, -.8, .8, 2.3].forEach((x, i) => odd(R, W.s(art('clock', (i * 3 + 2) % 12 + 1), x, 1.7), { flip: true }));
    deco(g, art('crate'), -2.5, 0, -4.3, .5, true); deco(g, art('trunk'), 2.3, 0, -1.2, -.9, true); blocker(R, 2.3, -1.2, .5); deco(g, art('hatbox'), -2.5, 0, .6, .4, true); deco(g, art('sack'), 2.6, 0, 1.6, -.5, true);
    deco(g, art('candles'), -2.5, .5, -4.3, .5, true); glow(g, -2.5, 1.0, -4.3, 1.4); pendant(g, 0, -1.2);
    secret(R, odd(R, W.e(art('door', 2), .2, 0), { off: true, spots: [[2.97, 0, .2, -H2], [-1.4, 0, -4.97, 0]] }), 'moth', 'attic'); deco(g, art('cobweb'), -2.6, 2.2, -4.97); const web = W.s(art('cobweb'), 2.6, 2.2);
    lights(g, { spot: [0, 2.95, .6, 0, 0, -2.4, 1.05, 1.1], points: [[-2.4, 1.3, -4.0, 0xf1b765, .8, 6], [1.15, 2.2, -4.4, 0x9bb34a, .8, 5]], amb: .42 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -4.5, z1: 3.6 }]; R.start = { x: 0, z: -1.4, yaw: 0 }; R.fog = [8, 26];
    const HOME = { x: .3, z: 3.2 }, ten = thing(R, makeTenant(R, HOME.x, HOME.z)); R.tenant = ten; ten.node.rotation.y = Math.PI;
    const put = (x, z) => { ten.x = x; ten.z = z; ten.node.position.x = x; ten.node.position.z = z; };
    thing(R, { id: 'door', node: standing(art('door', 10), 0), x: 0, z: -4.6, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!R.unlocked) { Snd.rattle(); caption('The lock is a clock. It opens at twelve. It says ' + ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'][hour] + '.', 4200); return; } Snd.creak(); G.ledger = Math.max(G.ledger, 5); nextRoom(); } });
    R.onShut = () => { const d = distTo(ten); ten.step = Math.max(.25, (d - 1.15) / 7); ten.min = .55; };
    R.onBeat = n => {
      if (!R.unlocked && n <= 4) setHour((hour % 12) + 1);   // v8.9: the spring only has four ticks in it per rest
      if (n === 5 && !R.unlocked) { R.ran = (R.ran || 0) + 1; Snd.rattle(); if (R.ran <= 2) Voice.say('That is all the spring has. Four.'); }
      if (fright()) { const m = approach(ten); if (m) { Snd.foot(panOf(ten), distTo(ten)); buzz(25); } checkCaught(); }
      if (!G.opts.sound) { $('sub').textContent = '· '.repeat(n); $('sub').classList.add('on'); }   // with the sound off there is nothing to count, so the dark shows it
    };
    // v8.9: seven ticks are needed and one rest only gives four. The hands fly back to five only if the clock is in view when your eyes open,
    // and the one behind you only goes home if IT is in view. So open them facing away from the clock: it keeps its place, and three more will do.
    const CK = { x: clockM.position.x, z: clockM.position.z, eyeY: 1.75 };
    R.onOpen = () => {
      if (R.unlocked) return;
      if (hour === 12) { R.unlocked = true; Snd.latch(true); caption('Twelve. The lock lets go.', 4200); return; }
      if (inView(ten)) put(HOME.x, HOME.z); else if (B.beats) R.unseen = (R.unseen || 0) + 1;
      if (!B.beats) return;
      if (inView(CK)) { if (hour !== 5) { R.tries++; Snd.rattle(); caption('Not twelve. You looked, and the hands flew back to five.', 4200); } setHour(5); }
      else { R.held = (R.held || 0) + 1; caption('Behind you the ticking has stopped. Nothing ran back.', 4200); }
    };
    R.tick = () => { if (B.phase === 'open' && G.mode === 'play' && (ten.x !== HOME.x || ten.z !== HOME.z) && inView(ten)) { put(HOME.x, HOME.z); Snd.foot(0, 3); R.sent = (R.sent || 0) + 1; } };   // seen at any time with your eyes open, it is back where it started
    R.debug = () => ({ hour, held: R.held || 0, tries: R.tries, ten: +distTo(ten).toFixed(2) });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The attic. The lock on that door is a clock. It opens at twelve. It says five. It only runs while your eyes are shut.'];
      if (R.unlocked && !s.u) return ['u', 'Twelve. It is right behind you. I would not close them again, if I were you.'];
      if (R.tries >= 1 && !s.b) return ['b', 'It runs back when you look at it. So does the one behind you. Neither likes to be caught at it.'];
      if (R.held && hour !== 12 && !s.k) return ['k', 'It has kept its place. Nobody looked. I find that most things do, when nobody looks.'];
      if (R.tries >= 3 && !R.held && !s.h) return ['h', 'Seven ticks wanted, and four each time you close your eyes. You are hopeless with numbers. So is the clock, unless it is watched.'];
      if (R.tries >= 5 && !R.held && !s.h2) return ['h2', 'You open your eyes and there it is, every time, caught out. You need not be facing it when you do.'];
      return null;
    };
    return R;
  }

  // Room 11: the box room (dawn). Exchange again: the door and its key are across a floor that is not there. Bring them over. Mind what else you bring.
  function roomBox() {
    const R = newRoom('box'), g = R.group, tex = Tex.wall8, W = walls(g, -3, 3, -4.6, 3.5); R.exchange = true;
    flat(g, 6, 3.3, 0, 0, 1.85, rep(Tex.floor, 3, 1.65)); flat(g, 6, 1.8, 0, 0, -3.7, rep(Tex.floor, 3, .9)); flat(g, 6, 8.1, 0, 3, -.55, rep(Tex.ceil, 6, 8.1), true);
    addWall(g, -3, -4.6, 3, -4.6, tex); addWall(g, 3, -4.6, 3, 3.5, tex); addWall(g, 3, 3.5, -3, 3.5, tex); addWall(g, -3, 3.5, -3, -4.6, tex);
    const pit = new T.Mesh(new T.PlaneGeometry(6, 3), new T.MeshBasicMaterial({ color: sk().beyond })); pit.rotation.x = -H2; pit.position.set(0, -2.2, -1.3); g.add(pit);
    [[-2.8, Math.PI], [.2, 0]].forEach(q => { const c = new T.Mesh(new T.PlaneGeometry(6, 2.2), mat(Tex.wood)); c.position.set(0, -1.1, q[0]); c.rotation.y = q[1]; g.add(c); const e = new T.Mesh(new T.PlaneGeometry(6, .34), mat(Tex.torn, { alphaTest: .5 })); e.rotation.x = -H2; e.rotation.z = q[1]; e.position.set(0, .004, q[0] + (q[1] ? -.1 : .1)); g.add(e); });
    odd(R, W.s(art('picture', 1), -1.4, 1.5), { flip: true }); W.s(art('windowMoon'), 1.6, .95); W.w(art('bookshelf', 1), 1.8, 0); odd(R, W.w(art('picture', 4), -3.6, 1.55), { flip: true }); W.e(art('mirror'), 2.2, 1.3); odd(R, W.e(art('picture', 2), -3.7, 1.55), { flip: true });
    odd(R, W.n(art('portrait', G.wrong || fright() ? 1 : 0), 1.9, 1.55), { flip: true }); deco(g, art('crate'), -2.5, 0, 3.0, .5, true); deco(g, art('hatbox'), 2.5, 0, 3.0, -.4, true); deco(g, art('plant'), 2.65, 0, .7, -.5);
    const up = deco(g, art('chair'), -1.2, 3, 2.2, .4); up.rotation.z = Math.PI; odd(R, up, { off: true });
    secret(R, odd(R, W.s(art('door', 6), .2, 0), { off: true, spots: [[.2, 0, 3.47, Math.PI], [-2.97, 0, .7, H2]] }), 'moth', 'box');
    pendant(g, 0, 1.8); deco(g, art('sconce'), -1.9, 1.7, -4.57); glow(g, -1.9, 2.0, -4.45, 1.0);
    lights(g, { spot: [.3, 2.95, 2.2, 0, 0, -.6, 1.1, 1.1], points: [[-1.9, 1.9, -4.2, 0xf1b765, .8, 7]], amb: .46 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: .45, z1: 3.1 }]; R.start = { x: 0, z: 2.6, yaw: 0 }; R.fog = [8, 26];
    const sw = (id, name, node, x, z, o) => thing(R, Object.assign({ id, name, node, x, z, sw: true, fixed: true }, o || {}));
    const km = cutMesh(art('key')); km.position.y = 1.2;
    const key = sw('key', 'the key', km, -1.0, -4.5, { solid: false, reach: 1.7, far: 'The key hangs across the gap. The floor between is not there.', use() { takeKey(key, 'The key to the box room.'); } });
    const door = sw('door', 'the door', standing(art('door', 11), 0), .3, -3.7, { r: .4, reach: 1.8, far: 'The door is across the gap. The floor between is not there.',
      use() { if (!G.hasKey) { Snd.rattle(); caption(key.z < 0 ? 'Locked. Its key hangs on the far wall.' : 'Locked. Its key is on this side now.'); return; } Snd.creak(); G.ledger = Math.max(G.ledger, 5); nextRoom(); } });
    sw('stand', 'the coat stand', standing(art('coatStand'), .3), -1.7, 1.2);
    sw('trunk', 'the trunk', standing(art('trunk'), -.3), 1.6, 1.5, { r: .42 });
    const ten = thing(R, makeTenant(R, 1.9, -3.6)); R.tenant = ten; ten.sw = true; ten.active = false; ten.name = torn() ? 'the tall one' : 'the Lodger';
    // v8.9: the door is only ever muddled with something that could be mistaken for it, and the one thing that tall is standing over there.
    // So the thing the House keeps daring you to bring over has to be brought over, and then traded back for the door.
    R.canSwap = (a, b) => { if ((a === door || b === door) && a !== ten && b !== ten) { R.refused = (R.refused || 0) + 1; return false; } return true; };
    R.debug = () => ({ refused: R.refused || 0, door: door.z > 0, ten: ten.z > 0, key: key.z > 0 });
    R.tick = () => { const on = ten.z > 0; if (on && !ten.active) { faceMe(ten); R.brought = true; } ten.active = on; };
    R.onOpen = () => { if (ten.active && !R.stung) { R.stung = true; Snd.sting(); buzz([120, 50, 220]); } };
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'Morning. The box room. The door is over there, and so is its key. The floor between has not been delivered.'];
      if (R.brought && !s.t) return ['t', fright() ? 'Oh, you brought it over. It will be so pleased. Look at it, and something over there, and I will take it back.' : 'Oh, you brought the Lodger over. It wanted to see you off.'];
      if (R.crept && !s.c) return ['c', 'Do not keep your eyes closed for long. It takes that as an invitation.'];
      if (door.z > 0 && !s.d) return ['d', 'A door standing in the middle of a room. I see nothing odd about that.'];
      if (G.hasKey && !s.k) return ['k', 'The key. Now you only want a door to go with it.'];
      if (R.swaps && !s.s) return ['s', 'There. You remember. The last two things you look at, I muddle.'];
      if (R.n >= 3 && !R.swaps && !s.l) return ['l', fright() ? 'If I were you, I would look at the tall one over there, and then at something near you. It is so lonely on that side.' : 'Look at something over there. Then at something near you. Then close your eyes.'];
      if (R.refused && door.z < 0 && !s.r) return ['r', 'A door, for that? I am absent-minded. I am not blind. I only muddle a thing with something I might take it for.'];
      if (R.n >= 8 && R.refused && door.z < 0 && !s.h) return ['h', 'What in this house has ever been mistaken for a door? You have seen it stand in enough of them.'];
      if (R.fidgets >= 3 && !s.f) return ['f', 'Everything is exactly where you left it. More or less.'];
      return null;
    };
    return R;
  }
  // ================================================================== further up: things to pull, things to notice
  // Room 12: the lamp room (day). Three lamps on one cord: pull one down a notch and its neighbour goes up a notch. The door wants them level.
  // Approach still holds: a lamp you looked at last comes down to you in the dark.
  function roomLamps() {
    const R = newRoom('lamps'), g = R.group, W = walls(g, -3, 3, -4, 3.5), a = art('pendant'), sh = a.H - a.pad * 2;
    shell(g, -3, 3, -4, 3.5, Tex.wall7);
    const rail = new T.Mesh(new T.BoxGeometry(6, .05, .03), mat(Tex.wood)); rail.position.set(0, 1.75, -3.97); g.add(rail);   // the lamps are level when their rims meet this rail
    odd(R, W.n(art('picture', 2), -2.1, 1.95), { flip: true }); odd(R, W.n(art('picture', 5), 2.1, 1.95), { flip: true }); W.w(art('windowMoon'), -1.5, .95); W.w(art('bookshelf', 1), 1.4, 0); W.e(art('dresser'), -1.6, 0); odd(R, W.e(art('picture', 0), -.25, 1.6), { flip: true }); W.e(art('windowMoon'), 2.2, .95);
    W.s(art('coatHooks'), 1.4, 1.0); odd(R, W.s(art('picture', 3), -1.2, 1.5), { flip: true }); deco(g, art('plant'), -2.65, 0, 3.1, .5); deco(g, art('sofa'), 0, 0, 3.42, Math.PI, true); odd(R, deco(g, art('stool'), 2.4, 0, 1.6, .3, true)); lay(g, art('rug'), 0, .008, .4, 0);
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[2.5, 0, 2.9, -.7], [-2.5, 0, -3.2, .6], [.9, .42, 3.3, 3.0], [-2.4, 0, 1.0, 1.0]] });
    secret(R, odd(R, W.w(art('door', 8), 2.9, 0), { off: true, spots: [[-2.97, 0, 2.9, H2], [2.97, 0, .9, -H2]] }), 'moth', 'lamps');
    lights(g, { spot: [.4, 2.95, 2.2, 0, 0, -1.0, 1.15, 1.1], points: [[0, 1.9, -1.6, 0xf1b765, .9, 7]], amb: .52 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -3.3, z1: 3.0 }]; R.start = { x: 0, z: 2.4, yaw: 0 }; R.fog = [8, 26];
    const TOP = 2.55, STEP = .27, LEVEL = 2, NL = 4, drop = [4, 0, 3, 1], yOf = d => TOP - d * STEP - sh;
    const lamps = [-1.35, -.45, .45, 1.35].map((x, i) => {
      const n = new T.Group(), m = cutMesh(a); n.add(m); const cord = new T.Mesh(new T.BoxGeometry(.014, 1, .014), new T.MeshBasicMaterial({ color: 0x1d1712 })); n.add(cord);
      const gl = glow(n, 0, 0, .02, 1.3); const t = thing(R, { id: 'lamp' + i, node: n, x, z: -1.6, fixed: true, solid: false, hang: true, reach: 2.3, lamp: i, far: 'A hanging lamp, on a cord.', use() { pull(i, true); } });
      t.m = m; t.cord = cord; t.gl = gl; m.position.y = yOf(drop[i]); return t;
    });
    function pull(i, hand) {
      if (R.level) { if (hand) caption('Level. Leave well alone.'); return false; }
      const j = (i + 1) % NL; if (drop[i] >= 4 || drop[j] <= 0) { if (hand) { Snd.rattle(); caption(drop[i] >= 4 ? 'It is as low as it goes.' : 'It will not give. The lamp to its right is already at the ceiling.'); } return false; }
      drop[i]++; drop[j]--; R.pulls = (R.pulls || 0) + 1; if (hand) { Snd.latch(false); buzz(15); }
      if (drop.every(d => d === LEVEL)) { R.level = true; setTimeout(() => { Snd.latch(true); Snd.ping(); if (B.phase === 'open') caption('All four hang level. Across the room, a lock lets go.', 4500); }, 500); }
      return true;
    }
    thing(R, { id: 'door', node: standing(art('door', 12), 0), x: 1.9, z: -3.5, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!R.level) { Snd.rattle(); caption('Locked. Four little chains run up from the lock to the lamps.', 4200); return; } Snd.creak(); nextRoom(); } });
    R.onStep = t => { if (t && t.lamp != null && pull(t.lamp, false)) { R.came = true; Snd.slide(panOf(t), distTo(t)); } };
    R.tick = () => lamps.forEach((t, i) => { const y = yOf(drop[i]), m = t.m; m.position.y += (y - m.position.y) * .18; const top = m.position.y + sh, len = 3 - top; t.cord.scale.y = len; t.cord.position.y = top + len / 2; t.gl.position.y = m.position.y + sh * .3; });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The lamp room. Four lamps on one cord. Pull one down, and the lamp to its right goes up. The last one answers to the first. The door likes them level with the rail.'];
      if (R.level && !s.w) return ['w', 'Level. How restful. Go on through, before I fidget.'];
      if (R.came && !s.c) return ['c', 'You looked at it, so it came down to you. Things do that here. Remember?'];
      if (R.pulls && !s.p) return ['p', 'Tug away. I had them level once. It lasted a week.'];
      if (R.n >= 5 && !R.level && !s.h) return ['h', 'The left one drags on the floor, and only the right-hand lamp can lift it. I would start on the right.'];
      if (R.fidgets >= 2 && !s.f) return ['f', 'The cat likes this room. It is the only one where the light comes to it.'];
      return null;
    };
    return R;
  }

  // Room 13: the passage (day). Walk it again and again. If everything is as it was, go on through the far door. If anything has changed, go back.
  // Four right in a row and the far door goes somewhere else. Nothing here moves on a blink: it only changes while the House refolds it.
  const LOOP_N = 18;
  function roomLoop() {
    const L = G.loop || (G.loop = { n: 0, an: -1, used: [] }), an = L.an, R = newRoom('loop'), g = R.group, tex = Tex.wall6, pw = G.wrong ? 1 : 0;
    flat(g, 2.8, 11, 0, 0, 0, rep(Tex.floor, 1.4, 5.5)); flat(g, 2.8, 11, 0, 3, 0, rep(Tex.ceil, 2.8, 11), true);
    addWall(g, -1.4, 5.5, -1.4, -5.5, tex); addWall(g, 1.4, -5.5, 1.4, 5.5, tex); addWall(g, 1.4, 5.5, -1.4, 5.5, tex); addWall(g, -1.4, -5.5, 1.4, -5.5, tex);
    const w = (a, z, y) => deco(g, a, -1.37, y, z, H2), e = (a, z, y) => deco(g, a, 1.37, y, z, -H2);
    w(an === 0 ? art('sitter', 3) : art('portrait', pw), 2.7, 1.55); const p1 = e(art('picture', 1), 3.0, 1.55); if (an === 1) { p1.rotation.z = Math.PI; p1.position.y += p1.userData.h; }
    (an === 2 ? w : e)(art('clock', 3), 1.2, 1.9); if (an !== 3) deco(g, art('chair'), an === 5 ? .15 : -1.0, 0, an === 5 ? -.9 : 1.6, an === 5 ? 0 : .9, true);
    if (an === 4) deco(g, art('tenant'), .95, 0, -5.1, -.3, true);
    if (an !== 6) w(art('windowMoon'), -.4, .95); deco(g, art('plant'), an === 7 ? 1.05 : -1.05, 0, -2.4, .4);
    if (an !== 8) lay(g, art('runner'), 0, .01, 1.2, 0); lay(g, art('runner'), 0, .011, -2.2, an === 13 ? H2 : 0);
    [3.0, 0, -3.0].forEach((z, i) => { if (an === 9 && i === 1) return; pendant(g, 0, z); });
    if (an === 10) e(art('door', 0), -1.4, 0); an === 11 ? w(art('portrait', pw), -3.4, 1.55) : w(art('mirror'), -3.4, 1.3);
    e(art('picture', 4), -3.2, 1.6); w(art('sconce'), 1.4, 1.7); glow(g, -1.25, 2.0, 1.4, 1.0); deco(g, art('umbrellas'), 1.05, 0, 4.9, -2.8, true); deco(g, art('stool'), an === 12 ? -1.0 : 1.0, 0, -.6, -.3, true); deco(g, art('vase'), an === 12 ? -1.0 : 1.0, .52, -.6, -.3, true);
    if (an === 14) deco(g, art('cat'), -.9, 0, -4.2, .6, true); if (an === 15) deco(g, art('boots'), .55, 0, .4, .5, true); if (an === 16) e(art('picture', 1), .2, 1.55); if (an === 17) deco(g, art('trunk'), -1.0, 0, -3.7, 1.2, true);   // was a cobweb, which does not show on a daylit wall
    lights(g, { spot: [0, 2.95, 2.0, 0, 0, -1.5, 1.1, 1.0], points: [[-1.1, 1.9, 1.4, 0xf1b765, .8, 7], [0, 2.2, -3.2, 0xf1b765, .6, 6]], amb: .5 });
    R.walk = [{ x0: -1.1, x1: 1.1, z0: -5.0, z1: 5.0 }]; R.start = { x: 0, z: 4.2, yaw: 0 }; R.fog = [7, 24];
    const SAY_OK = ['One. Do keep up.', 'Two. You have an eye for this. I shall have to try harder.', 'Three. One more. I would not get comfortable.'];
    // v6.5: every change is big and in plain view from where you come in, and a missed one is named afterwards
    const WHAT = ['The portrait had turned its back.', 'The first picture was hanging upside down.', 'The clock had crossed to the other wall.', 'The chair was gone.', 'Somebody was standing by the far door.', 'The chair was out in the middle of the floor.', 'The window was gone.', 'The plant had crossed the passage.', 'The near carpet was gone.', 'The middle lamp was gone.', 'There was a door in the wall that was never there.', 'The mirror had become a portrait.', 'The stool and its vase had crossed the passage.', 'The far carpet was lying crossways.', 'There was a cat.', 'There was a pair of boots on the floor.', 'There was one picture too many.', 'There was a trunk by the far door.'];
    function pass(on) {
      const right = (an < 0) === on; if (right) L.n++; else L.n = 0;
      if (L.n >= 4) { Snd.creak(); nextRoom(); return; }
      let next = -1; if (L.n > 0 || !right) { if (L.used.length >= LOOP_N) L.used = []; if (Math.random() < (right && an < 0 ? .75 : .55)) { do next = Math.random() * LOOP_N | 0; while (L.used.indexOf(next) >= 0 || (next === 4 && gentle())); L.used.push(next); } }
      L.an = next; Snd.creak(); const keep = G.loop; G.mode = 'moving'; hint('');
      forceDark(5.5, () => { loadRoom(G.ix); G.loop = keep; }, right ? SAY_OK[L.n - 1] : an < 0 ? 'No. Nothing had changed. You imagined it. From the beginning.' : 'No. ' + WHAT[an] + ' You walked straight past it. From the beginning.');
    }
    thing(R, { id: 'on', node: standing(art('door', L.n), 0), x: 0, z: -5.3, r: .4, reach: 1.8, solid: false, lookable: false, far: 'The far door. The number on it is how many you have got right.', use() { pass(true); } });
    thing(R, { id: 'back', node: standing(art('door', 0), Math.PI), x: 0, z: 5.3, r: .4, reach: 1.8, solid: false, lookable: false, far: 'The door you came in by.', use() { pass(false); } });
    // v8.3: no rule banner on entry (the rule is in the pause menu's Aim)
    R.line = () => {
      const s = R.said;
      if (!L.a) { L.a = true; return ['a', 'The passage. Look at it well. If it is all as it was, go on through the far door. If anything has changed, go back the way you came. Four right, and I let you out.']; }
      if (R.n >= 2 && !s.b) return ['b', 'Closing your eyes will not help you in here. I only change this one while you are between doors.'];
      return null;
    };
    return R;
  }

  // Room 14: twelve doors (night). None of them is the way on. The way on is a hatch in the ceiling that nobody has looked at, so the House has put it away.
  function roomTwelve() {
    const R = newRoom('twelve'), g = R.group, W = walls(g, -4, 4, -4, 4); R.neglect = true;
    shell(g, -4, 4, -4, 4, Tex.wall8);
    const WHAT = ['bricks', 'mirror', 'bricks', 'paper', 'bricks', 'moth', 'tenant', 'paper', 'bricks', 'mirror', 'paper', 'bricks'], CAP = { bricks: 'Bricks.', mirror: 'A mirror. You, looking tired.', paper: 'Wallpaper. The same wallpaper.', tenant: 'Somebody is standing in it.', moth: 'A cupboard. Something small is pinned inside.' };
    let num = 0; const doorAt = (m) => {
      const k = ++num, what = WHAT[k - 1]; let open = false, item = null;
      const d = { id: 'd' + k, lookable: false, solid: false, reach: 2.1, moved: 0, x: m.position.x, z: m.position.z, far: 'Door number ' + k + '.',
        use() { if (open) { if (item && item.visible) takeMoth('twelve', item); else caption(what === 'moth' ? 'An empty cupboard.' : CAP[what]); return; }
          open = true; R.opened = (R.opened || 0) + 1; item = openDoor(g, m, what === 'paper' ? 'bricks' : what, 'twelve'); if (item) { item.userData.thing = d; R.hits.push(item); }
          if (what === 'paper') { const a = m.userData.a, c = new T.Mesh(new T.PlaneGeometry((a.W - a.pad * 2) * .86, (a.H - a.pad * 2) * .94), mat(rep(Tex.wall8, .33, .7))); c.position.set(d.x + Math.sin(m.rotation.y) * .016, (a.H - a.pad * 2) * .47, d.z + Math.cos(m.rotation.y) * .016); c.rotation.y = m.rotation.y; g.add(c); }
          if (what === 'tenant') R.met = true; caption(what === 'moth' && !item ? 'An empty cupboard. You have been here before.' : CAP[what], 3600); } };
      m.userData.thing = d; R.hits.push(m);
    };
    [-2.4, 0, 2.4].forEach(x => doorAt(W.n(art('door', num + 1), x, 0))); [-2.4, 0, 2.4].forEach(z => doorAt(W.e(art('door', num + 1), z, 0)));
    [2.4, 0, -2.4].forEach(x => doorAt(W.s(art('door', num + 1), x, 0))); [2.4, 0, -2.4].forEach(z => doorAt(W.w(art('door', num + 1), z, 0)));
    lay(g, art('rug'), 0, .008, 0, 0); deco(g, art('candles'), -3.6, 0, -3.6, .6, true); glow(g, -3.6, .5, -3.6, 1.4); deco(g, art('candles'), 3.6, 0, 3.6, -2.4, true); glow(g, 3.6, .5, 3.6, 1.4);
    deco(g, art('cobweb'), -3.6, 2.2, -3.97); const web = W.s(art('cobweb'), 3.6, 2.2);
    lights(g, { spot: [0, 2.95, 2.2, 0, 0, -1.0, 1.0, 1.2], points: [[-3.4, 1.0, -3.4, 0xf1b765, .8, 6], [3.4, 1.0, 3.4, 0xf1b765, .8, 6], [0, 2.2, 0, 0x9bb34a, .55, 4.5]], amb: .44 });
    R.walk = [{ x0: -3.6, x1: 3.6, z0: -3.6, z1: 3.6 }]; R.start = { x: 0, z: 2.6, yaw: 0 }; R.fog = [9, 28];
    thing(R, { id: 'armchair', node: standing(art('armchair'), .5), x: -2.0, z: 1.4, r: .45, ngOn: true });
    // the hatch: flat on the ceiling, off to one side, put away until somebody looks up at where it was
    const ha = art('hatch'), hm = new T.Mesh(new T.PlaneGeometry(ha.W, ha.H), mat(ha.tex, { alphaTest: .5 })); hm.rotation.x = H2; hm.position.y = 2.97;
    const hatch = thing(R, { id: 'hatch', node: hm, x: 1.2, z: -1.2, fixed: true, solid: false, hang: true, ngOn: true, eyeY: 2.97, reach: 9, ghostUse: true, far: 'A hatch in the ceiling.',
      use() { caption(hatch.ng === 2 ? 'Only the outline of a hatch, on the ceiling. Nobody has looked at it lately.' : 'A hatch in the ceiling. A cord hangs from it.', 4200); } });
    setNg(hatch, 2);
    const cg = new T.Group(), cord = new T.Mesh(new T.BoxGeometry(.02, 1.25, .02), new T.MeshBasicMaterial({ color: 0xc39a45 })); cord.position.y = 2.33; cg.add(cord); const bob = new T.Mesh(new T.SphereGeometry(.07, 10, 8), new T.MeshBasicMaterial({ color: 0xa2472a })); bob.position.y = 1.68; cg.add(bob);
    const grab = new T.Mesh(new T.BoxGeometry(.3, 1.4, .3), new T.MeshBasicMaterial({ visible: false })); grab.position.y = 2.2; cg.add(grab);
    const lad = cutMesh(art('ladder')); lad.position.set(1.2, 0, -1.55); lad.visible = false; g.add(lad);
    const cd = thing(R, { id: 'cord', node: cg, x: 1.2, z: -1.2, lookable: false, solid: false, hang: true, reach: 2.2, far: 'A cord, hanging from the hatch.',
      use() { if (R.down) return; R.down = true; cg.visible = false; lad.visible = true; hatch.ngOn = false; setNg(hatch, 0); Snd.haul(0, 1); buzz([30, 40, 60]); caption('The hatch drops open, and a ladder comes down with it.', 4200); } });
    const ld = { id: 'ladder', lookable: false, solid: false, reach: 2.0, moved: 0, x: 1.2, z: -1.55, far: 'A ladder, up into the dark.', use() { Snd.step(); nextRoom(); } }; lad.userData.thing = ld; R.hits.push(lad);
    R.tick = () => { cg.visible = !R.down && hatch.ng !== 2; };
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'Twelve doors. One of them is the way on. Take your time. I have all night.'];
      if (R.down && !s.l) return ['l', 'That hatch is not one of the twelve. I call that cheating. Mind the cord.'];
      if (hatch.cameBack && !s.u) return ['u', 'Oh. You looked up. I had put that away so nicely.'];
      if (R.met && !s.t) return ['t', 'That cupboard was occupied. It will not come out. It likes it in there.'];
      if (R.opened >= 2 && !s.o) return ['o', 'Not that one. Nor that one. You are getting warmer. I say that to everyone.'];
      if (R.opened >= 5 && !s.o2) return ['o2', 'Have you tried number seven? Lucky seven.'];
      if ((R.opened >= 8 || R.n >= 7) && !s.h) return ['h', 'Keep your eyes on the doors. There is nothing above you. There never was.'];
      if ((R.opened >= 11 || R.n >= 11) && !s.h2) return ['h2', 'You have looked at every wall. Nobody ever looks at everything. I only put away what nobody looks at.'];
      return null;
    };
    return R;
  }
  // ================================================================== more to handle: pictures, drawers, chairs, cords
  // a cord to pull: hangs from the ceiling at x,z down to height y
  function pullCord(R, x, z, y, o) {
    const cg = new T.Group(), len = 3 - y, cord = new T.Mesh(new T.BoxGeometry(.02, len, .02), new T.MeshBasicMaterial({ color: 0xc39a45 })); cord.position.y = y + len / 2; cg.add(cord);
    const bob = new T.Mesh(new T.SphereGeometry(.075, 10, 8), new T.MeshBasicMaterial({ color: o.col || 0xa2472a })); bob.position.y = y; cg.add(bob);
    const grab = new T.Mesh(new T.BoxGeometry(.34, Math.min(len, 1.5), .34), new T.MeshBasicMaterial({ visible: false })); grab.position.y = y + Math.min(len, 1.5) / 2 - .1; cg.add(grab);
    return thing(R, Object.assign({ id: 'cord', node: cg, x, z, lookable: false, solid: false, hang: true, reach: 2.2, far: 'A cord, hanging from the ceiling.' }, o));
  }

  // Room: the gallery (day). Six crooked pictures. Tap to straighten. On a blink, any picture you cannot see at that moment slips again.
  // The door looks when you look: it opens if all six are straight when your eyes come open.
  function roomGallery() {
    const R = newRoom('gallery'), g = R.group, W = walls(g, -3, 3, -5, 8);
    shell(g, -3, 3, -5, 8, Tex.wall6); flap(R, -2.98, 1.5, -1.5, H2);   // v7.2: a square of wall that folds down
    const spots = [[-1.9, 1.5, -4.97, 0], [0, 1.6, -4.97, 0], [2.42, 1.5, -4.97, 0], [-2.0, 1.55, 7.97, Math.PI], [0, 1.7, 7.97, Math.PI], [2.0, 1.55, 7.97, Math.PI]];   // v8.9: three at each end, never all in one view
    const pics = spots.map((q, i) => {
      const m = deco(g, art('picture', i), q[0], q[1], q[2], q[3]), t = { id: 'pic' + i, lookable: false, solid: false, reach: 2.0, moved: 0, x: q[0], z: q[2], eyeY: q[1] + .3, tilt: (i % 2 ? 1 : -1) * (.16 + i * .02), m, far: 'A picture. It hangs crooked.',
        use() { if (R.open) { caption('Straight. Leave it be.'); return; } t.tilt = t.tilt ? 0 : (Math.random() < .5 ? -.2 : .2); Snd.tick(); buzz(10); const n = pics.filter(p => !p.tilt).length; caption(t.tilt ? 'Crooked again.' : n === 6 ? 'All six hang straight. For now.' : 'Straight. ' + n + ' of six.', 3600); } };
      m.rotation.z = t.tilt; m.userData.thing = t; R.hits.push(m); return t;
    });
    W.e(art('windowMoon'), 6.6, .95); W.e(art('bookshelf'), 1.5, 0); W.e(art('mirror'), 3.6, 1.3); W.w(art('longClock', 4), 1.2, 0); W.w(art('coatHooks'), 3.4, 1.0); W.e(art('sconce'), -1.2, 1.7); glow(g, 2.85, 2.0, -1.2, 1.0);
    deco(g, art('sofa'), 0, 0, 7.9, Math.PI, true); deco(g, art('plant'), -2.65, 0, 7.6, .5); W.w(art('sideboard'), 5.8, 0); lay(g, art('runner'), 0, .01, 5.6, 0); pendant(g, 0, 5.8); deco(g, art('plant', 1), 2.65, 0, -4.6, -.4); deco(g, art('stool'), 2.3, 0, 1.2, -.3, true); deco(g, art('teaset'), 2.3, .52, 1.2, -.3, true);
    lay(g, art('runner'), 0, .01, -2.2, 0); lay(g, art('rug'), 0, .008, 2.4, 0); pendant(g, 0, -2.4); pendant(g, 0, 2.2);
    const cat = deco(g, art('cat'), -2.2, 0, 3.6, .8, true);
    lights(g, { spot: [.3, 2.95, 2.6, 0, 0, -2.2, 1.15, 1.1], points: [[0, 2.0, -2.6, 0xf1b765, .8, 7]], amb: .54 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -4.6, z1: 7.5 }]; R.start = { x: 0, z: 4.6, yaw: 0 }; R.fog = [11, 30];
    const eyes = W.n(art('sign', 'SIX STRAIGHT'), 1.2, 2.35);
    thing(R, { id: 'door', node: standing(art('door', 13), 0), x: 1.2, z: -4.55, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!R.open) { Snd.rattle(); caption('Locked. The lock is an eye, and it is shut. It opens when yours do.', 4200); return; } Snd.creak(); nextRoom(); } });
    // v8.9: a portrait on an easel. Its sitter never blinks, so the pictures in front of HIM stay straight too. He comes when looked at, like anything,
    // and ends up facing wherever you stood when you called him. Call him from one end, then go and watch the other end yourself.
    const en = new T.Group(), pm = cutMesh(art('sitter', 0)); pm.position.y = .72; en.add(pm);
    [[-.24, 0], [.24, 0], [0, -.3]].forEach(q => { const l = new T.Mesh(new T.BoxGeometry(.05, 1.3, .05), mat(Tex.wood)); l.position.set(q[0], .65, q[1] - .04); l.rotation.x = q[1] ? .2 : 0; l.castShadow = true; en.add(l); });
    const sit = thing(R, { id: 'sitter', name: 'the sitter', node: en, x: -.8, z: 1.0, r: .35, step: 1.3, min: 1.2, eyeY: 1.2, f: [-1, 0], far: 'A portrait on an easel, turned to the wall.',
      use() { caption('A portrait on an easel. The sitter stares straight ahead, and has never once closed his eyes.', 4400); } });
    en.rotation.y = Math.atan2(sit.f[0], sit.f[1]);
    const sees = p => { const dx = p.x - sit.x, dz = p.z - sit.z, d = Math.hypot(dx, dz) || 1; return (dx * sit.f[0] + dz * sit.f[1]) / d > .3; };
    let mine = [];
    R.onShut = () => { mine = pics.map(p => inView(p)); if (G.gaze !== sit) { if (G.last === sit) G.last = null; if (B.target === sit) B.target = null; } };   // he only comes if he is what you are looking at as your eyes shut
    R.onStep = (t, moved) => {
      if (t === sit && moved) { const dx = G.x - sit.x, dz = G.z - sit.z, d = Math.hypot(dx, dz) || 1; sit.f = [dx / d, dz / d]; en.rotation.y = Math.atan2(dx, dz); R.called = (R.called || 0) + 1; }
      if (R.open) return; let n = 0, kept = 0; pics.forEach((p, i) => { if (p.tilt) return; if (mine[i]) return; if (sees(p)) { kept++; return; } p.tilt = Math.random() < .5 ? -.22 : .22; n++; });
      if (kept) R.kept = (R.kept || 0) + kept; if (n) { R.slipped = (R.slipped || 0) + n; Snd.flick(0); }
    };
    R.debug = () => ({ f: sit.f, sit: [+sit.x.toFixed(2), +sit.z.toFixed(2)], tilt: pics.map(p => p.tilt ? 1 : 0), sees: pics.map(p => sees(p) ? 1 : 0), kept: R.kept || 0 });
    R.onOpen = () => { if (!R.open && pics.every(p => !p.tilt)) { R.open = true; Snd.latch(true); Snd.ping(); caption('The eye in the lock opens.', 4000); } };
    R.tick = () => pics.forEach(p => { p.m.rotation.z += (p.tilt - p.m.rotation.z) * .2; });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The gallery. I cannot abide a crooked picture. Nor can the door. Straighten all six, and then close your eyes.'];
      if (R.open && !s.w) return ['w', 'Six straight pictures. I could look at them all day. I do, in fact.'];
      if (R.slipped && !s.s) return ['s', 'Some of them slipped. Pictures only behave while somebody can see them.'];
      if (R.called && !s.f) return ['f', 'He turns to whoever calls him. He is polite like that. He goes on looking at the spot long after you have left it.'];
      if (R.kept && !R.open && !s.k) return ['k', 'One of them stayed up that you were not watching. I did not do that. I was not watching either.'];
      if (R.slipped >= 4 && !R.called && !s.h) return ['h', 'Somebody has to be looking at them. Somebody need not be you. I have had a sitter in here for years, and he never closes his eyes.'];
      if (R.n >= 9 && R.called && !R.open && !s.h2) return ['h2', 'He watches what is in front of him. So do you. Between the two of you, that is rather a lot of wall.'];
      if (R.n >= 3 && !R.slipped && !s.b) return ['b', 'The cat is not a picture. Do not straighten the cat.'];
      return null;
    };
    return R;
  }

  // Room: the night nursery (night). The key is in a five-drawer tallboy and drops one drawer on every knock while your eyes are shut,
  // from the bottom back to the top. The knocks get lower as it goes down. A wrong drawer wakes something.
  function roomDrawers() {
    const R = newRoom('drawers'), g = R.group, W = walls(g, -3, 3, -4, 3.6); R.beat = 1.2; R.quietBeat = true; R.noCreep = true;   // v6.3: no beat tock over the knocks, and the first knock comes as soon as the eyes are shut
    shell(g, -3, 3, -4, 3.6, Tex.wall7);
    odd(R, W.w(art('picture', 3), -2.2, 1.6), { flip: true }); W.w(art('bed'), .6, 0); W.e(art('bed'), -.9, 0); W.e(art('windowMoon'), 1.9, .95); odd(R, W.n(art('portrait', G.wrong ? 1 : 0), -2.0, 1.55), { flip: true }); odd(R, W.n(art('picture', 0), 2.0, 1.55), { flip: true });
    W.s(art('coatHooks'), -1.2, 1.0); odd(R, W.s(art('picture', 5), 1.4, 1.5), { flip: true }); deco(g, art('stool'), -2.5, 0, 2.6, .4, true); deco(g, art('candles'), -2.5, .52, 2.6, .4, true); glow(g, -2.5, 1.0, 2.6, 1.4);
    lay(g, art('rug'), 0, .008, .2, 0); pendant(g, 0, .2); deco(g, art('cobweb'), -2.6, 2.2, -3.97); const web = W.s(art('cobweb'), 2.6, 2.2);
    secret(R, odd(R, W.w(art('door', 7), 2.6, 0), { off: true }), 'moth', 'drawers');
    lights(g, { spot: [0, 2.95, 1.6, 0, 0, -2.2, 1.05, 1.1], points: [[-2.4, 1.3, 2.4, 0xf1b765, .8, 6], [0, 2.0, -2.6, 0x9bb34a, .7, 5]], amb: .44 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -3.0, z1: 3.2 }]; R.start = { x: 0, z: 1.6, yaw: 0 }; R.fog = [8, 26];
    // the tallboy: a real box of drawers that pull out
    const CX = 0, CZ = -3.6, DH = .3, body = new T.Mesh(new T.BoxGeometry(1.1, DH * 5 + .16, .56), mat(Tex.wood)); body.position.set(CX, (DH * 5 + .16) / 2, CZ); body.castShadow = true; g.add(body);
    let pos = Math.random() * 5 | 0; const NOTE = [660, 550, 460, 385, 320];
    const drawers = [0, 1, 2, 3, 4].map(i => {
      const m = new T.Mesh(new T.BoxGeometry(1.0, DH - .04, .5), mat(Tex.bone)); m.position.set(CX, .08 + (4 - i) * DH + DH / 2, CZ + .06); m.castShadow = true; g.add(m);
      const knob = new T.Mesh(new T.SphereGeometry(.035, 8, 6), new T.MeshBasicMaterial({ color: 0xc39a45 })); knob.position.z = .26; m.add(knob);
      const d = { id: 'drawer' + i, lookable: false, solid: false, reach: 2.0, moved: 0, x: CX, z: CZ + .3, out: 0, m, far: 'A tallboy. Five drawers.',
        use() {
          if (d.out && R.trapped && i === pos && !G.hasKey) { G.hasKey = true; $('inv').classList.add('on'); Snd.ping(); buzz(20); caption('The key, lying still in the open drawer. It had nowhere to drop to.', 4400); return; }
          if (d.out) { d.out = 0; Snd.tick(); return; } d.out = 1; Snd.latch(false);
          if (G.hasKey) { caption('Empty.'); return; }
          if (i === pos) { G.hasKey = true; $('inv').classList.add('on'); setTimeout(() => Snd.ping(), 200); buzz(20); caption('The key. It was still moving.', 4000); return; }
          R.wrongs = (R.wrongs || 0) + 1; caption('Empty. Behind you, something gets up.', 4000);
          if (fright()) { const mv = approach(ten); if (mv) { Snd.drag(panOf(ten), distTo(ten)); buzz([40, 40, 90]); faceMe(ten); } if (distTo(ten) < 1.0) caughtNow(ten); }
        } };
      m.userData.thing = d; R.hits.push(m); return d;
    });
    blocker(R, CX, CZ + .1, .62);
    const ten = thing(R, makeTenant(R, 2.3, 2.9)); R.tenant = ten; ten.node.rotation.y = -2.4; ten.step = 1.6;
    thing(R, { id: 'door', node: standing(art('door', 15), 0), x: -1.9, z: -3.5, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!G.hasKey) { Snd.rattle(); caption('Locked. The key is in the tall chest of drawers beside this door, and it will not keep still.', 4600); return; } Snd.creak(); nextRoom(); } });
    const NAMES = ['top', 'second', 'middle', 'fourth', 'bottom']; let heard = 0, rattle = 0;
    R.onBeat = n => { if (G.hasKey) return; if (Snd.ducked()) { R.talked = true; return; }   // never knock under the House's voice: everything else is turned right down while it speaks, which is why the knocks could not be heard
      if (drawers[pos].out) { if (!R.trapped) { R.trapped = true; Snd.latch(false); buzz([60, 30, 60]); } return; }   // v8.4: it cannot drop out of an open drawer
      pos = (pos + 1) % 5; Snd.knock(NOTE[pos]); Snd.knock(NOTE[pos] * 2); buzz(30); if (!G.opts.sound) { $('sub').textContent = 'knock: ' + NAMES[pos]; $('sub').classList.add('on'); } R.knocks = (R.knocks || 0) + 1; heard++; };
    R.onStep = () => { heard = 0; R.talked = false; R.onBeat(0); };
    R.debug = () => ({ pos, trapped: !!R.trapped, out: drawers.map(d => d.out).join('') });
    // so the room can be done without sound: for a moment after the eyes open, the drawer the key stopped in is still rattling
    // v8.4: no rattling drawer to point at the answer. Either follow the key by ear (the lower the knock, the lower the drawer), or set a trap: the key
    // falls through shut drawers but stays in an open one. Pull a drawer out, keep the eyes shut until the knocking stops, and it is lying there.
    R.onOpen = () => { if (G.hasKey) return; if (R.trapped) { caption(heard ? heard + (heard === 1 ? ' knock' : ' knocks') + ', then a small thud, and no more knocking.' : 'No knocking at all this time.', 5000); return; }
      if (!heard) { if (R.talked) caption('The House was talking, so nothing knocked. Shut your eyes again and keep them shut a little longer.', 4600); return; } caption(heard + (heard === 1 ? ' knock' : ' knocks') + ' in the dark.', 4200); };
    R.tick = () => { if (rattle > 0) rattle--; drawers.forEach((d, i) => { const z = CZ + .06 + d.out * .3; d.m.position.z += (z - d.m.position.z) * .25; d.m.position.x = CX; d.m.rotation.z = 0; }); };
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The night nursery. The key is in the tallboy, and it will not keep still. Each knock is the key, dropping one drawer. From the bottom, it goes back to the top.'];
      if (G.hasKey && !s.k) return ['k', 'You listened. Nobody listens. Take it and go, before it notices.'];
      if (R.wrongs && !s.w) return ['w', 'Wrong drawer. You woke it. It was having such a nice dream about you.'];
      if (R.knocks >= 3 && !s.b) return ['b', 'The lower the knock, the lower the drawer. When it jumps up high again, that was the top one.'];
      if (R.knocks >= 8 && fright() && !s.l) return ['l', 'That last one was the middle drawer. I am almost sure. Would I lie about furniture?'];
      if (R.trapped && !G.hasKey && !s.t) return ['t', 'It has stopped. I did not say it could stop. What have you left open?'];
      if (R.knocks >= 14 && !R.trapped && !s.h) return ['h', 'It falls through a shut drawer as if the drawer were not there. I have never once seen it fall through an open one.'];
      return null;
    };
    return R;
  }

  // Room: place settings (night). Exchange, with yourself in it. Sit in a chair and you count as the first thing looked at:
  // look at another chair, blink, and the two chairs trade places, with you still in yours.
  function roomSettings() {
    const R = newRoom('settings'), g = R.group, tex = Tex.wall5, W = walls(g, -3.5, 3.5, -5.4, 3.6); R.exchange = true;
    shell(g, -3.5, 3.5, -5.4, 3.6, tex);
    // the wall across the middle, with a barred serving hatch in it
    addWall(g, -3.5, -1, -1.6, -1, tex); addWall(g, 1.6, -1, 3.5, -1, tex); addWall(g, -1.6, -1, 1.6, -1, Tex.panel, .95);
    const top = new T.Mesh(new T.PlaneGeometry(3.2, .85), mat(Tex.bone)); top.position.set(0, 2.575, -1); g.add(top); const sill = new T.Mesh(new T.BoxGeometry(3.3, .06, .3), mat(Tex.wood)); sill.position.set(0, .97, -1); g.add(sill);
    for (let x = -1.4; x <= 1.41; x += .4) { const b = new T.Mesh(new T.BoxGeometry(.035, 1.2, .035), new T.MeshBasicMaterial({ color: 0x1d1712 })); b.position.set(x, 1.57, -1); g.add(b); }
    table(g, 0, -3.9, 2.6, 1.0, .78); blocker(R, -.8, -3.9, .6); blocker(R, .8, -3.9, .6); blocker(R, 0, -3.9, .6);
    [-.9, 0, .9].forEach(x => lay(g, art('plate'), x, .815, -3.7, 0)); deco(g, art('candles'), -.5, .815, -4.0, 0, true); glow(g, -.5, 1.3, -4.0, 1.5); deco(g, art('cloche'), .5, .815, -4.0, 0, true);
    odd(R, W.n(art('portrait', G.wrong ? 1 : 0), -2.3, 1.55), { flip: true }); W.n(art('sconce'), 1.0, 1.7); glow(g, 1.0, 2.0, -5.3, 1.1); W.e(art('sideboard'), -3.2, 0); odd(R, W.w(art('picture', 2), -3.2, 1.6), { flip: true });
    W.s(art('windowMoon'), -1.8, .95); odd(R, W.s(art('picture', 4), 1.6, 1.5), { flip: true }); W.w(art('bookshelf', 2), 1.6, 0); W.e(art('longClock', 9), 2.4, 0); deco(g, art('plant'), 3.1, 0, -.5, -.5); lay(g, art('rug'), 0, .008, 1.5, 0); pendant(g, 0, 1.4);
    odd(R, deco(g, art('tenant'), 0, 0, 0, 0, true), { shy: true, fig: true, spots: [[3.2, 0, 3.3, -2.4], [-3.2, 0, 3.3, 2.4]] });
    lights(g, { spot: [0, 2.95, 2.0, 0, 0, -2.0, 1.05, 1.15], points: [[-.5, 1.5, -3.8, 0xf1b765, .9, 6.5], [2.6, 2.2, -4.8, 0x9bb34a, .7, 5]], amb: .44 });
    R.walk = [{ x0: -3.1, x1: 3.1, z0: -.5, z1: 3.2 }, { x0: -3.1, x1: 3.1, z0: -5.0, z1: -1.5 }]; R.start = { x: 0, z: 2.6, yaw: 0 }; R.fog = [8, 26];
    const chair = (id, name, x, z, rot) => { const c = thing(R, { id, name, node: standing(art('chair'), rot), x, z, r: .3, sw: true, fixed: true, reach: 1.7, far: 'A dining chair.',
      use() { if (G.seat === c) return; G.seat = c; G.x = c.x; G.z = c.z; G.walk = null; G.swA = G.swB = null; Snd.step(); R.sat = true; caption('You sit. Hold a finger down to stand up again.', 3600); } }); return c; };
    const chairs = [chair('mine', 'your own chair', -1.2, .6, 2.8), chair('spare', 'the spare chair', 1.6, 1.8, -2.4), chair('far', 'the far chair', -1.1, -2.5, .7), chair('beside', 'the chair beside it', .75, -3.0, -.4)];
    R.tick = () => chairs.forEach(c => { c.node.visible = G.seat !== c; });   // you cannot see the chair you are sitting in
    const ten = thing(R, makeTenant(R, 0, -3.15)); R.tenant = ten; ten.node.rotation.y = 0;
    thing(R, { id: 'door', node: standing(art('door', 16), 0), x: -2.4, z: -4.95, r: .4, reach: 1.8, solid: false, lookable: false, far: 'The door is on the far side of the hatch. The hatch is barred.',
      use() { Snd.creak(); nextRoom(); } });
    R.onStep = (t, moved) => { if (moved && G.seat) R.went = true; };
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'Dinner again. The door is on its side of the hatch, and the hatch is barred. But there are chairs on both sides, and you know how I am with the last two things you look at.'];
      if (G.z < -1.5 && !s.w) return ['w', 'There. You and your chair, on the wrong side of my wall. Do not let it see you get up.'];
      if (R.crept && !s.c) return ['c', 'Do not keep your eyes closed for long. It takes that as an invitation.'];
      if (R.sat && !s.s) return ['s', 'Comfortable? While you sit, your own chair counts as the first thing you looked at. It only wants a second.'];
      if (R.swaps && !R.sat && !s.x) return ['x', 'You have swapped my chairs about. And you are exactly where you were. Sit down when you do that.'];
      if (R.n >= 3 && !s.l) return ['l', fright() ? 'Take the chair beside it. The other one wobbles.' : 'Sit down first. Then look at a chair on the far side.'];
      if (R.n >= 7 && G.z > -1.5 && !s.h) return ['h', 'Sit in a chair. Look at the far one, by the wall. Shut your eyes. Must I draw you a seating plan?'];
      return null;
    };
    return R;
  }

  // Room: the ledger room (dawn). Bargain. It fills the doorway, will not come when looked at, and the House is watching it for you so it cannot be neglected.
  // Three cords: pull one and the House bends one rule, in this room, this once, and keeps one small thing.
  function roomLedger() {
    const R = newRoom('ledger'), g = R.group, W = walls(g, -3, 3, -5.8, 3.5); R.neglect = true;
    shell(g, -3, 3, -5.8, 3.5, Tex.wall8); partition(g, -3, 3, -2, Tex.wall8);
    const mir = W.s(art('mirror'), 0, 1.25); W.s(art('windowMoon'), -2.1, .95); W.s(art('windowMoon'), 2.1, .95); W.w(art('pigeonholes'), .8, 1.2); W.e(art('bookshelf'), .6, 0); odd(R, W.w(art('picture', 1), 2.6, 1.55), { flip: true }); odd(R, W.e(art('picture', 3), 2.7, 1.55), { flip: true });
    deco(g, art('bills'), -2.4, .81, -.9, .3, true); table(g, -2.4, -.9, .9, .7, .78); blocker(R, -2.4, -.9, .55); deco(g, art('plant'), 2.65, 0, -1.6, -.4); lay(g, art('rug'), 0, .008, .8, 0);
    odd(R, W.n(art('portrait', G.wrong || fright() ? 1 : 0), -1.9, 1.55), { flip: true }); W.n(art('sconce'), 1.6, 1.7); glow(g, 1.6, 2.0, -5.65, 1.0); deco(g, art('picture', 0), -1.9, 1.55, -1.97); deco(g, art('picture', 4), 1.9, 1.55, -1.97);
    lights(g, { spot: [0, 2.95, 2.0, 0, 0, -1.4, 1.1, 1.1], points: [[1.6, 1.9, -5.2, 0xf1b765, .8, 7]], amb: .48 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -1.55, z1: 3.1 }, { x0: -.42, x1: .42, z0: -2.5, z1: -1.55 }, { x0: -2.7, x1: 2.7, z0: -5.3, z1: -2.5 }]; R.start = { x: 0, z: 2.4, yaw: 0 }; R.fog = [8, 26];
    const ten = thing(R, makeTenant(R, 0, -1.98)); ten.fixed = true; ten.active = false; ten.eyeY = 1.2; ten.r = .55; R.tenant = ten; ten.use = () => caption('It fills the doorway. The mirror behind you is looking straight at it.');
    thing(R, { id: 'door', node: standing(art('door', 17), 0), x: 0, z: -5.35, r: .4, reach: 1.8, solid: false, lookable: false, far: 'It is standing in the doorway.', use() { Snd.creak(); G.ledger = Math.max(G.ledger, 6); finish(); } });
    const DEAL = [
      ['LET IT WALK', 'walk', 'Very well. In this room, things may move while you watch. I have never let anybody see that before. Run.'],
      ['LET IT GO', 'forget', 'Very well. I shall stop watching it for you. Turn the mirror to the wall. What nobody looks at, I put away.'],
      ['TRADE PLACES', 'trade', 'Very well. The next time you close your eyes, you and it change places. It has always wanted to stand where you stand.']];
    const cords = DEAL.map((d, i) => {
      const x = -1.4 + i * 1.4; deco(g, art('sign', d[0]), x, 1.95, .62, 0);
      const c = pullCord(R, x, .6, 1.3, { far: 'A cord, with a label: ' + d[0] + '.', use() {
        if (R.deal) { caption('One bargain a room. The House has made its note.'); return; }
        R.deal = d[1]; G.bargain = d[1]; G.wrong++; Snd.latch(true); Snd.scratch(); buzz([30, 40, 60]); R.aside = d[2]; caption('The cord comes away in your hand. Somewhere, a pen scratches.', 4200);
        cords.forEach(o => { if (o !== c) o.node.visible = false; });
        if (d[1] === 'forget') { ten.ngOn = true; mir.rotation.y = 0; mir.visible = false; }
        if (d[1] === 'walk') { ten.fixed = false; ten.active = true; R.walkT = now() + 2.2; }
      } }); return c;
    });
    R.onStep = (t, moved) => {
      if (t === ten && !moved && ten.ng !== 2 && !R.deal) R.strained = true;
      if (R.deal === 'trade' && !R.traded) { R.traded = true; const px = G.x, pz = G.z; G.x = ten.x; G.z = ten.z; ten.x = px; ten.z = pz; ten.node.position.x = px; ten.node.position.z = pz; ten.fixed = false; ten.active = true; Snd.swap(-.5, .5); G.yaw = 0; }
    };
    let lt = now();
    R.tick = () => {
      const n = now(), dt = Math.min(.05, n - lt); lt = n;
      if (R.deal === 'walk' && G.mode === 'play' && B.phase === 'open' && n > R.walkT) {   // the one law, bent: it walks while you watch
        const dx = G.x - ten.x, dz = G.z - ten.z, d = Math.hypot(dx, dz); if (d > .05) { ten.x += dx / d * .8 * dt; ten.z += dz / d * .8 * dt; ten.node.position.x = ten.x; ten.node.position.z = ten.z; faceMe(ten); ten.node.rotation.z = Math.sin(n * 7) * .04; }
        if ((R.stepT || 0) < n) { R.stepT = n + .55; Snd.foot(panOf(ten), d); }
        if (d < .8) caughtNow(ten);
      }
    };
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The ledger room. It is in the doorway. It will not come when looked at, and I am watching it for you in the mirror, so it will not be put away. You are quite stuck.'];
      if (!R.deal && !s.b) return ['b', 'But I am a reasonable house. Three cords. Pull one, and I bend one rule, in this room, this once. I shall keep one small thing for my trouble.'];
      if (R.traded && !s.t) return ['t', 'There. You are in the doorway, and it is where you were. Behind you. I would not close your eyes for long.'];
      if (R.deal === 'forget' && ten.ng === 2 && !s.g) return ['g', 'Gone. You forgot it, and so did I. I shall remember that you can.'];
      if (R.crept && !s.c) return ['c', 'Do not keep your eyes closed for long. It takes that as an invitation.'];
      if (R.strained && !R.deal && !s.k) return ['k', 'Stare all you like. It is not coming. It has all morning.'];
      if (R.n >= 5 && !R.deal && !s.h) return ['h', 'Read the labels. Pull a cord. I am not going to choose for you. I do keep the receipt, though.'];
      return null;
    };
    return R;
  }
  // ------------------------------------------------------------------ v2.2: four more rooms
  // Room: the pantry (day). Exchange again, on a pair of scales. Nothing may be handled: jars only move by being muddled.
  // The left pan holds what is owed (9). The right pan holds two jars. Get the 4 and the 5 onto it.
  function roomScales() {
    const R = newRoom('scales'), g = R.group, W = walls(g, -3, 3, -3.6, 3.5); R.exchange = true;
    shell(g, -3, 3, -3.6, 3.5, Tex.wall5);
    W.w(art('shelfJars'), -1.8, 1.6); W.w(art('shelfJars', 1), .1, 1.7); W.w(art('sack'), 2.4, 0); W.e(art('windowMoon'), 1.4, .95); W.e(art('potRack'), -1.4, 1.7); odd(R, W.e(art('picture', 3), -.1, 1.6), { flip: true });
    W.s(art('coatHooks'), 1.5, 1.0); odd(R, W.s(art('picture', 1), -1.4, 1.5), { flip: true }); W.n(art('shelfJars', 1), -2.0, 1.75); odd(R, W.n(art('picture', 4), .2, 1.9), { flip: true });
    deco(g, art('crate'), -2.5, 0, 3.0, .5, true); deco(g, art('sack'), 2.5, 0, 3.0, -.5, true); odd(R, deco(g, art('mop'), 2.7, 0, -3.1, -.5, true)); deco(g, art('bread'), -2.5, .62, 3.0, .5);
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[2.3, 0, 1.9, -.8], [-2.5, 0, -1.2, .9], [.4, 0, 3.1, 2.9]] });
    pendant(g, 0, 1.2); lay(g, art('rug'), 0, .008, 1.4, 0);
    secret(R, odd(R, W.s(art('door', 5), .2, 0), { off: true, spots: [[.2, 0, 3.47, Math.PI], [-2.97, 0, 1.5, H2]] }), 'moth', 'scales');
    lights(g, { spot: [.4, 2.95, 1.8, 0, 0, -.8, 1.15, 1.1], points: [[0, 2.2, -1.0, 0xf1b765, .8, 6]], amb: .54 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -3.2, z1: 3.1 }]; R.start = { x: 0, z: 2.7, yaw: 0 }; R.fog = [8, 26];
    // the scales: a post, a beam that tips, two pans
    const SX = 0, SZ = -1.9, ARM = .85, BY = 1.55, PAN = .5, brass = new T.MeshBasicMaterial({ color: 0xc39a45 }), dark = new T.MeshBasicMaterial({ color: 0x1d1712 });
    const post = new T.Mesh(new T.BoxGeometry(.07, BY, .07), mat(Tex.wood)); post.position.set(SX, BY / 2, SZ); post.castShadow = true; g.add(post);
    const foot = new T.Mesh(new T.BoxGeometry(.6, .06, .4), mat(Tex.wood)); foot.position.set(SX, .03, SZ); g.add(foot);
    const beam = new T.Mesh(new T.BoxGeometry(ARM * 2 + .1, .04, .04), brass); beam.position.set(SX, BY, SZ); g.add(beam);
    const pans = [-1, 1].map(sd => { const n = new T.Group(), dish = new T.Mesh(new T.CylinderGeometry(.36, .3, .04, 20), brass); n.add(dish); [-.3, .3].forEach(dx => { const c = new T.Mesh(new T.BoxGeometry(.008, PAN, .008), dark); c.position.set(dx, PAN / 2, 0); n.add(c); }); n.position.set(SX + sd * ARM, BY - PAN, SZ); g.add(n); return n; });
    blocker(R, SX - ARM, SZ, .42); blocker(R, SX, SZ, .3); blocker(R, SX + ARM, SZ, .42);
    table(g, -1.9, .6, 1.3, .5, .95); blocker(R, -2.2, .6, .4); blocker(R, -1.6, .6, .4);
    const TY = .985, SPOTS = [[SX + ARM - .16, SZ + .02], [SX + ARM + .16, SZ + .02], [-2.3, .6], [-1.9, .6], [-1.5, .6]], START = [2, 3, 1, 4, 10];   // v9.1: no two of these make nine
    const onPan = t => t.x > SX + .3 && Math.abs(t.z - SZ) < .2;
    const jars = START.map((n, i) => { const m = cutMesh(art('jar', n)); m.position.y = TY; return thing(R, { id: 'jar' + n, name: 'the jar marked ' + n, node: m, x: SPOTS[i][0], z: SPOTS[i][1], sw: true, fixed: true, solid: false, reach: 1.9, wt: n, m,
      use() { Snd.tick(); caption('A jar marked ' + n + '. The lid is waxed down, and so is the jar. Nothing here is to be handled.', 4200); } }); });
    // v9.1: the jars cannot make nine between them. The brass nine on the left pan is not stock, though, and it muddles like anything else:
    // change what is owed, then make the right-hand pan agree with that.
    const om = cutMesh(art('weight', 9)), owed = thing(R, { id: 'owed', name: 'the brass nine', node: om, x: SX - ARM, z: SZ + .02, sw: true, fixed: true, solid: false, reach: 1.9, wt: 9, m: om,
      use() { Snd.tick(); caption('A brass weight marked 9. What the House says it is owed.', 4200); } });
    jars.push(owed);
    const onLeft = t => t.x < SX - .3 && Math.abs(t.z - SZ) < .2, load = () => jars.filter(onPan).reduce((a, t) => a + t.wt, 0), due = () => jars.filter(onLeft).reduce((a, t) => a + t.wt, 0);
    R.debug = () => ({ left: due(), right: load() });
    let ang = -.16;
    thing(R, { id: 'door', node: standing(art('door', 14), 0), x: 1.9, z: -3.15, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!R.open) { Snd.rattle(); caption('Locked. A wire runs from the lock to the scales. It wants them level.', 4200); return; } Snd.creak(); nextRoom(); } });
    R.tick = () => {
      const d = load() - due(), want = Math.max(-.2, Math.min(.2, d * .05)); ang += (want - ang) * .06; beam.rotation.z = -ang;
      pans.forEach((p, i) => { p.position.y = BY - PAN - (i ? 1 : -1) * Math.sin(ang) * ARM; });
      jars.forEach(t => { t.m.position.y = onPan(t) ? pans[1].position.y + .02 : onLeft(t) ? pans[0].position.y + .02 : TY; t.m.rotation.y = Math.atan2(G.x - t.x, G.z - t.z); });
      if (!R.open && d === 0 && Math.abs(ang) < .01 && B.phase === 'open') { R.open = true; Snd.latch(true); Snd.ping(); caption('The scales come level. Across the room, a lock lets go.', 4500); }
    };
    R.line = () => {
      const s = R.said, d = load() - due();
      if (!s.a) return ['a', 'The pantry. I am owed nine, on the left. Make the right-hand pan agree. And do not handle the stock. Looking will do.'];
      if (R.open && !s.w) return ['w', 'Level. We are square. It is not what I was owed, but it is square. That hardly ever happens to me.'];
      if (R.swaps && d > 0 && !s.o) return ['o', 'Too much. I would keep the change, but the door will not have it.'];
      if (R.swaps && d < 0 && !s.u) return ['u', 'Still short. The right-hand pan is riding high.'];
      if (R.n >= 4 && !R.swaps && !s.h) return ['h', 'Look at a jar on the pan. Then at a jar on the table. Then close your eyes, and I will muddle them.'];
      if (!onLeft(owed) && !R.open && !s.c) return ['c', 'You have moved what I am owed. I call that fraud. The scales do not call it anything.'];
      if (R.swaps >= 3 && onLeft(owed) && !s.n) return ['n', 'No two of my jars make nine. I counted them when I set this out. I am thorough.'];
      if (R.n >= 8 && onLeft(owed) && !R.open && !s.h2) return ['h2', 'I said do not handle the stock. I did not say what counts as stock.'];
      if (R.fidgets >= 2 && !s.f) return ['f', 'The cat weighs nothing at all. I have checked.'];
      return null;
    };
    return R;
  }

  // Room: the conservatory (day). A quiet one. Duration: the vine grows a joint for every beat your eyes stay shut, and it keeps what it has grown.
  // The bud only opens if it is in the strip of sun when you look. Too tall, and you must cut it back and start again.
  function roomGarden() {
    const R = newRoom('garden'), g = R.group, W = walls(g, -3, 3, -3.6, 3.5); R.beat = 1.3; R.noCreep = true;
    shell(g, -3, 3, -3.6, 3.5, Tex.wall2); flap(R, 2.98, 1.5, .1, -H2);   // v7.2: a square of wall that folds down
    W.w(art('windowMoon'), -1.8, .95); W.w(art('windowMoon'), .6, .95); W.e(art('windowMoon'), -1.2, .95); W.e(art('windowMoon'), 1.4, .95); W.s(art('bookshelf'), -1.4, 0); odd(R, W.s(art('picture', 0), 1.3, 1.5), { flip: true });
    [[-2.6, -3.1, .4, 0], [2.6, -3.1, -.4, 1], [-2.6, 1.9, .6, 1], [2.65, 0, -.5, 0], [-2.65, -.6, .5, 0], [2.5, 3.0, -.7, 1], [-1.1, -3.2, .1, 1]].forEach(p => deco(g, art('plant', p[3]), p[0], 0, p[1], p[2]));
    deco(g, art('sofa'), 1.2, 0, 3.42, Math.PI, true); deco(g, art('stool'), -.4, 0, 2.9, .2, true); deco(g, art('teaset'), -.4, .52, 2.9, .2, true); deco(g, art('vase'), 2.5, 0, 1.4, -.4); deco(g, art('vase', 1), -2.5, 0, .7, .4);
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[1.2, .42, 3.3, 3.0], [-2.2, 0, 2.6, .9], [2.2, 0, -2.0, -.8], [-1.6, 0, -1.4, .5]] });
    lay(g, art('rug'), 0, .008, 1.0, 0); pendant(g, 0, 1.0);
    secret(R, odd(R, W.s(art('door', 6), -2.6, 0), { off: true }), 'moth', 'garden');
    lights(g, { spot: [1.2, 2.95, 1.4, 0, 0, -1.6, 1.25, 1.1], points: [[0, 2.0, -2.4, 0xf8e0a6, .9, 7]], amb: .6 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -3.0, z1: 3.1 }]; R.start = { x: 0, z: 2.4, yaw: 0 }; R.fog = [8, 26];
    const VX = -.3, VZ = -3.3, POT = .38, SEG = .28, MAX = 8, CAP = 4; let LO = 7, HI = 8;
    // v9.0: the pot is small and the vine stops at four joints; the strip of sun starts far above that. The sun is let in under a roller blind:
    // look at the blind as your eyes shut and it comes down two joints, and the strip with it. Past the bottom it snaps back up to the top.
    const sun = new T.Mesh(new T.PlaneGeometry(6, SEG * 2), new T.MeshBasicMaterial({ color: 0xfff0b0, transparent: true, opacity: .42, depthWrite: false })); const sunY = () => POT + SEG * LO + .22; sun.position.set(0, sunY(), -3.585); g.add(sun);
    const bl = new T.Group(), sheet = new T.Mesh(new T.PlaneGeometry(6, 1), new T.MeshBasicMaterial({ color: 0xe6dcc4 })), hem = new T.Mesh(new T.BoxGeometry(6, .07, .05), mat(Tex.wood)), grab = new T.Mesh(new T.BoxGeometry(6, .5, .1), new T.MeshBasicMaterial({ visible: false }));
    bl.add(sheet); bl.add(hem); bl.add(grab); const cord = new T.Mesh(new T.BoxGeometry(.012, .3, .012), new T.MeshBasicMaterial({ color: 0x1d1712 })); cord.position.set(.9, -.2, .03); hem.add(cord);
    const blind = thing(R, { id: 'blind', name: 'the blind', node: bl, hitNodes: [grab, hem], x: 0, z: -3.57, fixed: true, solid: false, hang: true, reach: 2.2, eyeY: 2.6, far: 'A roller blind, along the top of the glass.',
      use() { Snd.tick(); caption('A roller blind. The cord is a long way above your hand.', 4000); } });
    let hemY = sunY() + SEG;
    deco(g, art('pot'), VX, 0, VZ, 0, true);
    const segs = []; for (let i = 0; i < MAX; i++) { const m = deco(g, art('sprig', i % 2), VX, POT + i * SEG - .02, VZ - .01, 0); m.visible = false; segs.push(m); }
    const budM = cutMesh(art('bud', 0)), bloomM = cutMesh(art('bud', 1)); let grown = 0;
    const bud = thing(R, { id: 'bud', node: (() => { const n = new T.Group(); n.add(budM); n.add(bloomM); return n; })(), x: VX, z: VZ + .02, fixed: true, solid: false, hang: true, lookable: false, reach: 2.1, far: 'A bud, on a vine.',
      use() { if (!R.bloom) { caption(grown > HI ? 'A bud, shut tight, up past the sun. It has overshot.' : 'A bud, shut tight. It wants the sun.', 3800); return; } if (!G.hasKey) { G.hasKey = true; $('inv').classList.add('on'); Snd.ping(); buzz(20); caption('The key, warm from the flower.', 4000); } } });
    blocker(R, VX, VZ, .34);
    const sh = thing(R, { id: 'shears', node: (() => { const n = new T.Group(), m = cutMesh(art('shears'), false); m.position.y = .56; n.add(m); n.add(cutMesh(art('stool'))); return n; })(), x: 1.3, z: -3.0, r: .3, lookable: false, reach: 1.8, far: 'Garden shears, on a stool.',
      use() { if (G.hasKey) { caption('Let it be. It has done its work.'); return; } if (!grown) { caption('Shears. There is nothing to cut yet.'); return; } grown = 0; R.bloom = false; R.cuts = (R.cuts || 0) + 1; Snd.snip(0); buzz(15); caption('You cut it back to the pot. It does not seem to mind.', 4000); } });
    thing(R, { id: 'door', node: standing(art('door', 17), 0), x: -2.0, z: -3.15, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!G.hasKey) { Snd.rattle(); caption('Locked. No key on the hook. There is a bud on the vine about the size of one.', 4200); return; } Snd.creak(); nextRoom(); } });
    R.onShut = () => { R.pull = G.gaze === blind; if (G.last === blind) G.last = null; if (B.target === blind) B.target = null; };
    R.onStep = () => { if (!R.pull || G.hasKey) return; R.pull = false; R.pulled = (R.pulled || 0) + 1; R.bloom = false; if (LO <= 2) { LO = 7; Snd.slide(0, 3); R.snapped = true; } else { LO -= 2; Snd.haul(0, 3); } HI = LO + 1; buzz(20); };
    R.onBeat = () => { if (G.hasKey || grown >= MAX) return; if (grown >= CAP) { R.capped = true; return; } grown++; R.bloom = false; Snd.tick(); if (!G.opts.sound) { $('sub').textContent = 'the vine grows: ' + grown; $('sub').classList.add('on'); } };
    R.onOpen = () => { if (!G.hasKey && grown >= LO && grown <= HI && !R.bloom) { R.bloom = true; Snd.ping(); caption('The bud has opened in the sun.', 3600); } if (grown > HI) R.over = true; };
    R.debug = () => ({ grown, LO, HI, bloom: !!R.bloom });
    R.tick = () => { sun.position.y += (sunY() - sun.position.y) * .15; hemY += (sunY() + SEG - hemY) * .15; hem.position.y = grab.position.y = hemY; sheet.scale.y = Math.max(.01, 3.0 - hemY); sheet.position.y = (3.0 + hemY) / 2; segs.forEach((m, i) => { m.visible = i < grown; }); const y = POT + grown * SEG - .06; bud.node.position.y += (y - bud.node.position.y) * .2; budM.visible = !R.bloom; bloomM.visible = !!R.bloom; };
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The conservatory. Nothing in here wants you. Close your eyes. The vine grows a joint for every beat you keep your eyes shut, and the bud opens in the sun.'];
      if (G.hasKey && !s.k) return ['k', 'There. Patience, and then no more patience. That is all gardening is.'];
      if (R.over && !R.bloom && !s.o) return ['o', 'It has gone up past the sun. The shears are on the stool. It will grow again. Everything does, here.'];
      if (grown && grown < LO && !s.g) return ['g', 'It keeps what it has grown. A little now, a little later. Nobody is counting but you.'];
      if (R.snapped && !s.b) return ['b', 'Too far, and up it goes again. It has always done that. I have stopped apologising for it.'];
      if (R.capped && !R.pulled && !s.h) return ['h', 'Four joints. It is a small pot, and that is all it has. The sun is a long way up. One of the two will have to give.'];
      if (R.n >= 8 && R.capped && !R.pulled && !s.h2) return ['h2', 'I keep the blind right up in here. The plants prefer it. Nobody has ever asked the vine.'];
      if (R.fidgets >= 2 && !s.f) return ['f', 'The cat sleeps in here. I let it. It is the only one of us who can.'];
      return null;
    };
    return R;
  }

  // Room: the boiler room (night). Five valves, too hot to touch: a valve turns only if it is the last thing you looked at when your eyes shut.
  // Each valve flips its own gauge and its neighbours'. All five gauges green opens the door. Every turn, the Tenant comes a step nearer.
  function roomBoiler() {
    const R = newRoom('boiler'), g = R.group, W = walls(g, -3.5, 3.5, -4, 4);
    shell(g, -3.5, 3.5, -4, 4, Tex.wall3); flap(R, -3.48, 1.5, .2, H2);   // v7.2: a square of wall that folds down
    W.w(art('coatHooks'), 1.6, 1.0); W.w(art('crate'), -1.2, 0); W.e(art('mop'), 2.2, 0); W.e(art('sack'), -.6, 0); odd(R, W.e(art('picture', 2), 1.0, 1.6), { flip: true }); W.s(art('trunk'), -1.6, 0); odd(R, W.s(art('portrait', G.wrong ? 1 : 0), 1.2, 1.55), { flip: true });
    deco(g, art('crate'), 2.9, 0, -3.3, -.4, true); deco(g, art('cobweb'), -3.1, 2.2, -3.97); W.s(art('cobweb'), 3.1, 2.2); lay(g, art('runner'), 0, .01, .6, 0);
    secret(R, odd(R, W.e(art('door', 9), 3.0, 0), { off: true }), 'moth', 'boiler');
    lights(g, { spot: [0, 2.95, 2.4, 0, 0, -2.6, 1.05, 1.15], points: [[0, 1.6, -3.2, 0xa2472a, 1.0, 6.5], [-2.6, 2.2, 2.6, 0x9bb34a, .6, 5]], amb: .42 });
    R.walk = [{ x0: -3.2, x1: 3.2, z0: -3.1, z1: 3.6 }]; R.start = { x: 0, z: .4, yaw: 0 }; R.fog = [8, 26];
    const pipeM = new T.MeshBasicMaterial({ color: 0x4a3320 }), XS = [-2.0, -1.0, 0, 1.0, 2.0], on = [1, 1, 0, 0, 1];
    // v8.4: a watched needle never moves: a valve swings the needles either side of it and not its own. Valves alone can then never put this row right
    // (the first, third and fifth needles only ever move in pairs). A blink with no valve looked at lets the boiler breathe out: every needle goes over.
    // Solve: breathe out once, then valves 2 and 4 (ends in), then valve 1. Four blinks, in any order.
    [1.25, 2.25].forEach(y => { const p = new T.Mesh(new T.BoxGeometry(6.6, .09, .09), pipeM); p.position.set(0, y, -3.9); g.add(p); });
    const gauges = [], wheels = [];
    XS.forEach((x, i) => {
      const up = new T.Mesh(new T.BoxGeometry(.07, 1.0, .07), pipeM); up.position.set(x, 1.75, -3.9); g.add(up);
      const face = new T.Mesh(new T.CircleGeometry(.17, 20), new T.MeshBasicMaterial({ color: 0xa2472a })); face.position.set(x, 2.25, -3.84); g.add(face);
      const rim = new T.Mesh(new T.RingGeometry(.17, .2, 20), new T.MeshBasicMaterial({ color: 0xc39a45 })); rim.position.copy(face.position); g.add(rim);
      const nd = new T.Mesh(new T.BoxGeometry(.016, .15, .01), new T.MeshBasicMaterial({ color: 0x1d1712 })); nd.geometry.translate(0, .06, 0); nd.position.set(x, 2.25, -3.83); g.add(nd); gauges.push({ face, nd });
      const n = new T.Group(), m = cutMesh(art('valve'), false); m.geometry.translate(0, -(art('valve').H / 2 - art('valve').pad), 0); m.position.y = 1.25; n.add(m);
      const t = thing(R, { id: 'valve' + i, name: 'valve ' + (i + 1), node: n, x, z: -3.8, fixed: true, solid: false, hang: true, reach: 2.0, valve: i, far: 'A valve wheel, on a hot pipe.',
        use() { Snd.rattle(); caption('Too hot to hold. It will not turn for a hand.', 3600); } }); t.m = m; t.spin = 0; wheels.push(t);
    });
    const ten = thing(R, makeTenant(R, 2.6, 3.4)); R.tenant = ten; ten.node.rotation.y = -2.5; ten.step = .75;
    const done = () => on.every(v => v);
    thing(R, { id: 'door', node: standing(art('door', 18), 0), x: -2.9, z: -3.55, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!done()) { Snd.rattle(); caption('Locked, and hot. It opens when all five needles sit in the green.', 4200); return; } Snd.creak(); nextRoom(); } });
    R.onStep = t0 => {
      R.msg = ''; if (done()) return; const t = G.gaze && G.gaze.valve != null ? G.gaze : null;   // the valve in view as the eyes shut; a valve looked at earlier does not count here
      if (!t) { for (let k = 0; k < 5; k++) on[k] = on[k] ? 0 : 1; R.sighs = (R.sighs || 0) + 1; Snd.haul(0, 3); buzz([20, 20, 20, 20, 60]); R.msg = 'The boiler let out a long breath. Every needle swung over at once.'; }
      else { const i = t.valve; [i - 1, i + 1].forEach(k => { if (k >= 0 && k < 5) on[k] = on[k] ? 0 : 1; }); t.spin += Math.PI; R.turns = (R.turns || 0) + 1; Snd.haul(panOf(t), distTo(t)); buzz([30, 40, 30]); R.msg = i === 0 || i === 4 ? 'Valve ' + (i + 1) + ' turned. The needle beside it swung over. Its own did not move.' : 'Valve ' + (i + 1) + ' turned. The needles either side of it swung over. Its own did not move.'; }
      if (done()) { R.open = true; R.msg = 'All five needles sit in the green.'; setTimeout(() => { Snd.latch(true); Snd.ping(); }, 700); return; }
      if (fright()) { const mv = t0 === ten ? 0 : approach(ten); if (mv) { Snd.drag(panOf(ten), distTo(ten)); faceMe(ten); R.came = true; } if (distTo(ten) < 1.0) B.caught = true; }
    };
    R.onOpen = () => { if (R.msg) caption(R.msg, 4400); };
    R.debug = () => ({ on: on.join(''), turns: R.turns || 0, sighs: R.sighs || 0 });
    R.tick = () => { gauges.forEach((q, i) => { q.face.material.color.setHex(on[i] ? 0x9bb34a : 0xa2472a); const a = on[i] ? -.7 : .7; q.nd.rotation.z += (a - q.nd.rotation.z) * .12; }); wheels.forEach(t => { t.m.rotation.z += (t.spin - t.m.rotation.z) * .1; }); };
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The boiler room. Five valves, too hot for hands. Look straight at one as you shut your eyes, and I will give it a turn. Look at none, and the boiler does as it likes.'];
      if (R.open && !s.w) return ['w', 'All in the green. Listen to that. It is purring. Go on, while it is pleased with you.'];
      if (R.came && !s.c) return ['c', fright() ? 'It does not care for the noise. Every time you close your eyes in here, it comes to complain.' : 'The Lodger likes to watch the needles.'];
      if (R.turns >= 2 && !s.b) return ['b', 'A watched needle never moves. That is not a saying. That is this boiler.'];
      if (R.turns >= 5 && !R.open && !s.h) return ['h', 'A valve moves the needles beside it and never its own. The end ones have only one neighbour. Poor things.'];
      if (R.turns >= 8 && !R.open && !s.h2) return ['h2', 'Some of those needles only ever go over two at a time. Count them. Then think what else in here moves a needle.'];
      if (R.crept && !s.d) return ['d', 'Do not keep your eyes closed for long. It takes that as an invitation.'];
      return null;
    };
    return R;
  }

  // Room: the long view (dawn). A door has been cut in three and hung about the room at three depths.
  // From one spot they line up into a whole door. Stand there, look at it, and shut your eyes: what you saw is what there is.
  function roomView() {
    const R = newRoom('view'), g = R.group, W = walls(g, -3, 3, -6, 5); R.noCreep = true;
    shell(g, -3, 3, -6, 5, Tex.wall6);
    odd(R, W.n(art('picture', 1), 1.8, 1.6), { flip: true }); W.w(art('windowMoon'), -3.6, .95); W.w(art('longClock', 6), .8, 0); odd(R, W.w(art('picture', 5), 3.0, 1.6), { flip: true }); W.e(art('bookshelf', 1), -2.4, 0); W.e(art('windowMoon'), 1.0, .95); odd(R, W.e(art('mirror'), 3.4, 1.3));
    W.s(art('coatHooks'), -1.4, 1.0); odd(R, W.s(art('picture', 3), 1.2, 1.5), { flip: true }); deco(g, art('plant'), 2.65, 0, -5.6, -.4); deco(g, art('armchair'), -2.3, 0, 3.9, .9, true); deco(g, art('stool'), 2.4, 0, .2, -.3, true); deco(g, art('vase', 1), 2.4, .52, .2, 0);
    lay(g, art('runner'), 0, .01, -2.6, 0); lay(g, art('rug'), -.6, .008, 2.4, 0); pendant(g, 0, -3.4); pendant(g, 0, 2.6);
    secret(R, odd(R, W.s(art('door', 2), 1.9, 0), { off: true }), 'coats', 'view');
    lights(g, { spot: [.3, 2.95, 2.6, 0, 0, -2.6, 1.15, 1.1], points: [[0, 2.0, -3.6, 0xf1b765, .8, 7]], amb: .56 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -5.5, z1: 4.6 }]; R.start = { x: -1.6, z: 4.0, yaw: 0 }; R.fog = [10, 30];
    const V = { x: 1.7, z: 3.4 }, D = { x: -1.3, z: -5.97 }, EYE = 1.6, a = art('door', 19), DW = a.W, DH = a.H, face = Math.atan2(V.x - D.x, V.z - D.z);
    const TS = [.34, .72, .52], strips = TS.map((t, k) => {
      const geo = new T.PlaneGeometry(DW * t, DH / 3 * t), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, (k + uv.getY(i)) / 3);
      const m = new T.Mesh(geo, mat(a.tex, { alphaTest: .5 })), cy = -a.pad + DH * (k + .5) / 3;
      m.position.set(V.x + (D.x - V.x) * t, EYE + (cy - EYE) * t, V.z + (D.z - V.z) * t); m.rotation.y = face; g.add(m);
      const len = 3 - m.position.y, th = new T.Mesh(new T.BoxGeometry(.008, len, .008), new T.MeshBasicMaterial({ color: 0x1d1712 })); th.position.set(m.position.x, m.position.y + len / 2, m.position.z); g.add(th); m.userData.th = th;
      const t3 = { id: 'scrap' + k, lookable: false, solid: false, reach: 1.9, moved: 0, x: m.position.x, z: m.position.z, far: 'A piece of a door, on a thread.', use() { Snd.tick(); caption(['The bottom of a door. It is much smaller than it ought to be.', 'The middle of a door, with the handle.', 'The top of a door, with the number on.'][k], 3800); } };
      m.userData.thing = t3; R.hits.push(m); return m;
    });
    const real = thing(R, { id: 'door', node: standing(a, 0), x: D.x, z: D.z + .42, r: .4, reach: 1.9, solid: false, lookable: false, use() { Snd.creak(); nextRoom(); } }); real.node.visible = false; real.gone = true;
    const lined = () => { const d = Math.hypot(G.x - V.x, G.z - V.z), want = Math.atan2(-(D.x - G.x), -(D.z - G.z)); let dy = G.yaw - want; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); return d < .45 && Math.abs(dy) < .22 && Math.abs(G.pitch) < .3; };
    // v9.0: nothing on the floor marks the spot, and a coat stand stands in the line of sight. What you saw is what there is, so a door seen with
    // a coat stand through it is not a door. Called from the spot it only comes straight down the line; it has to be called aside from somewhere else.
    const cs = thing(R, { id: 'stand', name: 'the coat stand', node: standing(art('coatStand'), face), x: V.x + (D.x - V.x) * .45, z: V.z + (D.z - V.z) * .45, r: .3, far: 'A coat stand, in the middle of the room.', use() { caption('A coat stand. It has been stood where everybody will walk into it.', 4200); } });
    const spoilt = () => { const ax = D.x - G.x, az = D.z - G.z, L = Math.hypot(ax, az) || 1, u = ((cs.x - G.x) * ax + (cs.z - G.z) * az) / (L * L), p = Math.abs((cs.x - G.x) * az - (cs.z - G.z) * ax) / L; return u > .03 && u < 1 && p < .4; };
    R.onShut = () => { if (R.open) return; R.tries = (R.tries || 0) + 1; R.saw = false; if (lined()) { if (spoilt()) { R.saw = true; R.spoiled = (R.spoiled || 0) + 1; } else R.ok = true; } else if (Math.hypot(G.x - V.x, G.z - V.z) < .45) R.near = true; };
    R.debug = () => ({ lined: lined(), spoilt: spoilt(), stand: [+cs.x.toFixed(2), +cs.z.toFixed(2)], spoiled: R.spoiled || 0 });
    R.onStep = () => { if (R.ok && !R.open) { R.open = true; strips.forEach(m => { m.visible = false; m.userData.th.visible = false; }); real.node.visible = true; real.gone = false; Snd.slide(0, 3); Snd.latch(true); buzz([20, 30, 60]); } };
    R.onOpen = () => { if (R.open && !R.told) { R.told = true; Snd.ping(); caption('The door is whole, and it is in the wall.', 4000); } else if (R.saw && !R.open) { Snd.rattle(); caption('For a moment there was a door, with a coat stand through the middle of it. Then there was not.', 4600); } };
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'I took a door apart to clean it, and I cannot think how it went. Three pieces, hung up to dry. From the right place, they look like a door. That is all a door is.'];
      if (R.open && !s.w) return ['w', 'There. You saw a door, so there is a door. I do the same thing with you, you know.'];
      if (R.near && !s.n) return ['n', 'You are standing in the right place. Now look at it. Shut your eyes on the whole door, not on your shoes.'];
      if (R.spoiled && !R.open && !s.p) return ['p', 'I can only make what you saw. You saw a door with a coat stand in it. I am not making that. I have standards.'];
      if (R.spoiled >= 3 && !R.open && !s.h2) return ['h2', 'It comes to wherever you are. From there, that is straight down your own nose. Be somewhere else when you call it.'];
      if (R.tries >= 4 && !R.spoiled && !R.near && !s.h) return ['h', 'The pieces are different sizes because they hang at different distances. Walk about until they agree with one another.'];
      if (R.fidgets >= 2 && !s.f) return ['f', 'Nothing else in here is in pieces. I think.'];
      return null;
    };
    return R;
  }

  // ------------------------------------------------------------------ v2.3: three more rooms
  // Room: the turning room (day). Four doors. The way out is whichever door is squarely behind you at the moment your eyes shut.
  // In the dark the House turns the room, so you have to know the door by what hangs beside it.
  function roomTurn() {
    const R = newRoom('turn'), g = R.group, W = walls(g, -3.5, 3.5, -3.5, 3.5); R.noCreep = true;
    shell(g, -3.5, 3.5, -3.5, 3.5, Tex.wall4);
    const dg = new T.Group(); g.add(dg); const W2 = walls(dg, -3.5, 3.5, -3.5, 3.5);   // the furniture rides on its own ring: one wall on, every blink
    W2.n(art('longClock', 3), 1.5, 0); W2.n(art('picture', 0), -1.6, 1.6); W2.e(art('bookshelf'), 1.6, 0); W2.e(art('picture', 2), -1.6, 1.6); W2.s(art('mirror'), 1.5, 1.3); W2.s(art('coatHooks'), -1.6, 1.0); W2.w(art('windowMoon'), 1.6, .95); W2.w(art('dresser'), -1.6, 0); R.rot = 0;
    [[-3.1, -3.1], [3.1, -3.1], [3.1, 3.1], [-3.1, 3.1]].forEach((p, i) => deco(g, art('plant', i % 2), p[0], 0, p[1], i));
    lay(g, art('rug'), 0, .008, 0, 0); pendant(g, 0, 0);
    lights(g, { spot: [.3, 2.95, .3, 0, 0, 0, 1.3, 1.1], points: [[0, 2.2, 0, 0xf1b765, .9, 7]], amb: .58 });
    R.walk = [{ x0: -3.0, x1: 3.0, z0: -3.0, z1: 3.0 }]; R.start = { x: 0, z: 1.2, yaw: 0 }; R.fog = [8, 26];
    const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]], NAMES = ['the clock', 'the bookshelf', 'the mirror', 'the window'], ROT = [0, -H2, Math.PI, H2]; R.real = -1;
    DIRS.forEach((d, i) => thing(R, { id: 'door' + i, node: standing(art('door', 20), ROT[i]), x: d[0] * 3.42, z: d[1] * 3.42, r: .4, reach: 1.9, solid: false, lookable: false,
      use() { if (R.real === i) { Snd.creak(); nextRoom(); return; } Snd.rattle(); R.wrongs = (R.wrongs || 0) + 1; caption(R.real < 0 ? 'It opens on wallpaper. No door was squarely behind you.' : 'It opens on wallpaper. Not this one. Not this time.', 4200); } }));
    R.onShut = () => { const fx = -Math.sin(G.yaw), fz = -Math.cos(G.yaw); let best = -1, bd = -.8; DIRS.forEach((d, i) => { const dot = d[0] * fx + d[1] * fz; if (dot < bd) { bd = dot; best = i; } }); R.real = best; R.behind = best; };
    R.onStep = () => { const k = 1 + (Math.random() * 3 | 0), a = k * H2, c = Math.cos(a), s = Math.sin(a), x = G.x, z = G.z; G.x = x * c + z * s; G.z = -x * s + z * c; G.yaw += a; R.spins = (R.spins || 0) + 1; R.rot = (R.rot + 1) % 4; dg.rotation.y = -R.rot * H2; Snd.slide(0, 3); };
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The turning room. Four doors. The way out is whichever one is squarely behind you when you shut your eyes. I do turn you about in the dark. I may tidy a little, too.'];
      if (R.wrongs && !s.w) return ['w', 'Wallpaper. You have lost track of your own back. It happens to everyone but me.'];
      if (R.spins >= 2 && !s.b) return ['b', 'The clock, the books, the mirror, the window. They do not stay by their doors. But they are orderly about leaving.'];
      if (R.n >= 5 && !s.h) return ['h', R.behind >= 0 ? 'Things in here go round the way a clock goes. One wall at a time. The doors do not.' : 'Stand with your back square to a door. Then close your eyes.'];
      return null;
    };
    return R;
  }

  // Room: the lift (night). A lever, up or down. The lift moves one floor for every beat your eyes are shut. The way on is the fourth floor.
  // Something waits in the basement.
  function roomLift() {
    const R = newRoom('lift'), g = R.group, W = walls(g, -1.5, 1.5, -1.5, 1.5); R.beat = 1.4; R.noCreep = true;
    shell(g, -1.5, 1.5, -1.5, 1.5, Tex.panel || Tex.wall3);
    W.s(art('mirror'), 0, 1.3); W.w(art('sconce'), 0, 1.8); glow(g, -1.35, 2.1, 0, 1.0); W.e(art('noticeboard'), .7, 1.5); lay(g, art('rug'), 0, .008, 0, 0);
    lights(g, { spot: [0, 2.95, .4, 0, 0, -.6, 1.2, 1.1], points: [[0, 2.3, 0, 0xf1b765, .9, 5]], amb: .46 });
    R.walk = [{ x0: -1.1, x1: 1.1, z0: -1.0, z1: 1.1 }]; R.start = { x: 0, z: .7, yaw: 0 }; R.fog = [8, 26];
    const FL = ['B', '1', '2', '3', '4', '5', '6'], EXIT = 5, signs = FL.map(f => { const m = W.n(art('sign', f === 'B' ? 'BASEMENT' : 'FLOOR ' + f), -.1, 2.3); m.scale.set(1.5, 1.5, 1); m.visible = false; return m; });
    let fl = 1, dir = -1, run = 0;
    const lv = new T.Group(), base = new T.Mesh(new T.BoxGeometry(.06, .5, .2), new T.MeshBasicMaterial({ color: 0x4a3320 })); base.position.y = 1.2; lv.add(base);
    const arm = new T.Group(), stick = new T.Mesh(new T.BoxGeometry(.3, .035, .035), new T.MeshBasicMaterial({ color: 0xc39a45 })); stick.position.x = -.15; arm.add(stick); const knob = new T.Mesh(new T.SphereGeometry(.06, 10, 8), new T.MeshBasicMaterial({ color: 0xa2472a })); knob.position.x = -.3; arm.add(knob); arm.position.y = 1.2; lv.add(arm);
    const grab = new T.Mesh(new T.BoxGeometry(.5, .8, .5), new T.MeshBasicMaterial({ visible: false })); grab.position.set(-.15, 1.2, 0); lv.add(grab);
    thing(R, { id: 'lever', node: lv, x: 1.45, z: -.5, fixed: true, solid: false, hang: true, lookable: false, reach: 2.2, far: 'A brass lever.',
      use() { dir = -dir; R.flips = (R.flips || 0) + 1; Snd.latch(false); buzz(15); caption(dir > 0 ? 'The lever goes up. UP, it says.' : 'The lever goes down. DOWN, it says.', 3000); } });
    const up = W.e(art('sign', 'UP'), -.5, 1.62), dn = W.e(art('sign', 'DOWN'), -.5, .72);
    const ten = thing(R, makeTenant(R, 0, -1.2)); ten.active = false; ten.fixed = true; ten.node.visible = false; ten.solid = false; ten.lookable = false;
    thing(R, { id: 'door', node: standing(art('door', 24), 0), x: .0, z: -1.42, r: .4, reach: 1.9, solid: false, lookable: false,
      use() { if (fl === EXIT) { Snd.creak(); nextRoom(); return; } Snd.rattle(); caption(fl === 0 ? 'The basement. The door will not open. Something is leaning on it.' : 'Floor ' + FL[fl] + '. Behind the door there is only shaft. The way on is the fifth floor.', 4200); } });
    R.onShut = () => { run = 0; };
    R.onBeat = () => { run++; const n = Math.max(0, Math.min(6, fl + dir * run)); if (n === fl) return; fl = n; R.moved = (R.moved || 0) + 1; Snd.haul(0, 2); if (!G.opts.sound) { $('sub').textContent = 'the lift moves: ' + (dir > 0 ? 'up' : 'down'); $('sub').classList.add('on'); } };
    R.onOpen = () => { if (fl === EXIT && !R.there) { R.there = true; Snd.ping(); caption('Fifth floor.', 3000); } else if (fl !== EXIT) R.there = false; if (fl === 0) { R.base = true; if (fright()) { ten.node.visible = true; caughtNow(ten); } } };
    R.tick = () => { signs.forEach((m, i) => { m.visible = i === fl; }); arm.rotation.z += ((dir > 0 ? -.6 : .6) - arm.rotation.z) * .2; };
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The lift. It only runs while nobody is looking. It gathers speed. One floor on the first beat your eyes are shut, two on the second, three on the third. You want the fifth. The lever is set for down. I would see to that.'];
      if (fl === EXIT && !s.w) return ['w', 'Fifth floor. Mind the gap. There is rather a lot of it.'];
      if (fl === 6 && !s.t) return ['t', 'Too far. That is the roof. Put the lever down, and count one.'];
      if (R.base && !s.b) return ['b', fright() ? 'The basement. I did say down.' : 'The basement. Nothing down here but the boiler. Put the lever up.'];
      if (R.moved && fl !== EXIT && fl > 0 && fl < 6 && !s.c) return ['c', 'The plate over the door tells you where you are. It will not stop on the fifth in one go from here. Short rides. Count the beats.'];
      return null;
    };
    return R;
  }

  // Room: the House solves you (dawn). You are the piece on its board. Each blink it slides you one square the way you face.
  function roomSolve() {
    const R = newRoom('solve'), g = R.group, W = walls(g, -3.3, 3.3, -3.3, 3.3); R.noCreep = true;
    shell(g, -3.3, 3.3, -3.3, 3.3, Tex.wall7);
    W.w(art('windowMoon'), -1.2, .95); W.e(art('windowMoon'), 1.2, .95); odd(R, W.s(art('picture', 2), -1.4, 1.5), { flip: true }); W.n(art('sconce'), -2.2, 1.9); odd(R, W.n(art('picture', 4), -.4, 1.8), { flip: true });
    pendant(g, 0, 0);
    lights(g, { spot: [.4, 2.95, 1.6, 0, 0, -1.0, 1.2, 1.15], points: [[0, 2.2, -2.0, 0xf1b765, .8, 7]], amb: .6 });
    R.fog = [9, 28];
    const C = 1.1, px = c => (c - 2) * C, pz = r => (2 - r) * C, TR = [[0, 1], [1, 1], [3, 0], [3, 1], [1, 2], [2, 3], [4, 2], [4, 3]], GOAL = [4, 4];
    const lineM = new T.MeshBasicMaterial({ color: 0x6b5a48, transparent: true, opacity: .5 });
    for (let k = 0; k <= 5; k++) { const a = new T.Mesh(new T.PlaneGeometry(5 * C, .03), lineM); a.rotation.x = -H2; a.position.set(0, .012, (k - 2.5) * C); g.add(a); const b = new T.Mesh(new T.PlaneGeometry(.03, 5 * C), lineM); b.rotation.x = -H2; b.position.set((k - 2.5) * C, .012, 0); g.add(b); }
    const mt = new T.Mesh(new T.PlaneGeometry(.95, .95), new T.MeshBasicMaterial({ color: 0xa2472a })); mt.rotation.x = -H2; mt.position.set(px(GOAL[0]), .014, pz(GOAL[1])); g.add(mt);
    const eyes = TR.map(t => { const e = lay(g, art('eye'), px(t[0]), .014, pz(t[1]), 0); e.scale.set(2.4, 2.4, 1); e.visible = false; return e; });
    const reveal = () => TR.forEach((t, k) => { if (Math.abs(t[0] - cx) <= 1 && Math.abs(t[1] - cy) <= 1) eyes[k].visible = true; });   // the House's eyes only show on the squares beside you, and stay shown once seen
    let cx = 0, cy = 0;
    const here = () => { G.x = px(cx); G.z = pz(cy); G.walk = null; R.walk = [{ x0: G.x - .2, x1: G.x + .2, z0: G.z - .2, z1: G.z + .2 }]; };
    R.start = { x: px(0), z: pz(0), yaw: -.5 }; R.walk = [{ x0: px(0) - .2, x1: px(0) + .2, z0: pz(0) - .2, z1: pz(0) + .2 }];
    const onGoal = () => cx === GOAL[0] && cy === GOAL[1];
    reveal();
    R.onStep = () => {
      R.msg = ''; if (onGoal()) return;
      const fx = -Math.sin(G.yaw), fz = -Math.cos(G.yaw), dx = Math.abs(fx) > Math.abs(fz) ? Math.sign(fx) : 0, dy = dx ? 0 : (fz < 0 ? 1 : -1), nx = cx + dx, ny = cy + dy, ox = G.x, oz = G.z;
      R.moves = (R.moves || 0) + 1;
      if (nx < 0 || ny < 0 || nx > 4 || ny > 4) { R.msg = 'You were facing the edge of the board. The House left you where you were.'; Snd.tick(); return; }
      cx = nx; cy = ny;
      if (TR.some(t => t[0] === cx && t[1] === cy)) { cx = 0; cy = 0; R.back = (R.back || 0) + 1; R.msg = 'That square had an eye on it. The House has put you back in the corner.'; Snd.slide(0, 3); buzz([30, 60, 30]); eyes[TR.findIndex(t => t[0] === nx && t[1] === ny)].visible = true; here(); reveal(); return; }
      here(); reveal(); trail(R, ox, oz, G.x, G.z); Snd.slide(0, 3); buzz([20]);
      R.msg = onGoal() ? 'You are on the red square. The piece fits.' : 'The House slid you one square the way you were facing.';
    };
    R.onOpen = () => { if (R.msg) caption(R.msg, 4200); };
    thing(R, { id: 'door', node: standing(art('door', 61), 0), x: px(GOAL[0]), z: -2.95, r: .4, reach: 1.2, solid: false, lookable: false, far: 'The door, past the red square. You cannot walk in here. You are moved.',
      use() { if (!onGoal()) { Snd.rattle(); caption('You cannot walk to it. Face the way you want to go, shut your eyes, and the House moves you one square.', 4600); return; } Snd.latch(true); Snd.creak(); nextRoom(); } });
    R.debug = () => [cx, cy];
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'My turn. You are the piece now, and this is my board. Face a way, and close your eyes. I will move you one square. Do not step where I am looking. You will only see where that is from the square beside it.'];
      if (onGoal() && !s.w) return ['w', 'There. You fit. I knew there was a place you went. I shall remember the shape of you.'];
      if (R.back && !s.b) return ['b', 'No. Not there. Back in the box with you. I do so like having something to solve.'];
      if (R.moves >= 3 && !s.m) return ['m', 'How quietly you slide. The others always wanted to walk.'];
      return null;
    };
    return R;
  }
  // Room: the twin room (dawn). The room is the same on both sides, but for one thing. Touch the thing that does not match.
  // Three right and the door unlocks. After each, the House changes something else in the dark.
  function roomTwin() {
    const R = newRoom('twin'), g = R.group, W = walls(g, -3.5, 3.5, -4, 3.5); R.noCreep = true; R.noFold = true;   // v7.9: a fold where a card moved pointed straight at the answer
    shell(g, -3.5, 3.5, -4, 3.5, Tex.wall7);
    lay(g, art('runner'), 0, .01, -1.6, 0); lay(g, art('runner'), 0, .01, 1.6, 0); pendant(g, 0, -1.2); pendant(g, 0, 1.6);
    lights(g, { spot: [0, 2.95, 2.4, 0, 0, -1.6, 1.25, 1.1], points: [[0, 2.0, -1.4, 0xf1b765, .8, 7]], amb: .58 });
    R.walk = [{ x0: -3.0, x1: 3.0, z0: -3.4, z1: 3.0 }]; R.start = { x: 0, z: 2.6, yaw: 0 }; R.fog = [8, 26];
    const pairs = [], NAME = ['pictures', 'plants', 'stools', 'windows', 'vases', 'clocks', 'portraits'];
    const add = (l, r) => { const i = pairs.length, t = { id: 'pair' + i, pair: i, lookable: false, solid: false, reach: 2.4, moved: 0, x: 0, z: 0, far: 'One of a pair.' }; pairs.push({ l, r, y: r.position.y, yl: l.position.y, sr: r.scale.clone(), sl: l.scale.clone() });
      [l, r].forEach(m => { const tt = Object.assign({}, t, { x: m.position.x, z: m.position.z, use() { pick(i); } }); m.userData.thing = tt; R.hits.push(m); }); };
    add(W.w(art('picture', 1), -2.2, 1.6), W.e(art('picture', 1), -2.2, 1.6)); add(deco(g, art('plant'), -2.9, 0, -3.5, .4), deco(g, art('plant'), 2.9, 0, -3.5, -.4)); add(deco(g, art('stool'), -2.4, 0, 1.0, .3, true), deco(g, art('stool'), 2.4, 0, 1.0, -.3, true));
    add(W.w(art('windowMoon'), .4, .95), W.e(art('windowMoon'), .4, .95)); add(deco(g, art('vase'), -2.4, .52, 1.0, .3), deco(g, art('vase'), 2.4, .52, 1.0, -.3)); add(W.w(art('longClock', 5), 2.4, 0), W.e(art('longClock', 5), 2.4, 0)); add(W.n(art('portrait', 0), -2.2, 1.55), W.n(art('portrait', 0), 2.2, 1.55));
    let odd1 = -1, kind = 0, right = 0, side = 0, lv = 0;
    // v7.9 more kinds: 0 gone (first find only), 1 crooked, 2 swollen, 3 lifted, 4 a different picture (ALT), 5 slid along (not stools or vases: the vase would float), 6 off colour, 7 mirrored (clocks only: the rest are near symmetric).
    // Every amount still shrinks each round (v7.5 set them big enough to see on a phone, where you only see one twin at a time).
    const AMT = [[.42, 1.5, .42, 0, .55, .75], [.32, 1.36, .32, 0, .42, .65], [.24, 1.27, .24, 0, .32, .56]];   // tilt, swell, lift, -, slide m, tint strength
    const ALT = [() => art('picture', 2), null, null, null, () => art('vase', 1), () => art('longClock', 11), () => art('sitter', 9)];   // pictures, plants, stools, windows, vases, clocks, portraits
    const FLIP = [0, 0, 0, 0, 0, 1, 0], TINT = new T.Color(0x4f78ff), SLIDE = [1, 1, 0, 1, 0, 1, 1], WHITE = new T.Color(0xffffff);
    const kinds = (i, first) => [first ? 0 : -1, 1, 2, 3, ALT[i] ? 4 : -1, SLIDE[i] ? 5 : -1, 6, FLIP[i] ? 7 : -1].filter(k => k >= 0);
    pairs.forEach((p, i) => [p.l, p.r].forEach(m => { m.userData.tex0 = m.material.map; m.userData.x0 = m.position.x; m.userData.z0 = m.position.z; }));
    const setTex = (m, tex) => { if (m.material.map === tex) return; m.material.map = tex; if (m.customDepthMaterial) m.customDepthMaterial.map = tex; };
    const apply = () => pairs.forEach((p, i) => { const on = i === odd1, A = AMT[lv];
      [[p.r, p.y, p.sr, 0], [p.l, p.yl, p.sl, 1]].forEach(q => { const m = q[0], u = m.userData, me = on && side === q[3], k = me && kind === 2 ? A[1] : 1, d = me && kind === 5 ? A[4] : 0;
        m.visible = !(me && kind === 0); m.rotation.z = me && kind === 1 ? A[0] : 0; m.scale.set(q[2].x * k * (me && kind === 7 ? -1 : 1), q[2].y * k, q[2].z); m.position.y = q[1] + (me && kind === 3 ? A[2] : 0);
        m.position.x = u.x0 + Math.cos(m.rotation.y) * d; m.position.z = u.z0 - Math.sin(m.rotation.y) * d;
        m.material.color.copy(WHITE).lerp(TINT, me && kind === 6 ? A[5] : 0); setTex(m, me && kind === 4 ? ALT[i]().tex : u.tex0); }); });
    const roll = () => { let n; do { n = Math.random() * pairs.length | 0; } while (n === R.lastOdd); odd1 = R.lastOdd = n; lv = Math.min(2, right); const K = kinds(n, !lv); let k; do { k = K[Math.random() * K.length | 0]; } while (K.length > 1 && k === R.lastKind); kind = R.lastKind = k; side = lv ? Math.random() * 2 | 0 : 0; apply(); };
    function pick(i) {
      if (R.open) { caption('They match. Everything matches. Go on.'); return; }
      if (odd1 < 0) { caption('Everything matches, for the moment. Close your eyes.', 3600); return; }
      if (i === odd1) { right++; odd1 = -1; apply(); Snd.ping(); buzz(20); if (right >= 3) { R.open = true; Snd.latch(true); caption('Three. The room is the same on both sides, and the lock lets go.', 4500); } else caption('That was it. It matches again. ' + right + ' of three. The next one will be harder to spot. Close your eyes.', 4200); }
      else { right = 0; R.wrongs = (R.wrongs || 0) + 1; odd1 = -1; apply(); Snd.rattle(); caption('Those two ' + NAME[i] + ' match. Start again from none. Close your eyes.', 4200); }
    }
    thing(R, { id: 'door', node: standing(art('door', 25), 0), x: 0, z: -3.55, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!R.open) { Snd.rattle(); caption('Locked. It opens when both sides of the room agree, three times over.', 4200); return; } Snd.creak(); nextRoom(); } });
    R.onStep = () => { if (!R.open && odd1 < 0) roll(); };
    R.debug = () => odd1; R.debug2 = () => ({ odd1, kind, side, lv }); R.debugSet = (o, k, s, l) => { odd1 = o; kind = k; side = s; lv = l; apply(); }; roll();
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The twin room. I made it the same on both sides. Nearly. Touch the one thing that has no proper twin. Three times, and I will let you through.'];
      if (R.open && !s.w) return ['w', 'Both sides agree. It is the only argument I have ever won.'];
      if (R.wrongs && !s.x) return ['x', 'No. Those were a perfect pair. I was rather proud of them.'];
      if (R.n >= 3 && right && !s.b) return ['b', 'Every time you close your eyes, I spoil a different pair. Crooked, or swollen, or lifted. And each time I am a little more careful about it.'];
      if (R.n >= 7 && !R.open && !s.h) return ['h', 'Walk down the middle. Look left, look right. Pictures, plants, stools, windows, vases, clocks, portraits.'];
      return null;
    };
    return R;
  }

  // Room: the music room (day). The House plays a few bells in the dark. Play them back in the same order with your eyes open.
  // Three tunes: three notes, four, then five. A wrong bell, and the House plays the tune again at the next blink.
  function roomMusic() {
    const R = newRoom('music'), g = R.group, W = walls(g, -3, 3, -3.6, 3.5); R.beat = .75; R.quietBeat = true; R.noCreep = true;
    shell(g, -3, 3, -3.6, 3.5, Tex.wall2);
    W.w(art('windowMoon'), -1.4, .95); W.w(art('bookshelf', 2), 1.4, 0); W.e(art('musicTable'), 1.2, 0); W.e(art('windowMoon'), -1.2, .95); odd(R, W.n(art('picture', 3), -2.0, 1.7), { flip: true }); odd(R, W.s(art('picture', 5), -1.2, 1.5), { flip: true }); W.s(art('coatHooks'), 1.4, 1.0);
    deco(g, art('armchair'), -2.2, 0, 2.6, .8, true); deco(g, art('plant'), 2.65, 0, 3.1, -.5); deco(g, art('radio'), -2.5, .0, -3.0, .4, true); lay(g, art('rug'), 0, .008, .6, 0); pendant(g, 0, .2);
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[-2.2, .42, 2.6, .8], [2.3, 0, 1.6, -.8], [-2.4, 0, -1.4, .6]] });
    secret(R, odd(R, W.w(art('door', 6), 2.9, 0), { off: true }), 'moth', 'music');
    lights(g, { spot: [.4, 2.95, 1.8, 0, 0, -1.2, 1.2, 1.1], points: [[0, 2.0, -2.0, 0xf1b765, .9, 7]], amb: .56 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -3.2, z1: 3.1 }]; R.start = { x: 0, z: 1.6, yaw: 0 }; R.fog = [8, 26];
    const TX = 0, TZ = -1.9, XS = [-.66, -.22, .22, .66], F = [392, 494, 587, 784], WHICH = ['far left', 'left', 'right', 'far right'], SIZE = ['biggest', 'second biggest', 'second smallest', 'smallest'], LEN = [3, 4, 5];
    table(g, TX, TZ, 1.9, .6, .95); blocker(R, -.6, TZ, .45); blocker(R, 0, TZ, .45); blocker(R, .6, TZ, .45);
    let round = 0, seq = [], at = 0, heard = false, pos = [0, 1, 2, 3];
    const want = () => round === 2 ? seq[seq.length - 1 - at] : seq[at];
    const place = () => bells.forEach((t, i) => { t.x = TX + XS[pos[i]]; t.node.position.x = t.x; });
    const mix = () => { const was = pos.join(); do { for (let i = 3; i > 0; i--) { const j = Math.random() * (i + 1) | 0, h = pos[i]; pos[i] = pos[j]; pos[j] = h; } } while (pos.join() === was || pos.join() === '0,1,2,3'); place(); };
    const newSeq = () => { do { seq = []; for (let i = 0; i < LEN[round]; i++) { let n; do { n = Math.random() * 4 | 0; } while (i && n === seq[i - 1]); seq.push(n); } } while (seq[0] === seq[seq.length - 1]); at = 0; heard = false; };
    const bells = XS.map((x, i) => { const m = cutMesh(art('bell')); m.position.y = .985; m.scale.set(1.3 + i * -.12, 1.3 + i * -.12, 1); const t = thing(R, { id: 'bell' + i, node: m, x: TX + x, z: TZ + .05, fixed: true, solid: false, hang: true, lookable: false, reach: 2.0, m, hop: 0, far: 'Four brass bells, big to small.',
      use() {
        Snd.bell(F[i]); t.hop = 1; buzz(10); if (R.open) return;
        if (!heard) { caption('A bell. The House has not played you anything yet. Close your eyes and listen.', 3800); return; }
        if (i !== want()) { at = 0; heard = false; R.wrongs = (R.wrongs || 0) + 1; caption(round === 2 ? 'Not that one. Back to front, remember: the last bell first. The House will play it again when you close your eyes.' : 'Not that one. The House will play it again when you close your eyes.', 4400); return; }
        at++; if (at < seq.length) return;
        round++; if (round >= LEN.length) { R.open = true; setTimeout(() => { Snd.latch(true); Snd.ping(); caption('That was the tune. The lock lets go.', 4000); }, 500); return; }
        R.rounds = round; newSeq(); caption(round === 1 ? 'That was it. One of three. The next one is longer, and the bells will not stay where they were. Close your eyes.' : 'That was it. Two of three. Play the last one back to front: its last bell first. Close your eyes.', 5200);
      } }); return t; });
    thing(R, { id: 'door', node: standing(art('door', 26), 0), x: -1.9, z: -3.15, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!R.open) { Snd.rattle(); caption('Locked. It wants to hear three tunes played back.', 4000); return; } Snd.creak(); nextRoom(); } });
    R.onBeat = n => { if (R.open || n > seq.length) return; const i = seq[n - 1]; Snd.bell(F[i]); bells[i].hop = 1; if (n === seq.length) heard = true; if (!G.opts.sound) { $('sub').textContent = 'bell ' + n + ': ' + (round ? 'the ' + SIZE[i] : WHICH[i]); $('sub').classList.add('on'); } };
    R.onShut = () => { at = 0; };
    R.onStep = () => { if (round >= 1 && !R.open) { mix(); R.mixed = true; } };
    R.tick = () => bells.forEach(t => { t.hop *= .88; t.m.position.y = .985 + t.hop * .08; });
    R.debug = () => seq.slice(); R.debug2 = () => ({ round, pos: pos.slice(), at }); newSeq();
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The music room. I shall play you something on the bells. Keep your eyes shut until I have finished. Then play it back to me.'];
      if (R.open && !s.w) return ['w', 'Lovely. Nobody has played with me in years. The last one had no ear at all.'];
      if (R.wrongs && !s.x) return ['x', 'No, no. Listen again. The big bell is the low one.'];
      if (R.rounds === 2 && !s.r2) return ['r2', 'Now the last one. I shall play it forwards. You will play it back to front. That is what playing it back means, in this house.'];
      if (R.rounds && !s.r) return ['r', 'Good. Again. A longer one. I have moved the bells about. The big bell is still the low one.'];
      if (R.n >= 3 && !heard && !R.rounds && !s.h) return ['h', 'You opened your eyes before I had finished. Wait for the last bell.'];
      return null;
    };
    return R;
  }

  // Room: the dark room (night). With your eyes open there is no light. For a moment after each blink the room is still there, like an after-image.
  // Find the key and the door from memory. The usual rule holds: what you looked at last comes closer.
  function roomDark() {
    const R = newRoom('dark'), g = R.group, W = walls(g, -3.5, 3.5, -4, 4);
    shell(g, -3.5, 3.5, -4, 4, Tex.wall3);
    W.w(art('bookshelf', 1), -1.8, 0); W.w(art('windowMoon'), 1.6, .95); W.e(art('dresser'), 1.8, 0); odd(R, W.e(art('picture', 4), -.6, 1.6), { flip: true }); W.s(art('coatHooks'), -1.6, 1.0); odd(R, W.s(art('portrait', G.wrong ? 1 : 0), 1.4, 1.55), { flip: true }); odd(R, W.n(art('picture', 2), .2, 1.7), { flip: true });
    deco(g, art('armchair'), 2.4, 0, .4, -1.2, true); blocker(R, 2.4, .4, .55); deco(g, art('trunk'), -.3, 0, -.6, .3, true); blocker(R, -.3, -.6, .6); deco(g, art('crate'), 1.0, 0, 2.2, -.4, true); blocker(R, 1.0, 2.2, .5); deco(g, art('plant', 1), -3.0, 0, 3.4, .5); lay(g, art('rug'), .4, .008, .8, .3);
    lights(g, { spot: [0, 2.95, 2.4, 0, 0, -1.6, 1.1, 1.2], points: [[0, 2.2, 0, 0xf1b765, .9, 8], [-2.6, 1.4, -3.2, 0x9bb34a, .6, 5]], amb: .5 });
    R.walk = [{ x0: -3.1, x1: 3.1, z0: -3.5, z1: 3.6 }]; R.start = { x: 0, z: 3.1, yaw: 0 }; R.fog = [8, 26];
    table(g, -2.6, -3.0, .7, .6, .95); blocker(R, -2.6, -3.0, .45);
    const km = new T.Group(), kk = cutMesh(art('key')); kk.position.y = .985; kk.scale.set(.6, .6, 1); km.add(kk); const kg = new T.Mesh(new T.BoxGeometry(.6, .6, .6), new T.MeshBasicMaterial({ visible: false })); kg.position.y = 1.1; km.add(kg);
    const key = thing(R, { id: 'key', name: 'the key', node: km, x: -2.6, z: -3.0, solid: false, hang: true, reach: 1.8, step: 1.4, min: .7, far: 'Something small, across the room.', use() { takeKey(key, 'The key. You found it by heart.'); } });
    const ten = thing(R, makeTenant(R, 2.3, -1.6)); R.tenant = ten; ten.node.rotation.y = -.9;
    const door = thing(R, { id: 'door', node: standing(art('door', 27), 0), x: 2.4, z: -3.55, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!G.hasKey) { Snd.rattle(); caption('Locked. You felt for the key and there is none.', 3800); return; } Snd.creak(); scene.fog.near = R.fog[0]; scene.fog.far = R.fog[1]; nextRoom(); } });
    let t0 = now() + 2.5;                                  // a little longer to look at first
    R.onOpen = () => { t0 = now(); R.looks = (R.looks || 0) + 1; };
    // v5.6: the House's "it has not moved" is a lie. The first blink after you take the key, the door goes to the middle of the wall you came in by.
    R.onStep = () => { if (G.hasKey && !R.shifted) { R.shifted = true; door.x = 0; door.z = 3.95; door.node.position.set(door.x, 0, door.z); door.node.rotation.y = Math.PI; Snd.slide(-.6, 4); } };
    R.tick = () => { const k = B.phase === 'open' ? Math.max(0, Math.min(1, 1 - (now() - t0 - 1.7) / 1.5)) : 1; scene.fog.near = .15 + k * (R.fog[0] - .15); scene.fog.far = 2.4 + k * (R.fog[1] - 2.4); };
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The dark room. The lamp has gone, and I cannot find it. For a moment after you open your eyes, you will still see the room. Then you will have to remember it.'];
      if (G.hasKey && !s.k) return ['k', 'You have it. The door is in the far right corner. It has not moved. I think.'];
      if (R.crept && !s.c) return ['c', 'Do not keep your eyes closed for long. It takes that as an invitation.'];
      if (R.looks >= 3 && !G.hasKey && !s.b) return ['b', 'The key is in here somewhere. So is something else. I should find the first before the second finds you.'];
      if (R.shifted && !s.m) return ['m', 'Oh. I heard it go. The door is not where I said. Something that size does not go far.'];
      if (R.looks >= 6 && !G.hasKey && !s.h) return ['h', 'You know how things are here. Look at the key last of all, and it will come some of the way to you.'];
      return null;
    };
    return R;
  }

  // Room: the bridge (dawn). A gap in the floor, and three planks. A plank is kept only if it is near you and in front of you when your eyes shut.
  // Any other plank goes pale, then goes. Do not be standing on one when it does.
  function roomBridge() {
    const R = newRoom('bridge'), g = R.group, W = walls(g, -3, 3, -6, 4); R.noCreep = true;
    shell(g, -3, 3, -6, 4, Tex.wall5);
    W.s(art('coatHooks'), 1.4, 1.0); odd(R, W.s(art('picture', 2), -1.2, 1.5), { flip: true }); W.w(art('windowMoon'), 2.6, .95); W.e(art('bookshelf'), 2.6, 0); W.w(art('windowMoon'), -2.4, .95); W.e(art('windowMoon'), -2.4, .95); odd(R, W.n(art('picture', 0), -1.6, 1.6), { flip: true }); W.n(art('sconce'), 2.3, 1.8);
    deco(g, art('plant'), -2.65, 0, 3.5, .5); deco(g, art('stool'), 2.4, 0, 3.2, -.3, true); deco(g, art('plant', 1), -2.6, 0, -5.5, .4); pendant(g, 0, 2.4); pendant(g, 0, -4.9);
    secret(R, odd(R, W.s(art('door', 8), .2, 0), { off: true }), 'moth', 'bridge');
    lights(g, { spot: [.3, 2.95, 3.0, 0, 0, -1.6, 1.2, 1.15], points: [[0, 2.2, -4.6, 0xf1b765, .8, 7]], amb: .58 });
    R.start = { x: -1.75, z: 2.6, yaw: 0 }; R.fog = [10, 30];
    const pit = new T.Mesh(new T.PlaneGeometry(6, 5), new T.MeshBasicMaterial({ color: 0x120e0b })); pit.rotation.x = -H2; pit.position.set(0, .012, -1.5); g.add(pit);
    [1, -4].forEach(z => { const e = new T.Mesh(new T.BoxGeometry(6, .05, .08), mat(Tex.wood)); e.position.set(0, .03, z); g.add(e); });
    const south = { x0: -2.7, x1: 2.7, z0: 1.0, z1: 3.6 }, north = { x0: -2.7, x1: 2.7, z0: -5.5, z1: -4.0 };
    const DEF = [[-2.2, -1.3, -1.2, 1.2, 'the first plank'], [-2.2, 1.9, -2.0, -1.1, 'the long plank'], [1.0, 1.9, -4.2, -1.9, 'the last plank']];
    const planks = DEF.map((d, i) => {
      const w = d[1] - d[0], l = d[3] - d[2], m = new T.Mesh(new T.BoxGeometry(w, .05, l), mat(rep(Tex.floor, w / 2, l / 2), { color: 0xd8b98a })); m.position.y = .04; m.receiveShadow = true;
      const n = new T.Group(); n.add(m); const t = thing(R, { id: 'plank' + i, name: d[4], node: n, x: (d[0] + d[1]) / 2, z: (d[2] + d[3]) / 2, fixed: true, solid: false, lookable: false, eyeY: .3, reach: 0 });
      t.rect = { x0: d[0] + .12, x1: d[1] - .12, z0: d[2] - .1, z1: d[3] + .1 }; return t;
    });
    R.walk = [south, north].concat(planks.map(p => p.rect)); setNg(planks[1], 2); setNg(planks[2], 2);
    const under = () => planks.find(p => G.x >= p.rect.x0 - .1 && G.x <= p.rect.x1 + .1 && G.z >= p.rect.z0 && G.z <= p.rect.z1 && G.z < .95 && G.z > -3.95);
    thing(R, { id: 'door', node: standing(art('door', 28), 0), x: 0, z: -5.55, r: .4, reach: 1.8, solid: false, lookable: false, far: 'The door is on the other side of the gap.', use() { Snd.creak(); nextRoom(); } });
    let keep = [];
    R.onShut = () => { keep = planks.map(p => inView(p) && distTo(p) < 3); };
    R.onStep = () => { let back = 0, went = 0; planks.forEach((p, i) => { const was = p.ng || 0, n = keep[i] ? 0 : Math.min(2, was + 1); if (n === 0 && was === 2) back++; if (n === 2 && was !== 2) went++; setNg(p, n); }); if (back) { Snd.slide(0, 2); R.back = (R.back || 0) + back; } if (went) { Snd.flick(0); R.went = (R.went || 0) + went; } };
    R.onOpen = () => { const p = under(); if (p && p.ng === 2 && G.mode === 'play') { G.mode = 'caught'; G.walk = null; R.fell = true; Snd.sting(); buzz([200, 60, 300]); setTimeout(() => forceDark(5.5, () => { const said = room.said; loadRoom(G.ix); Object.assign(room.said, said, { f: 0 }); room.fell = true; G.mode = 'moving'; }, 'Down you go. It is not far. I have folded you back to the edge.'), 500); } };
    R.tick = () => planks.forEach(p => { p.rect.off = p.ng === 2 && under() !== p; });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The floor is not finished here. There are planks. I only keep a plank that is close to you, and in front of you, when you shut your eyes. The rest I put away.'];
      if (R.fell && !s.f) return ['f', 'A plank you leave behind goes pale, and then it goes. Do not stand on a pale one and close your eyes.'];
      if (G.z < -4 && !s.w) return ['w', 'Across. And nothing behind you but a hole. That is what progress looks like.'];
      if (R.back && !s.b) return ['b', 'There it is. Walk on it while I still believe in it.'];
      if (R.n >= 4 && !R.back && !s.h) return ['h', 'Walk to the end of the plank you have. Look at the outline of the next one. Then close your eyes.'];
      return null;
    };
    return R;
  }

  // Room: the gate room (day). Three gates in a row and three levers. Every lever moves two gates, so levers alone can never open all three.
  // The odd one has to come from the House: the gate you looked at last changes when your eyes shut.
  function roomGates() {
    const R = newRoom('gates'), g = R.group, tex = Tex.wall4, W = walls(g, -3, 3, -6, 3.5); R.noCreep = true;
    shell(g, -3, 3, -6, 3.5, tex);
    addWall(g, -1.3, 0, -1.3, -6, tex); addWall(g, 1.3, -6, 1.3, 0, tex); addWall(g, -3, 0, -1.3, 0, tex); addWall(g, 1.3, 0, 3, 0, tex);
    W.s(art('coatHooks'), -1.5, 1.0); odd(R, W.s(art('picture', 4), 1.3, 1.5), { flip: true }); W.w(art('windowMoon'), 1.8, .95); W.e(art('bookshelf', 2), 1.8, 0); deco(g, art('picture', 0), -2.1, 1.6, .03, 0);
    deco(g, art('plant'), -2.65, 0, 3.1, .5); deco(g, art('stool'), -2.3, 0, 1.0, .3, true); deco(g, art('teaset'), -2.3, .52, 1.0, .3, true); lay(g, art('rug'), 0, .008, 1.9, 0); pendant(g, 0, 1.8); pendant(g, 0, -3.0);
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[-2.2, 0, 2.6, .9], [2.3, 0, 2.7, -.8], [-2.4, 0, .5, .6]] });
    secret(R, odd(R, W.e(art('door', 4), 2.95, 0), { off: true }), 'moth', 'gates');
    lights(g, { spot: [.3, 2.95, 3.0, 0, 0, -1.6, 1.2, 1.15], points: [[0, 2.2, -3.2, 0xf1b765, .8, 7]], amb: .58 });
    R.start = { x: 0, z: 2.6, yaw: 0 }; R.fog = [10, 30];
    const GZ = [-.6, -2.2, -3.8], NUM = ['I', 'II', 'III'], open = [0, 0, 0], barM = new T.MeshBasicMaterial({ color: 0x1d1712 });
    const segs = [{ x0: -1.0, x1: 1.0, z0: GZ[0] + .35, z1: .4 }, { x0: -1.0, x1: 1.0, z0: GZ[1] + .35, z1: GZ[0] + .35 }, { x0: -1.0, x1: 1.0, z0: GZ[2] + .35, z1: GZ[1] + .35 }, { x0: -1.0, x1: 1.0, z0: -5.2, z1: GZ[2] + .35 }];
    R.walk = [{ x0: -2.7, x1: 2.7, z0: .3, z1: 3.1 }].concat(segs);
    const gates = GZ.map((z, i) => {
      const n = new T.Group(), bars = new T.Group(); for (let x = -1.2; x <= 1.21; x += .3) { const b = new T.Mesh(new T.BoxGeometry(.04, 2.5, .04), barM); b.position.set(x, 1.25, 0); bars.add(b); } [.2, 2.4].forEach(y => { const r = new T.Mesh(new T.BoxGeometry(2.6, .05, .05), barM); r.position.y = y; bars.add(r); });
      const hitB = new T.Mesh(new T.BoxGeometry(2.6, 2.4, .12), new T.MeshBasicMaterial({ visible: false })); hitB.position.y = 1.2; bars.add(hitB); n.add(bars);
      const pl = cutMesh(art('sign', NUM[i]), false); pl.scale.set(.7, 1.2, 1); pl.position.set(0, 2.62, .03); n.add(pl);
      const t = thing(R, { id: 'gate' + i, name: 'gate ' + NUM[i], node: n, x: 0, z, fixed: true, solid: false, hang: true, reach: 1.6, gate: i, bars, far: 'A barred gate, marked ' + NUM[i] + '.', use() { Snd.rattle(); caption('Gate ' + NUM[i] + '. It will not lift by hand. The levers work it.', 3600); } }); return t;
    });
    const flip = i => { open[i] = open[i] ? 0 : 1; };
    const PAIRS = [[0, 1], [1, 2], [0, 2]];
    const levers = PAIRS.map((pr, k) => {
      const n = new T.Group(), base = new T.Mesh(new T.BoxGeometry(.18, .46, .05), new T.MeshBasicMaterial({ color: 0x4a3320 })); base.position.set(0, 1.2, .03); n.add(base);
      const arm = new T.Group(), stick = new T.Mesh(new T.BoxGeometry(.035, .035, .3), new T.MeshBasicMaterial({ color: 0xc39a45 })); stick.position.z = .15; arm.add(stick); const knob = new T.Mesh(new T.SphereGeometry(.055, 10, 8), new T.MeshBasicMaterial({ color: 0xa2472a })); knob.position.z = .3; arm.add(knob); arm.position.set(0, 1.2, .05); arm.rotation.x = .6; n.add(arm);
      const grab = new T.Mesh(new T.BoxGeometry(.36, .8, .5), new T.MeshBasicMaterial({ visible: false })); grab.position.set(0, 1.2, .2); n.add(grab);
      const pl = cutMesh(art('sign', NUM[pr[0]] + ' + ' + NUM[pr[1]]), false); pl.scale.set(.6, 1, 1); pl.position.set(0, 1.62, .03); n.add(pl);
      const t = thing(R, { id: 'lever' + k, node: n, x: 1.75 + k * .45, z: .02, fixed: true, solid: false, hang: true, lookable: false, reach: 2.0, far: 'A lever, marked ' + NUM[pr[0]] + ' and ' + NUM[pr[1]] + '.', dn: 0, arm,
        use() { t.dn = t.dn ? 0 : 1; pr.forEach(flip); R.pulls = (R.pulls || 0) + 1; Snd.latch(false); Snd.slide(0, 2); buzz(15); caption('Gates ' + NUM[pr[0]] + ' and ' + NUM[pr[1]] + ' move.', 2600); } }); return t;
    });
    thing(R, { id: 'door', node: standing(art('door', 29), 0), x: 0, z: -5.55, r: .4, reach: 1.8, solid: false, lookable: false, far: 'The door is at the far end, behind three gates.', use() { Snd.creak(); nextRoom(); } });
    // v8.4: no free move. Levers move two gates, so three up is out of reach by levers alone. But a gate that is UP comes down if it was the last thing
    // looked at as the eyes shut (it hangs overhead, so that means looking up at it). The nuisance is the odd move: raise two, stare one down, pull the lever for the other two.
    R.msg = ''; R.onStep = t => { R.msg = ''; if (t && t.gate != null && open[t.gate]) { flip(t.gate); R.drops = (R.drops || 0) + 1; Snd.slide(0, distTo(t)); buzz([20, 30, 20]); R.msg = 'Gate ' + NUM[t.gate] + ' came down while your eyes were shut. You were looking straight at it.'; } };
    R.onOpen = () => { if (R.msg) caption(R.msg, 4600); };
    R.tick = () => { gates.forEach((t, i) => { const y = open[i] ? 2.45 : 0; t.bars.position.y += (y - t.bars.position.y) * .15; segs[i + 1].off = !open[i] && !(G.z < segs[i + 1].z1 && G.z > segs[i + 1].z0 && Math.abs(G.x) < 1.05); }); levers.forEach(t => { t.arm.rotation.x += ((t.dn ? -.6 : .6) - t.arm.rotation.x) * .2; }); };
    R.line = () => {
      const s = R.said, all = open.every(v => v);
      if (!s.a) return ['a', 'The gate room. Three gates, three levers. I had them made so that every lever moves two gates. It seemed thrifty.'];
      if (all && !s.w) return ['w', 'All three up at once. That is not supposed to be possible. Go on, before I work out what you did.'];
      if (R.drops && !s.b) return ['b', 'You stared up at a gate and down it came. They are shy, held up like that. Do not look at what you want kept.'];
      if (R.pulls >= 4 && !all && !s.h) return ['h', 'Two at a time will never make three. You want an odd one. My levers do not do odd ones.'];
      if (R.pulls >= 8 && !all && !s.h2) return ['h2', 'A gate that is stared at comes down. A nuisance. Unless one gate down is exactly what you are short of.'];
      return null;
    };
    return R;
  }

  // Room: the sloping shelf (day). A brass ball on a long shelf, and a cup let into the middle of it. Tip the shelf by leaning the phone left or right
  // (or by pressing an end of the shelf down). The ball only drops into the cup if it arrives slowly.
  function roomShelf() {
    const R = newRoom('shelf'), g = R.group, W = walls(g, -3, 3, -3.6, 3.5); R.noCreep = true;
    shell(g, -3, 3, -3.6, 3.5, Tex.wall6);
    W.w(art('windowMoon'), -1.2, .95); W.w(art('dresser'), 1.6, 0); W.e(art('bookshelf'), -1.4, 0); W.e(art('windowMoon'), 1.4, .95); W.s(art('coatHooks'), 1.4, 1.0); odd(R, W.s(art('picture', 0), -1.3, 1.5), { flip: true }); odd(R, W.n(art('picture', 5), -2.3, 2.0), { flip: true });
    deco(g, art('armchair'), 2.2, 0, 2.6, -.8, true); deco(g, art('plant', 1), -2.65, 0, 3.1, .5); lay(g, art('rug'), 0, .008, .6, 0); pendant(g, 0, .4);
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[2.2, .42, 2.6, -.8], [-2.3, 0, 1.6, .8], [1.8, 0, -1.2, -.6]] });
    secret(R, odd(R, W.w(art('door', 2), 2.9, 0), { off: true }), 'cat', 'shelf');
    lights(g, { spot: [.4, 2.95, 1.8, 0, 0, -1.6, 1.2, 1.1], points: [[0, 2.2, -2.4, 0xf1b765, .9, 7]], amb: .58 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -3.0, z1: 3.1 }]; R.start = { x: 0, z: 1.2, yaw: 0 }; R.fog = [8, 26];
    const SY = 1.25, SZ = -3.42, HALF = 2.0, CUP = 1.0, TRAP = -.45, piv = new T.Group(); piv.position.set(0, SY, SZ); g.add(piv);
    const board = new T.Mesh(new T.BoxGeometry(HALF * 2 + .1, .06, .32), mat(Tex.wood)); board.castShadow = true; piv.add(board);
    [-HALF - .03, HALF + .03].forEach(x => { const e = new T.Mesh(new T.BoxGeometry(.04, .14, .22), mat(Tex.wood)); e.position.set(x, .06, 0); piv.add(e); });
    const cup = new T.Group(); cup.position.set(CUP, 0, .02); piv.add(cup);
    { const body = new T.Mesh(new T.CylinderGeometry(.17, .12, .26, 20, 1, true), new T.MeshBasicMaterial({ color: 0xa2472a, side: T.DoubleSide })); body.position.y = -.1; cup.add(body);
      const rim = new T.Mesh(new T.TorusGeometry(.17, .022, 8, 24), new T.MeshBasicMaterial({ color: 0xe6dcc3 })); rim.rotation.x = H2; rim.position.y = .035; cup.add(rim);
      const inside = new T.Mesh(new T.CircleGeometry(.16, 20), new T.MeshBasicMaterial({ color: 0x1d1712 })); inside.rotation.x = -H2; inside.position.y = .034; cup.add(inside);
      const base = new T.Mesh(new T.CircleGeometry(.12, 16), new T.MeshBasicMaterial({ color: 0x7a3520, side: T.DoubleSide })); base.rotation.x = H2; base.position.y = -.23; cup.add(base);
      const flag = cutMesh(art('sign', 'CUP'), false); flag.scale.set(.55, .8, 1); flag.position.set(0, .5, -.1); cup.add(flag); }
    const crack = new T.Mesh(new T.BoxGeometry(.2, .065, .33), new T.MeshBasicMaterial({ color: 0x0a0806 })); crack.position.set(TRAP, 0, 0); piv.add(crack);
    const ball = new T.Group(); piv.add(ball); { const b0 = new T.Mesh(new T.SphereGeometry(.135, 18, 14), new T.MeshBasicMaterial({ color: 0x1d1712 })); ball.add(b0); const b1 = new T.Mesh(new T.SphereGeometry(.12, 18, 14), new T.MeshBasicMaterial({ color: 0xf2c33d })); b1.position.z = .03; ball.add(b1); const b2 = new T.Mesh(new T.SphereGeometry(.045, 10, 8), new T.MeshBasicMaterial({ color: 0xfff6d8 })); b2.position.set(-.04, .05, .13); ball.add(b2); }
    const peg = new T.Mesh(new T.BoxGeometry(.06, SY, .06), mat(Tex.wood)); peg.position.set(0, SY / 2, SZ - .05); g.add(peg);
    let bx = -1.8, bv = 0, notch = 0, ang = 0, lastT = now();
    const end = sd => { const m = new T.Mesh(new T.BoxGeometry(.9, .7, .5), new T.MeshBasicMaterial({ visible: false })); m.position.set(sd * 1.6, SY, SZ + .1); g.add(m);
      const t = { id: sd < 0 ? 'endL' : 'endR', lookable: false, solid: false, reach: 2.6, moved: 0, x: sd * 1.6, z: SZ, far: 'A long shelf, on a pivot.', use() { if (R.open) { caption('The ball is in the cup. Leave it.'); return; } notch = Math.max(-5, Math.min(5, notch + sd)); R.pushes = (R.pushes || 0) + 1; Snd.tick(); buzz(10); } }; m.userData.thing = t; R.hits.push(m); return t; };
    end(-1); end(1);
    // v9.6: no leaning the phone. With the eye held, a finger slid left or right presses that end down a notch (the same as a tap on the end)
    R.tilt = true; R.pour = true; R.pourTip = TOUCH ? 'Keep holding, and slide your finger left or right: that end of the shelf goes down a notch.' : 'Press the left or right arrow key: that end of the shelf goes down a notch.';
    R.slideDark = dx => { if (!dx || R.open) return; notch = Math.max(-5, Math.min(5, notch + dx)); R.pushes = (R.pushes || 0) + 1; R.slidN = (R.slidN || 0) + 1; Snd.tick(); buzz(10); tip('The ' + (dx > 0 ? 'right' : 'left') + ' end goes down a notch.'); };
    thing(R, { id: 'door', node: standing(art('door', 30), 0), x: 2.2, z: -3.15, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!R.open) { Snd.rattle(); caption('Locked. A thread runs from the lock to the cup in the shelf.', 4000); return; } Snd.creak(); nextRoom(); } });
    R.tick = () => {
      const t = now(), dt = Math.min(.05, t - lastT); lastT = t;
      // v9.7 tilt again: held upright, the phone's left-right lean is its roll in the plane of the screen (gamma swings wildly there); lying flat, gamma is the lean
      let sens = 0; if (tiltLive() && B.phase === 'open') { if (G.beta > 35 && G.beta < 145) { const r = leanNow().roll / RAD; sens = (Math.abs(r) < 2 ? 0 : r - Math.sign(r) * 2) / 12; } else sens = (Math.abs(G.gamma) < 3 ? 0 : G.gamma - Math.sign(G.gamma) * 3) / 15; sens = Math.max(-1, Math.min(1, sens)); } if (sens) R.leaned = true;
      const want = Math.max(-.2, Math.min(.2, notch * .04 + sens * .2)); ang += (want - ang) * .06; piv.rotation.z = -ang;   // gentle: a big lean gives a small slope, and the shelf follows slowly
      if (!R.open && G.mode === 'play') {
        bv += 2.4 * Math.sin(ang) * dt; bv *= Math.pow(.42, dt); bx += bv * dt;
        if (bx > HALF - .08) { if (bv > .3) { bx = -1.8; bv = 0; notch = 0; R.off = (R.off || 0) + 1; R.over = (R.over || 0) + 1; Snd.tick(); buzz(30); caption('Over the cup and off the end of the shelf. Too fast. It is back at the start.', 4200); } else { bx = HALF - .08; bv = -bv * .3; } } if (bx < -HALF + .08) { bx = -HALF + .08; if (Math.abs(bv) > .25) Snd.tick(); bv = -bv * .3; }
        if (Math.abs(bx - TRAP) < .08 && Math.abs(bv) < .38) { bx = -1.8; bv = 0; R.fell = (R.fell || 0) + 1; Snd.tick(); buzz(30); caption('The ball dropped through the crack. Too slow there. It is back at the start.', 4200); }
        if (Math.abs(bx - CUP) < .1) { if (Math.abs(bv) < .42) { R.open = true; bx = CUP; bv = 0; Snd.latch(true); Snd.ping(); buzz([20, 40, 60]); caption('The ball drops into the cup. The lock lets go.', 4200); } else if (!R.overT || t - R.overT > 1) { R.overT = t; R.over = (R.over || 0) + 1; } }
      }
      ball.position.set(bx, R.open ? .06 : .165, .02);
    };
    R.debug = () => ({ bx, bv, ang, notch });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'A ball, a shelf, and a cup. Press an end down and the shelf leans that way. The cup does not catch what comes in a hurry. The crack catches what dawdles.'];
      if (R.open && !s.w) return ['w', 'In. A steady hand. I have none of my own, so I notice.'];
      if (R.fell && !s.f) return ['f', 'Through the crack. Go over that part briskly. Then slow down for the cup.'];
      if (R.over >= 2 && !s.o) return ['o', 'Straight over the top and off the end. Brisk over the crack, then ease off. Not level. Only gentler.'];
      if (R.n >= 3 && !R.open && !s.b) return ['b', 'This one is not about your eyes. I do nothing in here while they are shut. I only watch.'];
      return null;
    };
    return R;
  }

  // ------------------------------------------------------------------ v3.0: three more rooms
  // Room: the clock shop (day). Three clocks that run only while your eyes are shut: one gains an hour a beat, one two, one three.
  // Touch a clock to stop or start it. The door opens when all three say twelve as your eyes come open.
  function roomClocks() {
    const R = newRoom('clocks'), g = R.group, W = walls(g, -3, 3, -3.6, 3.5); R.beat = 1.3; R.noCreep = true;
    shell(g, -3, 3, -3.6, 3.5, Tex.wall4);
    W.w(art('longClock', 2), -1.6, 0); W.w(art('longClock', 7), .2, 0); W.w(art('windowMoon'), 2.0, .95); W.e(art('longClock', 4), -1.0, 0); W.e(art('bookshelf'), 1.4, 0); W.s(art('longClock', 9), -1.6, 0); odd(R, W.s(art('picture', 1), 1.2, 1.5), { flip: true });
    deco(g, art('stool'), 2.4, 0, 2.6, -.4, true); deco(g, art('plant'), -2.65, 0, 3.1, .5); lay(g, art('rug'), 0, .008, .6, 0); pendant(g, 0, .4);
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[2.4, .42, 2.6, -.6], [-2.3, 0, 1.8, .8], [1.6, 0, -1.4, -.5]] });
    secret(R, odd(R, W.e(art('door', 3), 2.9, 0), { off: true }), 'coats', 'clocks');
    lights(g, { spot: [.4, 2.95, 1.8, 0, 0, -1.6, 1.2, 1.1], points: [[0, 2.2, -2.4, 0xf1b765, .9, 7]], amb: .58 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -3.0, z1: 3.1 }]; R.start = { x: 0, z: 1.4, yaw: 0 }; R.fog = [8, 26];
    const RATE = [1, 2, 3], WORD = ['one hour', 'two hours', 'three hours'], NAME = ['left', 'middle', 'right'];
    const clocks = [-1.5, 0, 1.5].map((x, i) => {
      const n = new T.Group(), faces = []; for (let h = 1; h <= 12; h++) { const m = cutMesh(art('clock', h), false); m.visible = false; n.add(m); faces.push(m); }
      const pend = new T.Group(), rod = new T.Mesh(new T.BoxGeometry(.012, .34, .012), new T.MeshBasicMaterial({ color: 0x1d1712 })); rod.position.y = -.17; pend.add(rod); const bob = new T.Mesh(new T.SphereGeometry(.045, 10, 8), new T.MeshBasicMaterial({ color: 0xc39a45 })); bob.position.y = -.34; pend.add(bob); pend.position.set(0, .02, .02); n.add(pend);
      const grab = new T.Mesh(new T.BoxGeometry(.6, .9, .3), new T.MeshBasicMaterial({ visible: false })); grab.position.y = .1; n.add(grab); n.position.y = 1.45;
      const t = thing(R, { id: 'clock' + i, node: n, x, z: -3.55, fixed: true, solid: false, hang: true, lookable: false, reach: 2.3, h: [10, 4, 6][i], run: true, faces, pend, far: 'Three clocks on the wall.',
        use() { if (R.open) { caption('Twelve. Leave it be.'); return; } t.run = !t.run; let other = null; if (!t.run) clocks.forEach(o => { if (o !== t && !o.run) { o.run = true; other = o; } }); Snd.tick(); buzz(10); caption(t.run ? 'The ' + NAME[i] + ' clock is running again. It gains ' + WORD[i] + ' a beat.' : 'You stop the ' + NAME[i] + ' clock at ' + t.h + '.' + (other ? ' The ' + NAME[clocks.indexOf(other)] + ' one starts up again. Only one will hold still at a time.' : ''), 4400); } }); return t;
    });
    thing(R, { id: 'door', node: standing(art('door', 31), 0), x: 2.3, z: -3.15, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!R.open) { Snd.rattle(); caption('Locked. It opens when all three clocks say twelve.', 4000); return; } Snd.creak(); nextRoom(); } });
    R.onBeat = () => { if (R.open) return; clocks.forEach((t, i) => { if (t.run) t.h = (t.h - 1 + RATE[i]) % 12 + 1; }); R.beats = (R.beats || 0) + 1; };
    R.onOpen = () => { if (!R.open && clocks.every(t => t.h === 12)) { R.open = true; Snd.latch(true); Snd.ping(); caption('Three clocks, all at twelve. The lock lets go.', 4200); } };
    R.tick = () => clocks.forEach((t, i) => { t.faces.forEach((m, k) => { m.visible = k === t.h - 1; }); t.pend.rotation.z = t.run && !R.open ? Math.sin(now() * (2.4 + i)) * .35 : 0; });
    R.debug = () => clocks.map(t => t.h);
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The clock shop. They only run while nobody is looking. The left one gains an hour a beat. The middle one, two. The right one, three. Touch one to stop it. Only one of them will hold still at a time. I want all three at twelve.'];
      if (R.open && !s.w) return ['w', 'Twelve, twelve and twelve. For once I know what time it is.'];
      if (R.beats >= 3 && !s.b) return ['b', 'You need not run them all at once. A stopped clock is right twice a day. But stop a second, and the first sets off again.'];
      if (R.beats >= 14 && !R.open && !s.h) return ['h', 'Only one of them holds still at a time. Let the others do the running.'];
      return null;
    };
    return R;
  }

  // Room: the portrait room (night). Five portraits. On every blink one of them changes. Touch the one that changed before you blink again.
  // Three right opens the door. Miss one, or touch the wrong one, and the Tenant comes a step nearer.
  function roomPortraits() {
    const R = newRoom('portraits'), g = R.group, W = walls(g, -3.5, 3.5, -4, 4);
    shell(g, -3.5, 3.5, -4, 4, Tex.wall3);
    W.w(art('sideboard'), 2.2, 0); W.e(art('dresser'), 2.2, 0); W.s(art('coatHooks'), -1.8, 1.0); W.s(art('windowMoon'), 1.6, .95); deco(g, art('armchair'), -2.6, 0, 3.0, .8, true); lay(g, art('rug'), 0, .008, .6, 0); pendant(g, 0, .4); deco(g, art('cobweb'), -3.1, 2.2, -3.97);
    lights(g, { spot: [0, 2.95, 2.4, 0, 0, -1.6, 1.1, 1.2], points: [[0, 2.2, 0, 0xf1b765, .9, 8], [-2.6, 1.4, -3.2, 0x9bb34a, .6, 5]], amb: .5 });
    R.walk = [{ x0: -3.1, x1: 3.1, z0: -3.5, z1: 3.6 }]; R.start = { x: 0, z: -.4, yaw: 0 }; R.fog = [8, 26];
    const PUT = [(a) => W.n(a, -2.0, 1.55), (a) => W.n(a, 2.0, 1.55), (a) => W.w(a, -1.6, 1.55), (a) => W.e(a, -1.6, 1.55), (a) => W.w(a, .4, 1.55), (a) => W.e(a, .4, 1.55)], WHERE = ['far wall, left', 'far wall, right', 'left wall, far end', 'right wall, far end', 'left wall, near end', 'right wall, near end'];
    let cur = -1, last = -1, right = 0;
    const ps = PUT.map((f, i) => { const ok = f(art('portrait', 0)), bad = f(art('portrait', 1)); bad.visible = false; const t = { id: 'port' + i, lookable: false, solid: false, reach: 9, moved: 0, x: ok.position.x, z: ok.position.z, use() { pick(i); } }; [ok, bad].forEach(m => { m.userData.thing = t; R.hits.push(m); }); return { ok, bad }; });
    const show = () => ps.forEach((p, i) => { p.bad.visible = i === cur; p.ok.visible = i !== cur; });
    const ten = thing(R, makeTenant(R, 0, 3.5)); R.tenant = ten; ten.node.rotation.y = Math.PI; ten.step = .9;
    const come = () => { if (!fright()) return; const mv = approach(ten); if (mv) { Snd.drag(panOf(ten), distTo(ten)); faceMe(ten); R.came = true; } };
    function pick(i) {
      if (R.open) { caption('A portrait. It is behaving.'); return; }
      if (cur < 0) { caption('Nothing has changed yet. Close your eyes.', 3200); return; }
      if (i === cur) { right++; cur = -1; show(); Snd.ping(); buzz(20); if (right >= 3) { R.open = true; Snd.latch(true); caption('Three. They are all themselves again, and the lock lets go.', 4500); } else caption('That was the one. ' + right + ' of three. The next will be less obvious. Close your eyes.', 4000); }
      else { R.wrongs = (R.wrongs || 0) + 1; Snd.rattle(); caption('That one has not changed. Behind you, a step.', 4000); come(); if (fright() && distTo(ten) < 1.0) caughtNow(ten); }
    }
    thing(R, { id: 'door', node: standing(art('door', 32), 0), x: 0, z: -3.55, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!R.open) { Snd.rattle(); caption('Locked. It opens when you have caught three of them changing.', 4200); return; } Snd.creak(); nextRoom(); } });
    R.onStep = () => { if (R.open) return; if (cur >= 0) { R.missed = (R.missed || 0) + 1; come(); if (fright() && distTo(ten) < 1.0) B.caught = true; } let n; do { n = Math.random() * ps.length | 0; } while (n === last); cur = last = n;
      { const sub = right === 1 ? [2, 4, 3] : right >= 2 ? [0, 1] : null, tex = sub ? art('sitter', sub[Math.random() * sub.length | 0]).tex : art('portrait', 1).tex, m = ps[cur].bad; m.material.map = tex; if (m.customDepthMaterial) m.customDepthMaterial.map = tex; }   // v5.3: each one caught makes the next change smaller
      show(); };
    R.debug = () => cur;
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The portrait room. Six of the family. Every time you close your eyes, one of them stops being itself. Touch the one that changed. Three, and I let you through.'];
      if (R.open && !s.w) return ['w', 'You know their faces better than I do. I only hang them.'];
      if (R.missed && !s.m) return ['m', fright() ? 'You closed your eyes again before you found it. It noticed. It always comes when you are not sure.' : 'You closed your eyes again before you found it. Look at all six first.'];
      if (R.wrongs && !s.x) return ['x', 'Not that one. That one always looks like that.'];
      if (R.n >= 6 && right < 2 && !s.h) return ['h', cur >= 0 ? 'This time it is the one on the ' + WHERE[cur] + '. Would I lie about family?' : 'Close your eyes, and then look at every wall but the one behind you.'];
      return null;
    };
    return R;
  }

  // Room: the looking-glass room (dawn). The far wall is glass, and beyond it the same room the other way round. The key is only on that side.
  // Whatever you looked at last in the glass is fetched through when your eyes shut.
  function roomMirror() {
    const R = newRoom('mirror'), g = R.group, tex = Tex.wall7, MZ = -3; R.noCreep = true;
    flat(g, 6, 13, 0, 0, -3, rep(Tex.floor, 3, 6.5)); flat(g, 6, 13, 0, 3, -3, rep(Tex.ceil, 6, 13), true);
    addWall(g, -3, 3.5, -3, -9.5, tex); addWall(g, 3, -9.5, 3, 3.5, tex); addWall(g, 3, 3.5, -3, 3.5, tex); addWall(g, -3, -9.5, 3, -9.5, tex);
    const brass = new T.MeshBasicMaterial({ color: 0xc39a45 }); [[-2.95, 1.5, .1, 3], [2.95, 1.5, .1, 3]].forEach(q => { const b = new T.Mesh(new T.BoxGeometry(q[2], q[3], .1), brass); b.position.set(q[0], q[1], MZ); g.add(b); }); [[2.95, 6], [.05, 6]].forEach(q => { const b = new T.Mesh(new T.BoxGeometry(q[1], .1, .1), brass); b.position.set(0, q[0], MZ); g.add(b); });
    const glass = new T.Mesh(new T.PlaneGeometry(6, 3), new T.MeshBasicMaterial({ color: 0xbfe0f0, transparent: true, opacity: .08, depthWrite: false })); glass.position.set(0, 1.5, MZ); g.add(glass);
    const dress = mir => {
      const z = v => mir ? 2 * MZ - v : v, back = mir ? -9.47 : 3.47, br = mir ? 0 : Math.PI;
      deco(g, art('sofa'), .6, 0, mir ? -9.42 : 3.42, br, true); deco(g, art('picture', 3), -1.6, 1.5, back, br); deco(g, art('plant'), -2.6, 0, z(2.8), .5); deco(g, art('stool'), 2.3, 0, z(.6), -.3, true); deco(g, art('vase'), 2.3, .52, z(.6), -.3);
      lay(g, art('rug'), 0, .008, z(.6), 0); pendant(g, 0, z(.4)); deco(g, art('picture', 0), -2.97, 1.6, z(1.2), H2); deco(g, art('longClock', 5), 2.97, 0, z(1.6), -H2); deco(g, art('windowMoon'), 2.97, .95, z(-1.0), -H2); deco(g, art('door', 33), -2.97, 0, z(-1.6), H2);
    };
    dress(false); dress(true);
    // v8.4: the key has no twin, so it will not come when looked at. But the two tables are a pair and move together: fetch your own table up to the
    // glass and the table in the glass comes up to it too, carrying the key. Only what stands at the glass can be handed through.
    const tn = new T.Group(), tn2 = new T.Group(); table(tn, 0, 0, .7, .6, .95); table(tn2, 0, 0, .7, .6, .95); g.add(tn2); { const hb = new T.Mesh(new T.BoxGeometry(.7, .95, .6), new T.MeshBasicMaterial({ visible: false })); hb.position.y = .5; tn.add(hb); }
    const tb = thing(R, { id: 'table', name: 'the table', node: tn, x: -.9, z: 1.9, r: .45, step: 1.3, min: .95, far: 'A small table, with nothing on it. Its twin in the glass has a key on it.' });
    deco(g, art('cat'), 1.2, 0, -5.2, .6, true);                                  // only in the glass
    lights(g, { spot: [.3, 2.95, 2.6, 0, 0, -1.0, 1.2, 1.15], points: [[0, 2.2, .4, 0xf1b765, .7, 7], [0, 2.2, -6.4, 0xf1b765, 1.0, 9]], amb: .6 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -2.6, z1: 3.1 }]; R.start = { x: .4, z: 2.2, yaw: 0 }; R.fog = [12, 32];
    const kn = new T.Group(), kk = cutMesh(art('key')); kk.position.y = .985; kk.scale.set(.6, .6, 1); kn.add(kk); const kg = new T.Mesh(new T.BoxGeometry(.7, .7, .7), new T.MeshBasicMaterial({ visible: false })); kg.position.y = 1.1; kn.add(kg);
    const key = thing(R, { id: 'key', name: 'the key', node: kn, x: -.9, z: 2 * MZ - 1.9, fixed: true, solid: false, hang: true, reach: 1.9, far: 'A key on a table. On the other side of the glass.',
      use() { if (key.z < MZ) { Snd.tick(); caption('Your hand meets glass. The key is on the other side.', 3800); return; } takeKey(key, 'The key. It is the wrong way round, but it will do.'); } });
    thing(R, { id: 'door', node: new T.Group(), x: -2.9, z: -1.6, r: .4, reach: 1.9, solid: false, lookable: false, hitNodes: [(() => { const m = new T.Mesh(new T.BoxGeometry(.3, 2.2, 1.1), new T.MeshBasicMaterial({ visible: false })); m.position.set(-2.9, 1.1, -1.6); g.add(m); return m; })()],
      use() { if (!G.hasKey) { Snd.rattle(); caption('Locked. There is no key on this side of the glass.', 4000); return; } Snd.creak(); nextRoom(); } });
    const ride = () => { if (G.hasKey) return; key.x = tb.x; key.z = R.came ? tb.z : 2 * MZ - tb.z; key.node.position.x = key.x; key.node.position.z = key.z; };
    R.onStep = t => {
      R.msg = ''; if (t === tb && tb.moved) R.tbMoved = true; ride();
      if (t !== key || R.came) return;
      if (key.z > MZ - 1.5) { R.came = true; ride(); Snd.slide(panOf(key), distTo(key)); buzz([20, 30, 20]); R.msg = 'The key is on your table now. It came through the glass.'; }
      else { R.tries = (R.tries || 0) + 1; Snd.strain(panOf(key)); R.msg = 'The key did not stir. Nothing on your side stirred either.'; }
    };
    R.onOpen = () => { if (R.msg) caption(R.msg, 4400); };
    R.tick = () => { tn2.position.set(tb.x, 0, 2 * MZ - tb.z); };
    R.debug = () => ({ tb: [+tb.x.toFixed(2), +tb.z.toFixed(2)], key: [+key.x.toFixed(2), +key.z.toFixed(2)], came: !!R.came, tries: R.tries || 0 });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'I ran out of rooms, so I hung a glass and used this one twice. It is the same on both sides. Very nearly. You will notice that you are not in it.'];
      if (G.hasKey && !s.k) return ['k', 'You took it out of the glass. I did not know that could be done. I shall have to count the spoons.'];
      if (R.came && !s.c) return ['c', 'It came through. Only what stands at the glass can be handed across. I did not think you would bring it so far.'];
      if (R.tbMoved && !R.came && !s.m) return ['m', 'Your table came. So did the other one. I do everything twice in here, once on each side.'];
      if (R.tries && !R.came && !s.n) return ['n', 'It will not come. I do everything twice in here, or not at all. And you have no key of your own for me to fetch.'];
      if (R.tries >= 3 && !R.tbMoved && !s.h) return ['h', 'There is a key on the table in the glass, and none on yours. The tables, at least, are a pair.'];
      if (R.tbMoved && !R.came && R.n >= 10 && !s.h2) return ['h2', 'Glass is thin. A thing stood right up against it is nearly through already.'];
      if (R.n >= 2 && !s.b) return ['b', 'The cat prefers that side. I have never seen it on this one. Have you?'];
      return null;
    };
    return R;
  }

  // ------------------------------------------------------------------ v3.1
  // Room: the safe room (day). The door's bolt is in a safe. The House tells you the combination in the dark, one number a blink.
  // Turn the dial by touching its left or right side; press the middle to set a number.
  function roomSafe() {
    const R = newRoom('safe'), g = R.group, W = walls(g, -3, 3, -3.6, 3.5); R.noCreep = true;
    shell(g, -3, 3, -3.6, 3.5, Tex.wall5); flap(R, 2.98, 1.5, .2, -H2);   // v7.2: a square of wall that folds down
    W.w(art('bookshelf', 1), -1.4, 0); W.w(art('windowMoon'), 1.4, .95); W.e(art('pigeonholes'), -1.2, 1.2); W.e(art('windowMoon'), 1.6, .95); W.s(art('coatHooks'), 1.4, 1.0); odd(R, W.s(art('picture', 2), -1.3, 1.5), { flip: true }); odd(R, W.n(art('picture', 4), -2.2, 1.7), { flip: true });
    deco(g, art('armchair'), -2.2, 0, 2.6, .8, true); deco(g, art('plant'), 2.65, 0, 3.1, -.5); lay(g, art('rug'), 0, .008, .6, 0); pendant(g, 0, .4); table(g, 2.1, 1.2, .8, .6, .78); blocker(R, 2.1, 1.2, .5); deco(g, art('letters'), 2.1, .8, 1.2, 0); deco(g, art('deskLamp'), 2.35, .8, 1.1, -.4);
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[-2.2, .42, 2.6, .8], [2.3, 0, 2.4, -.8], [-1.8, 0, -1.2, .6]] });
    lights(g, { spot: [.4, 2.95, 1.8, 0, 0, -1.6, 1.2, 1.1], points: [[0, 2.2, -2.4, 0xf1b765, .9, 7]], amb: .58 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -3.0, z1: 3.1 }]; R.start = { x: 0, z: 1.4, yaw: 0 }; R.fog = [8, 26];
    const SX = -.4, SY = 1.25, SZ = -3.45, box = new T.Mesh(new T.BoxGeometry(1.1, 1.1, .3), new T.MeshBasicMaterial({ color: 0x2b221b })); box.position.set(SX, SY, SZ); g.add(box); const leg = new T.Mesh(new T.BoxGeometry(1.0, SY - .55, .28), mat(Tex.wood)); leg.position.set(SX, (SY - .55) / 2, SZ); g.add(leg); blocker(R, SX, SZ, .55);
    const da = art('dial'), dm = cutMesh(da, false); dm.geometry.translate(0, -(da.H / 2 - da.pad), 0); dm.position.set(SX, SY, SZ + .16); g.add(dm);
    const ptr = new T.Mesh(new T.ConeGeometry(.05, .1, 3), new T.MeshBasicMaterial({ color: 0xa2472a })); ptr.rotation.z = Math.PI; ptr.position.set(SX, SY + .36, SZ + .17); g.add(ptr);
    const code = []; while (code.length < 3) { const n = 1 + (Math.random() * 9 | 0); if (code.indexOf(n) < 0) code.push(n); }
    let val = 0, at = 0; const WORDS = ['nought', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen'], ORD = ['first', 'second', 'third'];
    // v5.2: only the first number is said outright. The second is given from the first, the third from the first two.
    const d2 = code[1] - code[0], d3 = code[2] - code[0] - code[1];
    const TELL = ['The first number is ' + WORDS[code[0]] + '.', 'The second number is the first, ' + (d2 > 0 ? 'and ' + WORDS[d2] + ' more.' : 'less ' + WORDS[-d2] + '.'), 'The third number is the first two added together' + (d3 > 0 ? ', and ' + WORDS[d3] + ' more.' : d3 < 0 ? ', less ' + WORDS[-d3] + '.' : '. Nothing more.')];
    const zone = (id, dx, w, use) => { const m = new T.Mesh(new T.BoxGeometry(w, .9, .3), new T.MeshBasicMaterial({ visible: false })); m.position.set(SX + dx, SY, SZ + .2); g.add(m); m.userData.thing = { id, lookable: false, solid: false, reach: 2.2, moved: 0, x: SX + dx, z: SZ, far: 'A safe, with a dial.', use }; R.hits.push(m); };
    const turn = d => { if (R.open) return; val = (val + d + 10) % 10; R.turns = (R.turns || 0) + 1; Snd.tick(); buzz(8); caption('The dial points to ' + val + '.', 1800); };
    zone('dialL', -.4, .42, () => turn(-1)); zone('dialR', .4, .42, () => turn(1));
    zone('dialSet', 0, .34, () => { if (R.open) return; if (val === code[at]) { at++; Snd.latch(false); buzz(20); if (at >= 3) { R.open = true; setTimeout(() => { Snd.latch(true); Snd.ping(); caption('The bolt draws back. The door is open.', 4200); }, 400); } else caption('Click. ' + at + ' of three.', 3000); } else { at = 0; R.wrongs = (R.wrongs || 0) + 1; Snd.rattle(); caption('The bolt slips back. Start again from the first number.', 4000); } });
    thing(R, { id: 'door', node: standing(art('door', 34), 0), x: 2.0, z: -3.15, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!R.open) { Snd.rattle(); caption('Locked. The bolt runs into the safe beside it.', 4000); return; } Snd.creak(); nextRoom(); } });
    R.tick = () => { const a = val * .62832; let d = a - dm.rotation.z; d = Math.atan2(Math.sin(d), Math.cos(d)); dm.rotation.z += d * .2; };
    R.debug = () => ({ code, val, at });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The safe. I keep the bolt of that door in it. Three numbers. I shall tell you about one each time you close your eyes. I never said I would make it easy. Touch the dial on its left or right to turn it. Press the middle to set a number.'];
      if (R.open && !s.w) return ['w', 'Open. And I told you how. I must be going soft in the plaster.'];
      const k = (R.n - 2 + 300) % 3; return ['d' + R.n, TELL[k]];
    };
    return R;
  }

  // Room: the long gallery (night). Three figures between you and the door, and the door is on a time lock: it opens after five rests.
  // A figure that is in view when your eyes shut stays where it is. One that is not comes a step nearer.
  function roomWatchers() {
    const R = newRoom('watchers'), g = R.group, W = walls(g, -3.5, 3.5, -6, 7); R.noCreep = true;
    shell(g, -3.5, 3.5, -6, 7, Tex.wall3);
    W.w(art('windowMoon'), -3.4, .95); W.w(art('windowMoon'), 1.2, .95); W.e(art('windowMoon'), -1.4, .95); W.e(art('longClock', 8), 3.0, 0); W.s(art('sofa'), 0, 0); W.s(art('picture', 3), -2.2, 1.5); W.s(art('picture', 5), 2.2, 1.5); W.w(art('sideboard'), 4.6, 0);
    lay(g, art('runner'), 0, .01, -2.6, 0); lay(g, art('runner'), 0, .011, 2.6, 0); pendant(g, 0, -3.4); pendant(g, 0, 1.2); pendant(g, 0, 5.2); deco(g, art('cobweb'), -3.1, 2.2, -5.97);
    lights(g, { spot: [0, 2.95, 4.4, 0, 0, -1.6, 1.1, 1.2], points: [[0, 2.2, -2.6, 0xf1b765, .9, 8], [0, 2.2, 4.2, 0xf1b765, .7, 7], [-2.6, 1.4, -5.2, 0x9bb34a, .6, 5]], amb: .5 });
    R.walk = [{ x0: -3.1, x1: 3.1, z0: -5.5, z1: 6.3 }]; R.start = { x: 0, z: 3.4, yaw: 0 }; R.fog = [10, 30];
    const figs = [[-2.6, -1.8], [2.6, -2.4], [0, -4.4], [-2.4, 6.0]].map((q, i) => { const t = thing(R, makeTenant(R, q[0], q[1])); t.id = 'fig' + i; t.isTenant = false; t.active = false; t.lookable = false; t.step = 1.3; t.eyeY = 1.2; t.r = .45; return t; });
    let left = 5; const plates = [0, 1, 2, 3, 4, 5].map(n => { const m = W.n(art('sign', n ? 'OPENS IN ' + n : 'OPEN'), 0, 2.35); m.visible = false; return m; });
    thing(R, { id: 'door', node: standing(art('door', 35), 0), x: 0, z: -5.55, r: .4, reach: 1.8, solid: false, lookable: false, far: 'The door, at the far end, behind the three of them.',
      use() { if (left > 0) { Snd.rattle(); caption('Locked. A time lock. The plate says it opens after you close your eyes ' + left + (left === 1 ? ' more time.' : ' more times.'), 4200); return; } Snd.creak(); nextRoom(); } });
    let keep = [true, true, true, true];
    R.onShut = () => { keep = figs.map(t => inView(t)); };
    R.onStep = () => {
      if (left > 0) { left--; if (!left) { R.open = true; setTimeout(() => { Snd.latch(true); Snd.ping(); }, 600); } }
      if (!fright()) return; let came = 0;
      figs.forEach((t, i) => { if (keep[i]) return; if (approach(t)) { came++; faceMe(t); } if (distTo(t) < 1.0 && !B.caught) { B.caught = true; R.tenant = t; t.active = true; } });
      if (came) { Snd.drag(0, 3); buzz([40, 40, 90]); R.came = (R.came || 0) + came; } else R.held = (R.held || 0) + 1;
    };
    R.tick = () => plates.forEach((m, n) => { m.visible = n === left; });
    R.debug = () => ({ left, d: figs.map(t => +distTo(t).toFixed(1)), keep });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The long gallery. The door is on a clock: close your eyes five times, and it opens. You have company while you wait. They keep still for anyone who is looking at them when the eyes go. Three in front of you. One behind.'];
      if (R.open && !s.w) return ['w', 'Open. Walk between them. They will not mind. They only mind not being looked at.'];
      if (R.came && !s.c) return ['c', 'One of them was not in front of you when you shut your eyes. It took that personally.'];
      if (R.came >= 3 && !s.h) return ['h', 'You cannot keep all four in front of you. So choose who walks, and give them a long way to come. A corner is a fine place to be stared at from.'];
      if (R.held >= 2 && !s.g) return ['g', 'Stock still. You have the knack. I never did. I can only look at one thing at a time, and it is usually you.'];
      return null;
    };
    return R;
  }

  // Room: the flooded cellar (dawn). The tide goes out one step for every beat your eyes are shut, and comes back in, in real time, while they are open.
  // Three stepping stones, the nearest the lowest. The one thing in the house that moves while you watch.
  function roomTide() {
    const R = newRoom('tide'), g = R.group, W = walls(g, -3, 3, -6, 4); R.beat = 1.2; R.noCreep = true;
    shell(g, -3, 3, -6, 4, Tex.wall5);
    W.s(art('coatHooks'), 1.4, 1.0); odd(R, W.s(art('picture', 0), -1.2, 1.5), { flip: true }); W.w(art('windowMoon'), 2.8, .95); W.e(art('crate'), 2.8, 0); W.w(art('windowMoon'), -2.0, 1.2); W.e(art('windowMoon'), -2.0, 1.2); W.n(art('sconce'), 2.2, 1.8); odd(R, W.n(art('picture', 2), -1.8, 1.7), { flip: true });
    deco(g, art('boots'), -2.3, 0, 3.2, .5, true); deco(g, art('umbrellas'), 2.5, 0, 3.3, -.5, true); deco(g, art('sack'), -2.5, 0, -5.3, .4, true); pendant(g, 0, 2.6); pendant(g, 0, -4.9);
    secret(R, odd(R, W.s(art('door', 5), -2.4, 0), { off: true }), 'cat', 'tide');
    lights(g, { spot: [.3, 2.95, 3.0, 0, 0, -1.6, 1.2, 1.15], points: [[0, 2.2, -4.6, 0xf1b765, .8, 7]], amb: .58 });
    R.start = { x: 0, z: 2.8, yaw: 0 }; R.fog = [10, 30];
    const bed = new T.Mesh(new T.PlaneGeometry(6, 5.5), new T.MeshBasicMaterial({ color: 0x2b221b })); bed.rotation.x = -H2; bed.position.set(0, .011, -1.25); g.add(bed);
    const water = new T.Mesh(new T.PlaneGeometry(6, 5.5), new T.MeshBasicMaterial({ color: 0x7d9cb0, transparent: true, opacity: .82, depthWrite: false })); water.rotation.x = -H2; water.position.set(0, .4, -1.25); g.add(water);
    const DEF = [[-.3, 1.5], [-2.1, -.3], [-4.0, -2.1]], stones = DEF.map((d, k) => { const l = d[1] - d[0], h = .06 + k * .12, m = new T.Mesh(new T.BoxGeometry(1.3, h, l - .08), mat(Tex.bone, { color: 0xcdb892 })); m.position.set(0, h / 2, (d[0] + d[1]) / 2); m.receiveShadow = true; g.add(m); return { x0: -.55, x1: .55, z0: d[0], z1: d[1], off: true }; });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: 1.5, z1: 3.6 }, { x0: -2.7, x1: 2.7, z0: -5.5, z1: -4.0 }].concat(stones);
    let level = 3, tRise = now();
    const on = k => G.z < stones[k].z1 && G.z >= stones[k].z0 && Math.abs(G.x) < .7 && G.z < 1.5 && G.z > -4;
    thing(R, { id: 'door', node: standing(art('door', 36), 0), x: 0, z: -5.55, r: .4, reach: 1.8, solid: false, lookable: false, far: 'The door is on the far side of the water.', use() { Snd.creak(); nextRoom(); } });
    R.onBeat = () => { if (level > 0) { level--; R.ebbs = (R.ebbs || 0) + 1; Snd.slide(0, 3); } };
    R.onOpen = () => { tRise = now(); };
    R.tick = () => {
      if (B.phase === 'open' && G.mode === 'play' && level < 3 && now() - tRise > 2.4) { level++; tRise = now(); Snd.flick(0); R.rose = true; }
      water.position.y += (.02 + level * .12 - water.position.y) * .08;
      stones.forEach((s, k) => { const wet = level > k; if (wet && on(k) && G.mode === 'play') { G.x = R.start.x; G.z = R.start.z; G.walk = null; R.wet = (R.wet || 0) + 1; buzz([60, 40, 60]); caption('The water closes over the stone. You wade back to the steps.', 4200); } s.off = wet; });
    };
    R.debug = () => level;
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The cellar floods at dawn. The tide goes out while your eyes are shut, one step for every beat. It comes back in while you look. The tide is not mine. It does not keep my rule.'];
      if (G.z < -4 && !s.w) return ['w', 'Dry feet. Or nearly. I shall not tell the tide you got across.'];
      if (R.wet && !s.t) return ['t', 'Too slow. Keep your eyes shut until all three stones are bare. Then go at once, and do not stop to admire the view.'];
      if (R.ebbs && R.rose && !s.b) return ['b', 'Three beats bares all three stones. The nearest stone is the lowest. It is the first to go under again.'];
      return null;
    };
    return R;
  }

  // Room: the waxed floor (day). Pour, turned on the guest: nothing in the room is loose except you. Lean with your eyes shut and you
  // slide until a crate or a wall stops you. Five slides from the way in to the mat (away, right, away, right, away); no dead ends.
  function roomWax() {
    const R = newRoom('wax'), g = R.group, W = walls(g, -3.3, 3.3, -3.3, 3.3); R.pour = true; R.tilt = true; R.noCreep = true; R.pourBox = { x0: -2.75, x1: 2.75, z0: -2.75, z1: 2.75 };
    shell(g, -3.3, 3.3, -3.3, 3.3, Tex.wall7);
    W.w(art('windowMoon'), -1.4, .95); W.w(art('coatHooks'), 1.6, 1.0); W.e(art('windowMoon'), 1.2, .95); odd(R, W.e(art('picture', 3), -1.2, 1.6), { flip: true }); W.s(art('sideboard'), 1.2, 0); odd(R, W.s(art('picture', 1), -1.6, 1.5), { flip: true }); odd(R, W.n(art('picture', 5), -1.6, 1.7), { flip: true }); W.n(art('sconce'), 2.4, 1.8);
    pendant(g, 0, 0); deco(g, art('mop'), -3.0, 0, 3.0, .5, true); deco(g, art('plant'), 3.0, 0, 3.0, -.5);
    secret(R, odd(R, W.w(art('door', 5), 0, 0), { off: true }), 'cat', 'wax');
    lights(g, { spot: [.4, 2.95, 1.6, 0, 0, -1.0, 1.2, 1.15], points: [[0, 2.2, -2.0, 0xf1b765, .8, 7]], amb: .6 });
    R.fog = [9, 28];
    const C = 1.1, px = c => (c - 2) * C, pz = r => (2 - r) * C, BL = [[2, 0], [2, 4], [3, 2], [0, 3], [4, 3], [4, 2]], GOAL = [3, 4];
    const shine = new T.Mesh(new T.PlaneGeometry(5.6, 5.6), new T.MeshBasicMaterial({ color: 0xe6dcc3, transparent: true, opacity: .22, depthWrite: false })); shine.rotation.x = -H2; shine.position.y = .012; g.add(shine);
    const mt = new T.Mesh(new T.PlaneGeometry(.9, .9), new T.MeshBasicMaterial({ color: 0xa2472a })); mt.rotation.x = -H2; mt.position.set(px(GOAL[0]), .016, pz(GOAL[1])); g.add(mt);
    BL.forEach((b, k) => deco(g, art(k % 3 === 1 ? 'trunk' : 'crate'), px(b[0]), 0, pz(b[1]), (k % 2 ? .3 : -.2), true));
    let cx = 0, cy = 0;
    const here = () => { G.x = px(cx); G.z = pz(cy); G.walk = null; R.walk = [{ x0: G.x - .2, x1: G.x + .2, z0: G.z - .2, z1: G.z + .2 }]; };
    R.start = { x: px(0), z: pz(0), yaw: -.6 }; R.walk = [{ x0: px(0) - .2, x1: px(0) + .2, z0: pz(0) - .2, z1: pz(0) + .2 }];
    const onMat = () => cx === GOAL[0] && cy === GOAL[1];
    R.pourSelf = (dx, dz) => {
      let n = 0; const ox = G.x, oz = G.z;
      for (;;) { const nx = cx + dx, ny = cy - dz; if (nx < 0 || ny < 0 || nx > 4 || ny > 4 || BL.some(b => b[0] === nx && b[1] === ny)) break; cx = nx; cy = ny; n++; }
      if (n) { here(); trail(R, ox, oz, G.x, G.z); R.slides = (R.slides || 0) + 1; }
      return n * C;
    };
    thing(R, { id: 'door', node: standing(art('door', 37), 0), x: px(GOAL[0]), z: -2.85, r: .4, reach: 1.0, solid: false, lookable: false, far: 'The door. The floor between is waxed: you cannot walk on it, only slide.',
      use() { if (!onMat()) { caption('The floor is waxed. You cannot walk to the door, only slide. Stop on the red mat.', 4200); return; } Snd.creak(); nextRoom(); } });
    // v8.3: no goal banner on entry (aim in the pause menu)
    R.debug = () => [cx, cy];
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'I have waxed this floor. Nothing in here is loose, except you. Shut your eyes and push, any way you like, and you will slide until something stops you.'];
      if (onMat() && !s.w) return ['w', 'On the mat. Wipe your feet. That was the whole idea of it.'];
      if (R.slides && !s.s) return ['s', 'There. You stop when something stops you. A crate. A wall. Never good sense.'];
      if (R.slides >= 7 && !onMat() && !s.h) return ['h', 'The mat has a wall behind it and nothing below it. Come at it from below. Find something to stop you in its row first.'];
      return null;
    };
    return R;
  }

  // Room: the library (day). Exchange as a sorting puzzle: four numbered ledgers on four stands, shelved 3 1 4 2. Three swaps put them right.
  function roomBooks() {
    const R = newRoom('books'), g = R.group, W = walls(g, -3, 3, -3.6, 3.5); R.exchange = true; R.noCreep = true;
    shell(g, -3, 3, -3.6, 3.5, Tex.wall8); flap(R, .6, 1.4, -3.58, 0);   // v7.2: a square of wall that folds down
    W.w(art('bookshelf', 1), -1.8, 0); W.w(art('bookshelf', 2), .6, 0); W.w(art('windowMoon'), 2.6, .95); W.e(art('bookshelf'), -1.6, 0); W.e(art('bookshelf', 1), .8, 0); odd(R, W.e(art('picture', 2), 2.6, 1.6), { flip: true }); W.s(art('sofa'), -.6, 0); odd(R, W.s(art('picture', 4), 1.8, 1.5), { flip: true }); W.n(art('bookshelf', 2), -1.6, 0); W.n(art('sign', 'IN ORDER, PLEASE'), 2.2, 2.35);
    pendant(g, 0, .2); lay(g, art('rug'), 0, .008, 1.0, 0); deco(g, art('floorLamp'), 2.6, 0, 3.0, -.5); deco(g, art('books'), -2.5, 0, 2.2, .4, true);
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[-2.4, 0, .4, .8], [2.4, 0, 1.4, -.8], [-.6, .42, 3.0, 2.9]] });
    lights(g, { spot: [.4, 2.95, 1.8, 0, 0, -1.6, 1.15, 1.1], points: [[0, 2.2, -1.6, 0xf1b765, .8, 6]], amb: .56 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -3.2, z1: 3.1 }]; R.start = { x: 0, z: 2.4, yaw: 0 }; R.fog = [8, 26];
    const XS = [-1.3, -.65, 0, .65, 1.3], Z = -1.7, Y = .985, FIRST = [2, 4, 5, 3, 1], MAXSW = 4;
    XS.forEach(x => { table(g, x, Z, .5, .45, .95); blocker(R, x, Z, .36); });
    const books = FIRST.map((n, i) => { const m = cutMesh(art('tome', n)); m.position.y = Y; return thing(R, { id: 'book' + n, n, name: 'ledger ' + n, node: m, x: XS[i], z: Z, sw: true, fixed: true, solid: false, reach: 2.2, use() { caption('Ledger number ' + n + '. The stands should read one to five, from the left.', 4200); } }); });
    let base = 0; const left = () => MAXSW - ((R.swaps || 0) - base);
    const sorted = () => books.slice().sort((a, b) => a.x - b.x).every((b, i) => b.n === i + 1);
    thing(R, { id: 'door', node: standing(art('door', 38), 0), x: 2.2, z: -3.15, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!R.open) { Snd.rattle(); caption('Locked. The plate says: in order, please. One to five, from the left. In four swaps. You have ' + left() + ' left.', 4600); return; } Snd.creak(); nextRoom(); } });
    R.onOpen = () => {   // v5.1: four swaps, no more. Use them up out of order and the House puts every ledger back.
      if (R.open || sorted() || left() > 0) return;
      books.forEach((b, i) => { b.x = XS[i]; b.node.position.x = XS[i]; b.z = Z; b.node.position.z = Z; }); base = R.swaps || 0; R.resets = (R.resets || 0) + 1; Snd.rattle(); buzz([30, 30, 60]); caption('Four swaps, and still out of order. The House puts them all back as they were.', 4800);
    };
    R.tick = () => {
      books.forEach(b => { b.node.rotation.y = Math.atan2(G.x - b.x, G.z - b.z); });
      if (!R.open && B.phase === 'open' && sorted()) { R.open = true; Snd.latch(true); Snd.ping(); caption('One, two, three, four, five. The lock lets go.', 4200); }
    };
    R.debug = () => books.slice().sort((a, b) => a.x - b.x).map(b => b.n);
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The library. Five ledgers, and I shelved them in a hurry. The door wants them in order. You know how I am with the last two things you look at. I will muddle four times for you. Then I tidy up.'];
      if (R.open && !s.w) return ['w', 'In order. One to five. I shall have them wrong again by supper.'];
      if (R.swaps && !s.s) return ['s', 'Those two have changed places. Four swaps will do it from the start, if every one of them sends a ledger home.'];
      if (R.resets && !s.r) return ['r', 'Back as they were. Do not swap two wrong ones for two other wrong ones. Each swap must put one ledger where it belongs.'];
      if (R.resets >= 2 && !R.open && !s.h) return ['h', 'Ledger one has a home. Something else is sitting in it.'];
      return null;
    };
    return R;
  }

  // Room: the counting room (night). Duration: rest for as many beats as there are candles burning. Three tumblers: 4, 7, then 5,
  // of which two are on the table behind you, and the House says three.
  function roomCount() {
    const R = newRoom('count'), g = R.group, W = walls(g, -3, 3, -3.6, 3.8); R.beat = 1.1; R.noCreep = true; R.tries = 0;
    shell(g, -3, 3, -3.6, 3.8, Tex.wall3);
    W.w(art('windowMoon'), -1.2, .95); W.w(art('longClock', 4), 1.6, 0); W.e(art('windowMoon'), -1.2, .95); W.e(art('pigeonholes'), 1.4, 1.2); W.s(art('picture', 3), -2.0, 1.5); W.s(art('picture', 0), 2.0, 1.5); W.n(art('picture', 1), -2.0, 1.7); W.n(art('sconce'), .9, 1.9);
    pendant(g, 0, .6); lay(g, art('runner'), 0, .008, .6, 0); deco(g, art('armchair'), -2.3, 0, 2.2, .8, true); deco(g, art('plant', 1), 2.6, 0, -3.1, -.4); deco(g, art('cobweb'), -2.6, 2.2, -3.57);
    secret(R, odd(R, W.w(art('door', 7), 3.0, 0), { off: true }), 'echo', 'count');
    lights(g, { spot: [.3, 2.95, 1.6, 0, 0, -1.4, 1.1, 1.15], points: [[0, 1.6, -1.6, 0xf1b765, .9, 6], [0, 1.6, 3.2, 0xf1b765, .5, 4]], amb: .5 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -3.2, z1: 3.4 }]; R.start = { x: 0, z: 1.6, yaw: 0 }; R.fog = [8, 26];
    table(g, 0, -1.6, 2.8, .6, .8); [-1, 0, 1].forEach(x => blocker(R, x, -1.6, .55)); table(g, 0, 3.3, 1.2, .45, .8); blocker(R, 0, 3.3, .5);
    const SPOTS = [0, 1, 2, 3, 4, 5, 6].map(i => [-.84 + i * .28, -1.6]).concat([[-.3, 3.3], [.3, 3.3]]), SETS = [[0, 2, 4, 6], [0, 2, 3, 5, 6], [1, 3, 5, 7, 8]], DEAD = [[], [1, 4], [0, 6]];   // v5.5: from the second tumbler some candles stand snuffed, and only flames count
    const cs = SPOTS.map(p => { const out = deco(g, art('candle', 1), p[0], .83, p[1], 0); out.visible = false; return { m: deco(g, art('candle'), p[0], .83, p[1], 0), out, gl: glow(g, p[0], 1.1, p[1], .55) }; });
    let round = 0; const show = () => cs.forEach((c, i) => { c.m.visible = c.gl.visible = SETS[Math.min(round, 2)].indexOf(i) >= 0; c.out.visible = DEAD[Math.min(round, 2)].indexOf(i) >= 0; }); show();
    thing(R, { id: 'door', node: standing(art('door', 39), 0), x: 2.0, z: -3.15, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!R.open) { Snd.rattle(); caption('Locked. Three tumblers, ' + round + ' set. Close your eyes for as many ticks as there are candles burning.', 4600); return; } Snd.creak(); nextRoom(); } });
    R.onBeat = n => { if (!G.opts.sound) { $('sub').textContent = '· '.repeat(n); $('sub').classList.add('on'); } };
    R.onOpen = () => {
      if (R.open || !B.beats) return;
      if (B.beats === SETS[round].length) { round++; R.late = 0; if (round >= 3) { R.open = true; Snd.latch(true); Snd.ping(); caption('Click. The third tumbler. The door is open.', 4200); } else { show(); Snd.latch(false); caption('Click. Tumbler ' + round + ' of three. The candles have changed.', 4200); } }
      else { R.tries++; R.late = (R.late || 0) + 1; Snd.rattle(); caption('That was ' + B.beats + (B.beats === 1 ? ' beat' : ' beats') + '. Not the number of candles burning. Count again.', 4600); }
    };
    R.debug = () => ({ round, need: SETS[Math.min(round, 2)].length });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The counting room. The lock on that door listens. Close your eyes for as many ticks as there are candles burning. No more. No fewer.'];
      if (R.open && !s.w) return ['w', 'Five. You looked behind you. Nobody takes my word any more.'];
      if (round === 1 && !s.r1) return ['r1', 'One tumbler. I have lit some, and snuffed some. Seven candles on the table. Count them again.'];
      if (round === 2 && !s.r2) return ['r2', 'Two. Now there are three candles. Only three. There is no need to look behind you.'];
      if (round === 2 && R.late >= 3 && !s.h2) return ['h2', 'I said three. I have been known to say things. You have a neck. It turns.'];
      if (R.tries >= 2 && !s.h) return ['h', 'Count the flames before you close your eyes. Then count the ticks. Open your eyes on the last one, not after it.'];
      return null;
    };
    return R;
  }

  // Room: the small door (night). The door shrinks a size if it is in view when your eyes shut, and grows a size if it is not.
  // The figure beside it is the other way about: it comes a step nearer whenever it was not in view.
  function roomSmall() {
    const R = newRoom('small'), g = R.group, W = walls(g, -3.5, 3.5, -6, 5); R.noCreep = true;
    shell(g, -3.5, 3.5, -6, 5, Tex.wall5);
    W.w(art('windowMoon'), -3.2, .95); W.w(art('dresser'), .6, 0); W.w(art('windowMoon'), 3.4, .95); W.e(art('windowMoon'), -1.2, .95); W.e(art('wardrobe'), 2.4, 0); W.s(art('sofa'), 0, 0); W.s(art('picture', 2), -2.3, 1.5); W.s(art('picture', 5), 2.3, 1.5); W.n(art('sconce'), -1.6, 1.9); W.n(art('sconce'), 1.6, 1.9);
    lay(g, art('runner'), 0, .01, -1.6, 0); pendant(g, 0, -3.0); pendant(g, 0, 2.0); deco(g, art('cobweb'), 3.1, 2.2, -5.97); deco(g, art('hatbox'), -2.9, 0, 4.2, .4, true);
    secret(R, odd(R, W.e(art('door', 2), -3.8, 0), { off: true }), 'doors', 'small');
    lights(g, { spot: [0, 2.95, 3.4, 0, 0, -1.6, 1.1, 1.2], points: [[0, 2.0, -4.6, 0xf1b765, .9, 7], [0, 2.2, 2.6, 0xf1b765, .7, 7]], amb: .5 });
    R.walk = [{ x0: -3.1, x1: 3.1, z0: -5.5, z1: 4.4 }]; R.start = { x: 0, z: 3.2, yaw: 0 }; R.fog = [10, 30];
    const S = [.18, .38, .58, .78, 1], SIZE = ['The door is the size of a mouse hole.', 'The door is the size of a cat flap. You will not fit.', 'The door comes up to your knee.', 'The door comes up to your chest. Nearly.'];
    let level = 0, seen = true, keep = true;   // v5.5: starts at its smallest, and its friend stands nearer and strides further
    const dn = standing(art('door', 40), 0), door = thing(R, { id: 'door', node: dn, x: 0, z: -5.55, r: .4, reach: 1.8, solid: false, lookable: false, eyeY: .4, far: 'The door, at the far end. It looks small from here. It is small.',
      use() { if (level < 4) { Snd.rattle(); caption(SIZE[level] + ' It grows if it is out of sight when you close your eyes.', 4600); return; } Snd.creak(); nextRoom(); } });
    const fig = thing(R, makeTenant(R, 1.9, -1.4)); fig.id = 'fig'; fig.isTenant = false; fig.active = false; fig.lookable = false; fig.step = 1.5; fig.eyeY = 1.2; fig.r = .45;
    R.onShut = () => { seen = inView(door); keep = inView(fig); };
    R.onStep = () => {
      if (!R.open) { if (seen) { if (level > 0) level--; R.shrank = (R.shrank || 0) + 1; } else { level++; R.grew = (R.grew || 0) + 1; if (level >= 4) { R.open = true; setTimeout(() => { Snd.latch(true); Snd.ping(); }, 600); } } }
      if (!fright() || keep) return;
      if (approach(fig)) { faceMe(fig); Snd.drag(0, 3); buzz([40, 40, 90]); R.came = (R.came || 0) + 1; }
      if (distTo(fig) < 1.0 && !B.caught) { B.caught = true; R.tenant = fig; fig.active = true; }
    };
    R.tick = () => { dn.scale.set(S[level], S[level], 1); };
    R.debug = () => ({ level, d: +distTo(fig).toFixed(1) });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'This door is shy. It makes itself small when it is watched. Its friend beside it is the other way about.'];
      if (R.open && !s.w) return ['w', 'Full height, and too proud to stoop again. Go through. Mind its friend.'];
      if (R.grew && !s.g) return ['g', 'It grew. Nobody was looking at it. But nobody was looking at its friend, either.'];
      if (R.shrank >= 2 && !R.grew && !s.s) return ['s', 'Smaller again. It was in front of you when your eyes went. It felt that.'];
      if (R.n >= 8 && !R.open && !s.h) return ['h', 'From where you stand, you cannot turn your back on one without facing the other. Move.'];
      return null;
    };
    return R;
  }

  // Room: the sun room (dawn). A beam from the east-facing window, six looking-glasses on posts set cornerwise, and a lock that wants the sun.
  // A glass turns a quarter if it was looked at last. Three turns from the start (the first, the second and the fourth on the beam's way); one glass is a decoy.
  function roomSun() {
    const R = newRoom('sun'), g = R.group, W = walls(g, -3.3, 3.3, -3.6, 3.6); R.noCreep = true;
    shell(g, -3.3, 3.3, -3.6, 3.6, Tex.wall7);
    const C = 1.2, px = c => (c - 2) * C, pz = r => (2 - r) * C;   // columns 0-4 west to east, rows 0-4 south to north
    W.w(art('windowMoon'), pz(0), .95); W.e(art('windowMoon'), -1.2, .95); W.e(art('coatHooks'), 1.8, 1.0); W.s(art('sofa'), .6, 0); odd(R, W.s(art('picture', 1), -2.0, 1.5), { flip: true }); odd(R, W.n(art('picture', 4), 2.6, 1.7), { flip: true }); W.w(art('plant'), -2.6, 0);
    pendant(g, 0, 0); deco(g, art('plant', 1), 2.9, 0, 3.2, -.5); glow(g, -3.2, 1.3, pz(0), 1.6);
    secret(R, odd(R, W.w(art('door', 6), 0, 0), { off: true }), 'eye', 'sun');
    lights(g, { spot: [.4, 2.95, 1.8, 0, 0, -1.2, 1.2, 1.15], points: [[-2.6, 1.6, 2.2, 0xf1d58a, .9, 6]], amb: .6 });
    R.walk = [{ x0: -2.95, x1: 2.95, z0: -3.2, z1: 3.25 }]; R.start = { x: 1.2, z: 3.1, yaw: .35 }; R.fog = [9, 28];
    const DEF = [[2, 0, 0], [2, 2, 1], [0, 2, 0], [0, 4, 0], [3, 4, 1], [4, 2, 1]], st = DEF.map(d => d[2]), glassM = new T.MeshBasicMaterial({ color: 0xd9e2dc }), brassM = new T.MeshBasicMaterial({ color: 0xc39a45 });
    const mirs = DEF.map((d, i) => {
      const n = new T.Group(), post = new T.Mesh(new T.BoxGeometry(.07, .75, .07), brassM); post.position.y = .375; n.add(post);
      const back = new T.Mesh(new T.BoxGeometry(.86, .96, .03), brassM); back.position.y = 1.2; n.add(back);
      [-1, 1].forEach(sd => { const pane = new T.Mesh(new T.PlaneGeometry(.76, .86), glassM); pane.position.set(0, 1.2, .017 * sd); if (sd < 0) pane.rotation.y = Math.PI; n.add(pane); });
      n.rotation.y = st[i] ? .7854 : -.7854;
      return thing(R, { id: 'mir' + i, name: 'glass ' + (i + 1), node: n, x: px(d[0]), z: pz(d[1]), fixed: true, r: .3, reach: 2.0, eyeY: 1.2, mir: i, far: 'A looking-glass on a post, set cornerwise.', use() { Snd.tick(); caption('It is fixed to its post. It will not turn for a hand.', 3600); } });
    });
    const lock = new T.Mesh(new T.CircleGeometry(.24, 24), new T.MeshBasicMaterial({ color: 0xa2472a })); lock.position.set(px(3), 1.2, -3.56); g.add(lock);
    const rim = new T.Mesh(new T.RingGeometry(.24, .29, 24), brassM); rim.position.copy(lock.position); g.add(rim);
    const beam = new T.Group(); g.add(beam); const beamM = new T.MeshBasicMaterial({ color: 0xe9bf78, transparent: true, opacity: .92, fog: false });
    const trace = () => {
      while (beam.children.length) beam.remove(beam.children[0]);
      let c = -1, r = 0, dx = 1, dr = 0, x = -3.27, z = pz(0), lit = false; const seg = (x1, z1) => { const L = Math.hypot(x1 - x, z1 - z), m = new T.Mesh(new T.BoxGeometry(L, .09, .09), beamM); m.position.set((x + x1) / 2, 1.2, (z + z1) / 2); m.rotation.y = Math.atan2(-(z1 - z), x1 - x); beam.add(m); x = x1; z = z1; };
      for (let k = 0; k < 40; k++) {
        c += dx; r += dr;
        if (c < 0 || c > 4 || r < 0 || r > 4) { seg(c < 0 ? -3.27 : c > 4 ? 3.27 : x, r < 0 ? 3.57 : r > 4 ? -3.57 : z); lit = r > 4 && c === 3; break; }
        const i = DEF.findIndex(d => d[0] === c && d[1] === r); if (i < 0) continue;
        seg(px(c), pz(r)); const t = dx; if (st[i]) { dx = dr; dr = t; } else { dx = -dr; dr = -t; }
      }
      const e = glow(beam, x, 1.2, z, lit ? 1.3 : .7); e.position.set(x * .985, 1.2, z * .985); lock.material.color.setHex(lit ? 0xf6dc8c : 0xa2472a);
      return lit;
    };
    trace();
    thing(R, { id: 'door', node: standing(art('door', 41), 0), x: -1.2, z: -3.15, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!R.open) { Snd.rattle(); caption('Locked. The round lock beside it is cold. It wants the sunbeam on it.', 4200); return; } Snd.creak(); nextRoom(); } });
    R.onStep = t => {
      if (!t || t.mir == null || R.open) return;
      st[t.mir] = st[t.mir] ? 0 : 1; R.turns = (R.turns || 0) + 1; Snd.haul(panOf(t), distTo(t)); buzz([30, 40, 30]);
      if (trace()) { R.open = true; setTimeout(() => { Snd.latch(true); Snd.ping(); }, 700); }
    };
    R.tick = () => mirs.forEach((t, i) => { const a = st[i] ? .7854 : -.7854; t.node.rotation.y += (a - t.node.rotation.y) * .2; });
    R.debug = () => st.join('');
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The sun room. The morning comes in at that window, and the lock by the door wants it. Six glasses on posts. Look at one last of all, close your eyes, and I will turn it for you.'];
      if (R.open && !s.w) return ['w', 'There. The lock is warm. It opens for the sun. It has never once opened for me.'];
      if (R.turns && !s.t) return ['t', 'A quarter turn. See where the light goes now. It always goes somewhere.'];
      if (R.turns >= 6 && !R.open && !s.h) return ['h', 'One of the six is no use to you at all. The light must go round three sides of the room before it finds the lock.'];
      return null;
    };
    return R;
  }

  // Room: the wallpaper room (dawn). Bare walls, all paper. One wall has a door under it, and for a few seconds after your eyes open
  // that wall has its eyes open too. Touch it before they close. Which wall it is changes on every blink.
  function roomPaper() {
    const R = newRoom('paper'), g = R.group, W = walls(g, -3, 3, -3, 3), K = ['n', 'e', 's', 'w']; R.noCreep = true;
    shell(g, -3, 3, -3, 3, Tex.wall);
    pendant(g, 0, 0); lay(g, art('rug'), 0, .008, 0, 0); deco(g, art('armchair'), -.9, 0, .5, .9, true); blocker(R, -.9, .5, .45); deco(g, art('floorLamp'), -1.6, 0, .9, .4);
    lights(g, { spot: [.3, 2.95, .6, 0, 0, -.6, 1.2, 1.1], points: [[0, 2.2, 0, 0xf1b765, .7, 6]], amb: .6 });
    R.walk = [{ x0: -2.6, x1: 2.6, z0: -2.6, z1: 2.6 }]; R.start = { x: .4, z: .9, yaw: 0 }; R.fog = [8, 26];
    const SP = [[-2.3, 1.5], [-1.5, 2.2], [-.8, 1.3], [0, 2.0], [.8, 1.45], [1.5, 2.25], [2.3, 1.6], [-.2, .9], [1.9, .8], [-1.9, .75]];
    const eyes = K.map(k => SP.map(p => { const m = W[k](art('eye'), p[0], p[1]); m.scale.set(1.5, 1.5, 1); m.visible = false; return m; }));
    const POS = [[0, -2.55, 0], [2.55, 0, -H2], [0, 2.55, Math.PI], [-2.55, 0, H2]];
    // v8.9: the door is under one wall, the same wall all along. That wall has its eyes open only while it is NOT what you are looking straight at:
    // turn to it and they shut. Touching it only counts while they are open, so it has to be touched out of the corner of the eye (at the edge of the screen).
    let watch = Math.random() * 4 | 0, found = -1, openT = 0; const fw = new T.Vector3();
    const facing = () => { cam.getWorldDirection(fw); const c = [[0, -1], [1, 0], [0, 1], [-1, 0]]; let best = 0, bt = 1e9; c.forEach((d, i) => { const k = fw.x * d[0] + fw.z * d[1]; if (k <= .001) return; const t = (3 - (G.x * d[0] + G.z * d[1])) / k; if (t < bt) { bt = t; best = i; } }); return best; };
    const dn = standing(art('door', 42), 0); dn.visible = false;
    const door = thing(R, { id: 'door', node: dn, x: 0, z: -9, r: .4, reach: 1.8, solid: false, lookable: false, gone: true, use() { Snd.creak(); nextRoom(); } });
    const peeking = () => R.n >= 1 && B.phase === 'open' && openT > .35;
    K.forEach((k, i) => {
      const ns = i % 2 === 0, m = new T.Mesh(new T.BoxGeometry(ns ? 5.6 : .2, 2.6, ns ? .2 : 5.6), new T.MeshBasicMaterial({ visible: false })); m.position.set(POS[i][0] * 1.14, 1.4, POS[i][1] * 1.14); g.add(m);
      m.userData.thing = { id: 'wall' + i, lookable: false, solid: false, reach: 2.4, moved: 0, x: POS[i][0], z: POS[i][1], far: 'A wall. Paper, top to bottom.',
        use() {
          if (R.open) return;
          if (i === watch && peeking()) { R.open = true; found = i; door.gone = false; door.x = POS[i][0]; door.z = POS[i][1]; dn.position.set(door.x, 0, door.z); dn.rotation.y = POS[i][2]; dn.visible = true; Snd.creak(); Snd.ping(); buzz([30, 40, 60]); caption('The paper tears along a seam. There was a door under it all along.', 4600); }
          else { R.wrongs = (R.wrongs || 0) + 1; if (i === watch) R.shy = (R.shy || 0) + 1; Snd.tick(); caption(i === watch ? 'Only paper. Its eyes shut the moment you looked straight at it.' : 'Only paper, and plaster behind it.', 3800); }
        } }; R.hits.push(m);
    });
    R.onStep = () => { if (!R.open) R.peeks = (R.peeks || 0) + 1; };
    R.tick = () => { const away = facing() !== watch; if (away && B.phase === 'open') openT += 1 / 60; else { if (openT > .35 && !R.open && B.phase === 'open') Snd.flick(0); openT = 0; } const on = !R.open && peeking(); eyes.forEach((L, i) => L.forEach(m => { m.visible = on && i === watch; })); };
    R.debug = () => ({ watch, peek: peeking(), found, facing: facing() });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'You have admired my paper. It has admired you back. One wall is only paper over a door. I shall not say which.'];
      if (R.open && !s.w) return ['w', 'Torn. I shall have to hang that again. I do not mind. I like hanging things.'];
      if (R.peeks >= 2 && !s.p) return ['p', 'One wall watches you. Only from the corner of your eye, mind. Look straight at it and it shuts its eyes, quickly. It is shy about the door.'];
      if (R.shy >= 2 && !s.q) return ['q', 'You looked. It saw you look. It will not be caught that way twice. Nor a third time.'];
      if (R.n >= 6 && R.shy && !R.open && !s.h) return ['h', 'It only looks while you are not looking. So do not look. A hand does not need eyes.'];
      return null;
    };
    return R;
  }

  // Room: footprints (night). A guest you cannot see walks one stride toward you on every blink, and leaves prints.
  // The chest opens a drawer for each blink you spend beside it; the key is in the third. Lead the prints away first.
  function roomPrints() {
    const R = newRoom('prints'), g = R.group, W = walls(g, -3.5, 3.5, -5, 5.4); R.noCreep = true;
    shell(g, -3.5, 3.5, -5, 5.4, Tex.wall3);
    W.w(art('windowMoon'), -1.0, .95); W.w(art('windowMoon'), 3.2, .95); W.e(art('windowMoon'), 1.2, .95); W.e(art('wardrobe'), -2.6, 0); W.e(art('longClock', 2), 3.6, 0); W.s(art('sofa'), 0, 0); W.s(art('picture', 3), -2.3, 1.5); W.s(art('picture', 1), 2.3, 1.5); W.n(art('sconce'), .4, 1.9); W.n(art('picture', 5), -.6, 1.7);
    pendant(g, 0, -2.6); pendant(g, 0, 2.6); deco(g, art('cobweb'), 3.1, 2.2, -4.97); deco(g, art('boots'), 3.0, 0, 4.6, -.5, true);
    secret(R, odd(R, W.w(art('door', 9), 1.2, 0), { off: true }), 'bricks', 'prints');
    lights(g, { spot: [0, 2.95, 3.6, 0, 0, -1.6, 1.1, 1.2], points: [[0, 2.0, -3.4, 0xf1b765, .9, 7], [0, 2.2, 3.0, 0xf1b765, .8, 7]], amb: .52 });
    R.walk = [{ x0: -3.1, x1: 3.1, z0: -4.5, z1: 4.8 }]; R.start = { x: 0, z: 4.2, yaw: 0 }; R.fog = [10, 30];
    const CX = -2.3, CZ = -4.45; deco(g, art('dresser'), CX, 0, CZ, 0, true); blocker(R, CX, CZ, .6);
    let left = 3;
    const km = cutMesh(art('key')); km.position.y = 1.05; km.scale.set(.6, .6, 1); km.visible = false;
    const key = thing(R, { id: 'key', name: 'the key', node: km, x: CX, z: CZ + .3, solid: false, hang: true, fixed: true, lookable: false, gone: true, reach: 2.0, use() { takeKey(key, 'The key, from the third drawer.'); } });
    const zone = new T.Mesh(new T.BoxGeometry(1.2, 1.2, .5), new T.MeshBasicMaterial({ visible: false })); zone.position.set(CX, .6, CZ + .2); g.add(zone);
    zone.userData.thing = { id: 'chest', lookable: false, solid: false, reach: 2.0, moved: 0, x: CX, z: CZ + .6, far: 'A dresser, by the far wall.', use() { if (!left) { if (!key.gone) key.use(); return; } Snd.rattle(); caption('Locked drawers. One opens each time you close your eyes while standing here. ' + left + ' to go.', 4600); } }; R.hits.push(zone);
    const fig = thing(R, makeTenant(R, .4, -1.6)); fig.id = 'fig'; fig.isTenant = false; fig.active = false; fig.lookable = false; fig.solid = false; fig.step = 1.1; fig.min = .55; fig.node.visible = false;
    const prints = [], stamp = (x, z, rot) => { const m = lay(g, art('feet'), x, .013 + prints.length * .0002, z, rot); m.material.transparent = true; prints.push(m); prints.slice(0, -5).forEach(q => { q.material.opacity = .28; }); };
    stamp(fig.x, fig.z, Math.atan2(-(R.start.x - fig.x), -(R.start.z - fig.z)));
    thing(R, { id: 'door', node: standing(art('door', 43), 0), x: 2.2, z: -4.55, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!G.hasKey) { Snd.rattle(); caption('Locked. The key is in the dresser.', 3800); return; } Snd.creak(); nextRoom(); } });
    R.onStep = () => {
      if (left && Math.hypot(G.x - CX, G.z - CZ) < 2.0) { left--; R.drawn = (R.drawn || 0) + 1; Snd.latch(false); if (!left) { key.gone = false; km.visible = true; Snd.ping(); } }
      if (!fright()) return;
      const ox = fig.x, oz = fig.z; if (approach(fig)) { stamp(fig.x, fig.z, Math.atan2(-(fig.x - ox), -(fig.z - oz))); Snd.foot(panOf(fig), distTo(fig)); buzz(25); R.came = (R.came || 0) + 1; }
      if (distTo(fig) < 1.0 && !B.caught) { B.caught = true; R.tenant = fig; fig.active = true; fig.node.visible = true; faceMe(fig); }
    };
    R.onOpen = () => { if (R.drawn && left && R.drawn !== R.told) { R.told = R.drawn; caption('A drawer has slid open. Empty. ' + left + ' to go.', 3800); } else if (!left && !R.toldKey) { R.toldKey = true; caption('The third drawer is open. There is a key in it.', 4200); } };
    R.debug = () => ({ left, d: +distTo(fig).toFixed(1), fig: [+fig.x.toFixed(1), +fig.z.toFixed(1)] });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'Somebody else is staying in this room. You will not see them. You will see where they have been. The dresser opens a drawer each time you close your eyes beside it. The key is in the third.'];
      if (G.hasKey && !s.k) return ['k', 'The key. They would so have liked to hand it to you themselves.'];
      if (R.came >= 2 && !s.c) return ['c', 'Fresh prints. One stride nearer every time your eyes go. They are coming to wherever you are standing.'];
      if (R.n >= 7 && !G.hasKey && !s.h) return ['h', 'Lead them a dance. Close your eyes at the far end until the prints are nearly upon you. Then walk round them, back to the dresser. They only walk in the dark.'];
      return null;
    };
    return R;
  }

  // Room: the packing room (day). Pour with two crates on a five-by-five floor and two loose boards wired to one latch. You stand on a
  // gallery and tip the floor. From the start: right, away, right, towards you, left. No dead ends, and a bell that puts the crates back.
  function roomPack() {
    const R = newRoom('pack'), g = R.group, W = walls(g, -3.3, 3.3, -3.8, 4.6); R.pour = true; R.noCreep = true; R.pourBox = { x0: -2.75, x1: 2.75, z0: -3.3, z1: 2.1 };
    shell(g, -3.3, 3.3, -3.8, 4.6, Tex.wall4);
    W.w(art('windowMoon'), -1.4, .95); W.w(art('coatHooks'), 3.6, 1.0); W.e(art('windowMoon'), -1.4, .95); odd(R, W.s(art('picture', 2), -1.4, 1.5), { flip: true }); W.s(art('noticeboard'), 1.2, 1.2); odd(R, W.n(art('picture', 0), -2.0, 1.7), { flip: true }); W.n(art('shelfJars'), 1.8, 1.7);
    pendant(g, 0, -.6); pendant(g, 0, 3.6); deco(g, art('sack'), -2.9, 0, 4.2, .5, true); deco(g, art('mop'), -2.2, 0, 4.3, .2, true);
    lights(g, { spot: [.4, 2.95, 2.4, 0, 0, -1.0, 1.2, 1.15], points: [[0, 2.2, -1.6, 0xf1b765, .8, 7]], amb: .6 });
    R.walk = [{ x0: -2.9, x1: 2.9, z0: 2.75, z1: 4.2 }]; R.start = { x: 0, z: 3.5, yaw: 0 }; R.fog = [9, 28];
    const C = 1.1, px = c => (c - 2) * C, pz = r => 1.6 - r * C, BL = [[3, 4], [4, 2], [2, 0]], FIRST = [[1, 2], [2, 2]], BOARDS = [[0, 1], [0, 3]];
    const rail = new T.Mesh(new T.BoxGeometry(6.4, .08, .08), mat(Tex.wood)); rail.position.set(0, .9, 2.45); g.add(rail); [-3, -1.5, 0, 1.5, 3].forEach(x => { const p = new T.Mesh(new T.BoxGeometry(.08, .9, .08), mat(Tex.wood)); p.position.set(x, .45, 2.45); g.add(p); });
    BL.forEach(b => { const p = new T.Mesh(new T.BoxGeometry(.7, .5, .7), mat(Tex.wood)); p.position.set(px(b[0]), .25, pz(b[1])); p.castShadow = true; g.add(p); });
    BOARDS.forEach(b => lay(g, art('board'), px(b[0]), .012, pz(b[1]), 0));
    const cr = FIRST.map(c => ({ c: c[0], r: c[1], m: deco(g, art('crate'), px(c[0]), 0, pz(c[1]), 0, true) }));
    const place = () => cr.forEach(k => { k.m.position.x = px(k.c); k.m.position.z = pz(k.r); });
    const down = () => BOARDS.every(b => cr.some(k => k.c === b[0] && k.r === b[1]));
    R.pourMove = (dx, dz) => {
      const dr = -dz, L = cr.slice().sort((a, b) => (b.c * dx + b.r * dr) - (a.c * dx + a.r * dr)); let far = 0;
      L.forEach(k => { const oc = k.c, or = k.r; for (;;) { const nc = k.c + dx, nr = k.r + dr; if (nc < 0 || nr < 0 || nc > 4 || nr > 4 || BL.some(b => b[0] === nc && b[1] === nr) || cr.some(o => o !== k && o.c === nc && o.r === nr)) break; k.c = nc; k.r = nr; }
        const d = Math.abs(k.c - oc) + Math.abs(k.r - or); if (d) { trail(R, px(oc), pz(or), px(k.c), pz(k.r)); far = Math.max(far, d * C); } });
      place(); return far;
    };
    const bz = deco(g, art('bell'), -2.2, .94, 2.45, 0), zone = new T.Mesh(new T.BoxGeometry(.5, .5, .4), new T.MeshBasicMaterial({ visible: false })); zone.position.set(-2.2, 1.1, 2.5); g.add(zone);
    zone.userData.thing = { id: 'bell', lookable: false, solid: false, reach: 2.2, moved: 0, x: -2.2, z: 2.6, far: 'A bell on the rail.', use() { R.reset = true; Snd.ping(); caption('You ring for the porter. The crates will be put back when you next shut your eyes.', 4600); } }; R.hits.push(zone);
    thing(R, { id: 'door', node: standing(art('door', 44), -H2), x: 2.85, z: 3.5, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!R.open) { Snd.rattle(); caption('Latched. It opens while both loose boards on the floor below are held down.', 4200); return; } Snd.creak(); nextRoom(); } });
    R.onStep = () => { if (R.reset) { R.reset = false; cr.forEach((k, i) => { k.c = FIRST[i][0]; k.r = FIRST[i][1]; }); place(); R.resets = (R.resets || 0) + 1; } };
    R.tick = () => {
      // v8.3: no goal banner on entry (aim in the pause menu)
      const d = down(); if (d !== !!R.open && B.phase === 'open') { R.open = d; Snd.latch(d); if (d) { Snd.ping(); caption('Both boards are down. The latch lifts.', 4200); } }
    };
    R.debug = () => cr.map(k => [k.c, k.r]);
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The packing room. Two crates, two loose boards, one latch. Both boards must be held down at once. The floor is mine to tip. You stay up there and say which way.'];
      if (down() && !s.w) return ['w', 'Both down. You pack better than I do. I only ever fold.'];
      if (R.pours && !s.s) return ['s', 'They slide together, and each one stops the other. Mind which is in front.'];
      if (R.pours >= 8 && !down() && !s.h) return ['h', 'Ring the bell on the rail and I will put them back. Then think where each crate stops before you say which way.'];
      return null;
    };
    return R;
  }

  // Room: lost property (day). A key under one floorboard. Walk, rest, and the House says warmer or colder. Rest on the spot and the board lifts.
  function roomWarm() {
    const R = newRoom('warm'), g = R.group, W = walls(g, -3.2, 3.2, -4, 4); R.noCreep = true;
    shell(g, -3.2, 3.2, -4, 4, Tex.wall2);
    W.w(art('coatHooks'), -2.4, 1.0); W.w(art('pigeonholes'), .4, 1.2); W.w(art('windowMoon'), 2.6, .95); W.e(art('windowMoon'), -2.0, .95); W.e(art('noticeboard'), .6, 1.2); W.e(art('coatHooks'), 2.6, 1.0); W.s(art('sideboard'), -1.2, 0); odd(R, W.s(art('picture', 5), 1.6, 1.5), { flip: true }); W.n(art('shelfJars', 1), -1.8, 1.7); odd(R, W.n(art('picture', 3), .2, 1.7), { flip: true });
    deco(g, art('umbrellas'), -2.8, 0, -3.5, .5, true); deco(g, art('boots'), 2.7, 0, -1.2, -.6, true); deco(g, art('hatbox'), -2.7, 0, 1.4, .5, true); deco(g, art('boots'), -2.6, 0, 3.4, .8, true); deco(g, art('hatbox'), 2.7, 0, -3.4, -.4, true);
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[-2.2, 0, -.6, .8], [2.2, 0, .8, -.8], [-.4, 0, 3.4, 2.9]] });
    pendant(g, 0, -1.6); pendant(g, 0, 1.8);
    secret(R, odd(R, W.n(art('door', 8), 2.2, 0), { off: true }), 'coats', 'warm');
    lights(g, { spot: [.4, 2.95, 2.0, 0, 0, -1.0, 1.2, 1.15], points: [[0, 2.2, -1.6, 0xf1b765, .8, 7]], amb: .6 });
    R.walk = [{ x0: -2.8, x1: 2.8, z0: -3.5, z1: 3.6 }]; R.start = { x: 0, z: 3.0, yaw: 0 }; R.fog = [9, 28];
    const SPOTS = [[-2.0, -2.6], [1.9, -2.2], [-1.6, -.4], [1.4, .2], [2.0, -3.0], [-2.2, .9]], sp = SPOTS[Math.random() * SPOTS.length | 0];
    const bd = lay(g, art('board'), sp[0], .012, sp[1], .5); bd.visible = false;
    const km = cutMesh(art('key')); km.position.y = .12; km.scale.set(.6, .6, 1); km.visible = false;
    const key = thing(R, { id: 'key', name: 'the key', node: km, x: sp[0], z: sp[1], solid: false, fixed: true, lookable: false, gone: true, reach: 2.0, use() { takeKey(key, 'The key, from under the floorboard.'); } });
    thing(R, { id: 'door', node: standing(art('door', 45), 0), x: 0, z: -3.55, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!G.hasKey) { Snd.rattle(); caption('Locked. The key is under a floorboard somewhere in this room.', 4000); return; } Snd.creak(); nextRoom(); } });
    // v8.4: the trunk stands on the board. Warmer and colder lead to a spot nobody can stand on, until the trunk is fetched off it.
    const trunk = thing(R, { id: 'trunk', name: 'the trunk', node: standing(art('trunk'), -.7), x: sp[0], z: sp[1], r: .6, step: 1.3, min: 1.15, far: 'A trunk, handed in and never claimed.' });
    const under = () => Math.hypot(trunk.x - sp[0], trunk.z - sp[1]) < .95;
    let prev = null;
    R.onStep = () => {
      if (R.found) { R.say = null; return; }
      const d = Math.hypot(G.x - sp[0], G.z - sp[1]);
      if (under() && d < 1.75) { R.hot = (R.hot || 0) + 1; R.say = R.hot > 1 ? 'Hot. Still under the trunk. Standing beside it will not shift it.' : 'Hot. Scalding. It is under that trunk. And you cannot lift a trunk.'; prev = d; R.asks = (R.asks || 0) + 1; return; }
      if (!under() && !R.off) { R.off = true; }
      if (d < .75) { R.found = true; bd.visible = km.visible = true; key.gone = false; Snd.latch(true); R.say = 'Hot. You are standing on it. Look down.'; }
      else if (prev == null) R.say = d > 3.6 ? 'Cold.' : d > 2 ? 'Cool.' : 'Warm.';
      else if (d < prev - .3) R.say = d < 1.7 ? 'Warmer. Hot, nearly.' : 'Warmer.';
      else if (d > prev + .3) R.say = d > 3.6 ? 'Colder. Cold.' : 'Colder.';
      else R.say = 'No warmer. No colder. You have hardly moved.';
      prev = d; R.asks = (R.asks || 0) + 1;
    };
    R.onOpen = () => { if (R.found && !R.toldKey) { R.toldKey = true; caption('A floorboard has lifted by your feet. There is a key under it.', 4600); } };
    R.debug = () => ({ sp, d: +Math.hypot(G.x - sp[0], G.z - sp[1]).toFixed(1), found: !!R.found, under: under() });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'Lost property. A key was handed in. I put it under a floorboard, and I forget which. Walk about. Each time you close your eyes, I shall say if you are warmer or colder.'];
      if (G.hasKey && !s.k) return ['k', 'Found. Now if you come across an umbrella with a duck handle, that one is mine.'];
      if (R.off && !R.found && !s.t) return ['t', 'You moved the trunk. Nobody has claimed that trunk in thirty years. I had forgotten the floor went on under it.'];
      if (R.asks >= 9 && !R.found && !s.h) { return ['h', R.hot ? 'The warmest place in this room has a trunk standing on it. I did not put it there. I think.' : 'Oh, come along. Warmer means warmer. Follow it.']; }
      return R.say ? ['d' + R.n, R.say] : null;
    };
    return R;
  }

  // Room: hide and seek (day). The Lodger hides behind a different piece of furniture on every blink, on the side nearest the wall.
  // Walk round, touch him, three times.
  function roomHide() {
    const R = newRoom('hide'), g = R.group, W = walls(g, -3.6, 3.6, -4.2, 4.2); R.noCreep = true;
    shell(g, -3.6, 3.6, -4.2, 4.2, Tex.wall6 || Tex.wall2);
    W.w(art('windowMoon'), -2.6, .95); W.w(art('windowMoon'), 2.6, .95); W.e(art('windowMoon'), 0, .95); odd(R, W.s(art('picture', 1), -2.2, 1.5), { flip: true }); odd(R, W.s(art('picture', 4), 2.2, 1.5), { flip: true }); odd(R, W.n(art('picture', 2), -2.4, 1.7), { flip: true }); W.n(art('sconce'), 2.6, 1.8);
    pendant(g, 0, 0); lay(g, art('rug'), 0, .008, 0, 0);
    secret(R, odd(R, W.w(art('door', 4), 0, 0), { off: true }), 'moth', 'hide');
    lights(g, { spot: [.4, 2.95, 1.0, 0, 0, -.6, 1.25, 1.15], points: [[0, 2.2, 0, 0xf1b765, .8, 8]], amb: .62 });
    R.walk = [{ x0: -3.2, x1: 3.2, z0: -3.8, z1: 3.8 }]; R.start = { x: 0, z: .6, yaw: 0 }; R.fog = [9, 28];
    // v8.4: one guess a blink, and a wrong guess starts the count again. The first time he can be seen by walking round. After that he hides properly,
    // but he only ever shuffles to the piece next door (the five stand in a ring), and never behind the piece that was looked at as the eyes shut:
    // look at one neighbour, blink, and he must be behind the other. For the third find the House names a piece, and it is lying.
    const PCS = [['wardrobe', -2.0, -2.4, 1], ['dresser', 0, -2.9, .9], ['sofa', 2.0, -2.2, .5], ['bookshelf', 2.1, 2.2, 1], ['armchair', -2.2, 1.8, .5]], NM = ['the wardrobe', 'the dresser', 'the sofa', 'the bookshelf', 'the armchair'];
    let at = -1, found = 0;
    // v9.9 (Thomas: "he should be behind it, he isn't behind anything"): he never vanishes. He always really stands behind a piece, on its wall
    // side: walk round, see him, touch HIM. Touching a piece is still a guess (one a blink): the right piece only giggles, a wrong one starts the count again.
    const guess = (i, him) => {
      if (at < 0) { caption('He is waiting for you to shut your eyes.', 3200); return; } if (R.open) { caption('Nobody. He has given up the door.', 3000); return; }
      if (R.got) { caption('Found already. Shut your eyes and he will hide again.', 3600); return; } if (R.guessed) { caption('One guess each time. Shut your eyes and let him hide again.', 3800); return; }
      if (!him && i === at) { Snd.tick(); buzz(10); caption('A giggle, right behind ' + NM[i] + '. Go round it and touch him.', 4200); return; }
      if (i !== at) { R.guessed = true; R.wrong = (R.wrong || 0) + 1; Snd.rattle(); buzz(40); const had = found; found = 0; caption('Nobody behind ' + NM[i] + '. A giggle, from somewhere else.' + (had ? ' He starts the count again.' : ''), 4600); return; }
      R.got = true; found++; Snd.ping(); buzz(20);
      if (found >= 3) { R.open = true; Snd.latch(true); caption('Found, three times running. He gives up the door.', 4200); } else caption('Found. ' + found + ' of three. Shut your eyes and he will hide again.', 4200);
    };
    const pcs = PCS.map((p, i) => { const d = Math.hypot(p[1], p[2]), m = deco(g, art(p[0]), p[1], 0, p[2], Math.atan2(-p[1], -p[2]), true); p.push(p[1] + p[1] / d * .62, p[2] + p[2] / d * .62);
      return thing(R, { id: 'pc' + i, name: NM[i], node: m, x: p[1], z: p[2], r: .5, fixed: true, reach: 2.3, far: NM[i][4].toUpperCase() + NM[i].slice(5) + '. Somebody could be behind it.', use() { guess(i); } }); });
    const lod = thing(R, Object.assign(makeTenant(R, 0, -1.2), { id: 'lodger', isTenant: false, active: false, lookable: false, solid: false, fixed: true, reach: 2.0, far: 'There he is. Go and touch him.', use() { guess(at, true); } }));
    const put = () => { const p = PCS[at]; lod.x = p[4]; lod.z = p[5]; lod.node.position.set(p[4], 0, p[5]); lod.node.scale.set(1, p[3], 1); lod.node.rotation.y = Math.atan2(-p[4], -p[5]); pk = 0; };
    thing(R, { id: 'door', node: standing(art('door', 46), Math.PI), x: 0, z: 3.75, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!R.open) { Snd.rattle(); caption('The Lodger has the door. Find him three times running. ' + found + ' so far.', 4000); return; } Snd.creak(); nextRoom(); } });
    R.onStep = t => {
      if (R.open) return; const look = pcs.indexOf(t); let c;
      if (at < 0) c = [0, 1, 2, 3, 4]; else c = [(at + 1) % 5, (at + 4) % 5];
      const c2 = c.filter(i => i !== look); if (c2.length) c = c2; R.forced = at >= 0 && c.length === 1;
      at = c[Math.random() * c.length | 0]; put(); R.got = R.guessed = false; R.hides = (R.hides || 0) + 1; lod.node.visible = true;
      R.say = found === 2 ? 'I can see him from here. He is behind ' + NM[[0, 1, 2, 3, 4].filter(i => i !== at && i !== look)[Math.random() * 3 | 0]] + '. I would not lie about a game.' : null;   // a lie, every time
    };
    lod.node.visible = false;   // nowhere until the first count
    // he is not good at hiding: every few seconds he peeks, then ducks back. Behind a tall piece he leans out past its side edge; behind a low one
    // (sofa, armchair) he crouches and pops his head up over the back. Not when you are close, found, or the door is his.
    let pk = 0, side = 1;
    const halfW = pcs.map(t => { const a = t.node.userData.a; return a.W / 2 - a.pad; });
    R.tick = () => { if (at < 0) return; const p = PCS[at], t = now(), ph = (t % 5.5) / 5.5, far = Math.hypot(G.x - lod.x, G.z - lod.z) > 2.4; if (ph < .03) side = Math.random() < .5 ? -1 : 1;
      const want = far && !R.got && !R.open && B.phase === 'open' && ph > .5 && ph < .82 ? 1 : 0; pk += (want - pk) * .12;
      const r = Math.atan2(-p[1], -p[2]), low = p[3] < .8, off = low ? 0 : (halfW[at] + .2) * pk * side;
      lod.node.position.set(lod.x + Math.cos(r) * off, 0, lod.z - Math.sin(r) * off);
      lod.node.scale.y = low ? p[3] + (1 - p[3]) * pk : p[3]; lod.node.rotation.y = Math.atan2(G.x - lod.node.position.x, G.z - lod.node.position.z); lod.node.rotation.z = low ? 0 : .14 * pk * side; };
    R.peek = v => { pk = v; };   // tests
    R.debug = () => ({ at, found, forced: !!R.forced, pos: [+lod.x.toFixed(1), +lod.z.toFixed(1)] });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'The Lodger wants a game. Shut your eyes and count, and he hides. Then find him and touch him. Three times running, and he will give up the door. Touch the wrong furniture and he starts again. He is not good at hiding. Be kind.'];
      if (R.open && !s.w) return ['w', 'Three. He says you peeked. I did not see you peek, and I see everything.'];
      if (found === 1 && !s.f) return ['f', 'Found. He is delighted. He will try harder now. He never goes far, mind: only ever to the piece next door. And never behind a thing you are looking at. He is shy of being looked at.'];
      if (R.wrong && found === 0 && s.f && !s.r) return ['r', 'Wrong, and he starts again from none. He only ever shuffles next door. And he is shy.'];
      if (R.say) { const l = R.say; R.say = null; return ['l' + R.n, l]; }
      if (R.hides >= 6 && !found && !s.h) return ['h', 'He is behind something, on the side nearest the wall. Walk round the furniture and touch him.'];
      if (R.wrong >= 3 && !s.h2) return ['h2', 'Next door means one of two places. If only he could be put off one of them.'];
      return null;
    };
    return R;
  }

  // Room: tall and small (dawn). Shut your eyes looking up and you grow; looking down and you shrink. The key is on top of the wardrobe
  // and the door is the size of a mouse hole.
  function roomSizes() {
    const R = newRoom('sizes'), g = R.group, W = walls(g, -3, 3, -3.6, 3.6); R.noCreep = true; R.eyeH = 1.6;
    shell(g, -3, 3, -3.6, 3.6, Tex.wall6);
    W.w(art('windowMoon'), -1.6, .95); W.w(art('dresser'), 1.4, 0); W.e(art('bed'), -1.4, 0); W.e(art('windowMoon'), 1.6, .95); W.s(art('sofa'), -.8, 0); odd(R, W.s(art('picture', 0), 1.8, 1.5), { flip: true }); odd(R, W.n(art('picture', 3), 2.0, 1.7), { flip: true });
    lay(g, art('rug'), 0, .008, .4, 0); deco(g, art('floorLamp'), 2.6, 0, 3.1, -.5); deco(g, art('hatbox'), -2.6, 0, 3.0, .4, true); deco(g, art('boots'), 2.5, 0, -.2, -.6, true); deco(g, art('cat'), -1.2, 0, 1.2, .6, true); glow(g, 0, 2.9, 0, 1.6);
    secret(R, odd(R, W.w(art('door', 3), -.1, 0), { off: true }), 'moth', 'sizes');
    lights(g, { spot: [.4, 2.95, 1.8, 0, 0, -1.2, 1.2, 1.15], points: [[0, 2.6, 0, 0xf1b765, .8, 7]], amb: .62 });
    R.walk = [{ x0: -2.6, x1: 2.6, z0: -3.1, z1: 3.1 }]; R.start = { x: 0, z: 2.2, yaw: 0 }; R.fog = [9, 28];
    const WX = -1.5, wa = art('wardrobe'), top = wa.H - wa.pad * 2; W.n(wa, WX, 0); blocker(R, WX, -3.3, .55);
    const H = [.5, 1.6, 2.55], NAME = ['small', 'your own size', 'tall']; let level = 1, pitch = 0;
    const km = cutMesh(art('key')); km.position.y = top + .02; km.scale.set(.7, .7, 1);
    const key = thing(R, { id: 'key', name: 'the key', node: km, x: WX, z: -3.4, solid: false, hang: true, fixed: true, lookable: false, reach: 2.2, far: 'Something on top of the wardrobe.',
      use() { if (level < 2) { Snd.tick(); caption('The key is on top of the wardrobe. Out of reach.', 4200); return; } takeKey(key, 'The key, from the top of the wardrobe.'); } });
    const dn = standing(art('door', 47), 0); dn.scale.set(.26, .26, 1);
    thing(R, { id: 'door', node: dn, x: 1.2, z: -3.4, r: .2, reach: 1.8, solid: false, lookable: false, far: 'A very small door, in the skirting board.',
      use() { if (!G.hasKey) { Snd.rattle(); caption('A very small door, with a very small lock. Locked.', 4000); return; } if (level > 0) { caption('You have the key, but you would never fit through.', 4400); return; } Snd.creak(); nextRoom(); } });
    R.onShut = () => { pitch = G.pitch; };
    R.onStep = () => { const was = level; if (pitch > .3 && level < 2) level++; else if (pitch < -.3 && level > 0) level--; if (level !== was) { R.eyeH = H[level]; R.changes = (R.changes || 0) + 1; R.grewTo = level; Snd.slide(0, 2); buzz([20, 30, 20]); R.msg = 'You are ' + NAME[level] + ' now.'; } else R.msg = ''; };
    R.onOpen = () => { if (R.msg) caption(R.msg, 3200); };
    R.debug = () => ({ level });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'I could not decide how big to make this room. So I left it to you. Mind where your eyes are when you close them.'];
      if (G.hasKey && !s.k) return ['k', 'The key. Dusty. Nobody has been that tall in here for years.'];
      if (level === 2 && !s.t) return ['t', 'Taller. Mind your head on my ceiling. I have only just painted it.'];
      if (level === 0 && !s.s) return ['s', 'Smaller. The skirting board looks rather grand from down there, I expect.'];
      if (R.n >= 5 && !R.changes && !s.h) return ['h', 'You keep looking straight ahead. There is more to a room than its walls.'];
      return null;
    };
    return R;
  }

  // Room: Eyes Narrow Shut (night). Here the eyes cannot close, only narrow: a slit of the room stays in sight. What is held in the slit stays as it is;
  // everything outside it, the House rearranges. Seven hooded paper figures stand in a ring. Three carry a piece of the key, and only narrowed eyes see
  // the glint in the hood. Each narrowing, a carrier that is not in the slit passes its piece one place round. The door, too, shows only to narrowed eyes.
  function roomNarrow() {
    const R = newRoom('narrow'), g = R.group, W = walls(g, -4, 4, -4.5, 4); R.noCreep = true; R.squint = true;
    shell(g, -4, 4, -4.5, 4, Tex.wall7);
    W.w(art('windowMoon'), 1.6, .95); W.w(art('longClock', 3), -2.2, 0); W.e(art('windowMoon'), -1.4, .95); W.e(art('sconce'), 1.6, 1.9); W.s(art('coatHooks'), -1.8, 1.0); W.s(art('sconce'), 1.6, 1.9); W.n(art('sconce'), -2.6, 1.9); W.n(art('picture', 3), -.6, 1.7);
    lay(g, art('rug'), 0, .008, -.5, 0); deco(g, art('candle'), 0, 0, -.5, 0); pendant(g, 0, -.5);
    lights(g, { spot: [.3, 2.95, .8, 0, 0, -.6, 1.2, 1.1], points: [[0, 1.4, -.5, 0xf1b765, 1.0, 8]], amb: .5 });
    R.walk = [{ x0: -3.5, x1: 3.5, z0: -4.0, z1: 3.6 }]; R.start = { x: 0, z: 3.3, yaw: 0 }; R.fog = [8, 26];
    const N = 7, RAD = 2.3, CX = 0, CZ = -.5, at = i => { const a = i / N * Math.PI * 2; return [CX + Math.sin(a) * RAD, CZ - Math.cos(a) * RAD]; };
    let carry = [1, 3, 5], got = 0, strikes = 0, door;
    const figs = []; for (let i = 0; i < N; i++) {
      const n = new T.Group(), plain = cutMesh(art('hood', 0), true), lit = cutMesh(art('hood', 1), false); lit.visible = false; n.add(plain); n.add(lit);
      const p = at(i); const t = thing(R, { id: 'hood' + i, name: 'a hooded figure', node: n, x: p[0], z: p[1], r: .34, reach: 1.5, fixed: true, lookable: false, far: 'A figure in a paper cloak. The hood is folded shut over the face.', plain, lit,
        use() {
          if (B.phase !== 'open') return;
          const k = carry.indexOf(i);
          if (k >= 0) { carry.splice(k, 1); got++; Snd.ping(); buzz(20); if (got >= 3) { G.hasKey = true; $('inv').classList.add('on'); caption('The third piece. They fit. A whole key. Now find the door.', 4600); } else caption('A piece of a key, out of the sleeve. ' + got + ' of 3.', 4200); return; }
          strikes++; Snd.rattle(); buzz([40, 40, 80]);
          if (strikes >= 3) { G.mode = 'caught'; G.walk = null; Snd.sting(); setTimeout(() => forceDark(5.5, () => { G.caught++; loadRoom(G.ix); G.mode = 'moving'; }, 'Three empty sleeves. They have closed the circle. We shall begin again.'), 500); return; }
          caption('An empty sleeve. All seven hoods turn towards you. ' + strikes + ' of 3.', 4400);
        } }); figs.push(t);
    }
    { const n = standing(art('door', 62), 0), grab = new T.Mesh(new T.BoxGeometry(1.1, 2.2, .3), new T.MeshBasicMaterial({ visible: false })); grab.position.y = 1.1;
      const gn = new T.Group(); gn.add(n); gn.add(grab); n.visible = false;
      door = thing(R, { id: 'door', node: gn, vis: n, x: 2.4, z: -4.0, r: .4, reach: 1.8, solid: false, lookable: false, hitNodes: [grab],
        use() { if (B.phase !== 'open') return; if (!R.seenDoor) { caption('Wallpaper. Nothing here that wide eyes can see.', 3600); return; } if (!G.hasKey) { Snd.rattle(); caption('The door only narrowed eyes can see. Locked. Three of the figures hold the key between them.', 4600); return; } Snd.creak(); nextRoom(); } }); }
    const inSlit = (x, z) => { const dx = x - G.x, dz = z - G.z, d = Math.hypot(dx, dz) || 1; let a = Math.atan2(-dx, -dz) - G.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); return Math.abs(a) < .3 && Math.abs(G.pitch - Math.atan2(1.25 - 1.6, d)) < .2; };
    R.onOpen = () => {   // v5.0: the pieces pass on as the eyes open wide, so what you saw through the slit is already out of date, except the one you held
      R.passed = 0; const next = carry.map(c => inSlit(figs[c].x, figs[c].z) ? c : (c + 1) % N);
      next.forEach((c, k) => { if (next.indexOf(c) !== k || (c !== carry[k] && carry.indexOf(c) >= 0 && next[carry.indexOf(c)] === c)) next[k] = carry[k]; });
      next.forEach((c, k) => { if (c !== carry[k]) R.passed++; }); carry = next; if (R.passed) Snd.slide(0, 3);
    };
    R.tick = () => {
      const narrow = !B.forced && (B.phase === 'shut' || B.phase === 'closing'); document.body.classList.toggle('narrow', !B.forced);
      figs.forEach((t, i) => { t.node.rotation.y = Math.atan2(G.x - t.x, G.z - t.z); const on = narrow && carry.indexOf(i) >= 0; t.lit.visible = on; t.plain.visible = !on; });
      door.vis.visible = narrow; if (narrow && B.phase === 'shut' && inSlit(door.x, door.z)) R.seenDoor = true;
      if (!R.told && G.mode === 'play' && B.phase === 'open') { R.told = true; hint('Hold the eye to narrow your eyes. Drag with another finger to look round while they are narrowed.', 9000); }
    };
    R.debug = () => ({ carry: carry.slice(), got, strikes, seen: !!R.seenDoor });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'Eyes narrow shut. In this room you may not close them. Only narrow them. What you hold in the slit stays as it is. Everything else, I rearrange.'];
      if (G.hasKey && !s.k) return ['k', 'A whole key. Now find a door. There is one. Wide eyes will not show it to you.'];
      if (got && !s.p) return ['p', 'One piece. They pass the rest along, one place to the left hand, the moment your eyes go wide. All but the one you were holding in the slit.'];
      if (strikes && !s.s) return ['s', 'Empty. They do not care to be touched for nothing. Narrow your eyes and look for the glint first.'];
      if (R.n >= 4 && !got && !s.h) return ['h', 'Look slowly round the circle while your eyes are narrow. Some of them have something bright in the hood.'];
      return null;
    };
    return R;
  }
  // Room: the concertina (day). Fold, harder. A strip of ten squares laid over a drop, three pieces of one key along it, two black squares.
  // Fold at a crease and everything beyond it lands as far this side of the crease as it lay beyond it; the strip ends there from then on.
  // Pieces on squares 3, 6, 8; black squares 2 and 4; creases after squares 0, 1, 4, 5, 7 (signs A to E). The one way: C, then B, then A.
  function roomFan() {
    const R = newRoom('fan'), g = R.group, W = walls(g, -3, 3, -9.4, 4), F = folder(); R.noCreep = true;
    shell(g, -3, 3, -9.4, 4, Tex.wall2);
    W.w(art('windowMoon'), 2.2, .95); W.w(art('windowMoon'), -4.0, .95); W.w(art('windowMoon'), -7.6, .95); W.e(art('windowMoon'), 1.0, .95); W.e(art('windowMoon'), -5.8, .95); W.e(art('picture', 3), -2.6, 1.6); W.n(art('sconce'), -1.6, 1.9); W.n(art('sconce'), 1.6, 1.9); W.n(art('picture', 1), 0, 1.7); W.s(art('picture', 4), -2.0, 1.5); W.s(art('coatHooks'), 2.0, 1.0);
    pendant(g, 0, 1.6); pendant(g, 0, -5.4); lay(g, art('runner'), 0, .009, 1.6, 0); deco(g, art('plant'), -2.6, 0, 3.4, .5); deco(g, art('stool'), 2.4, 0, 3.0, -.3, true);
    lights(g, { spot: [0, 2.95, 2.6, 0, 0, -3.2, 1.1, 1.2], points: [[0, 2.2, 1.4, 0xf1b765, .8, 7], [0, 2.2, -5.4, 0xf1b765, .9, 9]], amb: .6 });
    R.walk = [{ x0: -2.6, x1: 2.6, z0: -.75, z1: 3.2 }]; R.start = { x: 0, z: 2.0, yaw: 0 }; R.fog = [14, 38];
    const pit = new T.Mesh(new T.PlaneGeometry(6, 8.4), new T.MeshBasicMaterial({ color: 0x0a0806 })); pit.rotation.x = -H2; pit.position.set(0, .011, -5.2); g.add(pit);
    const N = 10, CS = .7, cz = k => -1.5 - CS * k, HOLES = [2, 4], CR = [0, 1, 4, 5, 7], P0 = [3, 6, 8], NAME = ['A', 'B', 'C', 'D', 'E'], PX = [-.42, 0, .42];
    const paperM = new T.MeshBasicMaterial({ color: 0xe6dcc3 }), paper2M = new T.MeshBasicMaterial({ color: 0xcdbf9f }), holeM = new T.MeshBasicMaterial({ color: 0x15100d }), creaseM = new T.MeshBasicMaterial({ color: 0xa2472a }), edgeM = new T.MeshBasicMaterial({ color: 0xb4a48c });
    const cells = []; for (let k = 0; k < N; k++) { const m = new T.Mesh(new T.PlaneGeometry(1.5, CS - .03), HOLES.indexOf(k) >= 0 ? holeM : k % 2 ? paper2M : paperM); m.rotation.x = -H2; m.position.set(0, .016, cz(k)); g.add(m); cells.push(m); if (k) { const e = new T.Mesh(new T.PlaneGeometry(1.5, .012), edgeM); e.rotation.x = -H2; e.position.set(0, .017, cz(k) + CS / 2); m.userData.edge = e; g.add(e); } }
    const lines = CR.map((k, i) => { const m = new T.Mesh(new T.PlaneGeometry(1.5, .05), creaseM); m.rotation.x = -H2; m.position.set(0, .018, cz(k) - CS / 2); g.add(m); return m; });
    const tabs = CR.map((k, i) => foldTab(R, i, [-1.3, 1.3, -2.3, 2.3, -.98][i], cz(k) - CS / 2, 0, { text: 'FOLD ' + NAME[i], reach: 14, far: null, sc: 1.2 }));   // spread so no sign hides another from the near floor
    const page = new T.Mesh(new T.PlaneGeometry(1.5, 1), new T.MeshBasicMaterial({ color: 0xe6dcc3, side: T.DoubleSide, transparent: true, opacity: .93 })), pageG = new T.Group(); page.rotation.x = -H2; pageG.add(page); pageG.visible = false; g.add(pageG);
    let end = N - 1, pos = P0.slice(), got = [false, false, false], n = 0;
    const bits = P0.map((p, i) => { const kn = new T.Group(), km = cutMesh(art('key')); km.position.y = .5; km.scale.set(.5, .5, 1); kn.add(km); const st = new T.Mesh(new T.BoxGeometry(.16, .48, .16), mat(Tex.wood)); st.position.y = .24; kn.add(st);
      const t = thing(R, { id: 'bit' + i, name: 'a piece of the key', node: kn, x: PX[i], z: cz(p), solid: false, fixed: true, lookable: false, reach: 1.9, far: 'A piece of a key, out on the strip. Fold it nearer.',
        use() { if (got[i]) return; if (pos[i] !== 0) { caption('Out of reach. It has to land on the nearest square.', 3600); return; }
          got[i] = true; n++; kn.visible = false; t.gone = true; Snd.ping(); buzz(20);
          if (n >= 3) { G.hasKey = true; $('inv').classList.add('on'); caption('The third piece. They fit. A whole key. The door is behind you.', 4600); } else caption('A piece of the key. ' + n + ' of 3.', 3600); } }); return t; });
    const lay0 = () => { cells.forEach((m, k) => { m.visible = k <= end; if (m.userData.edge) m.userData.edge.visible = k <= end; }); lines.forEach((m, i) => { m.visible = CR[i] < end; }); tabs.forEach((t, i) => { t.node.visible = CR[i] < end; }); bits.forEach((t, i) => { t.z = cz(pos[i]); t.node.position.z = t.z; t.node.visible = !got[i]; t.gone = got[i]; }); };
    const reset = () => { end = N - 1; pos = P0.slice(); got = [false, false, false]; n = 0; G.hasKey = false; $('inv').classList.remove('on'); lay0(); };
    thing(R, { id: 'door', node: standing(art('door', 63), Math.PI), x: 0, z: 3.55, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!G.hasKey) { Snd.rattle(); caption('Locked. The key is in three pieces, out on the strip. You have ' + n + '.', 4000); return; } Snd.creak(); nextRoom(); } });
    R.onStep = () => {
      const pk = R.pick; R.pick = null; R.msg = ''; if (pk == null || G.hasKey) return;
      const k = CR[pk]; if (k >= end) return;
      const was = end; let lost = false, near = 0; R.folds = (R.folds || 0) + 1; Snd.slide(0, 3); buzz([20, 40, 20, 40, 20]);
      pos = pos.map((p, i) => { if (got[i] || p <= k) return p; const q = 2 * k + 1 - p; if (HOLES.indexOf(q) >= 0) lost = true; return q; }); end = k;
      const zc = cz(k) - CS / 2, len = (was - k) * CS; pageG.position.set(0, .03, zc); page.scale.y = len; page.position.z = -len / 2; pageG.visible = true; F.go('page', x => { pageG.rotation.x = x; pageG.visible = x > .01; }, 1.5, 0);
      if (lost) { R.lostN = (R.lostN || 0) + 1; reset(); R.msg = 'A piece landed on a black square and fell through. The House lays the strip out again and puts every piece back.'; return; }
      lay0(); pos.forEach((p, i) => { if (!got[i] && p === 0) near++; });
      if (!CR.some(c => c < end) && pos.some((p, i) => !got[i] && p !== 0)) { R.stuckN = (R.stuckN || 0) + 1; reset(); R.msg = 'No crease left, and a piece still out of reach. The House lays the strip out again and puts every piece back.'; return; }
      R.msg = 'The strip folded back on itself at ' + NAME[pk] + '. ' + (near ? (near === 1 ? 'A piece is' : near + ' pieces are') + ' on the nearest square. Take ' + (near === 1 ? 'it.' : 'them.') : 'Nothing is in reach yet.');
    };
    R.onOpen = () => { if (R.msg) caption(R.msg, 5600); };
    R.tick = () => { F.tick(); tabTick(R); };
    R.debug = () => ({ pos: pos.slice(), end, got: got.slice(), n });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'A long strip of me, laid over a drop. Three pieces of one key lie along it. Choose a crease and close your eyes. Everything beyond it folds back towards you, and lands as far this side of the crease as it lay beyond. What lands on a black square is gone. What lands on the nearest square is yours.'];
      if (G.hasKey && !s.k) return ['k', 'A whole key. The door is behind you. I shall iron the strip flat when you have gone.'];
      if (R.lostN && !s.l) return ['l', 'Through a black square. I have put them all back. Count the squares before you choose.'];
      if (R.stuckN && !s.u) return ['u', 'Folded right up, and a piece left behind in the pleats. Order matters, with folding.'];
      if (n && !s.p) return ['p', 'One piece. The others have moved too, you will notice. A fold moves everything beyond it.'];
      if ((R.lostN || 0) + (R.stuckN || 0) >= 3 && !s.h) return ['h', 'A piece that lies one square beyond a crease lands one square this side of it. Two beyond, two this side.'];
      return null;
    };
    lay0();
    return R;
  }
  // Room: Catatonic (day). Thomas's room: cats everywhere, all of them paper and perfectly still, except one. Only the real cat moves, and only
  // while your eyes are shut. Pet the one that moved, three blinks running, and it gives up the key it was sitting on. Each right answer adds paper cats.
  function roomCatatonic() {
    const R = newRoom('catatonic'), g = R.group, W = walls(g, -4, 4, -4, 4.2), CAT = art('cat'); R.noCreep = true; R.noFold = true;   // v8.4: the unfold where the real cat landed gave it away
    shell(g, -4, 4, -4, 4.2, Tex.wall6);
    W.w(art('windowMoon'), -1.4, .95); W.w(art('picture', 3), 1.8, 1.6); W.e(art('windowMoon'), 1.2, .95); W.e(art('picture', 5), -1.8, 1.6); W.n(art('sconce'), -2.6, 1.9); W.n(art('sconce'), 2.6, 1.9); W.s(art('sofa'), -1.6, 0); W.s(art('picture', 1), 2.0, 1.5);
    pendant(g, 0, 0); lay(g, art('rug'), 0, .009, -.4, 0); deco(g, art('plant'), 3.5, 0, 3.6, -.5); deco(g, art('armchair'), -3.2, 0, 2.4, .6, true);
    lights(g, { spot: [0, 2.95, 2.4, 0, 0, -1.2, 1.2, 1.2], points: [[0, 2.2, 0, 0xf1b765, .9, 9]], amb: .62 });
    R.walk = [{ x0: -3.6, x1: 3.6, z0: -3.2, z1: 3.6 }]; R.start = { x: 0, z: 3.3, yaw: 0 }; R.fog = [12, 34];
    const SPOTS = [[-3.2, -3.4], [-2.1, -3.0], [-1.0, -3.5], [.2, -3.1], [1.3, -3.5], [2.4, -3.0], [3.3, -3.4], [-3.3, -1.6], [-1.9, -1.4], [-.5, -1.8], [.9, -1.3], [2.2, -1.7], [3.3, -1.2], [-2.8, .2], [-1.2, .4], [1.4, .3], [2.9, .5]];
    const cats = [], used = () => cats.filter(c => c.on).map(c => c.s), free = () => SPOTS.map((p, i) => i).filter(i => used().indexOf(i) < 0), pick = a => a[Math.random() * a.length | 0];
    let real = -1, moved = -1, right = 0;
    const put = (c, s) => { c.s = s; c.t.x = SPOTS[s][0]; c.t.z = SPOTS[s][1]; c.t.node.position.set(c.t.x, 0, c.t.z); c.m.scale.x = (s * 7 + c.i) % 2 ? -1 : 1; };
    const add = () => { const c = cats.find(c => !c.on), f = free(); if (!c || !f.length) return; c.on = true; c.t.gone = false; c.t.node.visible = true; c.m.rotation.x = 0; put(c, pick(f)); };
    for (let i = 0; i < 15; i++) { const n = new T.Group(), m = cutMesh(CAT); n.add(m); const c = { i, m, on: false, s: -1 };
      c.t = thing(R, { id: 'puss' + i, name: 'a cat', node: n, x: 0, z: 9, solid: false, fixed: true, lookable: false, reach: 2.0, far: 'A cat, sitting perfectly still.',
        use() { if (G.hasKey) { caption('It lets you. It has nothing left to hide.', 3200); return; }
          if (i !== moved) { m.rotation.x = -1.45; right = 0; R.wrongN = (R.wrongN || 0) + 1; Snd.flick(0); caption(moved < 0 ? 'Paper. It falls over. None of them has moved yet: shut your eyes first.' : 'Paper. It falls over. That one did not move. Start again: three in a row.', 4400); return; }
          moved = -1; right++; G.cats = G.cats || {}; G.cats.n = (G.cats.n || 0) + 1; Snd.tick(); buzz([12, 40, 12, 40, 12]);
          if (right >= 3) { G.hasKey = true; $('inv').classList.add('on'); Snd.ping(); caption('Warm. It purrs, stands up and stretches. It was sitting on the key.', 4600); save(); return; }
          add(); add(); caption('Warm. That is the real one. ' + right + ' of 3. More paper cats unfold around the room.', 4400); } });
      c.t.gone = true; n.visible = false; cats.push(c); }
    for (let i = 0; i < 8; i++) add(); real = 3;
    thing(R, { id: 'door', node: standing(art('door', 84), 0), x: 0, z: -3.75, r: .4, reach: 1.9, solid: false, lookable: false,
      use() { if (!G.hasKey) { Snd.rattle(); caption('Locked. One of these cats is sitting on the key.', 4000); return; } Snd.creak(); nextRoom(); } });
    R.onStep = () => { cats.forEach(c => { c.m.rotation.x = 0; }); if (G.hasKey) return; const f = free(); if (!f.length) return; put(cats[real], pick(f)); moved = real; R.movesN = (R.movesN || 0) + 1; };
    R.debug = () => ({ real, moved, right, n: cats.filter(c => c.on).length, spot: cats[real].s });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'I made you some cats. I could not stop. They are paper and they keep perfectly still. One of them is not paper. It only moves when nobody is looking. It is sitting on your key.'];
      if (G.hasKey && !s.k) return ['k', 'It gave you the key. It has never given me anything.'];
      if (R.wrongN >= 2 && !s.h) return ['h', 'Look at where they all are. Close your eyes. Look again. One of them is somewhere else. Pet that one before you close your eyes again.'];
      if (right && !s.p) return ['p', 'More cats. I am sorry. I am not sorry.'];
      return null;
    };
    return R;
  }
  // Room: Blink Floyd (night). Thomas's room: a paper pig on a string, a brick wall the House is still building, a prism and its rainbow, a bed
  // adrift near the ceiling. Each blink the gap in the wall gains a course and the pig drifts up a notch, except where the rainbow falls: there
  // a course comes off, or the pig comes down. Five courses seal the gap and everything starts again. Gap twice, pig three times, key, gap twice.
  function roomFloyd() {
    const R = newRoom('floyd'), g = R.group, tex = Tex.wall3, W = walls(g, -3.5, 3.5, -6, 4.4); R.noCreep = true;
    shell(g, -3.5, 3.5, -6, 4.4, tex);
    W.e(art('windowMoon'), 2.6, .95); W.e(art('windowMoon'), -3.8, .95); W.w(art('windowMoon'), -3.8, .95); W.e(art('longClock', 3), .2, 0); W.s(art('longClock', 7), -2.4, 0); W.s(art('longClock', 11), 2.4, 0); W.s(art('picture', 2), 0, 1.6); W.n(art('sconce'), -2.0, 1.9); W.n(art('sconce'), 2.0, 1.9);
    pendant(g, 0, 1.4); lay(g, art('runner'), 0, .009, 2.2, 0); deco(g, art('crate'), 2.9, 0, 3.7, -.3, true); deco(g, art('sack'), -3.0, 0, -.9, .3, true);
    lights(g, { spot: [0, 2.95, 2.6, 0, 0, -1.6, 1.15, 1.2], points: [[0, 2.2, 1.4, 0xf1b765, .9, 8], [0, 2.2, -4.2, 0xf1b765, .8, 7], [-3.0, 1.2, 1.0, 0xffffff, .5, 4]], amb: .5 });
    const WZ = -1.6, CH = .36, gap = { x0: -.45, x1: .45, z0: WZ - .45, z1: WZ + .45, off: true };
    R.walk = [{ x0: -3.1, x1: 3.1, z0: WZ + .4, z1: 4.0 }, gap, { x0: -3.1, x1: 3.1, z0: -5.5, z1: WZ - .4 }]; R.start = { x: 0, z: 3.2, yaw: 0 }; R.fog = [12, 34];
    const bm = [0xefebe2, 0xe6e1d5, 0xf4f1ea].map(c => new T.MeshPhongMaterial({ color: c, specular: 0, shininess: 0 })), mortar = new T.MeshPhongMaterial({ color: 0x8f8a80, specular: 0, shininess: 0 });   // v8.3: white brick (Thomas), off-white card with grey mortar
    const brick = (x, c, w) => { const m = new T.Mesh(new T.BoxGeometry(w - .03, CH - .04, .24), bm[(Math.round(x * 7) + c * 2 + 30) % 3]); m.position.set(x, c * CH + CH / 2, WZ); m.castShadow = true; g.add(m); return m; };
    // the wall either side of the gap, left unfinished: the top steps down towards the middle
    [-1, 1].forEach(sd => { for (let c = 0; c < 7; c++) { const off = c % 2 ? .3 : 0; for (let x = .6 + off; x < 3.5; x += .6) { const top = sd < 0 ? (x > 2.2 ? 7 : x > 1.3 ? 6 : 4) : (x > 2.6 ? 6 : x > 1.5 ? 5 : 3); if (c >= top) continue; const w = Math.min(.6, 3.5 - x); brick(sd * (x + w / 2), c, w); } if (off) brick(sd * .75, c, .3); }
      const bed = new T.Mesh(new T.BoxGeometry(2.9, .03, .26), mortar); bed.position.set(sd * 2.05, .015, WZ); g.add(bed); });
    deco(g, art('crate'), -2.6, 0, WZ + .7, .2, true); const spare = [[-1.9, .1], [-1.75, .46], [2.2, .1]].map(p => { const m = new T.Mesh(new T.BoxGeometry(.57, .3, .22), bm[1]); m.position.set(p[0], p[1] > .2 ? .47 : .16, WZ + 1.0 + p[1] * .3); m.rotation.y = p[0] * .3; g.add(m); return m; });
    const courses = []; for (let c = 0; c < 5; c++) { const a = brick(-.3, c, .6), b = brick(.3, c, .6); if (c % 2) { a.position.x = -.15; b.position.x = .45; } courses.push([a, b]); }
    // the lamp, the prism and the colours
    const PX = -1.3, PZ0 = .2, PY = 1.08, stand = new T.Mesh(new T.BoxGeometry(.2, .9, .2), mat(Tex.wood)); stand.position.y = .45;
    const pn = new T.Group(); pn.add(stand); const pr = new T.Mesh(new T.CylinderGeometry(.17, .17, .3, 3), new T.MeshBasicMaterial({ color: 0xf4f1e6, transparent: true, opacity: .82 })); pr.position.y = PY; pn.add(pr);
    const beam = new T.Mesh(new T.BoxGeometry(PX + 3.45, .03, .03), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .85 })); beam.position.set((PX - 3.45) / 2, PY, PZ0); g.add(beam); W.w(art('sconce'), PZ0, PY - .25);
    const rain = new T.Group(); [0xd64541, 0xe98b39, 0xe9d24a, 0x58a55c, 0x4a78c2, 0x7a55a8].forEach((c, i) => { const b = new T.Mesh(new T.BoxGeometry(.035, .028, 1), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .85 })); b.geometry.translate(0, 0, .5); b.rotation.x = (i - 2.5) * .011; b.position.y = (2.5 - i) * .012; rain.add(b); }); rain.position.set(PX, PY, PZ0); g.add(rain);
    const AIM = ['the far wall', 'the gap in the bricks', 'the pig']; R.aim = 0;
    thing(R, { id: 'prism', name: 'the prism', node: pn, x: PX, z: PZ0, solid: false, fixed: true, lookable: false, reach: 2.6, far: 'A glass prism on a stand, with a lamp shining through it.',
      use() { R.aim = (R.aim + 1) % 3; R.turns = (R.turns || 0) + 1; Snd.tick(); buzz(10); caption('You turn the prism. The colours fall on ' + AIM[R.aim] + ' now.', 3400); } });
    // the pig, and the key on its string
    const PGX = 1.25, PGZ = -.4, HY = [.95, 1.35, 1.7, 2.02], pgn = new T.Group(), pm = cutMesh(art('pig')); pm.scale.x = -1; pgn.add(pm);
    const km = cutMesh(art('key'), false); km.scale.set(.75, .75, 1); km.position.set(0, -.52, .01); pgn.add(km); const str = new T.Mesh(new T.BoxGeometry(.012, .2, .012), new T.MeshBasicMaterial({ color: 0x1d1712 })); str.position.y = -.05; pgn.add(str);
    let n = 2, h = 3;
    const pig = thing(R, { id: 'pig', name: 'the pig', node: pgn, x: PGX, z: PGZ, solid: false, fixed: true, lookable: false, reach: 2.2, far: 'A paper pig, full of air, with a key tied under it.',
      use() { if (G.hasKey) { caption('A paper pig. It seems lighter without the key.', 3200); return; } if (h > 0) { caption('The key hangs under the pig, out of reach. The pig comes down for the colours.', 4200); return; }
        km.visible = false; str.visible = false; G.hasKey = true; $('inv').classList.add('on'); Snd.ping(); buzz(20); caption('The key, untied from the pig. The door is beyond the wall.', 4200); } });
    pgn.position.y = HY[h];
    const bed = cutMesh(art('bed')); bed.position.set(-1.9, 1.75, -4.4); bed.rotation.z = .12; g.add(bed);
    thing(R, { id: 'door', node: standing(art('door', 77), 0), x: 0, z: -5.55, r: .4, reach: 1.8, solid: false, lookable: false, far: 'The door, on the far side of the bricks.',
      use() { if (!G.hasKey) { Snd.rattle(); caption('Locked. The key is tied under the pig.', 4000); return; } Snd.creak(); nextRoom(); } });
    const lay0 = () => { courses.forEach((p, c) => { p[0].visible = p[1].visible = c < n; }); gap.off = n > 1; };
    R.onStep = () => {
      const out = [];
      if (R.aim === 1) { if (n > 0) { n--; out.push('A course came off the gap.'); } } else { n++; Snd.latch(true); out.push('The House laid another course in the gap.'); }
      if (!G.hasKey) { if (R.aim === 2) { if (h > 0) { h--; out.push(h ? 'The pig came down a little.' : 'The pig came right down. The key is in reach.'); } } else if (h < 3) { h++; out.push('The pig drifted up.'); } }
      if (n >= 5) { R.sealed = (R.sealed || 0) + 1; n = 2; if (!G.hasKey) h = 3; out.length = 0; out.push('The gap was bricked right up. The House took it down to two courses to build it again' + (G.hasKey ? '.' : ', and the pig went back to the ceiling.')); }
      lay0(); if (n > 1 && Math.abs(G.z - WZ) < .5) G.z = WZ + (G.z < WZ ? -.6 : .6);
      R.msg = out.join(' ') + (n <= 1 ? ' The gap is low enough to step through.' : '');
    };
    R.onOpen = () => { if (R.msg) caption(R.msg, 5200); };
    let t0 = 0;
    R.tick = () => { t0 += .016; const ty = HY[h] + Math.sin(t0 * 1.3) * .035; pgn.position.y += (ty - pgn.position.y) * .06; pgn.rotation.z = Math.sin(t0 * .9) * .04; bed.position.y = 1.75 + Math.sin(t0 * .7) * .06;
      const tg = R.aim === 0 ? [3.45, 1.5, .4] : R.aim === 1 ? [0, Math.max(.2, n * CH - .1), WZ + .13] : [PGX - .2, pgn.position.y + .35, PGZ]; v3.set(tg[0], tg[1], tg[2]); rain.lookAt(v3); rain.scale.z = Math.hypot(tg[0] - PX, tg[1] - PY, tg[2] - PZ0); };
    R.debug = () => ({ n, h, aim: R.aim, sealed: R.sealed || 0 });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'I am building a wall in here. One course every time you close your eyes. The door is beyond it, and the key is tied to the pig. I do not lay bricks in coloured light. The pig, on the other hand, comes down for it.'];
      if (G.hasKey && !s.k) return ['k', 'You have the key. The pig may keep the string. Now mind my wall.'];
      if (R.sealed && !s.l) return ['l', 'Finished. A whole wall, and you on the wrong side of it. I have taken it down to do again. I enjoy the work.'];
      if (R.n >= 3 && !s.b) return ['b', 'The pig is not mine. Nor is the bed. Things drift in at night. There is a great deal of room on the dark side of the ceiling.'];
      if ((R.sealed || 0) >= 2 && !s.h) return ['h', 'The colours cannot be in two places. Count the courses.'];
      return null;
    };
    lay0();
    return R;
  }
  // Room: the fold-in (night). Fold, on a wall. The far wall is a picture cut into ten strips: half a door at one end, the other half seven strips
  // along, and two halves of the Tenant in between (twice over). Each sign tucks two strips out of sight, or lets them out again. Bring the door
  // halves together (A, C and E) without ever letting a left half of the Tenant meet a right half: C must not be the first of the three.
  function roomFoldin() {
    const R = newRoom('foldin'), g = R.group, W = walls(g, -4.2, 4.2, -4, 4.4); R.noCreep = true;
    shell(g, -4.2, 4.2, -4, 4.4, Tex.wall5);
    W.w(art('windowMoon'), -1.2, .95); W.w(art('picture', 2), 2.0, 1.6); W.e(art('windowMoon'), -1.2, .95); W.e(art('longClock', 4), 2.2, 0); W.s(art('picture', 4), 1.8, 1.5); W.s(art('coatHooks'), 3.2, 1.0);
    pendant(g, 0, .6); lay(g, art('runner'), 0, .009, 1.6, 0); deco(g, art('plant'), -3.7, 0, 3.8, .5); deco(g, art('stool'), 3.5, 0, 3.4, -.3, true);
    lights(g, { spot: [0, 2.95, 1.6, 0, 1.2, -3.7, 1.2, 1.3], points: [[0, 2.2, .6, 0xf1b765, .9, 9], [0, 2.0, -2.6, 0xf1b765, .8, 7]], amb: .55 });
    R.walk = [{ x0: -3.8, x1: 3.8, z0: -.9, z1: 4.0 }]; R.start = { x: 0, z: 3.9, yaw: 0 }; R.fog = [12, 34];
    const P = 'D.T..tTd.t', PL = [1, 2, 3, 4, 5, 7], NAME = 'ABCDEF', dA = art('door', 72), tA = art('tenant'), PW = dA.W / 2, PZ = -3.74, PH = 2.6;
    const half = (a, right) => { const geo = new T.PlaneGeometry(a.W / 2, a.H), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * .5 + (right ? .5 : 0)); geo.translate(right ? -PW / 2 + a.W / 4 : PW / 2 - a.W / 4, a.H / 2 - a.pad, .012); return new T.Mesh(geo, mat(a.tex, { alphaTest: .5 })); };
    const panels = P.split('').map((c, i) => { const n = new T.Group(), b = new T.Mesh(new T.PlaneGeometry(PW - .015, PH), new T.MeshPhongMaterial({ color: i % 2 ? 0xd8ccae : 0xe6dcc3, specular: 0, shininess: 0 })); b.position.y = PH / 2; n.add(b);
      if (c !== '.') n.add(half(c === 'D' || c === 'd' ? dA : tA, c === 'd' || c === 't')); n.position.set(0, 0, PZ); g.add(n); return { n, c, tx: 0, ts: 1 }; });
    const tabs = PL.map((k, i) => foldTab(R, i, 0, -2, 0, { text: 'FOLD ' + NAME[i], reach: 14, far: null, sc: .95 }));   // each sign stands under the two strips it folds, and moves with them
    let act = PL.map(() => false), snap = true;
    const hid = i => PL.some((k, j) => act[j] && (i === k || i === k + 1));
    const meet = pair => { const v = []; for (let i = 0; i < P.length; i++) if (!hid(i)) v.push(i); for (let j = 0; j + 1 < v.length; j++) if (P[v[j]] + P[v[j + 1]] === pair) return (panels[v[j]].tx + panels[v[j + 1]].tx) / 2; return null; };
    const lay0 = () => { const v = []; for (let i = 0; i < P.length; i++) if (!hid(i)) v.push(i); let edge = -v.length * PW / 2;
      panels.forEach((p, i) => { if (hid(i)) { p.tx = edge; p.ts = .001; } else { p.tx = edge + PW / 2; p.ts = 1; edge += PW; } });
      let rank = 0; tabs.forEach((t, i) => { t.tx = (panels[PL[i]].tx + panels[PL[i] + 1].tx) / 2; const on = !R.whole && (act[i] || !PL.some((k, j) => act[j] && Math.abs(k - PL[i]) < 2)); t.node.visible = on; t.gone = !on; if (on) { t.z = [-2.6, -1.9, -1.2][rank++ % 3]; t.node.position.z = t.z; } }); };   // a sign that cannot fold just now is put away; the rest stand in three rows so none hides its neighbour
    const ten = thing(R, makeTenant(R, 0, PZ + .7)); ten.lookable = false; ten.active = false; ten.fixed = true; ten.solid = false; ten.node.visible = false;
    const dn = new T.Group(), db = new T.Mesh(new T.BoxGeometry(dA.W, dA.H, .12), new T.MeshBasicMaterial({ visible: false })); db.position.y = dA.H / 2; dn.add(db);
    const door = thing(R, { id: 'door', name: 'the door', node: dn, x: 0, z: PZ + .08, r: .4, reach: 3.4, solid: false, fixed: true, lookable: false, far: 'A door, made of two halves.', use() { if (!R.whole) return; Snd.creak(); nextRoom(); } }); door.gone = true;
    const reset = () => { act = PL.map(() => false); lay0(); };
    R.onStep = () => {
      const i = R.pick; R.pick = null; R.msg = ''; if (i == null || R.whole) return;
      if (!act[i] && PL.some((k, j) => act[j] && Math.abs(k - PL[i]) < 2)) return;
      act[i] = !act[i]; R.folds = (R.folds || 0) + 1; Snd.slide(0, 3); buzz([20, 40, 20, 40, 20]); lay0();
      const tx = meet('Tt'), dx = meet('Dd');
      if (tx != null) {
        if (fright()) { snap = true; ten.x = tx; ten.node.position.x = tx; ten.node.visible = true; ten.active = true; R.tenant = ten; B.caught = true; return; }
        R.lodgerN = (R.lodgerN || 0) + 1; reset(); R.msg = 'Two halves of the tall figure met and made it whole. It bowed, and the House let every fold out again.'; return; }
      if (dx != null) { R.whole = true; door.gone = false; door.x = dx; dn.position.x = dx; lay0(); R.msg = 'The two halves of the door have met. It is a whole door now. Go through it.'; return; }
      R.msg = act[i] ? 'Two strips of the wall were tucked away at ' + NAME[i] + ', and the rest closed up.' : 'The two strips at ' + NAME[i] + ' were let out again.';
    };
    R.onOpen = () => { if (R.msg) caption(R.msg, 5200); };
    R.tick = () => { tabTick(R); const k = snap ? 1 : B.phase === 'open' ? .12 : 0; snap = false; if (!k) return;
      panels.forEach(p => { p.n.position.x += (p.tx - p.n.position.x) * k; p.n.scale.x += (p.ts - p.n.scale.x) * k; p.n.visible = p.n.scale.x > .02; }); tabs.forEach(t => { t.x += (t.tx - t.x) * k; t.node.position.x = t.x; }); };
    R.debug = () => ({ act: act.map(v => v ? 1 : 0).join(''), row: P.split('').filter((c, i) => !hid(i)).join(''), whole: !!R.whole });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'That wall is a picture I cut into ten strips. Half a door at one end. The other half further along. Look at a sign and close your eyes, and I tuck two strips out of sight and close the gap. Look at it again and I let them out. Bring the door together. There are halves of something else in there too. Do not introduce them to each other.'];
      if (R.whole && !s.k) return ['k', 'A door, out of two halves and a little folding. It was always there. So was the rest of it.'];
      if (R.lodgerN && !s.l) return ['l', 'You made him whole. He was so pleased. I have let it all out again.'];
      if (R.folds >= 5 && !R.whole && !s.h) return ['h', 'Three folds bring the door together. Look at what each one leaves side by side before you choose which comes first.'];
      return null;
    };
    lay0();
    return R;
  }
  // Room: the paper path (dawn). Fold, with you walking the result. A strip of ten squares over a drop, three of them missing; the door stands on the
  // far square and the Tenant on the one before it. Folding at a crease lays everything beyond it back over this side: paper landing on a hole
  // mends it, and the door and the Tenant ride their squares. The far part may not be longer than the near part. Unique order: D, C, B.
  function roomPath() {
    const R = newRoom('path'), g = R.group, W = walls(g, -3, 3, -9.4, 4), F = folder(); R.noCreep = true;
    shell(g, -3, 3, -9.4, 4, Tex.wall7);
    W.w(art('windowMoon'), 1.6, .95); W.w(art('windowMoon'), -3.4, .95); W.w(art('picture', 2), -6.6, 1.6); W.e(art('windowMoon'), 2.4, .95); W.e(art('windowMoon'), -4.8, .95); W.e(art('picture', 5), -1.4, 1.6); W.n(art('sconce'), -1.8, 1.9); W.n(art('sconce'), 1.8, 1.9); W.s(art('sofa'), -1.2, 0); W.s(art('picture', 3), 1.9, 1.5);
    pendant(g, 0, 1.4); pendant(g, 0, -5.6); lay(g, art('runner'), 0, .009, 1.4, 0); deco(g, art('plant'), 2.6, 0, 3.4, -.5);
    lights(g, { spot: [0, 2.95, 2.6, 0, 0, -3.2, 1.1, 1.2], points: [[0, 2.2, 1.4, 0xf1b765, .8, 7], [0, 2.2, -5.6, 0xf1b765, .9, 9]], amb: .62 });
    const strip = { x0: -.5, x1: .5, z0: -1.0, z1: -.9, off: true };
    R.walk = [{ x0: -2.6, x1: 2.6, z0: -.95, z1: 3.2 }, strip]; R.start = { x: 0, z: 2.0, yaw: 0 }; R.fog = [14, 38];
    const pit = new T.Mesh(new T.PlaneGeometry(6, 8.4), new T.MeshBasicMaterial({ color: 0x0a0806 })); pit.rotation.x = -H2; pit.position.set(0, .011, -5.2); g.add(pit);
    const N = 10, CS = .7, cz = k => -1.5 - CS * k, HOLES = [0, 3, 6], CR = [1, 2, 5, 7, 8], NAME = ['A', 'B', 'C', 'D', 'E'];
    const paperM = new T.MeshBasicMaterial({ color: 0xe6dcc3 }), paper2M = new T.MeshBasicMaterial({ color: 0xcdbf9f }), holeM = new T.MeshBasicMaterial({ color: 0x15100d }), creaseM = new T.MeshBasicMaterial({ color: 0xa2472a });
    const cells = []; for (let k = 0; k < N; k++) { const m = new T.Mesh(new T.PlaneGeometry(1.5, CS - .03), paperM); m.rotation.x = -H2; m.position.set(0, .016, cz(k)); g.add(m); cells.push(m); }
    const lines = CR.map(k => { const m = new T.Mesh(new T.PlaneGeometry(1.5, .05), creaseM); m.rotation.x = -H2; m.position.set(0, .018, cz(k) - CS / 2); g.add(m); return m; });
    const tabs = CR.map((k, i) => foldTab(R, i, [-1.0, 1.0, -2.3, 2.3, -.98][i], cz(k) - CS / 2, 0, { text: 'FOLD ' + NAME[i], reach: 14, far: null, sc: 1.2 }));
    const page = new T.Mesh(new T.PlaneGeometry(1.5, 1), new T.MeshBasicMaterial({ color: 0xe6dcc3, side: T.DoubleSide, transparent: true, opacity: .93 })), pageG = new T.Group(); page.rotation.x = -H2; pageG.add(page); pageG.visible = false; g.add(pageG);
    const start = () => ({ end: N - 1, solid: cells.map((m, k) => HOLES.indexOf(k) < 0), d: N - 1, b: N - 2 });
    const fold = (s, k) => { if (k >= s.end || s.end - k > k + 1) return null; const solid = s.solid.slice(0, k + 1), mv = p => p > k ? 2 * k + 1 - p : p; for (let p = k + 1; p <= s.end; p++) if (s.solid[p]) solid[2 * k + 1 - p] = true; return { end: k, solid, d: mv(s.d), b: mv(s.b) }; };
    const won = s => s.b > s.d && s.solid.slice(0, s.d).every(v => v);
    const canWin = s => won(s) || CR.some(k => { const t = fold(s, k); return t && t.b !== 0 && canWin(t); });
    let S = start();
    const ten = thing(R, makeTenant(R, .45, cz(S.b))); ten.lookable = false; ten.active = false; ten.fixed = true; ten.solid = false;
    const door = thing(R, { id: 'door', node: standing(art('door', 71), 0), x: 0, z: cz(S.d), r: .4, reach: 1.9, solid: false, lookable: false, far: 'The door, out on the strip. The way to it is not whole.',
      use() { if (!won(S)) { Snd.rattle(); caption(S.b <= S.d ? 'Something tall stands between you and the door.' : 'There is a hole in the strip between you and the door.', 4000); return; } Snd.creak(); nextRoom(); } });
    const lay0 = () => {
      cells.forEach((m, k) => { m.visible = k <= S.end; m.material = !S.solid[k] ? holeM : k % 2 ? paper2M : paperM; }); const w = won(S);
      lines.forEach((m, i) => { m.visible = CR[i] < S.end && !w; }); tabs.forEach((t, i) => { t.node.visible = CR[i] < S.end && !w; t.gone = !t.node.visible; });
      door.z = cz(S.d); door.node.position.z = door.z; ten.z = cz(S.b); ten.node.position.z = ten.z; ten.node.rotation.y = 0;
      let m = 0; while (m < S.d && m <= S.end && S.solid[m] && S.b !== m) m++;
      strip.off = m === 0; strip.z0 = cz(m - 1) - CS / 2 + .12;
    };
    const reset = () => { S = start(); lay0(); };
    R.onStep = () => {
      const pk = R.pick; R.pick = null; R.msg = ''; if (pk == null || won(S)) return;
      if (G.z < -1.0) { R.msg = 'Step off the strip first. The House will not fold it with you on it.'; return; }
      const k = CR[pk], t = fold(S, k); if (k >= S.end) return;
      if (!t) { R.longN = (R.longN || 0) + 1; R.msg = 'Nothing folded. More strip lies beyond ' + NAME[pk] + ' than this side of it, and the House will not fold a long piece over a short one.'; return; }
      const was = S.end; S = t; R.folds = (R.folds || 0) + 1; Snd.slide(0, 3); buzz([20, 40, 20, 40, 20]);
      const zc = cz(k) - CS / 2, len = (was - k) * CS; pageG.position.set(0, .03, zc); page.scale.y = len; page.position.z = -len / 2; pageG.visible = true; F.go('page', x => { pageG.rotation.x = x; pageG.visible = x > .01; }, 1.5, 0);
      if (S.b === 0 && fright()) { lay0(); R.tenant = ten; B.caught = true; return; }
      if (won(S)) { lay0(); R.whole = true; R.msg = 'The strip folded back at ' + NAME[pk] + '. The way to the door is whole.'; return; }
      if (!canWin(S)) { R.stuckN = (R.stuckN || 0) + 1; const why = S.b === S.d ? 'It is standing in the doorway now, and they will fold together from here on.' : S.b < S.d ? 'It stands between you and the door, and no crease that is left will put it behind.' : 'A hole is left that no crease can mend.'; reset(); R.msg = why + ' The House lays the strip out again.'; return; }
      lay0(); R.msg = 'The strip folded back at ' + NAME[pk] + '. ' + (S.b < S.d ? 'The tall thing is nearer than the door now.' : 'The door is nearer than the tall thing now.');
    };
    R.onOpen = () => { if (R.msg) caption(R.msg, 5600); };
    R.tick = () => { F.tick(); tabTick(R); };
    R.debug = () => ({ end: S.end, d: S.d, b: S.b, solid: S.solid.map(v => v ? 1 : 0).join(''), won: won(S) });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'A strip of me over a drop. It has holes, and the door is at the far end of it. Choose a crease and close your eyes. Everything beyond it folds back over this side. Paper that lands on a hole mends it. The door rides its square. So does my guest. I will not fold a long piece over a short one.'];
      if (R.whole && !s.k) return ['k', 'Whole. The door is at your feet. My guest is just behind it. It will not follow. It was folded, not invited.'];
      if (R.stuckN && !s.u) return ['u', 'No. I have laid it out again. A fold turns the far end round: what was last comes first.'];
      if (R.longN && !s.l) return ['l', 'Too much beyond that one. Begin further off.'];
      if (R.folds === 1 && !R.stuckN && !s.p) return ['p', 'There. The door has passed my guest. The next fold will turn them about again. It is the last fold that counts.'];
      if ((R.stuckN || 0) >= 3 && !s.h) return ['h', 'Count where the door lands. It must land on a hole to mend it, and it must end nearer than my guest.'];
      return null;
    };
    lay0();
    return R;
  }
  // Room: the folded map (night). Fold, harder. The floor is a sheet creased in nine; you keep the middle square. Look at a side's sign and blink:
  // that side folds over the middle and whatever stood on it prints one square in. The black square swallows what lands on it.
  // Key in the far left corner, the Tenant in the far right. East first (the Tenant into the hole), then north, then west.
  function roomMap() {
    const R = newRoom('map'), g = R.group, W = walls(g, -3.6, 3.6, -3.6, 3.6); R.noCreep = true;
    shell(g, -3.6, 3.6, -3.6, 3.6, Tex.wall3);
    W.w(art('windowMoon'), 0, .95); W.e(art('windowMoon'), 0, .95); W.n(art('sconce'), -2.2, 1.9); W.n(art('sconce'), 2.2, 1.9); W.n(art('picture', 1), 0, 1.8); W.s(art('coatHooks'), -2.2, 1.0);
    pendant(g, 0, 0);
    lights(g, { spot: [0, 2.95, .6, 0, 0, -.8, 1.2, 1.2], points: [[0, 2.2, 0, 0xf1b765, 1.0, 9]], amb: .52 });
    R.walk = [{ x0: -.85, x1: .85, z0: -.85, z1: .85 }]; R.start = { x: 0, z: .5, yaw: 0 }; R.fog = [10, 30];
    const creaseM = new T.MeshBasicMaterial({ color: 0xa2472a }), cx = c => (c - 1) * 2, cz = r => (r - 1) * 2;
    [-1, 1].forEach(v => { const a = new T.Mesh(new T.PlaneGeometry(6, .05), creaseM); a.rotation.x = -H2; a.position.set(0, .013, v); g.add(a); const b = new T.Mesh(new T.PlaneGeometry(.05, 6), creaseM); b.rotation.x = -H2; b.position.set(v, .013, 0); g.add(b); });
    const hole = new T.Mesh(new T.PlaneGeometry(1.9, 1.9), new T.MeshBasicMaterial({ color: 0x0a0806 })); hole.rotation.x = -H2; hole.position.set(cx(1), .012, cz(0)); g.add(hole);
    const HOLE = [1, 0];
    const kn = new T.Group(), km = cutMesh(art('key')); km.position.y = .82; km.scale.set(.7, .7, 1); kn.add(km); const st = new T.Mesh(new T.BoxGeometry(.3, .8, .3), mat(Tex.wood)); st.position.y = .4; kn.add(st);
    const key = thing(R, { id: 'key', name: 'the key', node: kn, x: cx(0), z: cz(0), solid: false, fixed: true, lookable: false, reach: 1.6, far: 'A key on a stand, on another square of the map.', use() { if (!(key.c === 1 && key.r === 1)) { caption('The key is not on your square yet.', 3400); return; } takeKey(key, 'The key. It printed across with the fold.'); } });
    const ten = thing(R, makeTenant(R, cx(2), cz(0))); ten.lookable = false; ten.active = false; ten.fixed = true;
    const trunk = { node: deco(g, art('trunk'), cx(2), 0, cz(2), .3, true), x: cx(2), z: cz(2) };
    const IT = [['key', key, 0, 0], ['ten', ten, 2, 0], ['trunk', trunk, 2, 2]]; IT.forEach(q => { q[1].c = q[2]; q[1].r = q[3]; });
    const put = (t, c, r) => { t.c = c; t.r = r; const x = cx(c) + (c === 1 && r === 1 ? (t === key ? 0 : .45) : 0), z = cz(r) + (c === 1 && r === 1 ? -.55 : 0); t.x = x; t.z = z; t.node.position.x = x; t.node.position.z = z; };
    thing(R, { id: 'door', node: standing(art('door', 63), Math.PI), x: 1.7, z: 3.15, r: .4, reach: 3.4, solid: false, lookable: false, far: 'The door, in the wall behind you.',
      use() { if (!G.hasKey) { Snd.rattle(); caption('Locked. The key is in the far left corner of the map.', 4000); return; } Snd.creak(); G.done.map = 1; nextRoom(); } });
    const SIDES = { N: { x: 0, z: -2.9, rot: 0, text: 'FOLD NORTH' }, E: { x: 2.9, z: 0, rot: -H2, text: 'FOLD EAST' }, S: { x: -.9, z: 2.9, rot: Math.PI, text: 'FOLD SOUTH' }, W: { x: -2.9, z: 0, rot: H2, text: 'FOLD WEST' } };
    Object.keys(SIDES).forEach(k => { const d = SIDES[k]; foldTab(R, k, d.x, d.z, d.rot, { text: d.text, sc: 1.25, reach: 14, far: null }); });
    const flapM = new T.MeshBasicMaterial({ color: 0xe6dcc3, side: T.DoubleSide, transparent: true, opacity: .94 }), flaps = {};
    [['N', 0, -1, 6, 2, 0, -1], ['S', 0, 1, 6, 2, 0, 1], ['W', -1, 0, 2, 6, -1, 0], ['E', 1, 0, 2, 6, 1, 0]].forEach(q => { const pg = new T.Group(), m = new T.Mesh(new T.PlaneGeometry(q[3], q[4]), flapM); m.rotation.x = -H2; m.position.set(q[5], 0, q[6]); pg.add(m); pg.position.set(q[1], .03, q[2]); pg.visible = false; g.add(pg); flaps[q[0]] = pg; });
    let flap = null, fk = 0;
    const adj = t => !t.gone && ((t.c === 1) !== (t.r === 1));
    R.onStep = () => {
      const pk = R.pick; R.pick = null; R.msg = ''; const out = [], wasAdj = adj(ten);
      if (R.lost) { R.lost = false; put(key, 0, 0); key.node.visible = true; key.gone = false; }
      if (pk != null) {
        R.folds = (R.folds || 0) + 1; Snd.slide(0, 3); buzz([20, 40, 20, 40, 20]);
        IT.forEach(q => { const t = q[1]; if (t.gone) return; let c = t.c, r = t.r;
          if (pk === 'N' && r === 0) r = 1; else if (pk === 'S' && r === 2) r = 1; else if (pk === 'W' && c === 0) c = 1; else if (pk === 'E' && c === 2) c = 1; else return;
          if (c === HOLE[0] && r === HOLE[1]) { t.gone = true; t.node.visible = false; out.push(q[0] === 'key' ? 'The key landed on the black square and fell.' : q[0] === 'ten' ? 'Something tall landed on the black square and was gone.' : 'The trunk fell through the black square.'); if (q[0] === 'key') R.lost = true; if (q[0] === 'ten') R.fell = true; return; }
          put(t, c, r);
          if (c === 1 && r === 1) { if (q[0] === 'key') { R.keyHere = true; out.push('The key is on your square.'); } else if (q[0] === 'ten') { if (fright()) { R.tenant = ten; B.caught = true; } out.push('It landed on your square.'); } else out.push('The trunk landed at your feet.'); }
          else out.push(q[0] === 'key' ? 'The key moved one square in.' : q[0] === 'ten' ? 'Something tall moved one square in. It is beside you now.' : 'The trunk moved one square in.'); });
        flap = flaps[pk]; fk = .9; Object.keys(flaps).forEach(k => { flaps[k].visible = false; });
        R.msg = 'The ' + { N: 'north', E: 'east', S: 'south', W: 'west' }[pk] + ' side was folded over the middle and opened again. ' + (out.join(' ') || 'Nothing was standing on it.');
      }
      if (wasAdj && adj(ten) && fright()) { put(ten, 1, 1); R.tenant = ten; B.caught = true; }
      if (adj(ten)) { R.tenNear = true; faceMe(ten); }
    };
    R.onOpen = () => { if (R.msg) caption(R.msg, 5600); };
    R.tick = () => {
      tabTick(R);
      if (flap) { if (B.phase === 'open') fk = Math.max(0, fk - .014); const a = fk * Math.PI, k = Object.keys(flaps).find(k => flaps[k] === flap); flap.visible = fk > .01; flap.rotation.set(k === 'N' ? a : k === 'S' ? -a : 0, 0, k === 'W' ? -a : k === 'E' ? a : 0); if (fk <= 0) { flap = null; Snd.flick(0); } }
    };
    R.debug = () => ({ key: key.gone ? 'gone' : [key.c, key.r], ten: ten.gone ? 'gone' : [ten.c, ten.r], trunk: trunk.gone ? 'gone' : [trunk.c, trunk.r], folds: R.folds || 0 });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'This floor is a map, folded in nine. You have the middle square, and you will stay on it. Look at a sign and close your eyes, and I fold that side over the middle. What stood on it prints one square in. Mind what you invite.'];
      if (G.hasKey && !s.k) return ['k', 'The key, delivered to your feet. Two folds for the key. One for the guest.'];
      if (R.fell && !s.d) return ['d', 'Folded into the hole. Tidy. I could not have done it better, and I did do it.'];
      if (R.tenNear && !ten.gone && !s.t) return ['t', fright() ? 'It is on the square beside you now. Close your eyes once more and it has you.' : 'The Lodger is beside you. He is glad of the company.'];
      if (R.lost && !s.l) return ['l', 'The key went down the hole. I have put it back in its corner. Mind which square it lands on.'];
      if (R.folds >= 3 && !R.keyHere && !s.h) return ['h', 'A corner needs two folds to reach the middle. Once sideways, once along. The order is the puzzle. And the hole is there to be used.'];
      return null;
    };
    return R;
  }
  // Room: the long stare (night). The air is dry: after six seconds open, the eyes shut on their own. On every blink the Tenant comes half
  // the distance to you. Fetch the key from the far end and get back to the door.
  function roomDry() {
    const R = newRoom('dry'), g = R.group, W = walls(g, -2.8, 2.8, -9.4, 5.6); R.noCreep = true;
    shell(g, -2.8, 2.8, -9.4, 5.6, Tex.wall3);
    W.w(art('windowMoon'), -6.6, .95); W.w(art('windowMoon'), -1.6, .95); W.w(art('windowMoon'), 3.2, .95); W.e(art('windowMoon'), -4.2, .95); W.e(art('windowMoon'), .8, .95); W.e(art('longClock', 9), 4.2, 0); W.n(art('sconce'), -1.4, 1.9); W.n(art('sconce'), 1.4, 1.9); W.s(art('picture', 2), -1.8, 1.5); W.w(art('sideboard'), .8, 0); W.e(art('picture', 4), -1.8, 1.6);
    lay(g, art('runner'), 0, .01, -6.2, 0); lay(g, art('runner'), 0, .011, -1.6, 0); lay(g, art('runner'), 0, .012, 3.0, 0); pendant(g, 0, -7.2); pendant(g, 0, -2.4); pendant(g, 0, 2.6); deco(g, art('cobweb'), 2.4, 2.2, -9.37);
    lights(g, { spot: [0, 2.95, 3.6, 0, 0, -1.6, 1.1, 1.2], points: [[0, 2.0, -8.0, 0xf1b765, .9, 7], [0, 2.2, -2.4, 0xf1b765, .7, 7], [0, 2.2, 3.0, 0xf1b765, .7, 7]], amb: .5 });
    R.walk = [{ x0: -2.4, x1: 2.4, z0: -8.9, z1: 5.0 }]; R.start = { x: 0, z: 3.6, yaw: 0 }; R.fog = [12, 34];
    const key = thing(R, { id: 'key', name: 'the key', node: hanging(art('key'), 1.22), x: 0, z: -9.2, hang: true, solid: false, fixed: true, lookable: false, reach: 1.9, far: 'A key, hanging at the far end.', use() { takeKey(key, 'The key. Now back to the door.'); } });
    const ten = thing(R, makeTenant(R, 0, -3.2)); R.tenant = ten; ten.lookable = false; ten.min = .55;
    thing(R, { id: 'door', node: standing(art('door', 48), Math.PI), x: 0, z: 5.15, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!G.hasKey) { Snd.rattle(); caption('Locked. The key hangs at the far end of the room.', 4000); return; } Snd.creak(); nextRoom(); } });
    const LIMIT = 6; let t0 = 0, last = 0, warned = false;
    let bar = $('dry'); if (!bar) { bar = document.createElement('div'); bar.id = 'dry'; bar.style.cssText = 'position:fixed;left:50%;bottom:132px;width:132px;height:6px;margin-left:-66px;border:1px solid rgba(230,220,195,.7);border-radius:3px;z-index:6;pointer-events:none;display:none'; const f = document.createElement('div'); f.style.cssText = 'height:100%;width:100%;background:rgba(230,220,195,.85)'; bar.appendChild(f); document.body.appendChild(bar); }
    R.onOpen = () => { t0 = 0; warned = false; };
    R.onStep = () => { if (!fright()) return; const d = distTo(ten); ten.step = Math.max(0, d / 2); if (approach(ten)) { faceMe(ten); Snd.drag(panOf(ten), distTo(ten)); buzz([40, 40, 90]); R.came = (R.came || 0) + 1; } };
    R.tick = () => {
      const n = now(), dt = Math.min(.1, n - (last || n)); last = n; const live = G.mode === 'play' && B.phase === 'open' && room === R;
      if (live) { t0 += dt; if (t0 > LIMIT - 2 && !warned) { warned = true; buzz(15); caption('Your eyes are stinging. They are about to shut on their own.', 2200); } if (t0 >= LIMIT) { t0 = 0; R.forcedN = (R.forcedN || 0) + 1; forceDark(1.5); } }
      bar.style.display = G.mode === 'play' && room === R ? 'block' : 'none'; bar.firstChild.style.width = Math.max(0, 100 * (1 - t0 / LIMIT)) + '%';
    };
    R.debug = () => ({ d: +distTo(ten).toFixed(1), t0: +t0.toFixed(1), forced: R.forcedN || 0 });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'Mind your eyes in here. The air is dry. They will shut on their own before long. Each time they do, my guest comes half the way to you. Only half. It is very fair.'];
      if (G.hasKey && !s.k) return ['k', 'You have the key. Now back the way you came. Past it. Give it room.'];
      if (R.came >= 2 && !s.c) return ['c', 'Half, and half again. By that sum it never quite arrives. That is the theory.'];
      return null;
    };
    return R;
  }

  // Room: yesterday's guest (dawn). A paper copy of you stands wherever you stood one blink ago. Two gates, each open only while the copy
  // stands on its loose board. Stand on a board and blink; walk to the gate and blink again.
  function roomEcho() {
    const R = newRoom('echo'), g = R.group, tex = Tex.wall7, W = walls(g, -3, 3, -7.4, 4.4); R.noCreep = true;
    shell(g, -3, 3, -7.4, 4.4, tex);
    W.w(art('windowMoon'), 2.4, .95); W.e(art('windowMoon'), 2.4, .95); W.s(art('sofa'), 0, 0); odd(R, W.s(art('picture', 1), -2.2, 1.5), { flip: true }); W.w(art('windowMoon'), -2.6, .95); W.e(art('coatHooks'), -2.6, 1.0); W.w(art('windowMoon'), -6.0, .95); odd(R, W.n(art('picture', 5), -1.8, 1.7), { flip: true });
    pendant(g, 0, 2.2); pendant(g, 0, -2.6); pendant(g, 0, -6.0); deco(g, art('plant'), 2.6, 0, 3.9, -.5);
    lights(g, { spot: [.3, 2.95, 3.0, 0, 0, -1.2, 1.2, 1.15], points: [[0, 2.2, -2.6, 0xf1b765, .8, 7], [0, 2.2, -6.0, 0xf1b765, .7, 6]], amb: .6 });
    R.start = { x: 0, z: 3.2, yaw: 0 }; R.fog = [10, 30];
    const GZ = [.2, -4.8], PL = [[-1.9, 2.6], [1.9, -2.2]], barM = new T.MeshBasicMaterial({ color: 0x4a3320 });
    const gaps = GZ.map(z => ({ x0: -.5, x1: .5, z0: z - .35, z1: z + .35, off: true }));
    R.walk = [{ x0: -2.6, x1: 2.6, z0: GZ[0] + .3, z1: 3.9 }, gaps[0], { x0: -2.6, x1: 2.6, z0: GZ[1] + .3, z1: GZ[0] - .3 }, gaps[1], { x0: -2.6, x1: 2.6, z0: -6.9, z1: GZ[1] - .3 }];
    const gates = GZ.map(z => { [1, -1].forEach(sd => { addWall(g, -3, z + .06 * sd, -.62, z + .06 * sd, tex).rotation.y = sd > 0 ? 0 : Math.PI; addWall(g, .62, z + .06 * sd, 3, z + .06 * sd, tex).rotation.y = sd > 0 ? 0 : Math.PI; });
      const lint = new T.Mesh(new T.BoxGeometry(1.3, .8, .14), mat(tex)); lint.position.set(0, 2.6, z); g.add(lint);
      const b = new T.Group(); [-.48, -.24, 0, .24, .48].forEach(x => { const m = new T.Mesh(new T.BoxGeometry(.05, 2.2, .05), barM); m.position.set(x, 1.1, 0); b.add(m); }); b.position.set(0, 0, z); g.add(b); return b; });
    PL.forEach(p => lay(g, art('board'), p[0], .012, p[1], .3));
    const en = new T.Group(); en.add(cutMesh(art('echo'))); en.visible = false;
    const echo = thing(R, { id: 'echo', name: 'your copy', node: en, x: 0, z: 9, solid: false, fixed: true, lookable: false, reach: 2.0, use() { caption('A paper copy of you. It stands where you stood the time before.', 4200); } });
    let last = [R.start.x, R.start.z]; const open = [false, false];
    const on = k => en.visible && Math.hypot(echo.x - PL[k][0], echo.z - PL[k][1]) < .75;
    thing(R, { id: 'door', node: standing(art('door', 49), 0), x: 0, z: -6.95, r: .4, reach: 1.8, solid: false, lookable: false, far: 'The door, beyond both gates.', use() { Snd.creak(); nextRoom(); } });
    R.onStep = () => {
      echo.x = last[0]; echo.z = last[1]; en.position.set(echo.x, 0, echo.z); en.visible = true; last = [G.x, G.z]; R.moves = (R.moves || 0) + 1;
      [0, 1].forEach(k => { const o = on(k); if (o !== open[k]) { open[k] = o; gaps[k].off = !o; Snd.latch(o); if (o) R.opened = (R.opened || 0) | (k + 1); } if (!o && Math.abs(G.z - GZ[k]) < .4) G.z = GZ[k] + .5; });
    };
    R.onOpen = () => { const k = open[0] && !R.t0 ? 0 : open[1] && !R.t1 ? 1 : -1; if (k >= 0) { R['t' + k] = true; caption('Your copy is standing on the loose board. The ' + (k ? 'second' : 'first') + ' gate is up. It will drop the next time you close your eyes.', 5200); } };
    R.tick = () => { gates.forEach((b, k) => { b.position.y += ((open[k] ? 2.3 : 0) - b.position.y) * .25; }); en.rotation.y = Math.atan2(G.x - echo.x, G.z - echo.z); };
    R.debug = () => ({ open, echo: [+echo.x.toFixed(1), +echo.z.toFixed(1)] });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'I kept a copy of you. It is slow. Each time you close your eyes, it goes to where you stood the time before. The loose boards only feel paper feet, I am afraid. The gates like the boards.'];
      if (G.z < GZ[1] - .3 && !s.w) return ['w', 'It would follow you out, if I let it. I shall keep it. I like to have one of everybody.'];
      if (open[0] && !s.g) return ['g', 'There. It is holding the board for you. It will let go the next time you close your eyes. Do not dawdle in the gateway.'];
      if (R.n >= 7 && !R.opened && !s.h) return ['h', 'Your copy is always one step behind you. Make use of it.'];
      return null;
    };
    return R;
  }

  // Room: The Late Reflection (dawn). A glass wall, and this time you are in it, but late: the reflection stands where you stood two blinks ago.
  // The key hangs on the hooks in the glass. The reflection takes it when it stands at those hooks, and posts it through the hatch if it
  // stands at the hatch while you hold the hatch open from the loose board. If you stand opposite it while it carries the key, it puts the key back.
  // Solve: feet by the hooks, blink; feet by the hatch, blink; anywhere else, blink; loose board, blink; take the key from the tray.
  function roomLate() {
    const R = newRoom('late'), g = R.group, MZ = -3, mz = v => 2 * MZ - v; R.noCreep = true;
    // The look. This room is a photograph of the house and not the house: your side is the negative (white line on deep blue, a blueprint),
    // the far side of the glass is the print (blue ink on silver). Same wallpaper, same furniture, same cut paper. Only the brass, the key
    // and your own door keep the house's colours.
    const NEG = [[232, 240, 244], [20, 52, 92]], POS = [[24, 48, 84], [232, 236, 240]], seen = new Map();
    const dev = (a, pos) => {
      const src = a.tex.image, k = pos ? 'p' : 'n'; let e = seen.get(a.tex); if (!e) { e = {}; seen.set(a.tex, e); } if (e[k]) return e[k];
      const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const x = c.getContext('2d'); x.drawImage(src, 0, 0);
      const d = x.getImageData(0, 0, c.width, c.height), p = d.data, P = pos ? POS : NEG;
      for (let i = 0; i < p.length; i += 4) { let t = ((p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11) / 255 - .12) / .68; t = t < 0 ? 0 : t > 1 ? 1 : t; t = t * t * (3 - 2 * t); p[i] = P[0][0] + (P[1][0] - P[0][0]) * t; p[i + 1] = P[0][1] + (P[1][1] - P[0][1]) * t; p[i + 2] = P[0][2] + (P[1][2] - P[0][2]) * t; }
      x.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.encoding = a.tex.encoding; t.anisotropy = 4;
      return (e[k] = { tex: t, W: a.W, H: a.H, pad: a.pad });
    };
    const A2 = (n, arg, pos) => dev(art(n, arg), pos), TX = (t, pos) => dev({ tex: t }, pos).tex;
    [false, true].forEach(pos => { const zc = pos ? -6.25 : .25, wt = TX(Tex.wall7, pos), za = pos ? MZ : 3.5, zb = pos ? -9.5 : MZ;
      flat(g, 6, 6.5, 0, 0, zc, rep(TX(Tex.floor, pos), 3, 3.25)); flat(g, 6, 6.5, 0, 3, zc, rep(TX(Tex.ceil, pos), 6, 6.5), true);
      addWall(g, -3, za, -3, zb, wt); addWall(g, 3, zb, 3, za, wt); if (pos) addWall(g, -3, -9.5, 3, -9.5, wt); else addWall(g, 3, 3.5, -3, 3.5, wt); });
    const brass = new T.MeshBasicMaterial({ color: 0xc39a45 }), dark = new T.MeshBasicMaterial({ color: 0x2b221b });
    [[-2.95, 1.5, .1, 3], [2.95, 1.5, .1, 3]].forEach(q => { const b = new T.Mesh(new T.BoxGeometry(q[2], q[3], .1), brass); b.position.set(q[0], q[1], MZ); g.add(b); }); [[2.95, 6], [.05, 6]].forEach(q => { const b = new T.Mesh(new T.BoxGeometry(q[1], .1, .1), brass); b.position.set(0, q[0], MZ); g.add(b); });
    const glass = new T.Mesh(new T.PlaneGeometry(6, 3), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .1, depthWrite: false })); glass.position.set(0, 1.5, MZ); g.add(glass);
    const KP = [2.2, 1.5], SP = [0, -2.2], PP = [-1.9, 2.0], near = (x, z, p) => Math.hypot(x - p[0], z - p[1]) < .8;
    const dress = mir => {
      const z = v => mir ? mz(v) : v, back = mir ? -9.47 : 3.47, br = mir ? 0 : Math.PI, a = (n, arg) => A2(n, arg, mir);
      deco(g, a('sofa'), .8, 0, mir ? -9.42 : 3.42, br, true); deco(g, a('picture', 2), -1.5, 1.5, back, br); deco(g, a('plant'), -2.6, 0, z(3.0), .5); deco(g, a('stool'), 2.5, 0, z(-.9), -.3, true); deco(g, a('vase'), 2.5, .52, z(-.9), -.3);
      lay(g, a('rug'), 0, .008, z(.6), 0); const p = hanging(a('pendant'), 2.4); p.position.set(0, 0, z(.4)); g.add(p); glow(g, 0, 2.45, z(.4), 1.5, mir ? .5 : 1);
      deco(g, a('longClock', 2), -2.97, 0, z(1.0), H2); deco(g, a('windowMoon'), 2.97, .95, z(-.2), -H2); deco(g, mir ? a('door', 61) : art('door', 61), -2.97, 0, z(-1.6), H2);
      const pl = deco(g, a('plan'), -2.97, 1.0, z(2.5), H2); if (mir) pl.scale.x = -1;
      deco(g, a('coatHooks'), 2.97, 1.05, z(KP[1]), -H2); lay(g, a('feet'), KP[0], .012, z(KP[1]), -H2); lay(g, a('feet'), SP[0], .012, z(SP[1]), mir ? Math.PI : 0); lay(g, a('board'), PP[0], .012, z(PP[1]), .3);
    };
    dress(false); dress(true);
    // its own light: plain white, so the blue stays blue and the silver stays silver
    g.add(new T.HemisphereLight(0xffffff, 0xb8c4d0, .62));
    { const sp = new T.SpotLight(0xffffff, 1.0, 16, 1.15, .65, 1.1); sp.position.set(.3, 2.95, 2.6); sp.target.position.set(0, 0, -1.0); sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024); sp.shadow.bias = -.0015; sp.shadow.camera.near = .5; sp.shadow.camera.far = 16; g.add(sp); g.add(sp.target); g.userData.lamp = sp; sp.userData.base = sp.intensity;
      [[0, 2.2, .4, .5, 7], [0, 2.2, -6.4, .8, 9]].forEach(q => { const l = new T.PointLight(0xffffff, q[3], q[4], 1.6); l.position.set(q[0], q[1], q[2]); g.add(l); }); }
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -2.6, z1: 3.1 }]; R.start = { x: .4, z: 2.6, yaw: 0 }; R.fog = [12, 32];
    // the hatch in the glass: a brass frame, a flap that lifts while the loose board is held down, and a tray on this side
    const HY = 1.0; [[0, HY + .24, .62, .05], [0, HY - .24, .62, .05], [-.29, HY, .05, .5], [.29, HY, .05, .5]].forEach(q => { const b = new T.Mesh(new T.BoxGeometry(q[2], q[3], .08), brass); b.position.set(q[0], q[1], MZ); g.add(b); });
    const flap = new T.Group(), fm = new T.Mesh(new T.BoxGeometry(.52, .44, .03), dark); fm.position.y = -.22; flap.add(fm); flap.position.set(0, HY + .22, MZ); g.add(flap);
    const tray = new T.Mesh(new T.BoxGeometry(.6, .04, .3), brass); tray.position.set(0, HY - .26, MZ + .15); g.add(tray);
    // you, in the glass, two blinks late
    const en = new T.Group(); en.add(cutMesh(A2('echo', null, true))); const hk = cutMesh(art('key')); hk.scale.set(.5, .5, 1); hk.position.set(.32, .8, .03); hk.visible = false; en.add(hk);
    const ref = thing(R, { id: 'reflection', name: 'your reflection', node: en, x: R.start.x, z: mz(R.start.z), solid: false, fixed: true, lookable: false, reach: 30, use() { caption('Your reflection. It runs late: it stands where you stood two turns ago.', 4200); } });
    const kn = new T.Group(), kk = cutMesh(art('key')); kk.position.y = .985; kk.scale.set(.6, .6, 1); kn.add(kk); const kg = new T.Mesh(new T.BoxGeometry(.7, .7, .7), new T.MeshBasicMaterial({ visible: false })); kg.position.y = 1.1; kn.add(kg);
    const key = thing(R, { id: 'key', name: 'the key', node: kn, x: 2.75, z: mz(KP[1]), fixed: true, solid: false, hang: true, reach: 1.9, far: 'A key on the hooks. On the other side of the glass.',
      use() { if (key.z < MZ) { Snd.tick(); caption('Your hand meets glass. The key is on the other side. Your reflection could reach it.', 4200); return; } takeKey(key, 'The key, out of the tray. Still cold from the glass.'); } });
    const hist = []; let held = false, through = false, ev = '';
    const putKey = m => { held = m === 'held'; hk.visible = held; key.gone = held; kn.visible = !held; if (m === 'tray') { key.x = 0; key.z = MZ + .2; kk.position.y = HY - .2; kg.position.y = HY; } else { key.x = 2.75; key.z = mz(KP[1]); } kn.position.x = key.x; kn.position.z = key.z; };
    thing(R, { id: 'door', node: new T.Group(), x: -2.9, z: -1.6, r: .4, reach: 1.9, solid: false, lookable: false, hitNodes: [(() => { const m = new T.Mesh(new T.BoxGeometry(.3, 2.2, 1.1), new T.MeshBasicMaterial({ visible: false })); m.position.set(-2.9, 1.1, -1.6); g.add(m); return m; })()],
      use() { if (!G.hasKey) { Snd.rattle(); caption('Locked. The key is in the glass, and only your reflection can reach it.', 4200); return; } Snd.creak(); nextRoom(); } });
    R.onStep = () => {
      hist.push([G.x, G.z]); const q = hist[Math.max(0, hist.length - 3)]; ref.x = q[0]; ref.z = mz(q[1]); en.position.set(ref.x, 0, ref.z); ev = '';
      if (through || G.hasKey) return;
      if (held && hist.length >= 3 && near(G.x, G.z, q)) { putKey('hook'); ev = 'met'; R.metN = (R.metN || 0) + 1; Snd.rattle(); buzz([30, 40, 30]); }
      else if (!held && near(q[0], q[1], KP)) { putKey('held'); ev = 'took'; R.tookN = (R.tookN || 0) + 1; Snd.tick(); buzz(15); }
      else if (held && near(q[0], q[1], SP)) { if (near(G.x, G.z, PP)) { through = true; putKey('tray'); ev = 'through'; Snd.latch(true); buzz([20, 30, 20]); } else { ev = 'shut'; R.shutN = (R.shutN || 0) + 1; Snd.latch(false); } }
      else if (!held) R.idle = (R.idle || 0) + 1;
    };
    const SAY = { took: 'Your reflection is at the hooks, where you stood two turns ago. It has taken the key.', met: 'You stood where you stood two turns ago, and met its eye. It has hung the key back on the hooks.', shut: 'Your reflection is at the hatch with the key, but the hatch is shut. It only opens while you stand on the loose board.', through: 'The hatch was open. Your reflection has posted the key through. It is in the tray on your side.' };
    R.onOpen = () => { if (ev) caption(SAY[ev], 5600); };
    R.tick = () => { const up = !through && near(G.x, G.z, PP) || through; flap.rotation.x += ((up ? 1.5 : 0) - flap.rotation.x) * .2; if (up !== R.up) { R.up = up; if (!through) Snd.tick(); } en.rotation.y = Math.atan2(G.x - ref.x, G.z - ref.z); };
    R.debug = () => ({ held, through, ev, n: hist.length, ref: [+ref.x.toFixed(1), +ref.z.toFixed(1)], up: !!R.up });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'I hung another glass. You are in this one. I am sorry it is slow: the light has a long way to come. It does whatever you did two turns ago. A turn is each time you close your eyes. The key is on its side. So is its patience.'];
      if (G.hasKey && !s.k) return ['k', 'It handed you the key, and you were not even there when it set out. I do admire planning.'];
      if (through && !s.w) return ['w', 'Through the hatch. It is in the tray. Take it before your reflection wants it back.'];
      if (ev === 'met' && !s.m) return ['m', 'It does not like to be stared at while it is carrying. Do not stand where you stood two turns ago. Keep moving.'];
      if (ev === 'shut' && !s.h2) return ['h2', 'It came to the hatch and the hatch was shut. Mind the order.'];
      if (held && !s.t) return ['t', 'It has the key. It will post it through the hatch if it finds the hatch open. The loose board on your side opens it. You cannot be in two places. It can.'];
      if (R.idle >= 4 && !s.h) return ['h', 'It has longer arms than you. And it is always two turns behind.'];
      return null;
    };
    return R;
  }

  // ================================================================== Fold: the seventh rule
  // Creases are chosen with the eyes open (touch a FOLD tab). The House folds along the chosen one in the dark, and is allowed to finish:
  // a fold is seven-tenths done when the eyes open, and the paper is seen settling the rest of the way.
  // ------------------------------------------------------------------ v7.2: the crease, the player's own fold
  // A dashed line printed on a wall or on the floor. Run a finger along it (or touch it) and it is creased; do it again and it is smoothed out.
  // Nothing folds while the eyes are open. The House folds along every creased line when the eyes shut: a room reads its lines in onStep.
  let crDash = null;
  function crease(R, id, a, b, o) {
    o = o || {};
    if (!crDash) { const c = document.createElement('canvas'); c.width = 64; c.height = 8; const x = c.getContext('2d'); x.fillStyle = '#4a2c1a'; x.fillRect(4, 0, 38, 8); crDash = new T.CanvasTexture(c); crDash.wrapS = T.RepeatWrapping; }
    const A = new T.Vector3().fromArray(a), Bv = new T.Vector3().fromArray(b), L = A.distanceTo(Bv), mid = A.clone().add(Bv).multiplyScalar(.5);
    const X = Bv.clone().sub(A).normalize(), Z = new T.Vector3().fromArray(o.n || [0, 1, 0]).normalize(), Y = new T.Vector3().crossVectors(Z, X);
    const n = new T.Group(), inn = new T.Group(); inn.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, Z)); n.add(inn);
    const dm = crDash.clone(); dm.needsUpdate = true; dm.repeat.set(Math.max(2, Math.round(L / .22)), 1);
    const dash = new T.Mesh(new T.PlaneGeometry(L, o.w || .06), new T.MeshBasicMaterial({ map: dm, transparent: true, depthWrite: false })); dash.position.z = .014; inn.add(dash);
    const solid = new T.Mesh(new T.PlaneGeometry(L, (o.w || .06) * 2.2), new T.MeshBasicMaterial({ color: 0xb8401f })); solid.position.z = .015; solid.visible = false; inn.add(solid);
    const lip = new T.Mesh(new T.PlaneGeometry(L, (o.w || .06) * .6), new T.MeshBasicMaterial({ color: 0xf6ecd4 })); lip.position.set(0, (o.w || .06) * 1.4, .0005); solid.add(lip);   // the lit edge of a pressed crease
    const grab = new T.Mesh(new T.BoxGeometry(L, o.grab || .38, .05), new T.MeshBasicMaterial({ visible: false })); grab.position.z = .02; inn.add(grab);
    const t = thing(R, { id: 'crease' + id, crease: id, name: 'the dashed line', node: n, x: mid.x, z: mid.z, lookable: false, solid: false, fixed: true, reach: o.reach || 40, on: false, len: L, inn,
      far: 'A dashed line. Run a finger along it to crease it.', use() { creaseToggle(R, t); } });
    n.position.y = mid.y;
    t.set = v => { t.on = !!v; dash.visible = !v; solid.visible = !!v; };
    t.show = v => { n.visible = !!v; t.gone = !v; if (!v) t.set(false); };
    (R.cr || (R.cr = [])).push(t); return t;
  }
  const crSeen = () => { try { return +localStorage.getItem('blinkfold.creased') || 0; } catch (e) { return 0; } };
  function creaseToggle(R, t) {
    if (t.gone || G.mode !== 'play' || B.phase !== 'open') return;
    if (R.crNo) { const why = R.crNo(t); if (why) { Snd.rattle(); caption(why, 3600); return; } }
    t.set(!t.on); Snd.fx('fold'); Snd.tick(); buzz(t.on ? [12, 30, 12] : 10); R.crN = (R.crN || 0) + 1;
    try { localStorage.setItem('blinkfold.creased', crSeen() + 1); } catch (e) { }
    const say = R.crSay && R.crSay(t); caption(say || (t.on ? 'Creased. Shut your eyes and the House folds along it.' : 'Smoothed out again.'), 3200);
  }
  const crOn = R => (R.cr || []).filter(t => t.on && !t.gone);
  // which crease lies under a finger, and which way it runs across the screen
  function creaseAt(cx, cy) {
    if (!room || !room.cr || G.mode !== 'play' || B.phase !== 'open') return null;
    const r = canvas.getBoundingClientRect(); v2.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(v2, cam);
    const hs = ray.intersectObjects(room.hits, false), h = hs.find(h => { const t = h.object.userData.thing; return t.use && !t.gone && shown(h.object); });
    const t = h && h.object.userData.thing; if (!t || t.crease === undefined) return null;
    const p0 = t.inn.localToWorld(new T.Vector3(-t.len / 2, 0, 0)).project(cam), p1 = t.inn.localToWorld(new T.Vector3(t.len / 2, 0, 0)).project(cam);
    const dx = (p1.x - p0.x) * r.width / 2, dy = -(p1.y - p0.y) * r.height / 2, d = Math.hypot(dx, dy) || 1;
    return { t, ux: dx / d, uy: dy / d, len: d, along: 0, across: 0, done: false };
  }
  // a finger moving on a crease: along it creases it; across it is only looking about
  function creaseDrag(p, dx, dy) {
    const c = p.cr; c.along += Math.abs(dx * c.ux + dy * c.uy); c.across += Math.abs(-dx * c.uy + dy * c.ux);
    if (c.across > 26 && c.across > c.along * 1.4) { p.cr = null; return false; }
    if (!c.done && c.along > Math.min(64, Math.max(22, c.len * .3))) { c.done = true; creaseToggle(room, c.t); }
    return true;
  }
  // v7.2: a flap. A square of the wallpaper with a dashed line along its foot. Crease the line and blink, and the House folds the square down like a
  // little shelf. Behind it: a keepsake, a small fright (never in Gentle or by day), or nothing much. Each flap opens once.
  function flap(R, x, y, z, rot) {
    const ix = (R.flaps || (R.flaps = [])).length, key = 'flap:' + R.id + ':' + ix, S = .44, n = new T.Group(); n.position.set(x, y, z); n.rotation.y = rot || 0; R.group.add(n);
    const hole = new T.Mesh(new T.PlaneGeometry(S, S), new T.MeshBasicMaterial({ color: 0x120d0a })); hole.position.z = .004; n.add(hole);
    const hinge = new T.Group(); hinge.position.set(0, -S / 2, .008); n.add(hinge);
    const cover = new T.Mesh(new T.PlaneGeometry(S, S), new T.MeshPhongMaterial({ color: 0xe9dfc8, specular: 0, shininess: 0, side: T.DoubleSide })); cover.position.y = S / 2; hinge.add(cover);
    const edge = new T.Mesh(new T.PlaneGeometry(S + .03, S + .03), new T.MeshBasicMaterial({ color: 0x8a7458 })); edge.position.z = .002; n.add(edge);
    const s = Math.sin(rot || 0), c = Math.cos(rot || 0), hx = S / 2 * c, hz = -S / 2 * s;
    const cr = crease(R, 'f' + ix, [x - hx + s * .012, y - S / 2, z - hz + c * .012], [x + hx + s * .012, y - S / 2, z + hz + c * .012], { n: [s, 0, c], w: .045, grab: .3 });
    const f = { key, hinge, cr, k: 0, open: false }; cr.flap = f;
    if (G.keeps && G.keeps[key]) { f.open = true; f.k = 1; hinge.rotation.x = 2.2; cr.show(false); }
    R.flaps.push(f); return f;
  }
  function creaseStep(R) {
    (R.flaps || []).forEach(f => {
      if (f.open || !f.cr.on) return; f.open = true; f.cr.show(false); G.keeps = G.keeps || {}; G.keeps[f.key] = 1; R.flapN = (R.flapN || 0) + 1; const r = Math.random();
      if (r < .5 && keepCount() < KEEPS.length) { const kk = keepCount(); G.keeps.n = kk + 1; G.keeps[f.key] = 2; R.flapMsg = 'A square of the wall has folded down. Behind it: ' + KEEPS[kk] + '. You keep it.'; R.flapPrize = kk; }
      else if (r < .75 && fright()) { R.flapMsg = 'A square of the wall has folded down. ' + SCARE[Math.random() * SCARE.length | 0]; R.flapScare = true; }
      else R.flapMsg = 'A square of the wall has folded down. ' + (r < .75 ? SOFT[Math.random() * SOFT.length | 0] : DULL[Math.random() * DULL.length | 0]);
      save();
    });
  }
  function creaseOpen(R) {
    if (!R.flapMsg) return; const m = R.flapMsg, k = R.flapPrize, sc = R.flapScare; R.flapMsg = ''; R.flapPrize = null; R.flapScare = false;
    setTimeout(() => { caption(m, 4800); if (k != null) { Snd.ping(); buzz(20); setTimeout(() => prize(k), 600); } else if (sc) { Snd.sting(); buzz([120, 50, 220]); } }, 700);
  }
  function creaseTick(R) {
    if (!R.cr) return;
    if (B.phase === 'open') (R.flaps || []).forEach(f => { if (f.open && f.k < 1) { f.k = Math.min(1, f.k + .03); const e = 1 - Math.pow(1 - f.k, 3); f.hinge.rotation.x = 2.2 * e + Math.sin(f.k * 9) * .12 * (1 - f.k); if (f.k >= 1) Snd.flick(0); } });
    if (G.mode === 'play' && B.phase === 'open' && !R.crN && !R.crTold && crSeen() < 3) { R.crT = (R.crT || 0) + 1; if (R.crT > 620 && !$('caption').classList.contains('on')) { R.crTold = true; caption('There is a dashed line in this room. Run a finger along it to crease it. The House folds along it when you close your eyes.', 6000); } }
  }

  function folder() {
    const F = { list: [], go(id, fn, from, to) { F.list = F.list.filter(a => a.id !== id); fn(from + (to - from) * .7); F.list.push({ id, fn, from, to, k: .7 }); },
      tick() { if (B.phase === 'shut' || B.phase === 'closing' || !F.list.length) return; F.list.forEach(a => { a.k = Math.min(1, a.k + .011); a.fn(a.from + (a.to - a.from) * a.k); }); if (F.list.some(a => a.k >= 1)) Snd.flick(0); F.list = F.list.filter(a => a.k < 1); } };
    return F;
  }
  function foldTab(R, id, x, z, rot, o) {
    const n = new T.Group(), post = new T.Mesh(new T.BoxGeometry(.04, .8, .04), new T.MeshBasicMaterial({ color: 0xc39a45 })); post.position.y = .4; n.add(post);
    const m = cutMesh(art('sign', (o && o.text) || 'FOLD'), false); const sc0 = (o && o.sc) || 1.9; m.position.y = .78; m.scale.set(sc0, sc0, 1); n.add(m);
    const gl = glow(n, 0, .98, .03, 1.5); gl.visible = false;
    const ga = art('sign', (o && o.text) || 'FOLD'), grab = new T.Mesh(new T.BoxGeometry(ga.W * sc0 * 1.06, ga.H * sc0 * 1.15, .08), new T.MeshBasicMaterial({ visible: false })); grab.position.y = .78; n.add(grab); n.rotation.y = rot || 0;   // the touch and gaze box is the sign itself, so a nearer sign never answers for one behind it
    const t = thing(R, Object.assign({ id: 'tab' + id, tab: id, node: n, x, z, lookable: false, solid: false, fixed: true, reach: 2.4, far: 'A paper sign. Look at it and shut your eyes, and the House folds there.',
      use() { R.pick = id; Snd.tick(); buzz(10); caption('Chosen. Now shut your eyes and the House folds there.', 3400); } }, o || {}));
    t.gl = gl; t.sign = m; t.sc0 = sc0; (R.tabs || (R.tabs = [])).push(t); return t;
  }
  // A sign is chosen by looking at it (the mark in the middle of the screen) when the eyes shut, or by touching it first. Looking needs no touch and no walking.
  const TABAIM = [[0, 0], [0, .1], [0, -.1], [.14, 0], [-.14, 0]];
  function tabTick(R) {
    if (G.mode === 'play' && B.phase === 'open') {
      let gz = null;
      for (let i = 0; i < TABAIM.length && gz == null; i++) { v2.set(TABAIM[i][0], TABAIM[i][1]); ray.setFromCamera(v2, cam); const hs = ray.intersectObjects(R.hits, false); for (let k = 0; k < hs.length; k++) { if (!shown(hs[k].object)) continue; const t = hs[k].object.userData.thing; if (t && t.tab !== undefined) gz = t.tab; break; } }
      if (gz != null && gz !== R.gazeTab && (R.gazeN || 0) < 3 && !$('caption').classList.contains('on')) { R.gazeN = (R.gazeN || 0) + 1; caption('You are looking at a sign. Shut your eyes now and the House folds there.', 3000); }
      R.gazeTab = gz;
    }
    (R.tabs || []).forEach(t => { const on = R.pick === t.tab || (R.pick == null && R.gazeTab === t.tab), s = t.sc0 * (on ? 1.25 : 1); t.gl.visible = on; t.sign.scale.set(s, s, 1); });
  }

  // Room: on the dotted line (day, v7.2). Teaches the crease. Five strips of floor between six dotted lines; two of the strips are holes and the key
  // hangs over the strip between them. Run a finger along two lines and blink: everything between them is tucked away. A creased seam lets its pleat out.
  // Crease each side of each hole (four lines, one blink or two). Folding from the first hole to the second takes the key with it.
  function roomDotted() {
    const R = newRoom('dotted'), g = R.group, tex = Tex.wall2, W = walls(g, -2.5, 2.5, -8, 4), F = folder(); R.noCreep = true;
    shell(g, -2.5, 2.5, -8, 4, tex);
    W.w(art('windowMoon'), 2.4, .95); W.w(art('picture', 1), .9, 1.6); W.e(art('coatHooks'), 2.8, 1.0); W.e(art('windowMoon'), 1.2, .95); W.s(art('sofa'), -.4, 0); W.s(art('picture', 0), 1.7, 1.5);
    pendant(g, 0, 2.4); deco(g, art('plant'), -2.1, 0, 3.6, .5); deco(g, art('stool'), 2.1, 0, 3.3, -.3, true);
    lights(g, { spot: [.3, 2.95, 3.0, 0, 0, -2.4, 1.2, 1.15], points: [[0, 2.2, -1.5, 0xf1b765, .8, 9], [0, 2.2, -5.5, 0xf1b765, .7, 8]], amb: .64 });
    R.start = { x: 0, z: 3.0, yaw: 0 }; R.fog = [12, 34];
    const L = 1.5, Z0 = .5, N = 5, PITS = [1, 3], KEYS = 2, f = [0, 0, 0, 0, 0]; let want = [0, 0, 0, 0, 0];   // v9.13: everything in view from the start (v8.4 hid the holes and the key in a seam, and nobody could follow it)
    const zs = (i, ff) => { let z = Z0; for (let j = 0; j < i; j++) z -= L * (1 - ff[j]); return z; };
    const P = [0, 1, 2, 3, 4].map(i => {
      const pg = new T.Group(), hA = new T.Group(), hB = new T.Group(); g.add(pg); pg.add(hA); pg.add(hB);
      const m = PITS.indexOf(i) >= 0 ? new T.MeshBasicMaterial({ color: 0x0a0806, side: T.DoubleSide }) : mat(rep(Tex.floor, 2.5, .4), i % 2 ? {} : { color: 0xe9dfc8 });
      const a = new T.Mesh(new T.PlaneGeometry(4.96, L / 2), m); a.rotation.x = -H2; a.position.z = -L / 4; hA.add(a);
      const b = new T.Mesh(new T.PlaneGeometry(4.96, L / 2), m); b.rotation.x = -H2; b.position.z = L / 4; hB.add(b);
      return { pg, hA, hB };
    });
    const endG = new T.Group(); g.add(endG); const ef = new T.Mesh(new T.PlaneGeometry(4.96, 1), mat(rep(Tex.floor, 2.5, .3))); ef.rotation.x = -H2; ef.position.set(0, .012, .5); endG.add(ef);
    addWall(endG, -2.5, 0, 2.5, 0, tex); endG.add(deco(endG, art('sconce'), -1.5, 1.9, .03, 0)); endG.add(deco(endG, art('sconce'), 1.5, 1.9, .03, 0));
    const key = thing(R, { id: 'key', name: 'the key', node: hanging(art('key'), 1.22), x: -.9, z: -3, hang: true, solid: false, fixed: true, lookable: false, reach: 1.8, far: 'A key, hanging over the floor between the two holes.', use() { R.keyTaken = true; takeKey(key, 'The key to the room with the dotted lines.'); } });
    const door = thing(R, { id: 'door', node: standing(art('door', 73), 0), x: 0, z: -7.55, r: .4, reach: 1.8, solid: false, lookable: false, far: 'The door, beyond both holes.',
      use() { if (!G.hasKey) { Snd.rattle(); caption(want[KEYS] ? 'Locked. The key is folded away in the floor. Crease the red seam and shut your eyes to let it back out.' : 'Locked. The key hangs between the two holes.', 4200); return; } Snd.creak(); G.done.dotted = 1; nextRoom(); } });
    const lines = [0, 1, 2, 3, 4, 5].map(i => crease(R, i, [-2.3, .03, 0], [2.3, .03, 0], { w: .07, grab: .5 }));
    // v9.13: a seam (floor folded away under a line) is a dark fold band with a pale lip, so it never looks like an ordinary dotted line
    lines.forEach(t => { const sb = new T.Group(); sb.visible = false; t.node.add(sb);
      const a = new T.Mesh(new T.PlaneGeometry(4.96, .24), new T.MeshBasicMaterial({ color: 0x8a3418 })); a.rotation.x = -H2; a.position.y = .006; sb.add(a);
      [-.12, .12].forEach(z => { const b = new T.Mesh(new T.PlaneGeometry(4.96, .035), new T.MeshBasicMaterial({ color: 0xf6ecd4 })); b.rotation.x = -H2; b.position.set(0, .008, z); sb.add(b); }); const rg = new T.Mesh(new T.BoxGeometry(4.96, .09, .06), new T.MeshBasicMaterial({ color: 0xa8401c })); rg.position.y = .045; sb.add(rg); t.band = sb; });   // a little ridge, so the seam reads from across the room
    // v9.13: the floor that WILL fold is shaded while two lines are creased
    const shade = new T.Mesh(new T.PlaneGeometry(4.96, 1), new T.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: .45, depthWrite: false, blending: T.AdditiveBlending })); shade.rotation.x = -H2; shade.position.y = .022; shade.visible = false; g.add(shade);
    const pose = () => {
      P.forEach((p, i) => { const c = Math.max(.02, 1 - f[i]), th = Math.acos(c); p.pg.position.set(0, .012, zs(i, f)); p.hA.rotation.x = th; p.hB.position.z = -L * c; p.hB.rotation.x = -th; p.hA.visible = p.hB.visible = f[i] < .985; });
      endG.position.z = zs(N, f) - 1; door.node.position.z = zs(N, f) - .55; key.node.position.z = zs(KEYS, f) - L / 2 * (1 - f[KEYS]);
      lines.forEach((t, i) => { t.node.position.z = zs(i, f); });
    };
    const logic = () => {
      R.walk = [{ x0: -2.1, x1: 2.1, z0: Z0, z1: 3.6 }]; for (let i = 0; i < N; i++) if (PITS.indexOf(i) < 0 && !want[i]) R.walk.push({ x0: -2.1, x1: 2.1, z0: zs(i + 1, want), z1: zs(i, want) });
      R.walk.push({ x0: -2.1, x1: 2.1, z0: zs(N, want) - .5, z1: zs(N, want) });
      door.z = zs(N, want) - .55; key.z = zs(KEYS, want) - L / 2; key.node.visible = !want[KEYS] && !R.keyTaken; if (!R.keyTaken) key.gone = !!want[KEYS];
      lines.forEach((t, i) => { t.z = zs(i, want); t.show(!(i > 0 && want[i - 1])); t.seam = i < N && !!want[i]; t.band.visible = t.seam;
        t.far = t.seam ? 'A seam. Floor is folded away under it. Crease it and shut your eyes, and the House lets it back out.' : 'A dotted line. Crease two, then shut your eyes: the floor between them folds away.'; });
    };
    const segOf = z => { if (z > Z0) return -1; for (let i = 0; i < N; i++) if (!want[i] && z > zs(i + 1, want)) return i; return N; };
    pose(); logic();
    // v9.13: two creases at most. A third smooths out the oldest, so what folds is always plain to see (the shaded floor)
    R.crSay = t => {
      if (!t.on) return 'Smoothed out again.';
      t.at = ++R.crK; let pre = ''; const on = crOn(R);
      if (on.length > 2) { on.filter(q => q !== t).sort((a, b) => a.at - b.at).slice(0, on.length - 2).forEach(q => q.set(false)); pre = 'Two at a time. Your first crease has been smoothed out. '; }
      if (t.seam) return pre + 'The seam is creased. Shut your eyes and the House lets the folded floor back out.';
      const plain = crOn(R).filter(q => !q.seam);
      return pre + (plain.length < 2 ? 'Creased. Now crease a second line. The floor between the two will fold away.' : 'Two lines creased. The shaded floor between them folds away when you shut your eyes. Anything on it goes too.');
    };
    R.crK = 0;
    R.onStep = () => {
      R.msg = ''; const on = crOn(R); if (!on.length) return;
      const nw = want.slice(), plain = [];
      on.forEach(t => { if (t.seam) { for (let k = t.crease; k < N && want[k]; k++) nw[k] = 0; R.outN = (R.outN || 0) + 1; R.outAt = R.outAt || R.n; } else plain.push(t.crease); });
      plain.sort((a, b) => a - b); for (let j = 0; j + 1 < plain.length; j += 2) for (let k = plain[j]; k < plain[j + 1]; k++) nw[k] = 1;
      lines.forEach(t => t.set(false));
      if (plain.length % 2 && nw.join() === want.join()) { R.oneN = (R.oneN || 0) + 1; R.msg = 'Nothing folded. One crease is only a mark: the House folds what lies between two.'; return; }
      const me = segOf(G.z);
      if (me >= 0 && me < N && nw[me]) { R.msg = 'You were standing between the lines. The House will not fold a guest. Not this one.'; return; }
      const d = me >= 0 ? zs(Math.min(me, N), want) - G.z : 0;
      nw.forEach((v, i) => { if (v !== want[i]) F.go(i, x => { f[i] = x; pose(); }, f[i], v); });
      const lost = nw[KEYS] && !want[KEYS] && !R.keyTaken; want = nw; if (me >= 0) G.z = zs(Math.min(me, N), want) - d; G.walk = null; logic(); R.folds = (R.folds || 0) + 1; Snd.slide(0, 3); buzz([20, 40, 20]);
      R.lost = !!want[KEYS] && !R.keyTaken;
      R.msg = lost ? 'The floor between the lines has been tucked away, and the key with it. See the red seam? Crease it and shut your eyes to let it back out.' : PITS.every(p => want[p]) ? 'Both holes are folded shut. The floor runs all the way to the door.' : PITS.some(p => want[p]) ? 'A hole has been folded shut. Everything beyond it is nearer.' : want.some(v => v) ? 'Good floor has been tucked away, and the holes are still there. Crease the seam to let it out.' : 'The pleat has been let out again.';
    };
    R.onOpen = () => { if (R.msg) caption(R.msg, 5000); };
    // v9.5: the crease is a new gesture, so it is shown (a ghost fingertip and one line), until the first line has been creased
    R.tick = () => { F.tick();
      const pl = crOn(R).filter(q => !q.seam); shade.visible = pl.length === 2 && B.phase === 'open';
      if (shade.visible) { const z0 = pl[0].node.position.z, z1 = pl[1].node.position.z; shade.position.z = (z0 + z1) / 2; shade.scale.y = Math.max(.05, Math.abs(z0 - z1)); shade.material.opacity = .42 + .14 * Math.sin(performance.now() / 260); }
      const show = G.mode === 'play' && !G.glide && B.phase === 'open' && !R.crN; coachShow(show ? (TOUCH ? 'New: run a finger along one of the dotted lines on the floor to crease it.' : 'New: click one of the dotted lines on the floor to crease it.') : ''); coachPoint(show ? 'swipe' : ''); if (!R.crN) R.crTold = true; };
    R.debug = () => ({ want, z: +G.z.toFixed(1), walk: R.walk.length, on: crOn(R).map(t => t.crease) });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'Do you see the dotted lines on my floor? Run a finger along one and it is creased. Crease two, then close your eyes, and I tuck away whatever lies between them. I only fold in the dark. And only where you have creased.'];
      if (G.hasKey && !s.k) return ['k', 'The key. You did not cross the holes. You folded them shut. Remember the dotted lines. I have them everywhere.'];
      if (R.lost && R.outN && !s.l) return ['l', 'You have folded the key away with the floor. It went in at a seam. It will come out at one.'];
      if (R.oneN && !s.o) return ['o', 'One crease is only a mark. I need two, to fold between.'];
      if (R.n >= 3 && !G.hasKey && !PITS.some(p => want[p]) && !s.h2) return ['h2', 'A hole is only floor that is not there. Put a line each side of it.'];
      return null;
    };
    return R;
  }
  // Room: the torn door (night, v7.2). Crease and blink, against the clock. The far wall is a picture in twelve strips: D...T...d..t. Crease two of the
  // dotted lines between strips and blink: the one or two blank strips between them are tucked away. Every blink, each half of the Tenant walks one strip
  // toward the other (stepping over half a door), except the half that was looked at last. Bring D and d together before T and t meet.
  // One way in four blinks, always looking at the right-hand half: tuck strips 1 and 2 (beside D), again, then the one strip between T and d, then the last two.
  function roomTorn() {
    const R = newRoom('torn'), g = R.group, W = walls(g, -4.6, 4.6, -4, 4.4); R.noCreep = true;
    shell(g, -4.6, 4.6, -4, 4.4, Tex.wall5);
    W.w(art('windowMoon'), -1.2, .95); W.w(art('longClock', 4), 2.0, 0); W.e(art('windowMoon'), -1.2, .95); W.e(art('picture', 2), 2.2, 1.6); W.s(art('picture', 4), -1.8, 1.5); W.s(art('coatHooks'), 3.2, 1.0);
    pendant(g, 0, .6); lay(g, art('runner'), 0, .009, 1.6, 0); deco(g, art('plant'), 4.1, 0, 3.8, -.5); deco(g, art('stool'), -3.9, 0, 3.4, .3, true);
    lights(g, { spot: [0, 2.95, 1.6, 0, 1.2, -3.7, 1.2, 1.3], points: [[0, 2.2, .6, 0xf1b765, .9, 9], [-2, 2.0, -2.6, 0xf1b765, .8, 7], [2, 2.0, -2.6, 0xf1b765, .8, 7]], amb: .55 });
    R.walk = [{ x0: -4.2, x1: 4.2, z0: -2.9, z1: 4.0 }]; R.start = { x: 0, z: 3.9, yaw: 0 }; R.fog = [12, 34];
    const P0 = 'D...T...d..t', N = P0.length, dA = art('door', 74), tA = art('tenant'), PW = dA.W / 2, PZ = -3.74, PH = 2.6;
    const half = (a, right) => { const geo = new T.PlaneGeometry(a.W / 2, a.H), uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * .5 + (right ? .5 : 0)); geo.translate(right ? -PW / 2 + a.W / 4 : PW / 2 - a.W / 4, a.H / 2 - a.pad, .012); return new T.Mesh(geo, mat(a.tex, { transparent: true, alphaTest: .35 })); };
    const panels = P0.split('').map((c, i) => { const n = new T.Group(), b = new T.Mesh(new T.PlaneGeometry(PW - .015, PH), new T.MeshPhongMaterial({ color: i % 2 ? 0xd8ccae : 0xe6dcc3, specular: 0, shininess: 0 })); b.position.y = PH / 2; n.add(b);
      if (c === 'D' || c === 'd') n.add(half(dA, c === 'd')); n.position.set(0, 0, PZ); g.add(n); return { n, tx: 0, ts: 1 }; });
    const mkHalf = (right, id) => { const n = new T.Group(), m = half(tA, right); m.position.z = .01; n.add(m); const hb = new T.Mesh(new T.BoxGeometry(PW, tA.H * .9, .06), new T.MeshBasicMaterial({ visible: false })); hb.position.set(0, tA.H * .45, .03); n.add(hb);
      const pin = glow(n, 0, tA.H * .62, .06, .9); pin.visible = false;
      const t = thing(R, { id, name: right ? 'the right-hand half' : 'the left-hand half', node: n, x: 0, z: PZ + .02, lookable: true, solid: false, fixed: true, reach: 0, far: 'Half of something tall, printed on the wall.' }); t.pin = pin; t.tx = 0; return t; };
    const tl = mkHalf(false, 'tenL'), tr = mkHalf(true, 'tenR');
    const lines = []; for (let j = 1; j < N; j++) lines.push(crease(R, 'c' + j, [0, .3, PZ + .03], [0, 2.3, PZ + .03], { n: [0, 0, 1], w: .05, grab: .26 }));
    let vis, S, snap = true;   // vis: which original strips are still showing, in order; S: what is printed on them now
    const step = (s, look, fold) => {
      const v = s.split(''); if (fold) { for (let i = fold[0]; i < fold[1]; i++) if (v[i] !== '.') return null; v.splice(fold[0], fold[1] - fold[0]); }
      let q = v.join(''); if (q.indexOf('Tt') >= 0) return { s: q, end: 'X' }; if (q.indexOf('Dd') >= 0) return { s: q, end: 'W' };
      const mv = (ch, dir) => { const i = v.indexOf(ch); let j = i + dir; if (j < 0 || j >= v.length) return; if (v[j] === '.') { v[j] = ch; v[i] = '.'; return; }
        if (v[j] === 'D' || v[j] === 'd') { let k = j + dir; while (k >= 0 && k < v.length && (v[k] === 'D' || v[k] === 'd')) k += dir; if (k >= 0 && k < v.length && v[k] === '.') { v[k] = ch; v[i] = '.'; } } };
      if (look !== 'T') mv('T', 1); if (v.join('').indexOf('Tt') < 0 && look !== 't') mv('t', -1);
      q = v.join(''); return { s: q, end: q.indexOf('Tt') >= 0 ? 'X' : q.indexOf('Dd') >= 0 ? 'W' : '' };
    };
    const canWin = (s, d, seen) => { if (d <= 0 || seen[s + d]) return false; seen[s + d] = 1;
      for (const look of ['t', 'T', '-']) for (let a = 1; a < s.length; a++) for (let w = 0; w <= 2 && a + w <= s.length - 1; w++) { if (!w && a > 1) continue; const r = step(s, look, w ? [a, a + w] : null); if (!r || r.end === 'X') continue; if (r.end === 'W' || canWin(r.s, d - 1, seen)) return true; } return false; };
    const ten = thing(R, makeTenant(R, 0, PZ + .7)); ten.lookable = false; ten.active = false; ten.fixed = true; ten.solid = false; ten.node.visible = false;
    const dn = new T.Group(), db = new T.Mesh(new T.BoxGeometry(dA.W, dA.H, .12), new T.MeshBasicMaterial({ visible: false })); db.position.y = dA.H / 2; dn.add(db);
    const door = thing(R, { id: 'door', name: 'the door', node: dn, x: 0, z: PZ + .08, r: .4, reach: 3.4, solid: false, fixed: true, lookable: false, far: 'A door, made of two halves.', use() { if (!R.whole) return; Snd.creak(); nextRoom(); } }); door.gone = true;
    const lay0 = () => {
      const n = vis.length; let edge = -n * PW / 2; panels.forEach(p => { p.ts = .001; }); const xs = [];
      vis.forEach((pi, j) => { const p = panels[pi]; p.tx = edge + PW / 2; p.ts = 1; xs.push(p.tx); edge += PW; });
      panels.forEach((p, i) => { if (p.ts < 1) { let k = 0; while (k < n && vis[k] < i) k++; p.tx = k < n ? xs[k] - PW / 2 : xs[n - 1] + PW / 2; } });
      tl.tx = xs[S.indexOf('T')]; tr.tx = xs[S.indexOf('t')]; tl.x = tl.tx; tr.x = tr.tx;
      lines.forEach((t, j) => { const b = j + 1, on = b < n && !R.whole; t.show(on); if (on) { t.x = xs[b] - PW / 2; t.node.position.x = t.x; } });
    };
    const reset = () => { vis = P0.split('').map((c, i) => i); S = P0; lay0(); };
    R.crNo = t => crOn(R).length >= 2 && !t.on ? 'Two lines make one pleat, and the House folds one pleat each time you close your eyes. Smooth one out first.' : '';
    R.crSay = t => t.on ? (crOn(R).length < 2 ? 'Creased. A pleat wants two lines: crease another.' : 'Creased. Shut your eyes and the House tucks away what lies between the lines.') : 'Smoothed out again.';
    R.onStep = t => {
      R.msg = ''; if (R.whole) return; const on = crOn(R).map(q => lines.indexOf(q) + 1).sort((a, b) => a - b); lines.forEach(q => q.set(false));
      const look = t === tl ? 'T' : t === tr ? 't' : '-'; let fold = null, why = '';
      if (on.length === 1) why = 'One crease is only a mark. Nothing folded. ';
      else if (on.length === 2) { if (on[1] - on[0] > 2) why = 'Too wide: the House tucks two strips into a pleat, no more. Nothing folded. '; else if (!step(S, look, on)) why = 'A pleat will not close over half a door, or half a guest. Nothing folded. '; else fold = on; }
      const r = step(S, look, fold); if (fold) { vis.splice(fold[0], fold[1] - fold[0]); R.folds = (R.folds || 0) + 1; Snd.slide(0, 3); buzz([20, 40, 20, 40, 20]); }
      const moved = r.s !== (fold ? S.slice(0, fold[0]) + S.slice(fold[1]) : S); S = r.s; if (why) R.badN = (R.badN || 0) + 1; if (moved) Snd.drag(0, 4);
      if (r.end === 'X') {
        if (fright()) { lay0(); snap = true; const x = (tl.tx + tr.tx) / 2; ten.x = x; ten.node.position.x = x; ten.node.visible = true; ten.active = true; tl.node.visible = tr.node.visible = false; R.tenant = ten; B.caught = true; return; }
        R.metN = (R.metN || 0) + 1; reset(); R.msg = 'The two halves of the tall figure met and made it whole. It bowed, and the House let every fold out again.'; return; }
      if (r.end === 'W') { R.whole = true; lay0(); const k = S.indexOf('Dd'), x = (panels[vis[k]].tx + panels[vis[k + 1]].tx) / 2; door.gone = false; door.x = x; dn.position.x = x; R.msg = 'The two halves of the door have met. It is a whole door now. Go through it.'; return; }
      if (!canWin(S, 7, {})) { R.stuckN = (R.stuckN || 0) + 1; reset(); R.msg = 'The halves are too near each other now for any folding to keep them apart. The House lets the wall out again.'; return; }
      lay0(); R.msg = why + (fold ? 'The strips between your creases were tucked away, and the wall closed up. ' : '') + (look === '-' ? 'Both halves of the tall figure took a step.' : moved ? 'The half you were not watching took a step.' : 'Neither half could move.');
    };
    R.onOpen = () => { if (R.msg) caption(R.msg, 5400); };
    R.tick = () => { const k = snap ? 1 : B.phase === 'open' ? .12 : 0; snap = false; tl.pin.visible = G.last === tl && !R.whole; tr.pin.visible = G.last === tr && !R.whole; if (!k) return;
      panels.forEach(p => { p.n.position.x += (p.tx - p.n.position.x) * k; p.n.scale.x += (p.ts - p.n.scale.x) * k; p.n.visible = p.n.scale.x > .02; }); [tl, tr].forEach(h => { h.node.position.x += (h.tx - h.node.position.x) * k; }); };
    R.debug = () => ({ s: S, whole: !!R.whole, on: crOn(R).map(q => lines.indexOf(q) + 1), last: G.last && G.last.id });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'That wall is a picture I cut into twelve strips. Half a door at one end. The other half far along. Crease two of the dotted lines and close your eyes, and I tuck away what is between them. Two strips at most. My guest is on that wall too, in two halves. Each time you close your eyes they step toward each other. All but the half you looked at last.'];
      if (R.whole && !s.k) return ['k', 'A whole door, and my guest still in two pieces. You creased. I folded. We are getting good at this.'];
      if (R.metN && !s.l) return ['l', 'You let them meet. He was so pleased. I have let it all out again.'];
      if (R.stuckN && !s.u) return ['u', 'Too late for folding. I have laid the wall out again. You have one pair of eyes. Choose which half deserves them.'];
      if (R.badN >= 2 && !s.b) return ['b', 'Blank strips only. One or two between your creases. I will not fold a door. I will not fold him.'];
      if (R.n >= 6 && !R.whole && !s.h) return ['h', 'Keep your eyes on the half at the far right. The other one is walking the way you want it to go. Fold the wall shorter behind it. And once in front.'];
      return null;
    };
    reset();
    return R;
  }

  // Room: flat, to let (day, v7.8). The crease, turned on the player. A wall with a gap under it, too low to walk through. On each side a paper figure
  // lies on the floor with a dotted line through its middle. Stand on one, crease its line and blink: the House folds you flat (you fit under the wall,
  // and reach nothing), or stands you up again. Flat, under, up, key, flat, back, up, door.
  function roomFlat() {
    const R = newRoom('flat'), g = R.group, tex = Tex.wall3, W = walls(g, -3, 3, -6, 4); R.noCreep = true; R.eyeH = 1.6;
    shell(g, -3, 3, -6, 4, tex);
    W.w(art('windowMoon'), 2.2, .95); W.w(art('picture', 3), .4, 1.6); W.w(art('windowMoon'), -3.6, .95); W.e(art('windowMoon'), -3.4, .95); W.e(art('coatHooks'), 3.2, 1.0); W.s(art('sofa'), -.6, 0); W.s(art('picture', 1), 1.8, 1.5); W.n(art('picture', 5), -1.6, 1.6); W.n(art('sconce'), 1.2, 1.9);
    pendant(g, 0, 1.6); pendant(g, 0, -3.6); deco(g, art('plant'), -2.5, 0, 3.5, .5); deco(g, art('stool'), -2.4, 0, -5.2, .4, true);
    lights(g, { spot: [.3, 2.95, 3.0, 0, 0, -.6, 1.2, 1.15], points: [[0, 2.2, 1.6, 0xf1b765, .8, 8], [0, 2.2, -3.6, 0xf1b765, .9, 8]], amb: .64 });
    R.start = { x: 0, z: 3.2, yaw: 0 }; R.fog = [10, 30];
    const WZ = -1, GAP = .55, wall = addWall(g, -3, WZ, 3, WZ, tex, 3 - GAP); wall.position.y += GAP;
    const lipM = new T.Mesh(new T.BoxGeometry(6, .09, .22), new T.MeshBasicMaterial({ color: 0x4a3626 })); lipM.position.set(0, GAP, WZ); g.add(lipM);   // the dark foot of the wall, so the gap under it reads from across the room
    const shade = new T.Mesh(new T.PlaneGeometry(6, .9), new T.MeshBasicMaterial({ color: 0x2a1c12, transparent: true, opacity: .38, depthWrite: false })); shade.rotation.x = -H2; shade.position.set(0, .012, WZ); g.add(shade);
    const fig = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#efe5cc'; x.fillRect(0, 0, 128, 256); x.strokeStyle = '#8a7458'; x.lineWidth = 3; x.strokeRect(3, 3, 122, 250);
      x.fillStyle = '#c9b48c'; x.beginPath(); x.arc(64, 44, 22, 0, 7); x.fill(); x.beginPath(); x.moveTo(40, 72); x.lineTo(88, 72); x.lineTo(96, 150); x.lineTo(84, 150); x.lineTo(80, 236); x.lineTo(66, 236); x.lineTo(64, 160); x.lineTo(62, 236); x.lineTo(48, 236); x.lineTo(44, 150); x.lineTo(32, 150); x.closePath(); x.fill(); return new T.CanvasTexture(c); })();
    const MATS = [[0, 1.2], [-1.4, -3.2]];
    const lines = MATS.map((p, i) => { const m = new T.Mesh(new T.PlaneGeometry(.8, 1.6), new T.MeshBasicMaterial({ map: fig })); m.rotation.x = -H2; m.position.set(p[0], .011, p[1]); g.add(m);
      return crease(R, 'm' + i, [p[0] - .5, .03, p[1]], [p[0] + .5, .03, p[1]], { w: .07, grab: .5 }); });
    let flat = false;
    const logic = () => { R.walk = [{ x0: -2.6, x1: 2.6, z0: WZ + .25, z1: 3.6 }, { x0: -2.6, x1: 2.6, z0: -5.5, z1: WZ - .25 }]; if (flat) R.walk.push({ x0: -2.6, x1: 2.6, z0: WZ - .3, z1: WZ + .3 }); R.eyeH = flat ? .3 : 1.6; };
    const onMat = i => Math.hypot(G.x - MATS[i][0], G.z - MATS[i][1]) < .95;
    const key = thing(R, { id: 'key', name: 'the key', node: hanging(art('key'), 1.22), x: 1.5, z: -4.2, hang: true, solid: false, fixed: true, lookable: false, reach: 1.8, far: 'A key, hanging beyond the wall.',
      use() { if (flat) { Snd.tick(); caption('You are folded flat on the floor. The key hangs far above you.', 4000); return; } takeKey(key, 'The key from beyond the wall.'); } });
    thing(R, { id: 'door', node: standing(art('door', 75), -H2), x: 2.93, z: 2.0, r: .3, reach: 1.9, solid: false, lookable: false, far: 'The door.',
      use() { if (flat) { Snd.tick(); caption('You are folded flat. The handle is a long way up.', 4000); return; } if (!G.hasKey) { Snd.rattle(); caption('Locked. The key hangs beyond the wall with the gap under it.', 4200); return; } Snd.creak(); G.done.flat = 1; nextRoom(); } });
    R.crNo = t => { const i = lines.indexOf(t); return i >= 0 && !t.on && !onMat(i) ? 'Stand on the paper figure first. Its line folds whoever is standing on it.' : ''; };
    R.crSay = t => t.on ? (flat ? 'Creased. Shut your eyes and the House stands you up again.' : 'Creased. Shut your eyes and the House folds you flat.') : 'Smoothed out again.';
    R.onStep = () => {
      R.msg = ''; const i = lines.findIndex(t => t.on); lines.forEach(t => t.set(false)); if (i < 0) return;
      if (!onMat(i)) { R.offN = (R.offN || 0) + 1; R.msg = 'Nothing folded. You had stepped off the paper figure.'; return; }
      flat = !flat; R.flatN = (R.flatN || 0) + 1; logic(); Snd.slide(0, 2); buzz([20, 40, 20]);
      R.msg = flat ? 'You have been folded flat. The gap under the wall is roomy now. Nothing above your ankles is in reach.' : 'You have been stood up again.';
    };
    R.onOpen = () => { if (R.msg) caption(R.msg, 4800); };
    R.debug = () => ({ flat, z: +G.z.toFixed(1), on: crOn(R).map(t => t.crease) });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'There is a paper figure on my floor, with a dotted line through its middle. Stand on it. Crease the line. Close your eyes. I have folded floors for you, and walls. It is your turn.'];
      if (G.hasKey && !s.k) return ['k', 'The key. Now fold yourself down again and post yourself home.'];
      if (flat && !s.f) return ['f', 'There. Flat as a letter. You will fit under anything now. You will not reach much.'];
      if (R.n >= 4 && !R.flatN && !s.h) return ['h', 'Stand on the paper figure before you crease its line. I fold whatever is standing on it.'];
      if (R.flatN >= 1 && G.z < WZ && !flat && !G.hasKey && R.n >= 8 && !s.h2) return ['h2', 'The key is hanging by the far wall. You are the right height for it again.'];
      return null;
    };
    logic();
    return R;
  }
  // Room: the pleat (day). Teaches Fold. Five strips of floor; the middle one is a hole. Touch a strip's tab and blink: that strip is
  // pleated away and everything beyond it comes two metres nearer. One pleat at a time. Fold the hole away.
  function roomPleat() {
    const R = newRoom('pleat'), g = R.group, tex = Tex.wall4, W = walls(g, -2.5, 2.5, -6, 4), F = folder(); R.noCreep = true;
    shell(g, -2.5, 2.5, -6, 4, tex);
    W.w(art('windowMoon'), 2.4, .95); W.w(art('windowMoon'), -1.0, .95); W.e(art('coatHooks'), 2.6, 1.0); odd(R, W.e(art('picture', 2), 0, 1.6), { flip: true }); W.s(art('sofa'), -.4, 0); odd(R, W.s(art('picture', 0), 1.7, 1.5), { flip: true });
    pendant(g, 0, 2.6); deco(g, art('plant'), -2.1, 0, 3.6, .5);
    lights(g, { spot: [.3, 2.95, 3.0, 0, 0, -1.6, 1.2, 1.15], points: [[0, 2.2, -1.0, 0xf1b765, .8, 8]], amb: .62 });
    R.start = { x: 0, z: 3.2, yaw: 0 }; R.fog = [10, 30];
    const L = 2, Z0 = 4, N = 5, PIT = 2, f = [0, 0, 0, 0, 0]; let want = [0, 0, 0, 0, 0];
    const zs = (i, ff) => { let z = Z0; for (let j = 0; j < i; j++) z -= L * (1 - ff[j]); return z; };
    const creaseM = new T.MeshBasicMaterial({ color: 0xa2472a });
    const P = [0, 1, 2, 3, 4].map(i => {
      const pg = new T.Group(), hA = new T.Group(), hB = new T.Group(); g.add(pg); pg.add(hA); pg.add(hB);
      const m = i === PIT ? new T.MeshBasicMaterial({ color: 0x0a0806, side: T.DoubleSide }) : mat(rep(Tex.floor, 2.5, .5), i % 2 ? { color: 0xe9dfc8 } : {});
      const a = new T.Mesh(new T.PlaneGeometry(4.96, L / 2), m); a.rotation.x = -H2; a.position.z = -L / 4; hA.add(a);
      const b = new T.Mesh(new T.PlaneGeometry(4.96, L / 2), m); b.rotation.x = -H2; b.position.z = L / 4; hB.add(b);
      if (i >= 1 && i <= 3) [hA, hB].forEach((h, k) => { const c = new T.Mesh(new T.PlaneGeometry(4.96, .05), creaseM); c.rotation.x = -H2; c.position.set(0, .004, k ? -.03 : .03 - 0); h.add(c); });
      return { pg, hA, hB };
    });
    const endG = new T.Group(); g.add(endG); addWall(endG, -2.5, 0, 2.5, 0, tex); endG.add(deco(endG, art('sconce'), -1.5, 1.9, .03, 0)); endG.add(deco(endG, art('sconce'), 1.5, 1.9, .03, 0));
    const key = thing(R, { id: 'key', name: 'the key', node: hanging(art('key'), 1.22), x: -1.2, z: -1.5, hang: true, solid: false, fixed: true, lookable: false, reach: 1.2, far: 'A key, hanging over the gap, nearer the far side.', use() { R.keyTaken = true; takeKey(key, 'The key to the pleated room.'); } });   // v9.0: it hangs in the hole, out of reach from this side; pleat the hole away and the key goes into the pleat with it
    const door = thing(R, { id: 'door', node: standing(art('door', 50), 0), x: 0, z: -5.55, r: .4, reach: 1.8, solid: false, lookable: false, far: 'The door, at the far end.',
      use() { if (!G.hasKey) { Snd.rattle(); caption(want[PIT] ? 'Locked. The key went into the pleat with the hole.' : 'Locked. The key hangs over the gap.', 4000); return; } Snd.creak(); G.done.pleat = 1; nextRoom(); } });
    const tabs = [1, 2, 3].map(i => foldTab(R, i, [0, -1.5, 1.3, -.2][i], 0, 0));   // spread sideways: from the start no sign stands in front of another
    const pose = () => {
      P.forEach((p, i) => { const c = Math.max(.02, 1 - f[i]), th = Math.acos(c); p.pg.position.set(0, .012, zs(i, f)); p.hA.rotation.x = th; p.hB.position.z = -L * c; p.hB.rotation.x = -th; p.hA.visible = p.hB.visible = f[i] < .985; });
      endG.position.z = zs(N, f) + .02; door.node.position.z = zs(N, f) + .45; key.node.position.z = zs(PIT, f) - 1.5 * (1 - f[PIT]);
      tabs.forEach(t => { t.node.position.z = zs(t.tab, f) - L / 2 * (1 - f[t.tab]); });
    };
    const logic = () => {
      R.walk = []; for (let i = 0; i < N; i++) if (i !== PIT && !want[i]) R.walk.push({ x0: -2.1, x1: 2.1, z0: zs(i + 1, want) + (i === N - 1 ? .5 : 0), z1: zs(i, want) - (i ? 0 : .4) });
      door.z = zs(N, want) + .45; key.z = zs(PIT, want) - 1.5; key.node.visible = !want[PIT] && !R.keyTaken; if (!R.keyTaken) key.gone = !!want[PIT];
      tabs.forEach(t => { t.z = zs(t.tab, want) - L / 2 * (1 - want[t.tab]); });
    };
    const panelOf = z => { for (let i = 0; i < N; i++) if (z > zs(i + 1, want)) return i; return N - 1; };
    pose(); logic();
    R.onStep = () => {
      const pk = R.pick; R.pick = null; R.msg = ''; if (pk == null) return;
      const me = panelOf(G.z), d = zs(me, want) - G.z;
      if (pk === me) { R.msg = 'You were standing on that strip. The House will not fold a guest. Not this one.'; return; }
      const nw = [0, 0, 0, 0, 0]; if (!want[pk]) nw[pk] = 1;
      nw.forEach((v, i) => { if (v !== want[i]) F.go(i, x => { f[i] = x; pose(); }, f[i], v); });
      want = nw; G.z = zs(me, want) - d; G.walk = null; logic(); R.folds = (R.folds || 0) + 1; Snd.slide(0, 3); buzz([20, 40, 20]);
      if (nw[PIT] && !R.keyTaken) R.tucked = (R.tucked || 0) + 1;
      R.msg = nw[pk] ? (pk === PIT ? (R.keyTaken ? 'The hole has been pleated away. The far floor is at your feet.' : 'The hole has been pleated away, and the key with it. The far floor is at your feet.') : 'That strip of floor has been pleated away. Everything beyond it is two strides nearer.') : 'The pleat has been smoothed out again.';
    };
    R.onOpen = () => { if (R.msg) caption(R.msg, 4600); };
    R.tick = () => { F.tick(); tabTick(R); };
    R.debug = () => ({ want, z: +G.z.toFixed(1), walk: R.walk.length });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'This room is mine to fold. See the signs. Look at one, then close your eyes, and I will put a pleat in the floor just there. I am allowed to finish a fold while you watch. It is only tidying.'];
      if (G.hasKey && !s.k) return ['k', 'The key. You put the hole back to get at it. Most guests only want rid of a hole.'];
      if (want[PIT] && !s.f) return ['f', 'There. A hole is only paper with nothing printed on it. It folds as well as anything. So does whatever was hanging in it.'];
      if (R.folds && !want[PIT] && !s.g) return ['g', 'A pleat. What was two strides away is none. But you have folded good floor, and kept the hole.'];
      if (R.tucked && R.n >= 7 && !G.hasKey && !s.h2) return ['h2', 'A pleat keeps what it folds. Smooth it out and it gives everything back. It does not mind which side of it you are standing on.'];
      if (R.n >= 5 && !R.folds && !s.h) return ['h', 'Look straight at a sign that says fold. Then close your eyes. I cannot fold while you are watching the crease.'];
      return null;
    };
    return R;
  }

  // Room: shut like a book (night). The far side of a gap is a page you cannot walk on. Choose one of three creases and blink: everything
  // beyond the crease is pressed across to the same distance on the near side of it. What lands in the gap falls.
  // Middle crease: the key lands on your side and the Tenant lands in the gap.
  function roomHalf() {
    const R = newRoom('half'), g = R.group, tex = Tex.wall3, W = walls(g, -3, 3, -8, 4), F = folder(); R.noCreep = true;
    shell(g, -3, 3, -8, 4, tex);
    W.w(art('windowMoon'), 2.2, .95); W.w(art('windowMoon'), -6.6, .95); W.e(art('windowMoon'), 1.0, .95); W.e(art('longClock', 6), -6.4, 0); W.e(art('picture', 3), -3.6, 1.6); W.n(art('sconce'), -1.6, 1.9); W.n(art('sconce'), 1.6, 1.9); W.n(art('picture', 1), 0, 1.7); W.s(art('picture', 4), -2.0, 1.5); W.s(art('coatHooks'), 2.0, 1.0);
    pendant(g, 0, 1.6); pendant(g, 0, -5.0); lay(g, art('runner'), 0, .009, 1.6, 0); deco(g, art('cobweb'), -2.6, 2.2, -7.97);
    lights(g, { spot: [0, 2.95, 2.6, 0, 0, -2.6, 1.1, 1.2], points: [[0, 2.2, 1.4, 0xf1b765, .8, 7], [0, 2.2, -5.0, 0xf1b765, .9, 8]], amb: .5 });
    R.walk = [{ x0: -2.6, x1: 2.6, z0: -.85, z1: 3.2 }]; R.start = { x: 0, z: 2.2, yaw: 0 }; R.fog = [12, 34];
    const gap = new T.Mesh(new T.PlaneGeometry(6, 1), new T.MeshBasicMaterial({ color: 0x0a0806 })); gap.rotation.x = -H2; gap.position.set(0, .012, -1.5); g.add(gap);
    const CR = [-2, -3, -4.5], GAP0 = -2, GAP1 = -1, creaseM = new T.MeshBasicMaterial({ color: 0xa2472a });
    CR.forEach((c, i) => { const m = new T.Mesh(new T.PlaneGeometry(6, .05), creaseM); m.rotation.x = -H2; m.position.set(0, .013, c - (i ? 0 : .04)); g.add(m); foldTab(R, i, [-1.7, 0, 1.7][i], c - (i ? 0 : .12), 0, { reach: 14, far: null }); });
    const page = new T.Mesh(new T.PlaneGeometry(6, 1), new T.MeshBasicMaterial({ color: 0xe6dcc3, side: T.DoubleSide, transparent: true, opacity: .93 })), pageG = new T.Group(); page.rotation.x = -H2; pageG.add(page); pageG.visible = false; g.add(pageG);
    const KEY0 = [1.6, -6.5], kn = new T.Group(), km = cutMesh(art('key')); km.position.y = .82; km.scale.set(.7, .7, 1); kn.add(km); const st = new T.Mesh(new T.BoxGeometry(.3, .8, .3), mat(Tex.wood)); st.position.y = .4; kn.add(st);
    const key = thing(R, { id: 'key', name: 'the key', node: kn, x: KEY0[0], z: KEY0[1], solid: false, fixed: true, lookable: false, reach: 1.9, far: 'A key on a stand. On the far page.', use() { takeKey(key, 'The key. It came across with the fold.'); } });
    const ten = thing(R, makeTenant(R, -1.2, -4)); ten.lookable = false; ten.active = false; ten.step = 1.2; ten.min = .55; ten.node.rotation.y = 0;
    const trunk = { node: deco(g, art('trunk'), .2, 0, -5.2, .2, true), x: .2, z: -5.2 };
    thing(R, { id: 'door', node: standing(art('door', 51), Math.PI), x: 0, z: 3.55, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!G.hasKey) { Snd.rattle(); caption('Locked. The key is on a stand, on the far side of the gap.', 4000); return; } Snd.creak(); nextRoom(); } });
    const put = (t, z) => { t.z = z; t.node.position.z = z; };
    R.onStep = () => {
      const pk = R.pick; R.pick = null; R.msg = '';
      if (R.lost) { R.lost = false; put(key, KEY0[1]); key.node.visible = true; key.gone = false; }
      if (pk != null) {
        const c = CR[pk], out = []; R.folds = (R.folds || 0) + 1; Snd.slide(0, 3); buzz([20, 40, 20, 40, 20]);
        [['key', key], ['ten', ten], ['trunk', trunk]].forEach(q => { const t = q[1]; if (t.gone || t.z >= c) return; const z = 2 * c - t.z;
          if (z >= GAP0 && z <= GAP1) { t.gone = true; t.node.visible = false; out.push(q[0] === 'key' ? 'The key fell into the gap.' : q[0] === 'ten' ? 'Something tall went into the gap.' : 'The trunk went into the gap.'); if (q[0] === 'key') R.lost = true; if (q[0] === 'ten') R.fell = true; }
          else { put(t, Math.min(3.0, z)); if (z > GAP1) { if (q[0] === 'key') { R.keyHere = true; out.push('The key is on your side now.'); } if (q[0] === 'ten') { R.tenHere = true; R.tenant = ten; ten.active = true; faceMe(ten); out.push('So is something else.'); } } } });
        pageG.position.set(0, .02, c); page.scale.y = c + 8; page.position.z = -(c + 8) / 2; pageG.visible = true; F.go('page', x => { pageG.rotation.x = x; pageG.visible = x > .01; }, 1.5, 0);
        R.msg = 'The far page was pressed against yours along that crease. ' + (out.join(' ') || 'Nothing reached your side.');
      } else if (R.tenHere && fright() && !ten.gone) { if (approach(ten)) { faceMe(ten); Snd.drag(panOf(ten), distTo(ten)); buzz([40, 40, 90]); } }
      if (R.tenHere && fright() && !ten.gone && distTo(ten) < 1.0) B.caught = true;
    };
    R.onOpen = () => { if (R.msg) caption(R.msg, 5600); };
    R.tick = () => { F.tick(); tabTick(R); };
    R.debug = () => ({ key: +key.z.toFixed(1), ten: ten.gone ? 'gone' : +ten.z.toFixed(1), trunk: trunk.gone ? 'gone' : +trunk.z.toFixed(1) });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'Mind the gap. The far side of this room is a page you cannot walk on. But a page can be shut. Choose a crease, close your eyes, and I will press that page against yours. What is on it comes off on your side. Like wet ink.'];
      if (G.hasKey && !s.k) return ['k', 'You have it. Out you go. I shall press the room flat again when you have gone.'];
      if (R.fell && !s.d) return ['d', 'It landed where there is no floor. I did warn it about that gap. I did not warn it very loudly.'];
      if (R.tenHere && !s.t) return ['t', fright() ? 'Oh. That came off on your side too. You chose the crease. I only fold.' : 'The Lodger came across too. He likes an outing.'];
      if (R.lost && !s.l) return ['l', 'The key went down the gap. I shall fish it out and put it back where it was. Choose again.'];
      if (R.folds >= 2 && !R.keyHere && !s.h) return ['h', 'A thing lands as far this side of the crease as it stood beyond it. Count the boards.'];
      return null;
    };
    return R;
  }

  // Room: paper stairs (dawn). A staircase printed flat on the floor. Touch its tab and blink: it is creased upright, a concertina, up to
  // the ledge where the key hangs. Upright, it stands across the door. Fold up, fetch the key, come down, fold flat, leave.
  function roomSteps() {
    const R = newRoom('steps'), g = R.group, tex = Tex.wall7, W = walls(g, -3, 3, -4, 4), F = folder(); R.noCreep = true; R.eyeH = 1.6;
    shell(g, -3, 3, -4, 4, tex);
    W.e(art('windowMoon'), 1.8, .95); W.e(art('windowMoon'), -1.0, .95); W.s(art('sofa'), .6, 0); odd(R, W.s(art('picture', 3), -1.8, 1.5), { flip: true }); W.w(art('coatHooks'), 2.8, 1.0); odd(R, W.n(art('picture', 0), -1.2, 2.2), { flip: true }); W.n(art('sconce'), .4, 2.3);
    lay(g, art('rug'), .8, .008, 1.2, 0); deco(g, art('plant'), 2.6, 0, 3.5, -.5); pendant(g, .8, 1.4);
    lights(g, { spot: [.4, 2.95, 2.0, 0, 0, -1.6, 1.2, 1.15], points: [[0, 2.5, -2.6, 0xf1b765, .8, 7]], amb: .62 });
    R.start = { x: .4, z: 3.2, yaw: .42 }; R.fog = [9, 28];
    const LH = 1.4, SX0 = -2.6, SX1 = -1.4, SZ0 = -2.5, SZ1 = 1.6, NS = 7, D = (SZ1 + 2.4) / NS, paperM = mat(Tex.bone, { color: 0xe6dcc3 }), lineM = new T.MeshBasicMaterial({ color: 0xa2472a });
    const ledge = new T.Mesh(new T.BoxGeometry(6, LH, 1.6), mat(rep(Tex.panel, 6, 1))); ledge.position.set(0, LH / 2, -3.2); ledge.castShadow = ledge.receiveShadow = true; g.add(ledge);
    const print = new T.Mesh(new T.PlaneGeometry(SX1 - SX0, SZ1 + 2.4), paperM); print.rotation.x = -H2; print.position.set((SX0 + SX1) / 2, .013, (SZ1 - 2.4) / 2); g.add(print);
    for (let k = 0; k <= NS; k++) { const l = new T.Mesh(new T.PlaneGeometry(SX1 - SX0, .04), lineM); l.rotation.x = -H2; l.position.set((SX0 + SX1) / 2, .015, SZ1 - k * D); g.add(l); }
    const stG = new T.Group(); g.add(stG); for (let k = 0; k < NS; k++) { const h = (k + 1) * LH / NS, b = new T.Mesh(new T.BoxGeometry(SX1 - SX0 - .02, h, D - .01), paperM); b.position.set((SX0 + SX1) / 2, h / 2, SZ1 - (k + .5) * D); b.castShadow = b.receiveShadow = true; stG.add(b); const e = new T.Mesh(new T.BoxGeometry(SX1 - SX0, .03, .03), lineM); e.position.set((SX0 + SX1) / 2, h, SZ1 - k * D - .01); stG.add(e); }
    stG.scale.y = .001; stG.visible = false;
    let up = false; const S = { x0: SX0, x1: SX1, z0: SZ0, z1: SZ1, off: true };
    R.walk = [{ x0: -2.6, x1: 2.6, z0: -2.15, z1: 3.6 }, S, { x0: -2.6, x1: 2.6, z0: -3.6, z1: -2.45 }];
    const hAt = (x, z) => z < -2.3 ? LH : (up && x >= SX0 && x <= SX1 && z <= SZ1) ? Math.min(NS, Math.ceil((SZ1 - z) / D)) * LH / NS : 0;
    const key = thing(R, { id: 'key', name: 'the key', node: hanging(art('key'), LH + 1.1), x: 1.8, z: -3.2, hang: true, solid: false, fixed: true, lookable: false, reach: 1.8, far: 'A key, hanging above the ledge.',
      use() { if (hAt(G.x, G.z) < LH) { Snd.tick(); caption('The key hangs above the ledge. You cannot reach it from down here.', 4200); return; } takeKey(key, 'The key, from the ledge.'); } });
    thing(R, { id: 'door', node: standing(art('door', 52), H2), x: -2.56, z: -.4, r: .4, reach: 1.5, solid: false, lookable: false, far: 'A door, in the wall beside the printed stairs.',
      use() { if (up) { Snd.rattle(); caption('The paper stairs stand right across this door. It cannot open.', 4200); return; } if (!G.hasKey) { Snd.rattle(); caption('Locked. The key hangs above the ledge.', 4000); return; } Snd.creak(); nextRoom(); } });
    foldTab(R, 0, -.9, 2.0, 0);
    R.onStep = () => {
      const pk = R.pick; R.pick = null; R.msg = ''; if (pk == null) return;
      if (hAt(G.x, G.z) > 0) { R.msg = 'You were standing on them. The House will not fold a guest.'; return; }
      up = !up; S.off = !up; stG.visible = true; F.go('st', x => { stG.scale.y = Math.max(.001, x); stG.visible = x > .01; }, up ? 0 : 1, up ? 1 : 0); R.folds = (R.folds || 0) + 1; Snd.slide(0, 3); buzz([20, 40, 20]);
      if (up && G.x < SX1 + .3 && G.z < SZ1 + .2 && G.z > -2.2) G.x = SX1 + .4;
      R.msg = up ? 'The printed stairs have been creased upright.' : 'The stairs have been pressed flat again.';
    };
    R.onOpen = () => { if (R.msg) caption(R.msg, 4200); };
    R.tick = () => { F.tick(); tabTick(R); R.eyeH = 1.6 + hAt(G.x, G.z); };
    R.debug = () => ({ up, h: +hAt(G.x, G.z).toFixed(2) });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'I ran out of card for a staircase. So I printed one. Look at the sign and close your eyes, and I will crease it upright. Do it again, and I will press it flat.'];
      if (G.hasKey && up && !s.k) return ['k', 'The key. Now, the door is behind the stairs, is it not. How thoughtless of me.'];
      if (up && !s.u) return ['u', 'Up they come. Every other crease the other way. A concertina. Tread softly. They are only paper.'];
      if (G.hasKey && !up && !s.w) return ['w', 'Flat again. You fold a tidy room. I may keep you.'];
      return null;
    };
    return R;
  }

  // Room: the folding table (day). One sheet, two creases to choose from. Each blink with a crease chosen is one fold; three folds make a
  // thing. Valley, mountain, valley makes a key (the chart says: the boat's first, the hat's second, the boat's last).
  function roomOrigami() {
    const R = newRoom('origami'), g = R.group, W = walls(g, -3, 3, -3.6, 3.5), F = folder(); R.noCreep = true;
    shell(g, -3, 3, -3.6, 3.5, Tex.wall6);
    W.w(art('bookshelf', 1), -1.4, 0); W.w(art('windowMoon'), 1.6, .95); W.e(art('windowMoon'), -1.2, .95); W.e(art('pigeonholes'), 1.4, 1.2); W.s(art('sofa'), -.8, 0); odd(R, W.s(art('picture', 2), 1.8, 1.5), { flip: true });
    const chart = (t, x, y) => { const m = W.n(art('sign', t), x, y); m.scale.set(2.1, 2.1, 1); return m; };
    chart('BOAT: V, V, V', -1.5, 2.3); chart('HAT: M, M, M', .1, 2.3); chart('KEY: 1ST OF BOAT,', -2.0, 1.8); chart('2ND OF HAT,', -.5, 1.8); chart('3RD OF BOAT', 1.0, 1.8);
    pendant(g, 0, .4); lay(g, art('rug'), 0, .008, 1.2, 0); deco(g, art('floorLamp'), -2.6, 0, 3.0, .5); deco(g, art('stool'), 1.9, 0, .4, -.4, true);
    odd(R, deco(g, art('cat'), 0, 0, 0, 0, true), { roam: true, spots: [[-2.2, 0, .6, .8], [2.3, 0, 2.2, -.8], [-.6, .42, 3.0, 2.9]] });
    lights(g, { spot: [.4, 2.95, 1.8, 0, 0, -1.6, 1.2, 1.15], points: [[0, 2.2, -1.4, 0xf1b765, .8, 6]], amb: .6 });
    R.walk = [{ x0: -2.7, x1: 2.7, z0: -3.2, z1: 3.1 }]; R.start = { x: 0, z: 2.0, yaw: 0 }; R.fog = [8, 26];
    table(g, 0, -1.7, 1.5, .8, .85); [-.45, .45].forEach(x => blocker(R, x, -1.7, .5));
    const NAMES = { boat: 'A paper boat.', hat: 'A paper hat.', dart: 'A paper dart.', key: 'A paper key.', crumple: 'A crumple.' }, MAP = { VVV: 'boat', MMM: 'hat', VMV: 'key', VVM: 'dart' };
    const pn = new T.Group(), sh = {}; [['s0', art('sheet', 0)], ['s1', art('sheet', 1)], ['s2', art('sheet', 2)]].concat(Object.keys(NAMES).map(k => [k, art('fold3', k)])).forEach(q => { const m = cutMesh(q[1], false); m.visible = false; pn.add(m); sh[q[0]] = m; });
    let seq = '', cur = 's0'; const show = k => { cur = k; Object.keys(sh).forEach(q => { sh[q].visible = q === k; }); }; show('s0');
    const paper = thing(R, { id: 'paper', name: 'the sheet', node: pn, x: 0, z: -1.7, solid: false, fixed: true, lookable: false, reach: 2.2,
      use() { if (cur === 'key') { takeKey(paper, 'A paper key. Stiff enough to turn.'); return; } caption(seq.length < 3 ? 'A sheet of paper, folded ' + ['not at all', 'once', 'twice'][seq.length] + '. Look at VALLEY or MOUNTAIN, then shut your eyes.' : NAMES[cur] + ' Touch SMOOTH FLAT and shut your eyes to start again.', 4600); } });
    pn.position.y = .9;
    foldTab(R, 'V', -.75, -1.05, 0, { text: 'V: VALLEY', sc: 1.15, far: 'A paper tab. It says VALLEY.' }); foldTab(R, 'M', .75, -1.05, 0, { text: 'M: MOUNTAIN', sc: 1.15, far: 'A paper tab. It says MOUNTAIN.' }); foldTab(R, 'F', 0, -.8, 0, { text: 'SMOOTH FLAT', sc: 1.0, far: 'A paper tab. It says SMOOTH FLAT.' });
    thing(R, { id: 'door', node: standing(art('door', 53), 0), x: 2.1, z: -3.15, r: .4, reach: 1.8, solid: false, lookable: false,
      use() { if (!G.hasKey) { Snd.rattle(); caption('Locked. No key in this room. Only paper.', 4000); return; } Snd.creak(); nextRoom(); } });
    R.onStep = () => {
      const pk = R.pick; R.pick = null; R.msg = ''; R.say = null; if (pk == null || G.hasKey) return;
      if (pk === 'F') { seq = ''; show('s0'); R.msg = 'The sheet has been smoothed flat.'; }
      else if (seq.length >= 3) { R.msg = 'It will not take another fold. Look at SMOOTH FLAT and shut your eyes to start again.'; return; }
      else { seq += pk; R.folds = (R.folds || 0) + 1; if (seq.length < 3) { show('s' + seq.length); R.msg = (pk === 'V' ? 'A valley fold. ' : 'A mountain fold. ') + (3 - seq.length) + ' to go.'; } else { const k = MAP[seq] || 'crumple'; show(k); R.made = k; R.msg = NAMES[k]; R.say = { boat: 'A boat. Very nice. It will not open a door.', hat: 'A hat. It suits you. It is not a key.', dart: 'A dart. Do not throw it at the cat.', key: 'A key. Paper. But then, so is the lock.', crumple: 'That is not anything. That is a crumple. Smooth it flat.' }[k]; } }
      Snd.slide(0, 2); buzz([20, 40, 20]); F.go('p', x => { pn.scale.set(x, 1, 1); }, .15, 1);
    };
    R.onOpen = () => { if (R.msg) caption(R.msg, 4200); };
    R.tick = () => { F.tick(); tabTick(R); pn.rotation.y = Math.atan2(G.x - paper.x, G.z - paper.z); };
    R.debug = () => ({ seq, cur });
    R.line = () => {
      const s = R.said;
      if (!s.a) return ['a', 'A folding table, and one sheet. Two creases to choose from: a valley, or a mountain. Choose, close your eyes, and I fold. Three folds make a thing. The chart on the wall will tell you what.'];
      if (R.say) return ['r' + R.n, R.say];
      if (R.folds >= 9 && !G.hasKey && !s.h) return ['h', 'The key borrows a little from each of the other two.'];
      return null;
    };
    return R;
  }

  const ROOMS = [roomDesk, roomSkittles, roomKitchen, roomWarm, roomHide, roomDotted, roomParlour, roomDining, roomDrawers, roomHall, roomPaper, roomLanding, roomLinen, roomGallery, roomLoop, roomNine, roomStairs, roomAttic, roomDark, roomCount, roomBox, roomView, roomTwin, roomGarden, roomPleat, roomFlat, roomScales, roomTurn, roomMusic, roomWax, roomOrigami, roomSafe, roomSmall, roomPortraits, roomTwelve, roomPrints, roomHalf, roomLift, roomSteps, roomSizes, roomTide, roomMirror, roomGates, roomLamps, roomShelf, roomFan, roomPack, roomCatatonic, roomClocks, roomBooks, roomBoiler, roomFloyd, roomDry, roomFoldin, roomSettings, roomWatchers, roomTorn, roomNarrow, roomMap, roomBridge, roomSun, roomPath, roomEcho, roomLate, roomSolve, roomLedger];

  // A room that is folded away gives back what it took: its shapes, its materials, the wall and floor textures cut for it, and its lamp's shadow.
  // Without this every room ever visited stays in the phone's graphics memory, and a long shift ends with the page being thrown out.
  function disposeRoom(R) {
    const keep = new Set(Object.keys(Tex || {}).map(k => Tex[k])), mats = new Set(); Object.keys(artCache).forEach(k => keep.add(artCache[k].tex));
    R.group.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => mats.add(m)); if (o.customDepthMaterial) mats.add(o.customDepthMaterial);
      if (o.isLight && o.shadow && o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; }
    });
    mats.forEach(m => { if (m.map && !keep.has(m.map)) m.map.dispose(); m.dispose(); });
  }
  // v6.1: each room's name unfolds on a paper card when the eyes first open in it
  function nameCard(ix) {
    let c = $('namecard'); if (!c) { c = document.createElement('div'); c.id = 'namecard'; c.style.cssText = 'position:fixed;left:16px;right:16px;top:27%;z-index:8;display:none;justify-content:center;perspective:600px;pointer-events:none';
      c.innerHTML = '<div style="background:#efe6cf;color:#1d1712;padding:12px 22px 13px;border-radius:4px;box-shadow:0 8px 24px rgba(0,0,0,.5);text-align:center;max-width:78%;transform-origin:50% 0;transition:transform .5s cubic-bezier(.2,1.5,.4,1),opacity .35s;font-family:inherit"><div style="font-size:10.5px;letter-spacing:.24em;opacity:.6"></div><div style="font-size:21px;line-height:1.2;margin-top:3px"></div></div>'; document.body.appendChild(c); }
    const d = c.firstChild; clearInterval(nameCard.w); clearTimeout(nameCard.t); c.style.display = 'none'; let tries = 0;
    nameCard.w = setInterval(() => { if (++tries > 300 || G.ix !== ix) { clearInterval(nameCard.w); return; } if (!(G.mode === 'play' && B.phase === 'open')) return; clearInterval(nameCard.w);
      d.children[0].textContent = 'ROOM ' + (ix + 1); d.children[1].textContent = ROOM_NAMES[ix] || ''; d.style.transform = 'rotateX(-88deg)'; d.style.opacity = '0'; c.style.display = 'flex';
      requestAnimationFrame(() => requestAnimationFrame(() => { d.style.transform = 'rotateX(0)'; d.style.opacity = '1'; }));
      nameCard.t = setTimeout(() => { d.style.transform = 'rotateX(-88deg)'; d.style.opacity = '0'; setTimeout(() => { c.style.display = 'none'; }, 400); }, 2400); }, 200);
  }
  function loadRoom(ix) {
    nameCard(ix);
    coachShow(''); coachPoint(''); $('reticle').classList.remove('lock');
    FX.clear(); if (room) { scene.remove(room.group); try { disposeRoom(room); } catch (e) { } }
    G.ix = ix; G.hasKey = false; document.body.classList.remove('narrow'); $('inv').classList.remove('on'); if ($('dry')) $('dry').style.display = 'none';
    if (lookKey2() !== curLook) applySkin();
    room = ROOMS[ix](); scene.add(room.group); Rec.keep(['common', ROOMS[ix].name].concat(ROOMS[ix + 1] ? [ROOMS[ix + 1].name] : []));
    G.x = room.start.x; G.z = room.start.z; G.yaw = room.start.yaw; G.pitch = 0; G.walk = G.pending = G.last = G.gaze = G.swA = G.swB = G.seat = null;
    scene.fog.near = room.fog[0]; scene.fog.far = room.fog[1];
    Snd.fx('room', ROOMS[ix].name, !!room.beat, ix);
    catify(room); portify(room); pokify(room);
    save();
  }
  // v5.2: the family portraits do not hold a pose. Some blinks, one of them is caught doing something else; some drift back.
  // Mild poses anywhere; the freaky ones only at night or dawn with Gentle off. Rooms where a portrait is the puzzle are left alone.
  const MILD = [0, 1, 2, 3, 4], FREAK = [5, 6, 7, 8, 9, 10, 11];
  function portify(R) {
    if (R.id === 'portraits' || R.id === 'twin' || R.id === 'loop') return;   // in The Passage a portrait that changed on a blink read as the puzzle's own change
    const base = [art('portrait'), art('portrait', 0), art('portrait', 1)]; R.ports = [];
    R.group.traverse(m => { if (m.isMesh && base.indexOf(m.userData.a) >= 0 && !m.userData.thing) R.ports.push({ m, tex: m.material.map, k: -1 }); });
  }
  function portSet(p, k) { const tex = k < 0 ? p.tex : art('sitter', k).tex; p.m.material.map = tex; if (p.m.customDepthMaterial) p.m.customDepthMaterial.map = tex; p.k = k; }
  function portTick(R) {
    const L = R.ports; if (!L || !L.length || R.n < 2) return;
    const day = phase() === 'day', fr = fright();
    L.forEach(p => { if (p.k >= 0 && Math.random() < .45) portSet(p, -1); });
    let n = Math.random() < (day ? .6 : .9) ? 1 : 0; if (n && !day && L.length > 1 && Math.random() < .4) n = 2; if (n && L.length >= 5) n++;
    for (let i = 0; i < n; i++) { const p = L[Math.random() * L.length | 0], set = fr && Math.random() < .55 ? FREAK : MILD; let k; do { k = set[Math.random() * set.length | 0]; } while (k === p.k); portSet(p, k); R.portN = (R.portN || 0) + 1; }
  }
  // v5.2: drawers, lids and cupboard doors can be tried, once each. A keepsake, a small fright (never in Gentle or by day), or nothing much.
  const POKE = { sideboard: 'drawer', dresser: 'drawer', trunk: 'lid', crate: 'lid', wardrobe: 'door', hatbox: 'lid', pigeonholes: 'pigeonhole', linen: 'cupboard', bed: 'space under the bed', bookshelf: 'gap behind the books' };
  const KEEPS = ['a brass button', 'a pressed flower', 'a paper star', 'a glass marble', 'a tram ticket', 'a tiny key that fits nothing', 'a sugar mouse', 'a thimble', 'a wound-down watch', 'a folded paper boat', 'a single chess pawn', 'a wishbone'];
  const DULL = ['Dust, and a dead match.', 'Napkins, each folded into a little house.', 'Candle ends.', 'A note: NOT IN HERE.', 'String. A great deal of string.', 'Empty. It smells of lavender.', 'A list of names, all crossed out but one. Yours is not on it.', 'Old keys. None of them the right shape.'];
  const SCARE = ['Something inside pushes it shut again. Firmly.', 'A paper eye, looking up at you. It folds itself shut.', 'A knock from inside. Then another, lower down.', 'It is full of hands, folded flat. One of them is warm.', 'A breath comes out of it. Not yours.'];
  const SOFT = ['A moth flies out, in no hurry.', 'The cat has been keeping something in here. It is none of your business.', 'A music box plays four notes and gives up.', 'A paper frog. It hops once, out of politeness.'];
  const keepCount = () => (G.keeps && G.keeps.n) || 0;
  // v6.0: every keepsake is a drawn paper cut-out. Finding one stands it up on a little card, like a pop-up book; the pause menu has a gallery of all twelve.
  const keepImg = k => art('keepsake', k).tex.image.toDataURL();
  // v9.8 (Thomas: "finding things behind appearing doors should be added to the trinket list"): what stands behind a spare door is kept in the
  // Keepsakes list too, once per kind. The paper moths count as one entry (with how many of them you have).
  const FINDS = [['moth', 'Paper moths', 'moth'], ['tenant', 'Somebody in the cupboard', 'tenant'], ['cat', 'The cat\u2019s cupboard', 'cat'], ['eye', 'An eye that closes first', 'eye'], ['echo', 'A spare of you', 'echo'], ['coats', 'Damp coats and boots', 'boots'], ['doors', 'Doors behind doors', ['door', 1]], ['bricks', 'A bricked-up doorway', null]];
  const findGot = k => k === 'moth' ? mothCount() > 0 : !!(G.keeps && G.keeps['door:' + k]), findCount = () => FINDS.filter(f => findGot(f[0])).length;
  function findImg(f) {
    if (f[2]) { try { return art.apply(null, [].concat(f[2])).tex.image.toDataURL(); } catch (e) { } }
    const c = document.createElement('canvas'); c.width = c.height = 150; const x = c.getContext('2d'); x.fillStyle = '#3b2a1d'; x.fillRect(35, 12, 80, 130);
    for (let r = 0; r < 8; r++) for (let q = -1; q < 3; q++) { x.fillStyle = (r + q) % 3 ? '#7a4c2e' : '#6a4329'; x.fillRect(Math.max(37, 37 + q * 27 + (r % 2 ? 13 : 0)), 14 + r * 16, Math.min(25, 113 - Math.max(37, 37 + q * 27 + (r % 2 ? 13 : 0))), 14); }
    return c.toDataURL();
  }
  function doorFind(k) {
    const f = FINDS.filter(q => q[0] === k)[0]; if (!f) return; const first = !findGot(k); G.keeps = G.keeps || {}; G.keeps['door:' + k] = 1; if (!first && k !== 'moth') return;
    save(); if (first) setTimeout(() => prize(-1, f), 700);
  }
  function prize(k, f) {
    let p = $('prize'); if (!p) { p = document.createElement('div'); p.id = 'prize'; p.style.cssText = 'position:fixed;left:0;right:0;top:16%;z-index:25;display:none;justify-content:center;perspective:700px;pointer-events:none';
      p.innerHTML = '<div id="prizeCard" style="pointer-events:auto;width:210px;padding:16px 14px 12px;background:#efe6cf;color:#1d1712;border-radius:6px;box-shadow:0 10px 30px rgba(0,0,0,.55);text-align:center;transform-origin:50% 100%;transition:transform .55s cubic-bezier(.2,1.5,.4,1),opacity .3s;font-family:inherit"><div style="font-size:11px;letter-spacing:.22em;opacity:.6">KEEPSAKE</div><img id="prizeImg" alt="" style="width:150px;height:150px;display:block;margin:6px auto 4px;transform-origin:50% 100%;transition:transform .7s cubic-bezier(.2,1.6,.4,1) .15s"><div id="prizeName" style="font-size:17px;line-height:1.25"></div><div id="prizeN" style="font-size:12px;opacity:.65;margin-top:4px"></div></div>';
      document.body.appendChild(p); p.firstChild.addEventListener('click', () => hidePrize()); }
    const c = $('prizeCard'), im = $('prizeImg'); c.firstChild.textContent = f ? 'BEHIND A DOOR' : 'KEEPSAKE';
    if (f) { im.src = findImg(f); $('prizeName').textContent = f[1]; $('prizeN').textContent = findCount() + ' of ' + FINDS.length + ' behind doors. Kept in Keepsakes.'; }
    else { im.src = keepImg(k); $('prizeName').textContent = KEEPS[k].charAt(0).toUpperCase() + KEEPS[k].slice(1); $('prizeN').textContent = keepCount() + ' of ' + KEEPS.length + (keepCount() >= KEEPS.length ? '. That is all of them.' : ''); }
    c.style.transform = 'rotateX(-80deg) scale(.6)'; c.style.opacity = '0'; im.style.transform = 'rotateX(88deg)'; p.style.display = 'flex';
    requestAnimationFrame(() => requestAnimationFrame(() => { c.style.transform = 'rotateX(0) scale(1)'; c.style.opacity = '1'; im.style.transform = 'rotateX(0)'; })); Snd.flick(0);
    clearTimeout(prize.t); prize.t = setTimeout(hidePrize, 4200);
  }
  function hidePrize() { const p = $('prize'); if (!p) return; clearTimeout(prize.t); $('prizeCard').style.opacity = '0'; setTimeout(() => { p.style.display = 'none'; }, 320); }
  function showKeeps() {
    const L = $('keepList'), n = Math.min(keepCount(), KEEPS.length); L.textContent = ''; $('keepSub').textContent = n + ' of ' + KEEPS.length + ' found. Try drawers, lids and cupboards.';
    const tile = (src, got, name) => { const d = document.createElement('div'); d.style.cssText = 'width:31%;margin:0 1% 12px;text-align:center;font-size:12px;line-height:1.2';
      const im = document.createElement('img'); im.src = src; im.alt = ''; im.style.cssText = 'width:100%;aspect-ratio:1;object-fit:contain;display:block;' + (got ? '' : 'filter:brightness(0);opacity:.22'); d.appendChild(im);
      const t = document.createElement('div'); t.textContent = got ? name : '?'; t.style.opacity = got ? '1' : '.5'; d.appendChild(t); L.appendChild(d); };
    KEEPS.forEach((nm, k) => { const d = document.createElement('div'), got = k < n; d.style.cssText = 'width:31%;margin:0 1% 12px;text-align:center;font-size:12px;line-height:1.2';
      const im = document.createElement('img'); im.src = keepImg(k); im.alt = ''; im.style.cssText = 'width:100%;display:block;' + (got ? '' : 'filter:brightness(0);opacity:.22'); d.appendChild(im);
      const t = document.createElement('div'); t.textContent = got ? nm.charAt(0).toUpperCase() + nm.slice(1) : '?'; t.style.opacity = got ? '1' : '.5'; d.appendChild(t); L.appendChild(d); });
    const hd = document.createElement('div'); hd.style.cssText = 'width:100%;margin:6px 0 12px;text-align:center;font-size:13px;opacity:.75'; hd.textContent = 'Behind doors that appear: ' + findCount() + ' of ' + FINDS.length + '. Open a door that was not there before.'; L.appendChild(hd);
    FINDS.forEach(f => tile(findImg(f), findGot(f[0]), f[0] === 'moth' ? 'Paper moths, ' + mothCount() + ' of ' + MOTHS.length : f[1]));
    overlay('menu', false); overlay('keeps', true);
  }
  function pokify(R) {
    const by = new Map(); Object.keys(artCache).forEach(k => { const n = k.split(':')[0]; if (POKE[n]) by.set(artCache[k], n); });
    let ix = 0;
    R.group.traverse(m => {
      if (!m.isMesh || !by.has(m.userData.a) || m.userData.thing) return;
      const what = POKE[by.get(m.userData.a)], key = R.id + ':' + (ix++);
      const t = { id: 'poke', name: 'the ' + what, node: m, lookable: false, solid: false, fixed: true, hang: false, r: .3, reach: 2.0, step: 0, min: 0, moved: 0, far: 'A ' + what + '. It might open.',
        get x() { return m.position.x; }, set x(v) { }, get z() { return m.position.z; }, set z(v) { },
        use() {
          G.keeps = G.keeps || {}; if (G.keeps[key]) { caption('You have tried that ' + what + '. Whatever was in it is not there now.', 3200); return; }
          G.keeps[key] = 1; Snd.creak(); const r = Math.random();
          if (r < .34 && keepCount() < KEEPS.length) { const kk = keepCount(), it = KEEPS[kk]; G.keeps.n = kk + 1; G.keeps[key] = 2; setTimeout(() => Snd.ping(), 350); buzz(20); caption('You try the ' + what + '. Inside: ' + it + '. You keep it.', 4600); setTimeout(() => prize(kk), 500); }
          else if (r < .67) {
            if (fright()) { const k = Math.random() * SCARE.length | 0; setTimeout(() => { Snd.sting(); buzz([120, 50, 220]); }, 300); caption('You try the ' + what + '. ' + SCARE[k], 4600);
              if (k === 1) { const e = cutMesh(art('eye'), false); e.position.set(0, (m.userData.h || 1) * .55, .03); m.add(e); setTimeout(() => { m.remove(e); }, 1700); } }
            else { Snd.tick(); caption('You try the ' + what + '. ' + SOFT[Math.random() * SOFT.length | 0], 4600); }
          }
          else caption('You try the ' + what + '. ' + DULL[Math.random() * DULL.length | 0], 4200);
          R.poked = (R.poked || 0) + 1; save();
        } };
      m.userData.thing = t; R.hits.push(m); R.things.push(t);
    });
  }
  // the cat can always be petted, wherever it turns up. Pet it in every room it lives in for "Purrfect".
  const PET = ['The cat allows it.', 'It leans into your hand. Paper, but warm.', 'It purrs. The whole room hums a little.', 'It pretends not to notice. It noticed.', 'It shuts its eyes. Nothing moves.'];
  let CAT_N = 0;
  const catRooms = () => CAT_N || (CAT_N = ROOMS.filter(f => /art\('cat'\)[^;]*roam/.test(f.toString())).length);
  const catCount = () => Object.keys(G.cats || {}).filter(k => k !== 'n').length;
  const purrfect = () => catCount() >= catRooms();
  function catify(R) {
    const ca = art('cat'), lives = /art\('cat'\)[^;]*roam/.test(ROOMS[G.ix].toString());
    R.group.traverse(m => {
      if (!m.isMesh || m.userData.a !== ca || m.userData.thing) return;
      const t = { id: 'cat', name: 'the cat', node: m, lookable: false, solid: false, fixed: true, hang: false, r: .3, reach: 1.7, step: 0, min: 0, moved: 0, far: 'The cat. It can be petted.',
        get x() { return m.position.x; }, set x(v) { }, get z() { return m.position.z; }, set z(v) { },
        use() {
          G.cats = G.cats || {}; G.cats.n = (G.cats.n || 0) + 1; const was = purrfect(); if (lives) G.cats[R.id] = 1; save();
          Snd.tick(); buzz([12, 40, 12, 40, 12]);
          caption(!was && purrfect() ? 'Purrfect. You have petted the cat in every room it keeps.' : PET[(G.cats.n - 1) % PET.length] + (lives && !purrfect() ? ' (' + catCount() + ' of ' + catRooms() + ' rooms)' : ''), 4200);
        } };
      m.userData.thing = t; R.hits.push(m); R.things.push(t);
    });
  }
  function forceDark(dur, fn, line) { B.forced = now() + dur; B.onDark = fn; B.line = line || null; }
  // v5.4: rooms are ordered by difficulty. Each line introduces the room it leads into, with a remark when the time of day changes.
  const BETWEEN = [   // v8.3: re-matched to the room order (the lines had drifted out of step as rooms were added); BETWEEN[k] is said leaving room k and describes room k + 1
    'Keep them shut. The skittle alley next. Somebody left a game standing.',
    'Keep them shut. The kitchen. Mind the cat.',
    'Keep them shut. Lost property next. Something was handed in. I have mislaid it.',
    'Keep them shut. The Lodger is in the next room. He wants a game. Humour him.',
    'Keep them shut. Now, a new rule. I am made of paper, you know. Paper folds.',
    'Keep them shut. You have been at it all day. It has got dark. The parlour. It has a guest.',
    'Keep them shut. Dinner is served. It has gone on ahead of you.',
    'Keep them shut. The night nursery. Somebody is asleep in it. Use your ears.',
    'Keep them shut. It is nearly morning. There. Good as new. The long hall.',
    'Keep them shut. A plain room next. Nothing in it but my paper. Do admire it.',
    'Keep them shut. That floor is walked. A new day, and more rooms than there were. The guest rooms are upstairs. Do try to look at everything.',
    'Keep them shut. The linen room. I get muddled in there.',
    'Keep them shut. The gallery next. Do not touch anything. Well. Touch everything.',
    'Keep them shut. A passage next. Do pay attention in it.',
    'Keep them shut. You have been at it all day. It has got dark. Room Nine has a guest.',
    'Keep them shut. The stairwell next. Hold on to something.',
    'Keep them shut. Up we go. The attic keeps its own time.',
    'Keep them shut. The lamp is out in the next room. You will manage.',
    'Keep them shut. The counting room. Its lock has ears. So do count.',
    'Keep them shut. It is nearly morning. The box room. I have mixed it up a little.',
    'Keep them shut. I was cleaning a door, and it came apart.',
    'Keep them shut. I made the next room twice, to be sure.',
    'Keep them shut. That floor is walked. A new day, and more rooms than there were. You have earned a sit down. The conservatory.',
    'Keep them shut. More folding next door. The floor, this time. I do like a pleat.',
    'Keep them shut. Next door, a paper figure. It is your turn to do the folding.',
    'Keep them shut. The pantry next. I am owed something in there.',
    'Keep them shut. I shall turn the next room for you. Several times.',
    'Keep them shut. The music room. I have been practising.',
    'Keep them shut. Mind your feet. I have waxed the next floor.',
    'Keep them shut. I have left a sheet out on the table next door. Make something of it.',
    'Keep them shut. Now, a safe. I have forgotten the numbers, so I shall have to tell you them. In my own way.',
    'Keep them shut. You have been at it all day. It has got dark. The next door is shy. Do not stare.',
    'Keep them shut. Now meet the family. They change when they are not watched.',
    'Keep them shut. Mind the doors. There are rather a lot of them.',
    'Keep them shut. The next room is let already. You will not see the guest. Watch the floor.',
    'Keep them shut. The next room has two pages, and you may only stand on one.',
    'Keep them shut. We shall take the lift. It is shy. It only runs in the dark.',
    'Keep them shut. It is nearly morning. A door again. I had no card left for stairs, so I printed some.',
    'Keep them shut. I could not settle on a size for the next room. Nor for you.',
    'Keep them shut. Down to the cellar now. It is a little damp at this hour.',
    'Keep them shut. I ran short of rooms after that, so I hung a glass.',
    'Keep them shut. That floor is walked. A new day, and more rooms than there were. Now, the gate room. Bring both hands.',
    'Keep them shut. The lamp room. Nothing in it hangs straight.',
    'Keep them shut. Something for a steady hand next.',
    'Keep them shut. A long room next. I ran out of floor, so I used a strip of myself. It folds.',
    'Keep them shut. The packing room next. You may stay on the gallery and give orders.',
    'Keep them shut. Do you like the cat? Good. I made more.',
    'Keep them shut. Now the clock shop. None of them agree, and all of them are mine.',
    'Keep them shut. The library. Somebody has put my ledgers back in the wrong order. It may have been me.',
    'Keep them shut. You have been at it all day. It has got dark. Down to the boiler. Mind your hands. It is hot, and it has company.',
    'Keep them shut. The next room came with a pig. I did not ask for it. I have started a wall.',
    'Keep them shut. The air is dry in the long room. You will see.',
    'Keep them shut. Next door I have cut a picture into strips. Some of it is a door. Some of it is not.',
    'Keep them shut. Dinner is served again. You are on the wrong side of it.',
    'Keep them shut. The long gallery. You will have to wait for the door. You will not be waiting alone.',
    'Keep them shut. Another picture in strips next door. This one has company.',
    'Keep them shut. The next room does not allow shut eyes. You may only narrow them.',
    'Keep them shut. A map room next. The map is the floor. I do so like a sheet with creases in it.',
    'Keep them shut. It is nearly morning. Mind the next room. I have not finished the floor.',
    'Keep them shut. The sun is up. I have let some of it in next door. Do not waste it.',
    'Keep them shut. The floor next door is paper, and it has worn through in places. It can be mended. You know how I mend things.',
    'Keep them shut. I made a copy of you while you were not looking. Come and meet it.',
    'Keep them shut. Another glass next door. You are in this one, but you are running late.',
    'Keep them shut. You have solved a great many of my rooms. It is my turn. Stand still. You are the piece.',
    'Keep them shut. Last of all, the ledger room. Bring a pen.',
  ];

  // v6.4: the way out is a doorway, not a prop. Once the key is in hand the door stands open on the next room; walking into it is enough (no tap);
  // and going through is one glide into the opening before the dark.
  const exitDoor = () => room && room.things.find(t => t.id === 'door' && !t.gone && t.node);
  function openLook(d) { if (!d || d.portal) return; let m = null; d.node.traverse(o => { if (!m && o.isMesh && o.material && o.material.map && o.geometry && o.geometry.parameters && o.geometry.parameters.height > 1.5) m = o; }); if (!m) return;
    const a = art('portal', PHASES[Math.min(G.ix + 1, ROOMS.length - 1)]); m.material.map = a.tex; if (m.customDepthMaterial) m.customDepthMaterial.map = a.tex; m.material.needsUpdate = true; d.portal = true; if (!d.pglow) d.pglow = glow(d.node, 0, 1.1, .05, 2.2); }
  function portalTick() {
    const d = exitDoor(); if (!d || G.glide || G.mode !== 'play' || B.phase !== 'open') return;
    if (G.hasKey && !d.portal) { openLook(d); Snd.creak(); if (!G.portalTold) { G.portalTold = true; caption('The door stands open. Tap it to go through.', 4200); } }
    const dist = Math.hypot(G.x - d.x, G.z - d.z); if (d.near == null) d.near = dist < 1.3;
    if (dist < 1.05 && !d.near) { d.near = true; d.use(); } else if (dist > 1.5) d.near = false;
  }
  function nextRoom() {
    const d = exitDoor(); if (!d || G.mode !== 'play' || Math.hypot(G.x - d.x, G.z - d.z) > 4) { nextRoom2(); return; }   // a way out that is not the door (a hatch, a spare door) goes straight to the dark
    if (G.glide) return; openLook(d); G.glide = true; FX.leave(d); G.walk = null; hint('');   // still 'play', so the eyes stay open for the glide
    const x0 = G.x, z0 = G.z, dx = d.x - x0, dz = d.z - z0, L = Math.hypot(dx, dz) || 1, k1 = Math.max(0, (L - .25) / L), yaw0 = G.yaw; let yaw1 = Math.atan2(-dx, -dz); while (yaw1 - yaw0 > Math.PI) yaw1 -= 2 * Math.PI; while (yaw1 - yaw0 < -Math.PI) yaw1 += 2 * Math.PI;
    const grp = room.group, alongX = Math.abs(dx) > Math.abs(dz), t0 = performance.now(), go = () => { const u = Math.min(1, (performance.now() - t0) / 950), e = u * u * (3 - 2 * u); if (!STILL && room.group === grp) { const w = Math.max(0, (u - .35) / .65), sq = 1 - .55 * w * w * (3 - 2 * w); if (alongX) { grp.scale.z = sq; grp.position.z = d.z * (1 - sq); } else { grp.scale.x = sq; grp.position.x = d.x * (1 - sq); } } G.x = x0 + dx * k1 * e; G.z = z0 + dz * k1 * e; G.yaw = yaw0 + (yaw1 - yaw0) * Math.min(1, e * 1.6); G.pitch += (0 - G.pitch) * .15; if (u < 1 && G.mode === 'play') requestAnimationFrame(go); else { G.glide = false; nextRoom2(); } };
    requestAnimationFrame(go);
  }
  function nextRoom2() { if (room) { G.done[room.id] = 1; markPlayed(room.id); } const to = nextIx(); Snd.fx('doorShut'); document.body.classList.add('folding'); G.loop = null; G.mode = 'moving'; hint(''); forceDark(9, () => { loadRoom(to); Snd.box(.035, G.ix === ROOMS.length - 1 ? 6 : -1); }, BETWEEN[to - 1]); }
  function finish() {
    G.mode = 'end'; G.walk = null; if (room) { G.done[room.id] = 1; markPlayed(room.id); }
    forceDark(8.5, () => { Snd.box(.06, 6); }, 'Signed, and filed. That is the house walked, as far as it goes today. I am still building. Do come back. Bring your eyes.');
  }
  function showEnd() {
    $('stBlinks').textContent = G.blinks; const s = Math.floor(G.elapsed); $('stTime').textContent = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); $('stCaught').textContent = G.caught;
    if ($('purr')) $('purr').textContent = purrfect() ? 'Purrfect: you petted the cat in every room it keeps.' : 'Cat petted in ' + catCount() + ' of ' + catRooms() + ' rooms. Pet it in all of them for a Purrfect.';
    document.body.classList.remove('play'); document.body.classList.add('veil'); $('end').classList.add('on'); Snd.fx('play', false); Snd.fx('theme');
    G.ix = 0; save();
    if (Upd) Upd.safe();
  }

  // ------------------------------------------------------------------ blinking
  function wantShut() { return G.mode === 'play' && (src.key || src.btn || src.palm); }
  function checkCaught() { const t = room.tenant; if (t && t.active && distTo(t) < 1.0) B.caught = true; }
  function doStep() {
    B.stepped = true; G.blinks++; room.n++;
    if (room.tabs && room.pick == null && room.gazeTab != null) room.pick = room.gazeTab;   // the sign you were looking at when your eyes shut
    if (room.tabs) room.gazeTab = null;
    const t = B.target, a = G.seat || G.swA, b = G.swB; let moved = 0; G.swA = G.swB = null;
    if (room.exchange && a && b && a !== b && !a.gone && !b.gone && (!room.canSwap || room.canSwap(a, b))) { swap(a, b); if (G.seat) { G.x = G.seat.x; G.z = G.seat.z; } moved = 1; Snd.swap(panOf(a), panOf(b)); buzz([20, 30, 20]); room.swaps = (room.swaps || 0) + 1; }
    else if (t && !t.gone && !room.beat) {
      moved = approach(t); const pan = panOf(t), d = distTo(t);
      if (moved) { if (t.isTenant) Snd.drag(pan, d); else if (t.rail) Snd.haul(pan, d); else Snd.slide(pan, d); buzz(t.isTenant ? [40, 40, 90] : 30); }
      else Snd.strain(pan);
    }
    B.moved = moved; creaseStep(room); if (room.onStep) room.onStep(t, moved);
    if (room.neglect) neglectStep(room);
    fidget(room); portTick(room);
    checkCaught();
  }
  function blinkUpdate(dt) {
    const n = now(), forced = n < B.forced, want = wantShut() || forced;
    B.t += dt;
    if (B.phase === 'open') {
      if (want) { B.phase = 'closing'; B.t = 0; FX.shut(); replay(''); B.target = forced ? null : G.last; if (forced) G.swA = G.swB = null; P.sx = P.sy = P.ax = P.ay = 0; B.pourSaid = ''; B.lean0 = room.tilt && tiltLive() ? leanNow() : null; if (room.pour && !forced) { tip(B.lean0 && !room.slideDark ? 'Keep holding the eye, and lean the phone a little: left, right, away from you or towards you. You slide that way. (Sliding your finger works too.)' : room.pourTip || (!TOUCH ? 'Press an arrow key: the room tips that way.' : 'Keep holding, and slide your finger left, right, up or down: the room tips that way.')); if (TOUCH && !G.opts.slid && !B.lean0) { G.slideHint = true; coachPoint('dark'); } } document.body.classList.add('shut'); Snd.dark(true); hint(''); G.walk = null; }
    } else if (B.phase === 'closing') {
      if (B.t > .19) {
        B.phase = 'shut'; B.shutT = n; B.stepped = B.spoke = false; B.creepAt = 7; B.caught = false; B.lineId = null; B.heard = null; B.moved = 0; B.snipAt = room.birdPan == null ? 4 + Math.random() * 6 : 1.2; room.breathAt = 1.8; B.pourKey = B.cand = ''; B.beats = 0; B.beatAt = room.beat || 0; if (room.onShut && !B.onDark) room.onShut();
        if (B.onDark) { const f = B.onDark; B.onDark = null; B.stepped = true; f(); }
      }
    } else if (B.phase === 'shut') {
      const ts = n - B.shutT, tn = room.tenant;
      if (!B.stepped && ts > .3) doStep();
      if (!B.spoke && ts > (B.line ? 1.0 : .75)) {
        B.spoke = true; const told = !!B.line; let l = B.line ? [null, B.line] : (room.line ? hintPaced(() => room.line(B.target, B.moved)) : null); B.line = null;
        if (!l && room.aside) { l = ['_aside', room.aside]; room.aside = null; }
        if (!l && (room.idle++ % 2 === 1)) l = [null, IDLE[(room.idle >> 1) % IDLE.length]];
        if (l) { B.lineId = l[0]; B.lineT = ts; if (l[0] || told) { B.heard = tr(l[1]); G.heard.push(B.heard); if (G.heard.length > 12) G.heard.shift(); } Voice.say(l[1]); }
      }
      if (tn && tn.active && !B.caught && G.mode === 'play' && fright() && !room.asleep && !room.noCreep && ts > B.creepAt) { // stay shut too long and it comes on its own
        B.creepAt += 5; const m = approach(tn); if (m) { Snd.drag(panOf(tn), distTo(tn)); buzz([40, 40, 90]); room.crept = true; checkCaught(); }
      }
      if (ts > B.snipAt) { B.snipAt += (room.birdPan == null ? 5 : 2.5) + Math.random() * (room.birdPan == null ? 8 : 3); Snd.snip(room.birdPan); }
      if (room.dark) room.dark(ts);
      if (room.pour && G.mode === 'play' && B.stepped) pourUpdate(ts);
      if (room.beat && G.mode === 'play' && B.stepped && ts > B.beatAt) { B.beatAt += room.beat; B.beats++; if (!room.quietBeat) Snd.tock(); room.onBeat(B.beats); }
      if (ts > 1.0 && !want) { B.phase = 'opening'; B.t = 0; onOpen(ts); }
    } else if (B.phase === 'opening') { if (B.t > .26) { B.phase = 'open'; onLand(); tip(''); if (G.slideHint) { G.slideHint = false; coachPoint(''); } if (room.pour && B.pourSaid && G.mode === 'play') caption(B.pourSaid, 5200); } }
  }
  function caughtNow(tn) {
    if (G.mode === 'caught') return; G.seat = null;
    G.yaw = Math.atan2(-(tn.x - G.x), -(tn.z - G.z)); G.pitch = .04; G.mode = 'caught'; Snd.sting(); if (fright()) Snd.fx('heart'); buzz([220, 60, 320]);
    setTimeout(() => forceDark(5.5, () => { const said = room.said, keep = G.loop; G.wrong++; G.caught++; loadRoom(G.ix); G.loop = keep; Object.assign(room.said, said); G.mode = 'moving'; }, 'Too close. Let me fold that back for you. I have kept one small thing for my trouble.'), 1250);
  }
  function onOpen(ts) {
    document.body.classList.remove('folding');
    if (G.mode === 'moving' && Upd && Upd.ready) { Voice.stop(); Upd.apply(); return; }   // a new build is waiting: take it now, in the dark, with the room just saved
    document.body.classList.remove('shut'); Voice.release(); Snd.dark(false);
    if (B.lineId) room.said[B.lineId] = true;   // it counts as said even on a short blink: the words are shown again now
    const tn = room.tenant; if (tn && tn.active) faceMe(tn);
    if (G.mode === 'moving') G.mode = 'play';
    if (G.mode === 'end') { showEnd(); return; }
    if (B.caught) { caughtNow(tn); return; }
    replay(B.heard);
    if (room.onOpen) room.onOpen(); creaseOpen(room);
    FX.open();
  }

  // ------------------------------------------------------------------ looking, walking, touching
  const NDC = [[0, 0], [.07, 0], [-.07, 0], [0, .09], [0, -.09]], v2 = new T.Vector2();
  const shown = o => { for (; o; o = o.parent) if (!o.visible) return false; return true; };   // a thing inside a hidden group cannot be looked at or touched
  function gazeUpdate(dt) {
    let hit = null;
    for (let i = 0; i < NDC.length && !hit; i++) {
      v2.set(NDC[i][0], NDC[i][1]); ray.setFromCamera(v2, cam);
      const hs = ray.intersectObjects(room.hits, false);
      for (let k = 0; k < hs.length; k++) { let t = hs[k].object.userData.thing; if (!shown(hs[k].object)) continue; t = t.host || t; if (t === G.seat) continue; if (t.lookable && !t.gone) { hit = t; break; } }
    }
    if (hit !== G.gaze) { G.gaze = hit; G.gazeT = 0; } else G.gazeT += dt;
    if (hit && G.gazeT > .12) {
      G.last = hit;
      if (room.exchange && hit.sw && hit !== G.swB && hit !== G.seat) { G.swA = G.swB; G.swB = hit; hint(G.seat ? 'First ' + G.seat.name + ', with you in it. Then ' + hit.name + '.' : G.swA ? 'First ' + G.swA.name + '. Then ' + hit.name + '.' : 'First ' + hit.name + '.', 6000); }
    }
    $('reticle').classList.toggle('on', !!hit);
    // can it be used? Only things that already say what they are when tapped from across the room, so the mark gives nothing away.
    let u = null; v2.set(0, 0); ray.setFromCamera(v2, cam);
    const us = ray.intersectObjects(room.hits, false);
    for (let k = 0; k < us.length && k < 3; k++) { const t = us[k].object.userData.thing; if (!shown(us[k].object)) continue; if (t.use && t.far && !t.gone && t !== G.seat && (t.ng !== 2 || t.ghostUse)) u = t; break; }
    const rc = $('reticle').classList; rc.toggle('use', !!u); rc.toggle('near', !!u && distTo(u) <= u.reach);
  }
  function inRects(x, z) { return room.walk.some(r => !r.off && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1); }
  function blockedBy(x, z) { return room.things.some(t => { if (!t.solid || t.hang || t.gone || t.ng === 2) return false; const d = Math.hypot(x - t.x, z - t.z); return d < t.r && d < Math.hypot(G.x - t.x, G.z - t.z); }); }   // you can always back out of something that slid onto you
  const walkable = (x, z) => inRects(x, z) && !blockedBy(x, z);
  function clampWalk(x, z) {
    let best = null, bd = 1e9;
    room.walk.forEach(r => { if (r.off) return; const cx = clamp(x, r.x0, r.x1), cz = clamp(z, r.z0, r.z1), d = Math.hypot(cx - x, cz - z); if (d < bd) { bd = d; best = { x: cx, z: cz }; } });
    return best;
  }
  function tryMove(dx, dz) {
    if (walkable(G.x + dx, G.z + dz)) { G.x += dx; G.z += dz; }
    else if (Math.abs(dx) > 1e-4 && walkable(G.x + dx, G.z)) G.x += dx;
    else if (Math.abs(dz) > 1e-4 && walkable(G.x, G.z + dz)) G.z += dz;
    else return 0;
    return Math.hypot(dx, dz);
  }
  function endWalk() {
    G.walk = null; const t = G.pending; G.pending = null;
    if (t && !t.gone) { if (distTo(t) <= t.reach) t.use(); else caption(t.far || 'Out of reach.'); }
  }
  function moveUpdate(dt) {
    let moved = 0;
    const f = (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0), s = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    if (G.seat) { if (f || s || holdDir()) { G.seat = null; caption('You stand up.', 1800); } else { G.x = G.seat.x; G.z = G.seat.z; return; } }
    if (f || s) {
      G.walk = G.pending = null; const sp = 1.9 * dt / Math.hypot(f, s), sy = Math.sin(G.yaw), cy = Math.cos(G.yaw);
      moved = tryMove((-sy * f + cy * s) * sp, (-cy * f - sy * s) * sp);
    } else if (holdDir()) {
      // press and hold: walk the way the finger points for as long as it stays down
      // you walk the way you are facing; sliding the finger turns the view just as it does standing still, so there is one sense of left and right
      G.walk = G.pending = null; const st = 1.9 * dt; moved = tryMove(hv.x * st, hv.z * st);
    } else if (G.walk) {
      const dx = G.walk.x - G.x, dz = G.walk.z - G.z, d = Math.hypot(dx, dz);
      if (d < .04) endWalk();
      else { const st = Math.min(d, 1.9 * dt); moved = tryMove(dx / d * st, dz / d * st); if (!moved) endWalk(); }
    }
    const ix = G.opts.invX ? -1 : 1, iy = G.opts.invY ? -1 : 1; if (keys.ArrowLeft) G.yaw += 1.7 * dt * ix; if (keys.ArrowRight) G.yaw -= 1.7 * dt * ix;
    if (keys.ArrowUp) G.pitch = clamp(G.pitch + 1.2 * dt * iy, -1, 1); if (keys.ArrowDown) G.pitch = clamp(G.pitch - 1.2 * dt * iy, -1, 1);
    if (moved) { G.bob += moved * 4.4; G.stepAcc += moved; if (G.stepAcc > .72) { G.stepAcc = 0; Snd.step(); } }
  }
  // the held pointer, once it has stayed put long enough to count as a hold and not a tap or a drag
  const HOLD = .22, hv = { x: 0, z: 0 };
  let holdP = null;
  function holdDir() {
    if (ptrs.size === 2 && !(holdP && holdP.walking)) {   // two fingers held still: walk backwards
      const a = Array.from(ptrs.values());
      if (G.mode !== 'play' || B.phase !== 'open' || a.some(q => q.palm)) return false;
      if (!a.every(q => q.back) && !a.every(q => q.moved < 14 && now() - q.t >= HOLD)) return false;
      a.forEach(q => { q.back = true; }); hint(''); hv.x = Math.sin(G.yaw); hv.z = Math.cos(G.yaw); return true;
    }
    const p = holdP; if (!p) return false;
    if (p.palm || G.mode !== 'play' || B.phase !== 'open') { p.walking = false; return false; }
    if (!p.walking) { if (p.moved >= 12 || ptrs.size !== 1 || now() - p.t < (p.cr ? .7 : HOLD)) return false; p.walking = true; p.cr = null; hint(''); }   // a finger resting on a dashed line waits longer before it counts as walking
    hv.x = -Math.sin(G.yaw); hv.z = -Math.cos(G.yaw); return true;
  }
  function tap(cx, cy) {
    if (G.mode !== 'play' || B.phase !== 'open') return;
    const r = canvas.getBoundingClientRect(); v2.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(v2, cam);
    const hs = ray.intersectObjects(room.hits, false);
    const h = hs.find(h => { const t = h.object.userData.thing; return t.use && !t.gone && t !== G.seat && shown(h.object) && (t.ng !== 2 || t.ghostUse); });
    if (h) {
      const t = h.object.userData.thing, d = distTo(t);
      if (d <= t.reach) { G.walk = null; t.use(); return; }
      const p = posOf(t), k = (t.reach - .35) / d; G.walk = clampWalk(p.x + (G.x - p.x) * k, p.z + (G.z - p.z) * k); G.pending = t; return;
    }
  }

  // ------------------------------------------------------------------ input
  const ptrs = new Map();
  canvas.addEventListener('pointerdown', e => {
    const p = { x: e.clientX, y: e.clientY, t: now(), moved: 0, palm: false, walking: false }; ptrs.set(e.pointerId, p);
    if (ptrs.size === 1 && (e.pointerType !== 'mouse' || e.button === 0)) holdP = p;
    if (ptrs.size === 1) p.cr = creaseAt(e.clientX, e.clientY);   // a finger put down on a dashed line may be about to crease it
    if (ptrs.size >= 3) { src.palm = true; ptrs.forEach(p => p.palm = true); }
    try { canvas.setPointerCapture(e.pointerId); } catch (err) { }
  });
  canvas.addEventListener('pointermove', e => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; p.moved += Math.abs(dx) + Math.abs(dy);
    if (p.cr && !p.walking && ptrs.size === 1 && creaseDrag(p, dx, dy)) return;
    if (G.mode === 'play' && (B.phase === 'open' || (room.squint && !B.forced)) && !p.palm && (ptrs.size === 1 || (holdP && holdP.walking && ptrs.size === 2))) { const k = .0052; G.yaw += dx * k * (G.opts.invX ? -1 : 1); G.pitch = clamp(G.pitch + dy * (p.walking ? k * .5 : k) * (G.opts.invY ? -1 : 1), -1.05, 1.05); }
  });
  function ptrEnd(e, up) {
    const p = ptrs.get(e.pointerId); if (!p) return; ptrs.delete(e.pointerId);
    if (p === holdP) holdP = null;
    if (up && !p.palm && !p.back && p.moved < 12 && now() - p.t < .45) tap(e.clientX, e.clientY);
    if (ptrs.size === 0) src.palm = false;
  }
  canvas.addEventListener('pointerup', e => ptrEnd(e, true)); canvas.addEventListener('pointercancel', e => ptrEnd(e, false));
  ['touchmove', 'gesturestart', 'contextmenu', 'dblclick'].forEach(ev => document.addEventListener(ev, e => { if (!e.target.closest || !e.target.closest('.overlay')) e.preventDefault(); }, { passive: false }));
  const pl = new Map();
  document.addEventListener('pointerdown', e => pl.set(e.pointerId, [e.clientX, e.clientY]), true);
  document.addEventListener('pointermove', e => {
    const q = pl.get(e.pointerId); if (!q) return; const dx = e.clientX - q[0], dy = e.clientY - q[1]; q[0] = e.clientX; q[1] = e.clientY;
    if (B.phase !== 'shut' || !room || !room.pour || src.palm) { P.ax = P.ay = 0; return; }
    P.ax += dx; P.ay += dy; if (Math.hypot(P.ax, P.ay) < 46) return;
    if (Math.abs(P.ax) > Math.abs(P.ay)) { P.sx = Math.sign(P.ax); P.sy = 0; } else { P.sy = -Math.sign(P.ay); P.sx = 0; } P.ax = P.ay = 0;
  }, true);
  ['pointerup', 'pointercancel'].forEach(ev => document.addEventListener(ev, e => pl.delete(e.pointerId), true));
  const eye = $('eye');
  eye.addEventListener('pointerdown', e => { e.preventDefault(); src.btn = true; try { eye.setPointerCapture(e.pointerId); } catch (err) { } });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(ev => eye.addEventListener(ev, () => { src.btn = false; }));
  addEventListener('keydown', e => {
    if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) src.key = true; }
    else keys[e.code] = true;
    if (B.phase === 'shut' && room && room.pour && !e.repeat) { const k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.code]; if (k) { P.sx = k[0]; P.sy = k[1]; } }
    if (e.code === 'Escape' && G.mode === 'play') openMenu();
  });
  addEventListener('keyup', e => { if (e.code === 'Space') src.key = false; else keys[e.code] = false; });
  addEventListener('blur', () => { holdP = null; src.key = src.btn = false; for (const k in keys) keys[k] = false; });

  // v9.7 tilt sensing, only for rooms with R.tilt. iOS asks for permission, and only from a tap: so the question comes on the first
  // finger lifted inside such a room (askTilt), never at the title.
  let tiltState = 'off', tiltOn = false; // off | asking | on | denied | none
  function onTilt(e) { if (e.beta == null || e.gamma == null) return; if (!G.sensor) { G.sensor = true; tiltState = 'on'; syncTilt(); } G.beta = e.beta; G.gamma = e.gamma; if (G.noteOpen) noteSync(); }
  function initSensors() {
    const D = window.DeviceOrientationEvent;
    if (!D || !window.isSecureContext) { tiltState = 'none'; syncTilt(); return; }
    const go = () => { if (!tiltOn) { tiltOn = true; addEventListener('deviceorientation', onTilt); } setTimeout(() => { if (!G.sensor) { tiltState = 'none'; syncTilt(); } }, 1500); };
    try {
      if (typeof D.requestPermission === 'function') {
        tiltState = 'asking'; syncTilt();
        D.requestPermission().then(s => { Snd.wake(); if (s === 'granted') go(); else { tiltState = 'denied'; syncTilt(); } }).catch(() => { tiltState = 'denied'; syncTilt(); });
      } else go();
    } catch (e) { tiltState = 'none'; syncTilt(); }
  }
  const askTilt = () => { if (TOUCH && tiltState === 'off' && !G.opts.noTilt && room && room.tilt && G.mode === 'play') initSensors(); };
  ['pointerup', 'click'].forEach(ev => document.addEventListener(ev, askTilt, true));
  function syncTilt() {
    const b = $('optTilt'); if (!b) return;
    b.textContent = G.opts.noTilt ? 'Off' : { off: 'On', asking: 'Asking', on: 'On', denied: 'Blocked', none: 'Not here' }[tiltState];
    b.disabled = tiltState === 'none';
  }
  $('optTilt').addEventListener('click', () => { if (tiltState === 'denied' || (tiltState === 'off' && G.opts.noTilt)) { G.opts.noTilt = false; save(); initSensors(); return; } G.opts.noTilt = !G.opts.noTilt; save(); syncTilt(); if (!G.opts.noTilt && tiltState === 'off') initSensors(); });
  function howText() {
    if (G.ix === 0 && !(G.done && G.done.desk)) return 'The first room shows you how to look, walk and shut your eyes, one step at a time.';
    return TOUCH
      ? 'Drag to look. Hold down to walk the way you are facing, and slide that finger to look as you go, the same as when you stand still. Tap a thing to use it. To shut your eyes, hold the eye button. The House speaks only in the dark, and what it said is written up when you look again.'
      : 'Drag to look. Hold the mouse down to walk, or use W A S D. Click a thing to use it. Hold Space to shut your eyes. The House speaks only in the dark.';
  }
  // keep the screen awake: a sleeping device cannot open its eyes again
  let wake = null;
  function stayAwake() { try { if (navigator.wakeLock && !wake) navigator.wakeLock.request('screen').then(w => { wake = w; w.addEventListener('release', () => { wake = null; }); }).catch(() => { }); } catch (e) { } }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && G.mode !== 'title') stayAwake(); });

  // ------------------------------------------------------------------ screens
  function overlay(id, on) { $(id).classList.toggle('on', on); }
  function syncUpdate() { $('rowUpdate').style.display = Upd && Upd.ready ? '' : 'none'; $('build').textContent = 'BlinkFold ' + VERSION + (Upd && Upd.current ? ' \u00B7 build ' + Upd.current : '') + (Upd && Upd.offline ? ' \u00B7 saved for offline play' : ''); }
  function openMenu() { G.mode = 'pause'; syncTilt(); syncOpts(); syncUpdate(); syncChanged(); $('menuSub').textContent = 'Room ' + (G.ix + 1) + ' of ' + ROOMS.length + ': ' + (ROOM_NAMES[G.ix] || ''); $('aim').textContent = room && GOALS[room.id] ? 'Aim: ' + GOALS[room.id] : ''; overlay('menu', true); }
  // v8.3.1: rules are earned by leaving the room that teaches them; a player who arrives later by the room chooser (or after a new night)
  // still gets every rule taught in the rooms before this one. Fold (RULES[6]) is taught by The Pleat.
  const LEDGER_AT = [['desk', 1], ['landing', 2], ['linen', 3], ['stairs', 4], ['attic', 5]];
  function ledgerFloor() { let n = 0; LEDGER_AT.forEach(([id, v]) => { const k = ROOM_IDS.indexOf(id); if (k >= 0 && G.ix > k) n = Math.max(n, v); }); return n; }
  function drawLedger() {
    G.ledger = Math.max(G.ledger, ledgerFloor());
    const s = $('slots'); s.textContent = '';
    $('moths').textContent = 'Paper moths found: ' + mothCount() + ' of ' + MOTHS.length + '. Cat petted in ' + catCount() + ' of ' + catRooms() + ' rooms' + (purrfect() ? ': Purrfect.' : '.') + ' Keepsakes: ' + (keepCount() + findCount()) + ' of ' + (KEEPS.length + FINDS.length) + '.'; const h = $('heard'); h.textContent = ''; G.heard.slice(-8).forEach(t => { const p = document.createElement('p'); p.textContent = t; h.appendChild(p); }); $('heardH').style.display = G.heard.length ? '' : 'none';
    for (let i = 0; i < 6; i++) { const d = document.createElement('div'); if (i < G.ledger) { if (i === 0) { const c = document.createElement('canvas'); c.width = 300; c.height = 200; A.approachGlyph(c); d.appendChild(c); } else { d.className = 'rule'; const b = document.createElement('b'); b.textContent = RULES[i][0]; const m = document.createElement('small'); m.textContent = RULES[i][1]; d.appendChild(b); d.appendChild(m); } } s.appendChild(d); }
    if ((G.done && G.done.pleat) || G.ix > ROOM_IDS.indexOf('pleat')) { const d = document.createElement('div'); d.className = 'rule'; const b = document.createElement('b'); b.textContent = RULES[6][0]; const m = document.createElement('small'); m.textContent = RULES[6][1]; d.appendChild(b); d.appendChild(m); s.appendChild(d); }
  }
  function startPlay() {
    document.body.classList.remove('veil'); document.body.classList.add('play'); G.mode = 'play'; Snd.fx('title', false); Snd.fx('play', true);
    // v9.5: the first room teaches the controls itself, a step at a time (roomDesk's coach); no passing hints here
  }
  // the title music starts with the first finished touch anywhere on the title screen: no page may make a sound before that
  ['pointerup', 'touchend'].forEach(ev => $('title').addEventListener(ev, () => { if (G.mode === 'title' || !G.mode) { Snd.init(); Snd.fx('title', true); } }));
  $('begin').addEventListener('click', () => {
    // v9.4.1: the screen moves on first, and each start-up step runs on its own, so one that fails on a device (sound, speech, sensors) cannot hold the player on the title
    overlay('title', false); overlay('card', true); G.mode = 'card';
    [() => Snd.init(), () => Voice.unlock(), stayAwake, () => { if (!Snd.fx('title', true)) Snd.box(.05, -1); }, () => Rec.keep(), () => { $('how').textContent = howText(); }].forEach(f => { try { f(); } catch (e) { } });
  });
  $('clockin').addEventListener('click', () => { overlay('card', false); try { Snd.init(); stayAwake(); } catch (e) { } startPlay(); });
  $('btnMenu').addEventListener('click', () => { if (G.mode === 'play') openMenu(); });   // not in the moment of being caught, or between rooms
  // phones are played upright: in landscape a cover asks for the phone to be turned back, and anything that runs with the eyes open waits
  const LAND = window.matchMedia ? matchMedia('(orientation: landscape) and (max-height: 540px) and (pointer: coarse)') : null;
  function onLand() { if (!LAND) return; if (LAND.matches) { if (G.mode === 'play' && B.phase === 'open') { G.mode = 'pause'; G.turned = true; G.walk = null; } } else if (G.turned) { G.turned = false; if (G.mode === 'pause' && !document.querySelector('.overlay.on')) G.mode = 'play'; } }
  if (LAND) { LAND.addEventListener ? LAND.addEventListener('change', onLand) : LAND.addListener(onLand); }
  $('btnLedger').addEventListener('click', () => { if (G.mode !== 'play') return; $('btnLedger').classList.remove('new'); drawLedger(); Snd.fx('page'); G.mode = 'pause'; overlay('ledger', true); });
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => { overlay(b.dataset.close, false); G.noteOpen = false; G.mode = 'play'; }));
  function syncOpts() {
    $('optSound').textContent = G.opts.sound ? 'On' : 'Off'; $('optRec').textContent = Rec.ok && G.opts.natural === true ? 'Natural' : 'Phone'; $('optSub').textContent = G.opts.sub ? 'On' : 'Off'; $('optInvX').textContent = G.opts.invX ? 'On' : 'Off'; $('optInvY').textContent = G.opts.invY ? 'On' : 'Off';
    const sv = Voice.chosen(); $('optVoice').textContent = Voice.claude ? G.opts.voice[0].toUpperCase() + G.opts.voice.slice(1) : sv ? sv.name.replace(/\s*\(.*$/, '').slice(0, 12) : 'None'; document.body.classList.toggle('nosub', !G.opts.sub); Snd.setOn(G.opts.sound); save();
  }
  $('optSound').addEventListener('click', () => { G.opts.sound = !G.opts.sound; syncOpts(); });
  let recTry = 0;
  $('optRec').addEventListener('click', () => {
    if (!Rec.ok) return; G.opts.natural = G.opts.natural !== true; save(); syncOpts(); Rec.stop(); Voice.stop && Voice.stop(); clearInterval(recTry);
    if (!G.opts.natural) { Voice.sample(false); return; }
    // the recording has to arrive first: try for a few seconds, then leave it to the next line the House speaks
    Rec.keep(); let n = 0; const t = tr('I am the house.'); recTry = setInterval(() => { if (!G.opts.sound || G.opts.natural !== true || Rec.play(t, () => { }) || ++n > 24) clearInterval(recTry); }, 250);
  });
  $('optSub').addEventListener('click', () => { G.opts.sub = !G.opts.sub; syncOpts(); });
  $('optInvX').addEventListener('click', () => { G.opts.invX = !G.opts.invX; syncOpts(); });
  $('optInvY').addEventListener('click', () => { G.opts.invY = !G.opts.invY; syncOpts(); });
  $('optVoice').addEventListener('click', () => {
    if (Voice.claude) { const v = ['airy', 'buttery', 'glassy', 'rounded']; G.opts.voice = v[(v.indexOf(G.opts.voice) + 1) % v.length]; syncOpts(); return; }
    const v = Voice.list(); if (!v.length) return; const c = Voice.chosen();
    G.opts.sysVoice = v[(v.indexOf(c) + 1) % v.length].name; syncOpts(); Voice.sample();
  });
  // the card: stretched so it only reads edge-on. A finger slid up the card (or the slider under it) tips it over.
  function noteSync() {
    const v = +$('noteTilt').value, ink = $('noteInk');
    // v9.7: with tilt on, the card is blank until the phone lies flat, and reads when you sight along the screen; a finger slid up the card still works
    if (tiltLive() && !v) { const f = clamp((32 - Math.abs(G.beta)) / 12, 0, 1) * clamp((40 - Math.abs(G.gamma)) / 15, 0, 1); ink.style.opacity = f; $('noteTurn').style.transform = 'none'; $('noteHelp').textContent = f > .5 ? 'There. Now look along it, from the bottom edge.' : 'It looks blank. It was written to be read edge-on: lay the phone flat, lift it level with your eye, and look along it. Or slide a finger up the card.'; return; }
    ink.style.opacity = 1; $('noteTurn').style.transform = 'rotateX(' + v + 'deg)';
    $('noteHelp').textContent = v > 70 ? 'There.' : 'It was written to be read edge-on. Slide a finger up the card to tip it away from you.';
  }
  { const st = $('noteStage'); let y0 = null, v0 = 0; st.style.touchAction = 'none';
    st.addEventListener('pointerdown', e => { y0 = e.clientY; v0 = +$('noteTilt').value; try { st.setPointerCapture(e.pointerId); } catch (x) { } });
    st.addEventListener('pointermove', e => { if (y0 == null) return; $('noteTilt').value = clamp(v0 + (y0 - e.clientY) * .6, 0, 86); noteSync(); });
    ['pointerup', 'pointercancel'].forEach(ev => st.addEventListener(ev, () => { y0 = null; })); }
  function openNote() { if (TOUCH && tiltState === 'off' && !G.opts.noTilt) initSensors(); G.mode = 'pause'; G.noteOpen = true; $('noteTilt').value = 0; noteSync(); overlay('note', true); }
  $('noteTilt').addEventListener('input', noteSync);
  function syncGentle() { const on = gentle(); $('optGentle').textContent = on ? 'On' : 'Off'; $('gentleT').setAttribute('aria-pressed', on); $('gentleTS').textContent = on ? 'on: nothing jumps at you' : 'off: a few real frights'; }
  // Gentle: no stings, nothing creeps up while your eyes are shut, and at dawn the Lodger is itself again. Same rooms, same rule.
  function setGentle(v, inPlay) {
    G.opts.gentle = !!v; save(); syncGentle(); Snd.setSkin();
    if (lookKey2() === curLook) return;
    if (!inPlay) { applySkin(); loadRoom(G.ix); return; }
    overlay('menu', false); G.mode = 'moving'; forceDark(2.6, () => { applySkin(); loadRoom(G.ix); });
  }
  $('gentleT').addEventListener('click', () => setGentle(!gentle(), false));
  $('optGentle').addEventListener('click', () => setGentle(!gentle(), true));
  window.__syncVoice = () => syncOpts();
  // updates (update.js): reload straight away only where nothing is lost; mid-room it waits for the next dark between rooms, or the menu button
  const Upd = window.ShutEyeUpdate || null;
  if (Upd) {
    Upd.idle = () => G.mode === 'title' || G.mode === 'card' || $('end').classList.contains('on');
    Upd.beforeReload = save;
    Upd.onReady = () => syncUpdate();
    $('optUpdate').addEventListener('click', () => Upd.apply());
  }
  // what each room wants, in plain words: shown on the way in and in the pause menu. The House may riddle; this does not.
  const GOALS = {
    desk: 'Get the key from across the room and unlock the door. Things move only while your eyes are shut.', skittles: 'Knock down all six skittles. The ball cannot be touched.', kitchen: 'The far door opens only while something heavy rests on the loose floorboard.',
    parlour: 'The Tenant holds the key. Get the key and reach the door without letting it reach you.', dining: 'The far door opens only while something heavy enough rests on the loose board.',
    hall: 'Reach the way out at the far end of the hall, then choose the right door.', landing: 'Leave by the door behind the wardrobe. It is locked.', linen: 'Get the key. It is under the glass dome.',
    nine: 'Get through the doorway the Tenant is standing in.', stairs: 'Slide the trunk onto the loose board by the door.', attic: 'The lock is a clock. It opens at twelve.',
    box: 'The door and its key are across a gap. Bring both over to your side.', lamps: 'Make all four lamps hang level with the rail. Pulling a lamp down lifts the one to its right.', scales: 'Make the scales balance.',
    gates: 'Raise all three gates at once and reach the door. Each lever moves two gates.', music: 'Play back the tune the House plays in the dark. Three tunes.', shelf: 'Roll the yellow ball into the red cup. Lean the phone a little left or right and the shelf leans with it. Or tap an end of the shelf to press it down a notch, or hold the eye button and slide that finger left or right. Cross the black crack quickly, then ease off: the cup only catches a slow ball, and a fast one goes off the end.',
    gallery: 'Open the door. It wants all six pictures hanging straight.', garden: 'Take the key from the flower. The bud only opens in the sun.',
    turn: 'Leave by the door that was squarely behind you when you shut your eyes.', loop: 'Go on through the far door if nothing in the passage has changed. Go back through the door behind you if anything has. Get it right four times in a row. Changes are big (something gone, moved, added or turned over), and they only happen between doors, never while your eyes are closed.',
    twelve: 'Find the way on. It may not be one of the twelve doors.', drawers: 'Get the key out of the tall chest of drawers by the far wall. While your eyes are shut, the key drops one drawer with every knock, and after the bottom drawer it goes back to the top. Open the wrong drawer and something wakes.',
    boiler: 'Get all five needles into the green. A valve turns if you are looking at it as you shut your eyes.', lift: 'Ride the lift to the fifth floor. It moves only while your eyes are shut, and it gathers speed: one floor on the first beat, two on the second, three on the third.',
    dark: 'Find the key, then the door. The lamp has gone.', foldin: 'Bring the two halves of the door together on the far wall. Look at a FOLD sign and shut your eyes: two strips of the wall are tucked away and the rest closes up. Look at the same sign and close your eyes again to let them out. Never let the two halves of the tall figure meet.', settings: 'Get to the door on the far side of the barred hatch. Try sitting down.',
    view: 'There is a door in here, in three pieces. Leave by it.', bridge: 'Cross the gap. A plank stays only if it is near you and in front of you when you shut your eyes.',
    clocks: 'Make all three clocks say twelve. They run only while your eyes are shut: the left gains one hour a beat, the middle two, the right three. Touch a clock to stop it, but only one stays stopped at a time.', portraits: 'One portrait changes each time you close your eyes. Touch the one that changed. Do it three times.', mirror: 'The key is on the other side of the glass. Bring it through.',
    safe: 'Open the safe. The House knows the three numbers, and tells them in the dark.', watchers: 'The door opens after you have closed your eyes five times. There are four figures, one behind you. Each one stays still only if you can see it when you close your eyes. Do not let one reach you.',
    tide: 'Cross on the stepping stones. The water goes down while your eyes are shut and comes back up while they are open, so be quick.',
    wax: 'Slide yourself onto the red mat by the door. Hold the eye button and lean the phone a little, or slide that finger: you slide that way until something stops you.', books: 'Put the five ledgers in order, one to five from the left, in four swaps. The last two things you look at swap places when you shut your eyes. After four swaps out of order, they all go back.',
    count: 'Open the lock. It has three tumblers, and it listens for the number of candles burning.', small: 'Leave by the small door. It is not big enough yet.',
    sun: 'Bounce the sunbeam from the window onto the round lock by the door. A mirror turns if it was the last thing you looked at before shutting your eyes.',
    paper: 'One wall hides a door under its paper. Find the wall, and touch it.',
    prints: 'Get the key from the dresser. You are not alone in here.',
    pack: 'Get both crates onto the two loose boards at once. Hold the eye button and slide that finger: the floor tips and both crates slide that way.',
    warm: 'Find the key under the floor. Each time you close your eyes, the House says whether you are warmer or colder.',
    hide: 'Find the Lodger three times running: walk round the furniture and touch him. He hides again each time you close your eyes. Touching a piece he is not behind starts the count again.',
    sizes: 'Take the key from the top of the wardrobe, then leave by the tiny door. Shut your eyes while looking up to grow, or while looking down to shrink.',
    floyd: 'Get the key from under the pig, then go through the gap in the brick wall to the door. Touch the prism to turn the rainbow. Each time you close your eyes, the House lays a course of bricks in the gap and the pig drifts up, except where the rainbow falls: there a course comes off, or the pig comes down.',
    dry: 'Fetch the key from the far end and get back to the door. Your eyes close on their own every six seconds. Each time they do, the Tenant comes half the distance to you.',
    catatonic: 'Find the real cat and pet it three times in a row. Every cat is paper and keeps still, except one, which moves to a new place each time your eyes are shut. Look, close your eyes, then pet the one that has moved before you close them again.',
    path: 'Reach the door out on the paper strip. Look at a FOLD sign and shut your eyes: everything beyond that crease folds back over this side. Paper landing on a hole mends it, and the door and the tall figure ride their squares. The door must end nearer to you than the figure, with no hole in between. Stand off the strip to fold.',
    late: 'Get the key out of the glass. Your reflection runs two turns late: each time you close your eyes, it goes to where you were standing the time before last. At the hooks it takes the key. At the hatch it posts the key through, but only if you are standing on the loose board at that moment. If you stand where you stood two turns ago while it carries the key, it hangs the key back.',
    echo: 'Open the two gates. A gate is open while your paper copy stands on its loose board. Each time you close your eyes, the copy moves to where you were standing the time before.',
    dotted: 'Take the key and reach the door. Crease two dotted lines and shut your eyes: the shaded floor between them folds away, with anything on it. A red seam lets folded floor back out.', torn: 'Bring the two halves of the door together on the far wall. Crease two dotted lines and shut your eyes: the blank strips between them are tucked away. The halves of the tall figure step toward each other each time you close your eyes, except the half you looked at last.',
    flat: 'Take the key from beyond the wall and leave by the door.',
    pleat: 'Take the key and leave by the door. Where a sign says FOLD, the House will pleat the floor while your eyes are shut.',
    half: 'Bring the key over to your side. Look straight at a FOLD sign (or touch it), then shut your eyes: everything beyond that crease lands the same distance on your side of it. What lands in the gap falls.',
    steps: 'Get the key from the ledge, then leave by the door beside the stairs. Look straight at the FOLD sign and shut your eyes to fold the printed stairs upright, or flat again.',
    origami: 'Fold the sheet into a key. Look at VALLEY or MOUNTAIN, then shut your eyes: one fold. Three folds make a shape.',
    solve: 'You are the piece. Each time you close your eyes, the House slides you one square the way you are facing. Reach the red square. Squares with an eye send you back to the corner, and an eye only shows once you stand beside it.',
    narrow: 'Collect three key pieces from the hooded figures, then find the door. Hold the eye button to narrow your eyes: only then do the three carriers glint and the door show. Drag with another finger to look round. When your eyes open wide again, every carrier you were not holding in the slit passes its piece one place on.',
    map: 'Bring the key from the far left corner to your square. Look straight at a FOLD sign and shut your eyes: that side of the floor folds over the middle, and whatever stood on it lands one square in. What lands on the black square falls. Do not let the Tenant land beside you.',
    fan: 'Bring all three key pieces to the nearest square of the strip and take them. Look at a FOLD sign and shut your eyes: everything beyond that crease folds back towards you and lands as far this side of the crease as it lay beyond it. A piece that lands on a black square is lost, and everything starts again.',
    twin: 'Touch the one thing that does not match its twin. Three times, and each difference is smaller than the last.', ledger: 'Get past the Tenant in the doorway. Pull one cord. One bargain only.'
  };
  function goalTick() { if (!room || room.goalShown || G.mode !== 'play' || B.phase !== 'open') return; room.t0 = room.t0 || now(); if (now() - room.t0 < (room.id === 'desk' ? 16 : 3.6)) return; room.goalShown = true; G.aims = G.aims || {}; if (G.aims[room.id]) return; G.aims[room.id] = 1; save(); if (room.id === 'stairs' || room.id === 'wax' || room.id === 'pack' || room.id === 'loop' || !GOALS[room.id]) return; }   // v8.3: the Aim banner no longer shows on entry (Thomas): the aim is in the pause menu only
  const ROOM_IDS = ROOMS.map(f => f.name.replace(/^room/, '').toLowerCase());   // only used to tick off finished rooms in the chooser
  const ROOM_NAMES = ['Front Desk', 'Skittle Alley', 'Kitchen', 'Lost Property', 'Hide and Seek', 'On the Dotted Line', 'Parlour', 'Dining Room', 'Night Nursery', 'Long Hall', 'Wallpaper Room', 'Landing', 'Linen Room', 'Gallery', 'The Passage', 'Room Nine', 'Stairwell', 'Attic', 'Dark Room', 'Counting Room', 'Box Room', 'The Long View', 'Twin Room', 'Conservatory (Indoors)', 'The Pleat', 'Flat, To Let', 'Pantry, Weighed', 'The Room That Turned', 'Music Room (Reprise)', 'Waxed Floor, Mind Yourself', 'Folding Table', 'Safe Room. Probably.', 'Small Door, Growing', 'Portrait Room, Mostly', 'Twelve Doors (Thirteen)', 'Footprints, Not Yours', 'Shut Like a Book', 'Lift (Going Wrong)', 'Paper Stairs', 'Tall and Small and Tall', 'Cellar, Slightly Flooded', 'mooR ssalG-gnikooL', 'Gate Expectations', 'A Light Disagreement', 'Shelf Control', 'The Concertina, Out of Breath', 'Pack It In', 'Catatonic', 'Second-Hand Shop', 'Overdue', 'Letting Off Steam', 'Blink Floyd', 'Stare Case', 'Fold-In, Fall Out', 'Musical Chairs, No Music', 'Standing Room Only', 'Torn Between Two Doors', 'Eyes Narrow Shut', 'You Are Here (Folded)', 'A Bridge Too Near', 'Reflect On It', 'Mend Your Ways', 'Beside Yourself', 'The Late Reflection', 'The House Solves You', 'The Final Account'];   // plain at first, then a little off, then puns: the House's sense of humour grows on it
  // ------------------------------------------------------------------ v9.2 "Only changed rooms" (Testing switch in the pause menu)
  // CHANGED: room id -> the version in which that room last had a MAJOR change (a new puzzle, not a wording or Aim-text tweak).
  // When you rework a room, add or update its line here with the version you are releasing; nothing else is needed.
  // G.played: room id -> the version the player last FINISHED it in (saved; set by markPlayed when the room is left by its way out).
  // A room counts as changed when it is in CHANGED and was never finished, or was last finished in an older version than its entry here.
  const CHANGED = {
    desk: 'v9.5', skittles: 'v9.5',                                                                                                       // room 1: the walk-through
    kitchen: 'v9.10', warm: 'v8.6', hide: 'v9.9', dotted: 'v9.13', parlour: 'v8.6', dining: 'v8.6', drawers: 'v8.6',   // rooms 2-8
    paper: 'v8.9', landing: 'v8.9', linen: 'v8.9', gallery: 'v8.9', attic: 'v8.9', box: 'v8.9',                      // rooms 10-13, 17, 20
    view: 'v9.0', garden: 'v9.0', pleat: 'v9.0',                                                                        // rooms 21, 23, 24
    scales: 'v9.1',                                                                                                     // room 26
    mirror: 'v8.6', gates: 'v8.6', boiler: 'v8.6'                                                                       // rooms 41, 42, 50
  };
  const vnum = v => String(v || '').replace(/^v/, '').split('.').map(n => +n || 0);
  const vless = (a, b) => { const x = vnum(a), y = vnum(b); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d < 0; } return false; };
  const isChanged = rid => !!CHANGED[rid] && (!G.played[rid] || vless(G.played[rid], CHANGED[rid]));
  const isNew = rid => !G.done[rid] && !G.played[rid];   // v9.3: never finished (G.done is the tick list every save already has, so earlier play counts)
  const changedList = () => ROOM_IDS.map((r, i) => i).filter(i => isNew(ROOM_IDS[i]) || isChanged(ROOM_IDS[i]));
  function markPlayed(rid) { G.played = G.played || {}; G.played[rid] = VERSION; save(); }
  // where the way out leads: the next room, or with the switch on the next changed room after this one (in order; none left = carry on as normal)
  function nextIx() { if (G.opts.onlyChanged) { const n = changedList().find(i => i > G.ix); if (n != null) return n; } return G.ix + 1; }
  function syncChanged() {
    const on = !!G.opts.onlyChanged, n = changedList().length; $('optChanged').textContent = on ? 'On' : 'Off'; const f = firstChanged(); $('rowChgGo').style.display = on && f != null ? '' : 'none'; if (f != null) $('chgFirst').textContent = (f + 1) + '. ' + (ROOM_NAMES[f] || '');
    $('chgNote').textContent = on ? (n ? '(' + n + ' to play: Go to a room lists them; doors lead to the next one)' : '(none left: you have finished every room in its latest version)') : '(rooms you have not finished, or that were reworked since you last finished them' + (n ? ': ' + n + ' now' : '') + ')';
  }
  $('optChanged').addEventListener('click', () => { G.opts.onlyChanged = !G.opts.onlyChanged; save(); syncChanged(); });
  // v9.4: jump straight to the first new or changed room (the first that is not the one you are in, if there is another)
  function goRoom(i) { overlay('rooms', false); overlay('menu', false); G.loop = null; G.seat = null; G.mode = 'moving'; hint(''); forceDark(1.6, () => { loadRoom(i); save(); }); }
  const firstChanged = () => { const L = changedList(); return L.find(i => i !== G.ix) ?? L[0]; };
  $('optChgGo').addEventListener('click', () => { const i = firstChanged(); if (i != null) goRoom(i); });
  $('optRooms').addEventListener('click', () => {
    const L = $('roomList'); L.textContent = '';
    const only = !!G.opts.onlyChanged, show = new Set(changedList());
    if (only) { const h = document.createElement('p'); h.style.cssText = 'font-size:13px;opacity:.8;margin:0 0 6px;text-align:left'; if (show.size) { const g = document.createElement('button'); g.className = 'go'; g.style.cssText = 'width:100%;margin:0 0 10px'; const f = firstChanged(); g.textContent = 'Go to the first: ' + (f + 1) + '. ' + (ROOM_NAMES[f] || ''); g.addEventListener('click', () => goRoom(f)); L.appendChild(g); } h.textContent = show.size ? 'New or changed rooms (' + show.size + '). Turn the switch off in the pause menu to see all.' : 'No new or changed rooms left to play. Turn the switch off in the pause menu to see all.'; L.appendChild(h); }
    let hereRow = null; ROOMS.forEach((f, i) => { if (only && !show.has(i)) return; if (L.lastChild == null || L.lastChild.dataset.ph !== PHASES[i]) { const h = document.createElement('div'); h.dataset.ph = PHASES[i]; h.textContent = PHASES[i].toUpperCase(); h.style.cssText = 'font-size:12px;letter-spacing:.2em;opacity:.65;margin:14px 0 4px;text-align:left'; L.appendChild(h); } const d = document.createElement('div'); d.className = 'row'; d.dataset.ph = PHASES[i]; if (i === G.ix) hereRow = d; const sp = document.createElement('span'); const rid = ROOM_IDS[i]; sp.textContent = (G.done[rid] ? '\u2713 ' : '') + (isChanged(rid) ? '\u2605 ' : isNew(rid) && G.opts.onlyChanged ? '\u2022 ' : '') + (i + 1) + '. ' + (ROOM_NAMES[i] || 'Room') + ' '; const sm = document.createElement('small'); sm.style.opacity = .7; sm.textContent = '(' + PHASES[i] + ')'; sp.appendChild(sm);
      const b = document.createElement('button'); b.textContent = i === G.ix ? 'Here' : 'Go'; b.addEventListener('click', () => goRoom(i)); d.appendChild(sp); d.appendChild(b); L.appendChild(d); });
    overlay('menu', false); overlay('rooms', true); if (hereRow && !only) hereRow.scrollIntoView({ block: 'center' });
  });
  if ($('optKeeps')) $('optKeeps').addEventListener('click', showKeeps);
  $('optRoom').addEventListener('click', () => { overlay('menu', false); G.mode = 'moving'; forceDark(1.6, () => loadRoom(G.ix)); });
  function newNight() { G.wrong = G.ledger = G.blinks = G.caught = 0; G.elapsed = 0; G.ledgerSeen = false; G.heard = []; $('btnLedger').classList.remove('new'); }
  $('optNight').addEventListener('click', () => { overlay('menu', false); overlay('askReset', true); });   // v9.2: never straight away; it asks first
  $('resetNo').addEventListener('click', () => { overlay('askReset', false); overlay('menu', true); });
  $('resetYes').addEventListener('click', () => { overlay('askReset', false); newNight(); G.mode = 'moving'; forceDark(1.6, () => loadRoom(0)); });
  $('again').addEventListener('click', () => { overlay('end', false); newNight(); loadRoom(0); startPlay(); });

  // paper grain over the whole picture
  (function () { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), d = g.createImageData(128, 128); for (let i = 0; i < d.data.length; i += 4) { const v = 90 + Math.random() * 120; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); $('grain').style.backgroundImage = 'url(' + c.toDataURL() + ')'; })();

  const STILL = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // ------------------------------------------------------------------ v7.3 folding: the House works in creases
  // Whatever the House moved, brought or took while the eyes were shut is shown doing it as paper does: the card pleats shut where it stood
  // and slips away, then comes up as a folded strip where it now stands and fans open, and its creases take a moment to settle. A new room
  // stands its nearest things up the same way, like a page in a pop-up book. Nothing here changes a rule: it only draws.
  const FX = (function () {
    const D = Math.PI / 180, PLEAT = 80 * D, COLS = 4, v = new T.Vector3(), q = new T.Quaternion();
    let snap = [], snapRoom = null, jobs = [], marks = [], rate = 1;
    const ease = u => u * u * (3 - 2 * u), cl = u => Math.max(0, Math.min(1, u));
    const isCut = m => m.isMesh && !m.userData.fx && m.geometry && m.geometry.type === 'PlaneGeometry' && m.geometry.attributes.position.count === 4 && m.material && !Array.isArray(m.material) && m.material.alphaTest >= .4;
    const seen = o => { for (; o; o = o.parent) { if (!o.visible) return false; if (o === room.group) return true; } return false; };
    const upright = m => { m.getWorldQuaternion(q); v.set(0, 1, 0).applyQuaternion(q); return v.y > .8; };
    function cards(R, fn) { R.group.updateMatrixWorld(true); R.group.traverse(m => { if (isCut(m) && m.scale.y > .01 && seen(m) && upright(m)) fn(m); }); }
    // The card as one sheet creased into four upright pleats and once across the middle. It stands folded like a screen, so its faces
    // (one pleat in the light, the next in shade) show from wherever you stand; it is never a flat thing seen edge-on.
    function sheet(m) {
      const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, uv = g.attributes.uv, w = b.max.x - b.min.x, h = b.max.y - b.min.y, cx = (b.max.x + b.min.x) / 2;
      const uL = uv.getX(0), uR = uv.getX(1), vT = uv.getY(0), vB = uv.getY(2), n = COLS * 2 * 4;
      const P = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 3).fill(1), ix = [];
      for (let c = 0, k = 0; c < COLS; c++) for (let r = 0; r < 2; r++, k += 4) {
        for (let i = 0; i < 4; i++) { const a = (c + (i & 1)) / COLS, t = (r + (i >> 1)) / 2; U[(k + i) * 2] = uL + (uR - uL) * a; U[(k + i) * 2 + 1] = vB + (vT - vB) * t; }
        ix.push(k, k + 1, k + 3, k, k + 3, k + 2);
      }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(P, 3)); geo.setAttribute('uv', new T.BufferAttribute(U, 2)); geo.setAttribute('color', new T.BufferAttribute(C, 3)); geo.setIndex(ix);
      const mat = m.material.clone(); mat.vertexColors = true; mat.needsUpdate = true;
      const x = new T.Mesh(geo, mat); x.userData.fx = true; x.castShadow = m.castShadow; x.customDepthMaterial = m.customDepthMaterial; x.frustumCulled = false;
      x.raycast = noHit;
      const root = new T.Group(); root.add(x);
      // th: pleat angle (0 = flat sheet); bow: the top half bent forward; sh: how dark the shaded pleats are
      function set(th, bow, sh) {
        const cw = w / COLS, dx = cw * Math.cos(th), dz = cw * Math.sin(th), hh = h / 2, cb = Math.cos(bow), sb = Math.sin(bow);
        for (let c = 0, k = 0; c < COLS; c++) for (let r = 0; r < 2; r++, k += 4) {
          const shade = 1 - sh * (c & 1 ? 1 : .12) - (r ? .1 * Math.min(1, Math.abs(bow) * 3) : 0);
          for (let i = 0; i < 4; i++) {
            const e = c + (i & 1), row = r + (i >> 1), o = (k + i) * 3; let y = b.min.y + hh * Math.min(row, 1), z = (e & 1) * dz;
            if (row === 2) { y += hh * cb; z += hh * sb; }
            P[o] = cx + (e - COLS / 2) * dx; P[o + 1] = y; P[o + 2] = z; C[o] = C[o + 1] = C[o + 2] = shade;
          }
        }
        geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.computeVertexNormals();
      }
      set(0, 0, 0); geo.computeBoundingSphere(); geo.boundingSphere.radius *= 1.3;
      return { root, set, w, y0: b.min.y, mat, geo };
    }
    const panAt = (x, z) => { const dx = x - G.x, dz = z - G.z, d = Math.hypot(dx, dz) || 1; return (dx * Math.cos(G.yaw) - dz * Math.sin(G.yaw)) / d * .8; };
    function drop(p) { if (p.root.parent) p.root.parent.remove(p.root); p.geo.dispose(); p.mat.dispose(); }
    // a crease left on the floor where a card folded away; it fades as the paper settles
    function mark(x, z, yaw, w) {
      if (marks.length > 12) return;
      const m = new T.Mesh(new T.PlaneGeometry(.34, Math.max(.3, w)), new T.MeshBasicMaterial({ map: Tex.crease, transparent: true, depthWrite: false, opacity: 0, color: 0xb4a48c }));
      m.userData.fx = true; m.raycast = noHit; m.rotation.set(-Math.PI / 2, 0, yaw + Math.PI / 2); m.position.set(x, .014, z); m.renderOrder = 2; scene.add(m); marks.push({ m, t: 0 });
    }
    function settle() {   // finish every fold at once
      jobs.forEach(j => { drop(j.p); if (j.m) j.m.material.visible = true; }); jobs = [];
    }
    function clear() {
      settle();
      marks.forEach(k => { scene.remove(k.m); k.m.geometry.dispose(); k.m.material.dispose(); }); marks = []; snap = []; snapRoom = null;
    }
    // eyes closing: remember where every card stands
    function shut() {
      settle(); snap = []; snapRoom = room; if (STILL || !room || room.noFold || room.id === 'loop') return;
      cards(room, m => { const e = { m, p: new T.Vector3(), q: new T.Quaternion(), s: new T.Vector3() }; m.matrixWorld.decompose(e.p, e.q, e.s); snap.push(e); });
    }
    function ghost(e, delay) {   // the card as it stood, pleating shut where it stood and slipping away
      const p = sheet(e.m); p.root.position.copy(e.p); p.root.quaternion.copy(e.q); scene.add(p.root); const j = { kind: 'down', p, sc: e.s.clone(), t: -delay, pan: panAt(e.p.x, e.p.z) }; jobs.push(j); pose(j);
      if (e.p.y + p.y0 * e.s.y < .25) { v.set(0, 0, 1).applyQuaternion(e.q); mark(e.p.x + v.x * .12, e.p.z + v.z * .12, Math.atan2(v.x, v.z), p.w * e.s.x); }
    }
    function rise(m, delay, kind) {   // the card itself, shooting up as a folded strip and fanning open
      if (jobs.some(j => j.m === m)) return;
      const p = sheet(m), sc = m.scale.clone(); m.parent.add(p.root); p.root.position.copy(m.position); p.root.quaternion.copy(m.quaternion); m.material.visible = false;   // the card stays put, unseen, so it can still be looked at and touched
      m.getWorldPosition(v); const j = { kind: kind || 'up', p, m, sc, t: -delay, pan: panAt(v.x, v.z) }; jobs.push(j); pose(j);
    }
    // eyes opening: fold what the House changed
    function open() {
      if (STILL || !room || !snap.length || snapRoom !== room || G.mode !== 'play') { snap = []; return; }
      const now = new Map(); cards(room, m => { const p = new T.Vector3(); m.getWorldPosition(p); now.set(m, p); });
      const L = [];
      snap.forEach(e => { const p = now.get(e.m); if (!p) L.push({ e, d: Math.hypot(e.p.x - G.x, e.p.z - G.z) }); else if (p.distanceTo(e.p) > .08) L.push({ e, m: e.m, d: Math.hypot(p.x - G.x, p.z - G.z) }); now.delete(e.m); });
      now.forEach((p, m) => L.push({ m, d: Math.hypot(p.x - G.x, p.z - G.z) }));
      snap = []; if (!L.length) return;
      L.sort((a, b) => a.d - b.d); let n = 0;
      L.slice(0, 8).forEach(c => {
        const t = c.m && c.m.userData.thing, ten = t && t.isTenant && c.e && fright();
        if (c.e && !ten) ghost(c.e, .15 + n * .12);
        if (c.m) rise(c.m, ten ? .2 : 1.0 + n * .22, ten ? 'bow' : 'up'); n++;
      });
    }
    // Staged, so a fold is a moment and not a blip: the old card pleats shut, stands a beat as a strip and slips into the floor; then the
    // strip comes up where the card now belongs, holds, springs open, sways and settles, and its creases fade last. Each stage has its sound.
    const LEN = { down: 1.2, up: 3.4, bow: 3.3 }, CUE = { down: [[0, 'fold'], [.82, 'foldAway']], up: [[0, 'foldUp'], [.62, 'foldOpen']], bow: [[0, 'foldUp'], [.5, 'foldOpen']] }; let cueAt = {};
    function cue(j) { const C = CUE[j.kind]; j.c = j.c || 0; while (j.c < C.length && j.t >= C[j.c][0]) { const n = C[j.c++][1], w = now(); if (!(w - (cueAt[n] || 0) < .14)) { cueAt[n] = w; if (!room.squint) Snd.fx(n, j.pan); } } }
    function pose(j) {
      const t = Math.max(0, j.t); let th = 0, bow = 0, ys = 1, sh = 0;
      if (j.kind === 'down') { const f = ease(cl(t / .6)); th = PLEAT * f; sh = .36 * Math.min(1, f * 2.5); ys = 1 - ease(cl((t - .82) / .34)); }
      else if (j.kind === 'up') {
        ys = j.t < 0 ? 0 : ease(cl(t / .45)); const u = Math.max(0, t - .62), f = Math.exp(-2.5 * u) * Math.cos(4.4 * u); th = PLEAT * f;
        sh = .36 * Math.max(Math.min(1, Math.abs(f) * 2.5), .5 * (1 - cl((t - 1.9) / 1.4)));
      } else {   // the Tenant: comes up folded, opens slowly, bent forward at the waist, and takes its time straightening
        ys = j.t < 0 ? 0 : ease(cl(t / .5)); const f = 1 - ease(cl((t - .5) / .9)); th = PLEAT * f; const k = 1 - ease(cl((t - 1.2) / 1.9)); bow = (58 * k + 3 * Math.sin(t * 7) * k) * D;
        sh = .36 * Math.max(f, .5 * (1 - cl((t - 2.0) / 1.2)));
      }
      j.p.set(th, bow, sh); j.p.root.scale.set(j.sc.x, j.sc.y * Math.max(.001, ys), j.sc.z);
    }
    function tick(dt) {
      dt *= rate;
      if (jobs.length) {
        jobs = jobs.filter(j => {
          j.t += dt; if (j.m) { if (!j.m.parent) { drop(j.p); j.m.material.visible = true; return false; } j.sc.copy(j.m.scale); j.p.root.position.copy(j.m.position); j.p.root.quaternion.copy(j.m.quaternion); }
          if (j.t < LEN[j.kind]) { if (j.t >= 0) cue(j); pose(j); return true; }
          drop(j.p); if (j.m) j.m.material.visible = true; return false;
        });
      }
      if (marks.length) marks = marks.filter(k => { k.t += dt; const o = k.t < .3 ? k.t / .3 : 1 - cl((k.t - 1.2) / 2.2); k.m.material.opacity = o * (light() ? .55 : .8); if (k.t < 3.4) return true; scene.remove(k.m); k.m.geometry.dispose(); k.m.material.dispose(); return false; });
    }
    // a new room: the nearest cards come up folded and fan open in turn, like a page of a pop-up book
    function enter() {
      clear(); if (STILL || !room) return;
      // v9.4.4: behind the title screen the whole room unfolds (the camera stands off to one side there, so the twelve nearest
      // the start spot were mostly behind it and the far side, coat stand and all, never moved), front to back from where the camera is
      const title = G.mode === 'title' || G.mode === 'card' || !G.mode, ox = title ? cam.position.x : G.x, oz = title ? cam.position.z : G.z;
      const L = []; cards(room, m => { m.getWorldPosition(v); const d = Math.hypot(v.x - ox, v.z - oz); if (d < (title ? 14 : 9)) L.push({ m, d }); });
      L.sort((a, b) => a.d - b.d).slice(0, title ? 60 : 12).forEach((c, i) => rise(c.m, title ? .5 + c.d * .12 + i * .05 : .5 + c.d * .14 + i * .08, 'up'));
    }
    function leave() { settle(); }
    return { shut, open, tick, enter, leave, clear, get busy() { return jobs.length; }, set rate(v) { rate = v; } };
  })();

  // ------------------------------------------------------------------ small life: dust in the light, a lamp that breathes, a room that unfolds
  const DUST_N = 64, dustGeo = new T.BufferGeometry(), dustP = new Float32Array(DUST_N * 3), dustV = [];
  for (let i = 0; i < DUST_N; i++) { dustP[i * 3] = (Math.random() - .5) * 7; dustP[i * 3 + 1] = .2 + Math.random() * 2.6; dustP[i * 3 + 2] = (Math.random() - .5) * 7; dustV.push([(Math.random() - .5) * .05, .012 + Math.random() * .03, (Math.random() - .5) * .05, Math.random() * 6.28]); }
  dustGeo.setAttribute('position', new T.BufferAttribute(dustP, 3));
  const dust = new T.Points(dustGeo, new T.PointsMaterial({ size: .03, transparent: true, depthWrite: false, opacity: .5, sizeAttenuation: true })); dust.frustumCulled = false; dust.raycast = () => { }; scene.add(dust);
  function dustSkin() { const m = dust.material, p = phase(); m.map = Tex.mote; m.color.set(p === 'night' ? 0xffd9a0 : p === 'dawn' ? 0xffe9e0 : 0xfffaf0); m.opacity = p === 'night' ? .34 : .6; m.size = p === 'night' ? .026 : .032; m.blending = p === 'night' ? T.AdditiveBlending : T.NormalBlending; m.needsUpdate = true; }
  function dustUpdate(dt, n) {
    const cx = cam.position.x, cz = cam.position.z;
    for (let i = 0; i < DUST_N; i++) {
      const v = dustV[i], k = i * 3; dustP[k] += (v[0] + Math.sin(n * .4 + v[3]) * .02) * dt; dustP[k + 1] += v[1] * dt; dustP[k + 2] += (v[2] + Math.cos(n * .33 + v[3]) * .02) * dt;
      if (dustP[k + 1] > 2.9) dustP[k + 1] = .15;
      if (dustP[k] - cx > 3.5) dustP[k] -= 7; else if (dustP[k] - cx < -3.5) dustP[k] += 7;
      if (dustP[k + 2] - cz > 3.5) dustP[k + 2] -= 7; else if (dustP[k + 2] - cz < -3.5) dustP[k + 2] += 7;
    }
    dustGeo.attributes.position.needsUpdate = true;
  }
  let popRoom = null, popT = -1, dip = 0, dipAt = 0;
  function lifeUpdate(dt, n) {
    // a room that has just been folded stands up out of the floor the first time it is seen, like a page in a pop-up book
    if (room !== popRoom) { popRoom = room; popT = STILL ? -1 : 0; FX.enter(); }
    FX.tick(dt);
    if (popT >= 0 && B.phase !== 'shut' && B.phase !== 'closing') {
      popT += dt; const k = Math.min(1, popT / .62), c = 1.6, e = 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2);
      room.group.scale.y = k >= 1 ? 1 : Math.max(.02, e); if (k >= 1) popT = -1;
    }
    // the lamp: steady by day, never quite steady at night, and at dawn it gives one small shiver now and then
    const lamp = room && room.group.userData.lamp;
    if (lamp && !STILL) {
      const p = phase(); let f = 1;
      if (p === 'night') { if (n > dipAt) { dip = .25 + Math.random() * .3; dipAt = n + 5 + Math.random() * 11; } dip *= .86; f = 1 + .035 * Math.sin(n * 9.1) + .025 * Math.sin(n * 23.7) - dip; }
      else if (p === 'dawn' && fright()) { if (n > dipAt) { dip = .16; dipAt = n + 9 + Math.random() * 14; } dip *= .9; f = 1 - dip; }
      lamp.intensity = lamp.userData.base * f;
    }
    if (!STILL) dustUpdate(dt, n);
  }

  // ------------------------------------------------------------------ loop
  let lastT = now();
  function frame() {
    requestAnimationFrame(frame);
    const n = now(), dt = Math.min(.05, n - lastT); lastT = n;
    blinkUpdate(dt);
    if (G.mode === 'play') {
      G.elapsed += dt;
      if (B.phase === 'open') { moveUpdate(dt); gazeUpdate(dt); shyUpdate(dt); if (room.neglect) neglectUpdate(); }
      goalTick(); portalTick(); if (room.tick) room.tick(); creaseTick(room);
    } else if (room && B.phase !== 'shut') { if (room.tick) room.tick(); creaseTick(room); }
    if (B.phase === 'shut' && !(room && room.squint && !B.forced)) return;   // narrowed eyes still see
    if (G.mode === 'title' || G.mode === 'card') { const w = STILL ? 0 : n; cam.position.set(1.2 + Math.sin(w * .16) * .22, 1.5 + Math.sin(w * .11) * .04, 2.9 + Math.cos(w * .13) * .12); cam.rotation.set(-.02 + Math.sin(w * .09) * .012, .28 + Math.sin(w * .16) * .05, 0); }
    else { G.eye = (G.eye || 1.6) + ((G.seat ? 1.12 : (room && room.eyeH) || 1.6) - (G.eye || 1.6)) * .15; cam.position.set(G.x, G.eye + Math.sin(G.bob) * .018, G.z); cam.rotation.set(G.pitch, G.yaw, 0); }
    lifeUpdate(dt, n);
    renderer.render(scene, cam);
  }

  function boot(d) {
    let s = load() || {}; if (s.v !== 2) s = { opts: s.opts };   // rooms were renumbered in v1.7
    $('ver').textContent = VERSION; $('endVer').textContent = VERSION; $('menuVer').textContent = VERSION;
    if (s.opts) Object.assign(G.opts, s.opts); G.moths = (load() || {}).moths || {}; G.done = (load() || {}).done || {}; G.aims = (load() || {}).aims || {}; G.cats = (load() || {}).cats || {}; G.keeps = (load() || {}).keeps || {}; G.played = (load() || {}).played || {};
    const from = d && d.ix != null ? d : s;
    G.wrong = from.wrong || 0; G.ledger = from.ledger || 0; G.ledgerSeen = !!G.ledger;
    { const OLD = ["desk","kitchen","parlour","dining","hall","landing","linen","nine","stairs","attic","box","lamps","pleat","scales","gates","music","shelf","wax","clocks","safe","books","origami","pack","gallery","garden","hide","turn","warm","loop","twelve","drawers","count","half","boiler","lift","dark","small","portraits","watchers","prints","narrow","dry","map","settings","view","steps","sun","sizes","bridge","tide","echo","paper","mirror","twin","solve","ledger"];   // room order before v5.4, to place a save or an update handover that only knows a number
      const id = from.rid || OLD[from.ix || 0], k = ROOM_IDS.indexOf(id); G.ix = clamp(k < 0 ? 0 : k, 0, ROOMS.length - 1); }
    if (G.ix > 0) { G.blinks = s.blinks || 0; G.caught = s.caught || 0; G.elapsed = s.elapsed || 0; }   // shift totals survive an update reload
    applySkin();
    loadRoom(G.ix);
    syncOpts(); syncGentle(); frame();
  }
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) try { hot.snapshot(() => ({ ix: G.ix, rid: ROOM_IDS[G.ix], wrong: G.wrong, ledger: G.ledger })); } catch (e) { }
  if (hot && hot.ready) hot.ready(boot); else boot((hot && hot.data) || {});
  window.__shuteye = { VERSION, nextIx, isChanged, isNew, changedList, FX, G, B, src, P, Rec, Voice, fidget, Snd, get room() { return room; }, loadRoom, scene, cam, renderer, tap, applySkin, setGentle, phase, ROOMS, ROOM_NAMES, PHASES, BETWEEN };
})();
