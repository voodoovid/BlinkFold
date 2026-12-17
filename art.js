/* BlinkFold: papercraft art, drawn at load time on 2D canvases. Everything here is original. */
window.Art = (function () {
  'use strict';
  const T = THREE;
  const INK = '#1d1712', BONE = '#e6dcc3', RUST = '#a2472a', GREEN = '#9bb34a', BRASS = '#c39a45', WOOD = '#8a5f3b', WOOD2 = '#6b4a2f';

  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // ---- skins. Every piece is drawn in the eerie (night) palette; the calm (morning) skin recolours it on the way to the paper.
  let SK = 'eerie', FIG = 'torn', WR = 'holes', OPEN = false, WEIRD = 0, EYES = true; // palette, who the tall figure is, how a wrong portrait looks, whether the wallpaper is watching
  const CALM = {
    '#1d1712': '#5a4e48', '#e6dcc3': '#fbf5e6', '#a2472a': '#e09a7c', '#9bb34a': '#9fc4a8', '#c39a45': '#e6c06a', '#8a5f3b': '#d2b089', '#6b4a2f': '#b89470',
    '#cbbd99': '#f3ebd4', '#b9b08e': '#e3ecdd', '#c2ae8e': '#f3e4d8', '#5a3924': '#c3d5bd', '#3d2718': '#a3b99d', '#6a4329': '#d6bb96', '#6f4a2e': '#ecdcbc',
    '#2b221b': '#7d8c9c', '#7d3520': '#e3a48c', '#3b2a1d': '#c9aa84', '#8f3f26': '#9cc0cf', '#7c341e': '#8db4c4', '#4a3320': '#c9aa84', '#3a4032': '#cfe0d8',
    '#231b16': '#7d8c9c', '#cdb892': '#f3d9c0', '#d6caa9': '#f6eed8', '#7f9440': '#9fc4a8', '#6f7f3a': '#a9c8b0', '#7d8f42': '#b6d2bc', '#8a9c4a': '#c2dcc6', '#5d6a30': '#94b49c',
    '#e9bf78': '#f8e0a6', '#b9aa88': '#f1e8d4', '#120e0b': '#75635a', '#4a433c': '#b08d68', '#141a24': '#bfe0f0', '#e9e2c4': '#fff0b0', '#9a6c44': '#e2c7a0',
    '#2a2019': '#f8f2e2', '#d8ccae': '#fbf5e6', '#7a5334': '#d2b089'
  };
  const CALM_RGB = { '162,71,42': ['224,154,124', 1.4], '29,23,18': ['90,78,72', .6], '122,48,26': ['120,165,140', .8], '111,127,58': ['150,190,205', 1.3], '110,44,24': ['232,170,150', 1.4], '20,14,8': ['130,110,90', .7], '15,10,6': ['130,110,90', .6] };
  function C(c) {
    if (SK !== 'calm' || typeof c !== 'string') return c;
    if (c[0] === '#') return CALM[c] || c;
    const m = /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/.exec(c); if (!m) return c;
    const k = CALM_RGB[m[1] + ',' + m[2] + ',' + m[3]]; return k ? 'rgba(' + k[0] + ',' + Math.min(1, m[4] * k[1]).toFixed(3) + ')' : c;
  }
  function cv(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'), P = CanvasRenderingContext2D.prototype;
    ['fillStyle', 'strokeStyle'].forEach(k => { const d = Object.getOwnPropertyDescriptor(P, k); Object.defineProperty(g, k, { get() { return d.get.call(g); }, set(v) { d.set.call(g, C(v)); } }); });
    return c;
  }
  function tex(c) { const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t; }

  function grain(g, w, h, r, k) {
    const n = Math.floor(w * h / 70 * (k || 1));
    for (let i = 0; i < n; i++) {
      g.fillStyle = r() < .5 ? 'rgba(20,14,8,' + (.03 + r() * .07) + ')' : 'rgba(255,246,222,' + (.03 + r() * .06) + ')';
      g.fillRect(r() * w, r() * h, 1 + r() * 1.6, 1 + r() * 1.6);
    }
    g.lineWidth = .5;
    for (let i = 0; i < n / 90; i++) {   // long fibres, the way laid paper has them
      const x = r() * w, y = r() * h, l = 10 + r() * 26, a = (r() - .5) * .5;
      g.strokeStyle = r() < .5 ? 'rgba(20,14,8,' + (.03 + r() * .04) + ')' : 'rgba(255,246,222,' + (.04 + r() * .05) + ')';
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l * .5, y + a * l + (r() - .5) * 3, x + l, y + a * l); g.stroke();
    }
    g.lineWidth = .7;
    for (let i = 0; i < n / 60; i++) {
      const x = r() * w, y = r() * h, a = r() * 6.28, l = 4 + r() * 12;
      g.strokeStyle = 'rgba(255,246,222,' + (.05 + r() * .08) + ')';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  }

  // ---- drawing helpers (units: 100 = full width of the piece)
  function poly(g, pts, fill, lw, stroke) {
    g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath();
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (lw !== 0) { g.strokeStyle = stroke || INK; g.lineWidth = lw || 1.3; g.stroke(); }
  }
  function rect(g, x, y, w, h, fill, lw, stroke) { poly(g, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill, lw, stroke); }
  function circ(g, x, y, r, fill, lw, stroke, ry) {
    g.beginPath(); g.ellipse(x, y, r, ry || r, 0, 0, 6.2832);
    if (fill) { g.fillStyle = fill; g.fill(); }
    if (lw !== 0) { g.strokeStyle = stroke || INK; g.lineWidth = lw || 1.3; g.stroke(); }
  }
  function line(g, x1, y1, x2, y2, lw, stroke) { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.strokeStyle = stroke || INK; g.lineWidth = lw || 1; g.stroke(); }
  function hatch(g, x, y, w, h, n, r, a) {
    g.save(); g.globalAlpha = a || .3;
    for (let i = 0; i < n; i++) { const px = x + r() * w, py = y + r() * h; line(g, px, py, px + 2.5, py + 4.5, .6); }
    g.restore();
  }
  function hole(g, fn) { g.save(); g.globalCompositeOperation = 'destination-out'; fn(); g.restore(); }
  function torn(pts, r, amp, seg) {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), n = Math.max(1, Math.round(L / (seg || 3)));
      for (let k = 0; k < n; k++) {
        const t = k / n, j = (r() - .5) * 2 * amp;
        out.push([a[0] + dx * t - dy / L * j, a[1] + dy * t + dx / L * j]);
      }
    }
    return out;
  }

  // ---- a cut-out: art with a cut paper border, grain, alpha
  function cut(wM, hM, draw, o) {
    o = o || {};
    const pad = o.pad == null ? 5 : o.pad, U = 100, hU = U * hM / wM, cw = U + 2 * pad, ch = hU + 2 * pad;
    const pw = Math.min(512, Math.max(96, Math.round(wM * (o.den || 250) * cw / U))), s = pw / cw, ph = Math.round(ch * s);
    const A = cv(pw, ph), a = A.getContext('2d'); a.scale(s, s); a.translate(pad, pad); a.lineJoin = a.lineCap = 'round';
    const r = rng(o.seed || 7); draw(a, hU, r);
    const F = cv(pw, ph), f = F.getContext('2d');
    if (o.border !== false) {
      const rad = (o.bw || 2.2) * s;
      for (let k = 0; k < 24; k++) { const an = k / 24 * 6.2832; f.drawImage(A, Math.cos(an) * rad, Math.sin(an) * rad); }
      f.globalCompositeOperation = 'source-in'; f.fillStyle = o.borderCol || BONE; f.fillRect(0, 0, pw, ph); f.globalCompositeOperation = 'source-over';
      // the thickness of the card: a darker lip showing along the lower right of the cut edge
      const lip = Math.min(pad * .34, .9) * s, E = cv(pw, ph), e = E.getContext('2d');
      e.drawImage(F, lip * .7, lip); e.globalCompositeOperation = 'source-in'; e.fillStyle = SK === 'calm' ? '#c9b99c' : '#6f6449'; e.fillRect(0, 0, pw, ph);
      f.globalCompositeOperation = 'destination-over'; f.drawImage(E, 0, 0); f.globalCompositeOperation = 'source-over';
      // and the cut edge itself catches a little shade on the inside
      f.save(); f.globalAlpha = .1; f.globalCompositeOperation = 'source-atop'; f.drawImage(A, -lip * .5, -lip * .7); f.restore();
    }
    f.drawImage(A, 0, 0); f.globalCompositeOperation = 'source-atop';
    if (o.wash !== false) { const gr = f.createLinearGradient(0, 0, pw * .6, ph); gr.addColorStop(0, 'rgba(255,246,222,.13)'); gr.addColorStop(.5, 'rgba(255,246,222,0)'); gr.addColorStop(1, 'rgba(40,26,12,.16)'); f.fillStyle = gr; f.fillRect(0, 0, pw, ph); }
    grain(f, pw, ph, r, .8);
    return { tex: tex(F), W: wM * cw / U, H: wM * ch / U, pad: wM * pad / U };
  }

  // ---- surfaces
  function wall(seed, base, stripe) {
    const S = 512, c = cv(S, S), g = c.getContext('2d'), r = rng(seed || 3);
    g.fillStyle = base || '#cbbd99'; g.fillRect(0, 0, S, S);
    // v9.12: deepest in the house the stripes have started to wander (the wave repeats every 128 px, so the paper still tiles)
    const wav = y => WEIRD >= 5 ? Math.sin(y / S * 4 * 6.2832) * 5 : 0;
    for (let x = 0; x < S; x += 64) {
      if (WEIRD < 5) { g.fillStyle = stripe || 'rgba(162,71,42,.20)'; g.fillRect(x + 6, 0, 20, S); g.fillStyle = 'rgba(29,23,18,.10)'; g.fillRect(x + 4, 0, 1.5, S); g.fillRect(x + 27, 0, 1.5, S); continue; }
      for (let y = 0; y < S; y += 2) { const d = wav(y); g.fillStyle = stripe || 'rgba(162,71,42,.20)'; g.fillRect(x + 6 + d, y, 20, 2); g.fillStyle = 'rgba(29,23,18,.10)'; g.fillRect(x + 4 + d, y, 1.5, 2); g.fillRect(x + 27 + d, y, 1.5, 2); }
    }
    // motif: a small shut eye, stamped in rust
    g.strokeStyle = 'rgba(122,48,26,.55)'; g.lineWidth = 2; g.lineCap = 'round';
    for (let y = 30, row = 0; y < 330; y += 58, row++) for (let x = 48 + (row % 2) * 32; x < S; x += 64) {
      const hsh = (row * 3 + Math.floor(x / 64)) * 7 + (seed || 3) * 5;
      // later in the house the lashes are redrawn as small seated cats, in the manner of a tomb wall
      if (WEIRD >= 3 && hsh % (WEIRD >= 4 ? 3 : 8) === 1) { g.beginPath(); g.moveTo(x - 6, y + 11); g.quadraticCurveTo(x - 9, y + 1, x - 2, y - 2); g.lineTo(x + 1, y - 8); g.lineTo(x + 3, y - 4); g.lineTo(x + 6, y - 8); g.lineTo(x + 7, y - 2); g.quadraticCurveTo(x + 8, y + 2, x + 4, y + 3); g.lineTo(x + 4, y + 11); g.lineTo(x - 6, y + 11); g.stroke(); g.beginPath(); g.moveTo(x - 6, y + 11); g.quadraticCurveTo(x - 13, y + 10, x - 11, y + 3); g.stroke(); g.fillStyle = 'rgba(122,48,26,.75)'; g.beginPath(); g.arc(x + 4, y - 2, 1.2, 0, 7); g.fill(); continue; }
      const wide = EYES && WEIRD >= 2 && hsh % (WEIRD >= 4 ? 4 : WEIRD === 3 ? 6 : 13) === 2;
      if (wide || (OPEN && WEIRD >= 1 && (row * 3 + Math.floor(x / 64)) % 7 === 2)) { // at dawn a few of them have opened; further into the house more do, and they look about
        const look = wide && WEIRD >= 3 ? ((hsh >> 1) % 3 - 1) * 4 : 0;
        g.beginPath(); g.moveTo(x - 11, y + 3); g.quadraticCurveTo(x, y - 7, x + 11, y + 3); g.quadraticCurveTo(x, y + 12, x - 11, y + 3); g.stroke();
        g.fillStyle = 'rgba(122,48,26,.75)'; g.beginPath(); g.arc(x + look, y + 3, 3.2, 0, 7); g.fill();
        if (wide && (WEIRD >= 5 || (WEIRD === 4 && hsh % 3 === 0))) { g.beginPath(); g.moveTo(x + look, y + 9); g.quadraticCurveTo(x + look + 1, y + 16, x + look, y + 22); g.stroke(); g.beginPath(); g.arc(x + look, y + 23, 1.8, 0, 7); g.fill(); } // v9.12: they have started to weep ink
        continue;
      }
      // Thomas (v8.8): some of the shut eyes have four lashes and are, if you look twice, a cat: the lid is its back, the lashes its legs,
      // one end of the lid lifts into a head with two ears and the other curls up into a tail
      if (WEIRD >= 1 && hsh % (WEIRD >= 2 ? 9 : 17) === 5) {   // v9.12: not in the first twelve rooms
        g.beginPath(); g.moveTo(x - 10, y + 1); g.quadraticCurveTo(x, y + 8, x + 9, y + 1); g.stroke();
        g.beginPath(); g.moveTo(x + 9, y + 1); g.lineTo(x + 10, y - 5); g.lineTo(x + 12, y - 2); g.lineTo(x + 14.5, y - 5); g.lineTo(x + 14, y + 1); g.quadraticCurveTo(x + 13, y + 4, x + 9, y + 3); g.stroke();
        g.beginPath(); g.moveTo(x - 10, y + 1); g.quadraticCurveTo(x - 15, y - 1, x - 13, y - 7); g.stroke();
        [-7, -3, 2, 6].forEach(dx => { g.beginPath(); g.moveTo(x + dx, y + 5.5 - Math.abs(dx) * .25); g.lineTo(x + dx * 1.15, y + 11); g.stroke(); });
        continue;
      }
      g.beginPath(); g.moveTo(x - 11, y); g.quadraticCurveTo(x, y + 9, x + 11, y); g.stroke();
      for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(x + k * 6, y + 5 - Math.abs(k)); g.lineTo(x + k * 8, y + 10 - Math.abs(k)); g.stroke(); }
    }
    // stains
    if (SK !== 'calm') for (let i = 0; i < 7; i++) { const x = r() * S, y = r() * 330, rr = 30 + r() * 80, gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, 'rgba(70,45,20,.16)'); gr.addColorStop(.8, 'rgba(70,45,20,.07)'); gr.addColorStop(1, 'rgba(70,45,20,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    // wainscot
    g.fillStyle = '#5a3924'; g.fillRect(0, 340, S, S - 340);
    g.fillStyle = BONE; g.fillRect(0, 334, S, 7); g.fillStyle = 'rgba(29,23,18,.6)'; g.fillRect(0, 341, S, 2);
    g.strokeStyle = 'rgba(29,23,18,.7)'; g.lineWidth = 2.5;
    for (let x = 0; x < S; x += 128) { g.strokeRect(x + 14, 360, 100, 122); g.strokeStyle = 'rgba(230,220,195,.18)'; g.strokeRect(x + 20, 366, 88, 110); g.strokeStyle = 'rgba(29,23,18,.7)'; }
    g.fillStyle = '#3d2718'; g.fillRect(0, S - 18, S, 18);
    // shade gathered under the ceiling, over the rail and along the skirting, so the room reads as a folded box
    const sh = (y0, y1, a) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, 'rgba(70,45,20,' + a + ')'); gr.addColorStop(1, 'rgba(70,45,20,0)'); g.fillStyle = gr; g.fillRect(0, Math.min(y0, y1), S, Math.abs(y1 - y0)); };
    sh(0, 70, SK === 'calm' ? .17 : .3); sh(334, 296, SK === 'calm' ? .1 : .16); sh(343, 362, .22); sh(S - 18, S - 60, SK === 'calm' ? .14 : .2);
    // fold line
    g.fillStyle = 'rgba(255,246,222,.22)'; g.fillRect(0, 0, 2, S); g.fillStyle = 'rgba(29,23,18,.22)'; g.fillRect(2, 0, 2, S);
    // a strip of tape
    g.save(); g.translate(300, 8); g.rotate(-.06); g.fillStyle = 'rgba(222,200,130,.55)'; g.fillRect(0, 0, 54, 20); g.restore();
    grain(g, S, S, r, 1.2);
    const t = tex(c); t.wrapS = T.RepeatWrapping; return t;
  }
  function floor(seed) {
    const S = 512, c = cv(S, S), g = c.getContext('2d'), r = rng(seed || 5);
    for (let x = 0; x < S; x += 64) {
      const v = 96 + Math.floor(r() * 26); g.fillStyle = SK === 'calm' ? 'rgb(' + (v + 124) + ',' + (v + 104) + ',' + (v + 72) + ')' : 'rgb(' + (v + 22) + ',' + (v - 8) + ',' + (v - 42) + ')'; g.fillRect(x, 0, 64, S);
      g.fillStyle = 'rgba(29,23,18,.75)'; g.fillRect(x, 0, 2.5, S);
      const yo = r() * S; g.fillRect(x, yo, 64, 2.5); g.fillRect(x, (yo + 256) % S, 64, 2);
      g.fillStyle = 'rgba(29,23,18,.6)'; g.beginPath(); g.arc(x + 10, yo + 9, 2, 0, 7); g.arc(x + 54, yo + 9, 2, 0, 7); g.fill();
      g.strokeStyle = 'rgba(29,23,18,.13)'; g.lineWidth = 1;
      for (let k = 0; k < 9; k++) { const gx = x + 6 + r() * 52, gy = r() * S; g.beginPath(); g.moveTo(gx, gy); g.bezierCurveTo(gx + 4, gy + 30, gx - 4, gy + 60, gx + 2, gy + 90); g.stroke(); }
    }
    for (let x = 0; x < S; x += 64) { const gr = g.createLinearGradient(x, 0, x + 64, 0); gr.addColorStop(0, 'rgba(40,26,12,.14)'); gr.addColorStop(.25, 'rgba(255,246,222,.07)'); gr.addColorStop(.8, 'rgba(255,246,222,0)'); gr.addColorStop(1, 'rgba(40,26,12,.1)'); g.fillStyle = gr; g.fillRect(x, 0, 64, S); }
    grain(g, S, S, r, 1.2);
    const t = tex(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  // the ceiling: one big sheet, creased where it was folded to fit the box (one tile is two metres)
  function ceiling() {
    const S = 256, c = cv(S, S), g = c.getContext('2d'), r = rng(2);
    g.fillStyle = SK === 'calm' ? '#eee3cb' : '#2a2019'; g.fillRect(0, 0, S, S);
    const gr = g.createLinearGradient(0, 0, S, S); gr.addColorStop(0, 'rgba(255,246,222,.1)'); gr.addColorStop(1, 'rgba(40,26,12,.1)'); g.fillStyle = gr; g.fillRect(0, 0, S, S);
    [[0, 0, 2, S], [0, 0, S, 2]].forEach(q => { g.fillStyle = 'rgba(255,246,222,.3)'; g.fillRect(q[0], q[1], q[2], q[3]); });
    [[2, 0, 2, S], [0, 2, S, 2]].forEach(q => { g.fillStyle = 'rgba(40,26,12,.16)'; g.fillRect(q[0], q[1], q[2], q[3]); });
    grain(g, S, S, r, 1.3);
    const t = tex(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  // drawn straight, never recoloured: a soft shadow for under things, a dust mote, and a slip of shadow for behind things on a wall
  function blob() {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(24,14,6,.85)'); gr.addColorStop(.45, 'rgba(24,14,6,.5)'); gr.addColorStop(1, 'rgba(24,14,6,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return tex(c);
  }
  function mote() {
    const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return tex(c);
  }
  function card(col, seed) {
    const S = 128, c = cv(S, S), g = c.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, S, S); grain(g, S, S, rng(seed || 9), 1.3);
    const t = tex(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }
  function panel() {
    const S = 256, c = cv(S, S), g = c.getContext('2d'), r = rng(21);
    g.fillStyle = '#6a4329'; g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(29,23,18,.75)'; g.lineWidth = 3; g.strokeRect(18, 22, S - 36, S - 44);
    g.strokeStyle = 'rgba(230,220,195,.2)'; g.strokeRect(26, 30, S - 52, S - 60);
    g.fillStyle = BONE; g.fillRect(0, 0, S, 5); g.fillStyle = '#3d2718'; g.fillRect(0, S - 14, S, 14);
    grain(g, S, S, r, 1.3);
    const t = tex(c); t.wrapS = T.RepeatWrapping; return t;
  }
  // torn edge strip: bone paper with a ragged far side
  function tornEdge() {
    const c = cv(512, 64), g = c.getContext('2d'), r = rng(31);
    g.beginPath(); g.moveTo(0, 64);
    for (let x = 0; x <= 512; x += 6) g.lineTo(x, 8 + r() * 30);
    g.lineTo(512, 64); g.closePath(); g.fillStyle = BONE; g.fill();
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(122,90,60,.85)'; g.fillRect(0, 44, 512, 20); grain(g, 512, 64, r, 1.5);
    return tex(c);
  }
  // crease trail left on the floor when something has moved
  function crease() {
    const c = cv(64, 256), g = c.getContext('2d');
    g.setLineDash([18, 9]); g.lineWidth = 3; g.strokeStyle = 'rgba(255,246,222,.5)'; g.beginPath(); g.moveTo(30, 0); g.lineTo(30, 256); g.stroke();
    g.strokeStyle = 'rgba(15,10,6,.6)'; g.beginPath(); g.moveTo(34, 0); g.lineTo(34, 256); g.stroke();
    return tex(c);
  }

  // ---- props
  // a paper pig, inflated: seams, a patch and a tether ring (Blink Floyd)
  const pig = () => cut(1.5, .95, (g, h) => {
    const pk = '#e8a7a0', dk = '#c97f7c', ln = '#7a4a48';
    g.fillStyle = dk; [[30, h * .78], [42, h * .82], [62, h * .82], [74, h * .78]].forEach(p => { g.beginPath(); g.moveTo(p[0] - 4, h * .6); g.lineTo(p[0] + 4, h * .6); g.lineTo(p[0] + 3, p[1] + 8); g.lineTo(p[0] - 3, p[1] + 8); g.closePath(); g.fill(); });
    g.fillStyle = pk; g.beginPath(); g.ellipse(50, h * .48, 36, h * .33, 0, 0, 6.2832); g.fill();
    g.beginPath(); g.ellipse(84, h * .44, 13, h * .2, 0, 0, 6.2832); g.fill();
    g.fillStyle = dk; g.beginPath(); g.ellipse(96, h * .47, 4.5, h * .09, 0, 0, 6.2832); g.fill();
    g.fillStyle = pk; g.beginPath(); g.moveTo(78, h * .28); g.lineTo(82, h * .08); g.lineTo(88, h * .27); g.closePath(); g.fill(); g.fillStyle = dk; g.beginPath(); g.moveTo(84, h * .28); g.lineTo(90, h * .12); g.lineTo(92, h * .3); g.closePath(); g.fill();
    g.fillStyle = '#2a1d1b'; g.beginPath(); g.arc(87, h * .4, 1.3, 0, 6.2832); g.fill(); g.beginPath(); g.arc(95, h * .45, .7, 0, 6.2832); g.arc(97, h * .49, .7, 0, 6.2832); g.fill();
    g.strokeStyle = ln; g.lineWidth = .7; g.setLineDash([2, 2]); [34, 50, 66].forEach(x => { g.beginPath(); g.ellipse(x, h * .48, 5, h * .32, 0, -1.4, 1.4); g.stroke(); }); g.setLineDash([]);
    g.fillStyle = '#d9c9a4'; g.fillRect(40, h * .3, 9, 8); g.strokeRect(40, h * .3, 9, 8);
    g.lineWidth = 1.3; g.strokeStyle = dk; g.beginPath(); g.moveTo(14, h * .42); g.bezierCurveTo(6, h * .3, 4, h * .5, 9, h * .46); g.bezierCurveTo(12, h * .42, 6, h * .36, 3, h * .44); g.stroke();
    g.strokeStyle = '#3a2c22'; g.lineWidth = 1; g.beginPath(); g.arc(50, h * .84, 2.2, 0, 6.2832); g.stroke();
  }, { seed: 31 });
  // the twelve keepsakes found in drawers and under lids, each a small paper cut-out (order matches KEEPS in game.js)
  const keepsake = (k) => cut(.5, .5, (g, h) => {
    const F = (c) => { g.fillStyle = c; }, S = (c, w) => { g.strokeStyle = c; g.lineWidth = w || 1.5; }, circ = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 6.2832); };
    if (k === 0) { F(BRASS); circ(50, 50, 34); g.fill(); S('#8d6c2a', 3); circ(50, 50, 26); g.stroke(); F(INK); [[41, 41], [59, 41], [41, 59], [59, 59]].forEach(p => { circ(p[0], p[1], 4); g.fill(); }); }
    else if (k === 1) { S('#6f7f3a', 3); g.beginPath(); g.moveTo(50, 92); g.quadraticCurveTo(44, 66, 50, 44); g.stroke(); F('#6f7f3a'); g.beginPath(); g.ellipse(38, 72, 11, 5, .6, 0, 6.2832); g.fill(); F('#c98aa0'); for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(50 + Math.cos(i * 1.047) * 15, 34 + Math.sin(i * 1.047) * 15, 11, 7, i * 1.047, 0, 6.2832); g.fill(); } F('#e9d24a'); circ(50, 34, 7); g.fill(); }
    else if (k === 2) { F('#e9d24a'); g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 17 : 40, a = i * .6283 - 1.5708; g.lineTo(50 + Math.cos(a) * r, 52 + Math.sin(a) * r); } g.closePath(); g.fill(); S('#b89b2c', 1.5); g.beginPath(); g.moveTo(50, 12); g.lineTo(50, 52); g.lineTo(88, 40); g.moveTo(50, 52); g.lineTo(26, 84); g.stroke(); }
    else if (k === 3) { F('#7fb0c9'); circ(50, 50, 34); g.fill(); F('#2f6f8f'); g.beginPath(); g.moveTo(30, 60); g.bezierCurveTo(40, 30, 60, 70, 72, 38); g.bezierCurveTo(66, 62, 44, 50, 30, 60); g.fill(); F('rgba(255,255,255,.75)'); circ(38, 36, 7); g.fill(); }
    else if (k === 4) { g.save(); g.translate(50, 50); g.rotate(-.18); F('#e6c9a0'); g.fillRect(-40, -22, 80, 44); S(RUST, 2); g.strokeRect(-35, -17, 70, 34); g.setLineDash([3, 3]); g.beginPath(); g.moveTo(14, -17); g.lineTo(14, 17); g.stroke(); g.setLineDash([]); F(RUST); g.font = 'bold 13px serif'; g.fillText('TRAM', -30, -1); g.fillRect(-30, 5, 34, 3); g.font = 'bold 15px serif'; g.fillText('7', 20, 6); F(BONE); circ(-40, 0, 5); g.fill(); g.restore(); }
    else if (k === 5) { S(BRASS, 6); circ(32, 34, 14); g.stroke(); g.beginPath(); g.moveTo(42, 44); g.lineTo(80, 82); g.moveTo(68, 70); g.lineTo(78, 60); g.moveTo(76, 78); g.lineTo(86, 68); g.stroke(); }
    else if (k === 6) { F('#f3d9df'); g.beginPath(); g.moveTo(14, 70); g.quadraticCurveTo(20, 30, 58, 34); g.quadraticCurveTo(84, 38, 90, 66); g.quadraticCurveTo(60, 78, 14, 70); g.fill(); circ(66, 34, 9); g.fill(); F(INK); circ(80, 56, 2.5); g.fill(); F('#d98aa0'); circ(91, 65, 3); g.fill(); S('#d98aa0', 2.5); g.beginPath(); g.moveTo(14, 68); g.bezierCurveTo(2, 60, 10, 48, 4, 40); g.stroke(); }
    else if (k === 7) { F('#b9bcc0'); g.beginPath(); g.moveTo(28, 84); g.lineTo(34, 30); g.quadraticCurveTo(50, 12, 66, 30); g.lineTo(72, 84); g.closePath(); g.fill(); F('#8e9297'); g.fillRect(24, 78, 52, 9); for (let y = 34; y < 74; y += 9) for (let x = 38; x < 66; x += 8) { circ(x + (y % 2) * 3, y, 1.8); g.fill(); } }
    else if (k === 8) { S(BRASS, 4); circ(50, 22, 7); g.stroke(); F(BRASS); circ(50, 58, 31); g.fill(); F(BONE); circ(50, 58, 25); g.fill(); S(INK, 2.5); g.beginPath(); g.moveTo(50, 58); g.lineTo(50, 40); g.moveTo(50, 58); g.lineTo(63, 64); g.stroke(); F(INK); for (let i = 0; i < 12; i++) { circ(50 + Math.sin(i * .5236) * 21, 58 - Math.cos(i * .5236) * 21, 1.3); g.fill(); } }
    else if (k === 9) { F(BONE); g.beginPath(); g.moveTo(8, 58); g.lineTo(92, 58); g.lineTo(74, 84); g.lineTo(26, 84); g.closePath(); g.fill(); F('#d3c6a6'); g.beginPath(); g.moveTo(50, 12); g.lineTo(74, 58); g.lineTo(26, 58); g.closePath(); g.fill(); S('#a2967a', 1.5); g.beginPath(); g.moveTo(50, 12); g.lineTo(50, 84); g.stroke(); }
    else if (k === 10) { F(INK); circ(50, 24, 13); g.fill(); g.beginPath(); g.moveTo(40, 36); g.lineTo(60, 36); g.lineTo(66, 72); g.lineTo(34, 72); g.closePath(); g.fill(); g.fillRect(26, 72, 48, 14); g.fillRect(36, 34, 28, 5); }
    else { S('#e9e1cf', 7); g.beginPath(); g.moveTo(50, 18); g.lineTo(50, 40); g.moveTo(50, 40); g.quadraticCurveTo(30, 52, 22, 86); g.moveTo(50, 40); g.quadraticCurveTo(70, 52, 78, 86); g.stroke(); F('#e9e1cf'); circ(50, 16, 6); g.fill(); }
  }, { seed: 40 + k, den: 420 });
  const key = () => cut(.26, .54, (g) => {
    circ(g, 50, 40, 32, BRASS, 2.4);
    hole(g, () => circ(g, 50, 40, 15, '#000', 0)); circ(g, 50, 40, 15, null, 2);
    rect(g, 43, 70, 14, 124, BRASS, 2.4);
    poly(g, [[57, 150], [84, 150], [84, 164], [72, 164], [72, 172], [84, 172], [84, 190], [57, 190]], BRASS, 2.4);
    line(g, 47, 80, 47, 186, 1, 'rgba(255,246,222,.5)');
  }, { seed: 11, den: 520, bw: 3.5 });

  const chair = () => cut(.62, 1.15, (g, H, r) => {
    rect(g, 14, 2, 8, H - 4, WOOD2); rect(g, 78, 2, 8, H - 4, WOOD2);
    rect(g, 12, 6, 76, 16, WOOD); [32, 46, 60].forEach(x => rect(g, x, 22, 7, 72, WOOD));
    rect(g, 14, 150, 72, 6, WOOD2);
    poly(g, [[8, 95], [92, 95], [98, 113], [2, 113]], '#9a6c44');
    rect(g, 5, 113, 9, H - 115, WOOD); rect(g, 86, 113, 9, H - 115, WOOD);
    hatch(g, 10, 97, 80, 12, 16, r);
  }, { seed: 12 });

  const coatStand = () => cut(.8, 1.95, (g, H, r) => {
    rect(g, 47, 14, 6, H - 26, WOOD2);
    poly(g, [[20, H - 2], [50, H - 16], [80, H - 2], [70, H - 2], [50, H - 9], [30, H - 2]], WOOD2);
    line(g, 50, 34, 28, 26, 3, WOOD2); line(g, 50, 34, 74, 24, 3, WOOD2); line(g, 28, 26, 26, 20, 3, WOOD2); line(g, 74, 24, 77, 18, 3, WOOD2);
    // hat
    circ(g, 50, 13, 22, '#2b221b', 1.3, INK, 5); poly(g, [[36, 12], [38, -1], [62, -1], [64, 12]], '#2b221b'); rect(g, 37, 7, 26, 4, RUST, .8);
    // the coat, which stands a little too much like a person
    poly(g, [[30, 30], [42, 26], [48, 34], [56, 27], [66, 31], [76, 60], [80, 128], [72, 130], [70, 190], [28, 190], [26, 130], [18, 128], [20, 62]], '#7d3520');
    line(g, 48, 34, 47, 190, 1.2); [70, 100, 130].forEach(y => circ(g, 52, y, 1.8, BRASS, .7));
    line(g, 28, 70, 27, 128, 1); line(g, 71, 70, 72, 128, 1);
    hatch(g, 24, 60, 50, 125, 60, r, .25);
  }, { seed: 13 });

  const door = (num) => cut(1.12, 2.22, (g, H, r) => {
    rect(g, 0, 0, 100, H, '#3b2a1d', 1.6);
    rect(g, 8, 8, 84, H - 8, '#8f3f26', 1.6);
    [[16, 18, 30, 62], [54, 18, 30, 62], [16, 92, 30, 86], [54, 92, 30, 86]].forEach(p => { rect(g, p[0], p[1], p[2], p[3], '#7c341e', 1.2); line(g, p[0] + 2, p[1] + 2, p[0] + p[2] - 2, p[1] + 2, .8, 'rgba(255,246,222,.25)'); });
    circ(g, 81, 106, 3.6, BRASS, 1); circ(g, 81, 116, 1.2, INK, 0);
    circ(g, 50, 13, 6, BONE, 1, INK, 4.4);
    g.fillStyle = INK; g.font = '6px Georgia,serif'; g.textAlign = 'center'; g.fillText(String(num == null ? 1 : num), 50, 15.2);
    hatch(g, 10, 10, 80, H - 12, 90, r, .2);
  }, { seed: 14 + (num || 0), pad: 3, bw: 1.6 });

  // an open doorway: the same frame as a door, with the next room seen through it in the colours of its time of day (v6.4)
  const portal = (mode) => cut(1.12, 2.22, (g, H, r) => {
    const P = mode === 'night' ? { wall: '#5b5540', stripe: 'rgba(20,16,10,.35)', dado: '#3a2a1c', floor: '#4a3523', lamp: '#f1b765', glow: 'rgba(241,183,101,.55)' }
      : mode === 'dawn' ? { wall: '#e3c3b4', stripe: 'rgba(162,71,42,.22)', dado: '#b7c0a0', floor: '#d9c39c', lamp: '#fff0cf', glow: 'rgba(255,214,190,.6)' }
        : { wall: '#e9dfbf', stripe: 'rgba(111,127,58,.25)', dado: '#b9c4a2', floor: '#e2cf9f', lamp: '#fff3c9', glow: 'rgba(255,240,190,.65)' };
    rect(g, 0, 0, 100, H, '#3b2a1d', 1.6);
    g.save(); g.beginPath(); g.rect(8, 8, 84, H - 8); g.clip();
    g.fillStyle = P.wall; g.fillRect(8, 8, 84, H); for (let x = 12; x < 92; x += 12) { g.fillStyle = P.stripe; g.fillRect(x, 8, 4, 118); }
    g.strokeStyle = 'rgba(122,48,26,.5)'; g.lineWidth = .8; for (let y = 30; y < 110; y += 22) for (let x = 20 + (y % 44 ? 6 : 0); x < 90; x += 12) { g.beginPath(); g.moveTo(x - 3, y); g.quadraticCurveTo(x, y + 2.5, x + 3, y); g.stroke(); }
    g.fillStyle = P.dado; g.fillRect(8, 112, 84, 30); g.fillStyle = BONE; g.fillRect(8, 110, 84, 2.5);
    g.fillStyle = P.floor; g.beginPath(); g.moveTo(8, H); g.lineTo(24, 142); g.lineTo(76, 142); g.lineTo(92, H); g.closePath(); g.fill(); g.fillStyle = P.dado; g.beginPath(); g.moveTo(8, 112); g.lineTo(24, 142); g.lineTo(8, H); g.closePath(); g.fill(); g.beginPath(); g.moveTo(92, 112); g.lineTo(76, 142); g.lineTo(92, H); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(29,23,18,.28)'; g.lineWidth = .7; for (let k = 0; k < 7; k++) { g.beginPath(); g.moveTo(24 + k * 8.7, 142); g.lineTo(8 + k * 14, H); g.stroke(); }
    rect(g, 43, 86, 14, 38, '#3b2a1d', .8); rect(g, 45, 88, 10, 36, mode === 'night' ? '#7c341e' : '#6f93a8', .6);   // the next door, a long way in
    g.strokeStyle = INK; g.lineWidth = .8; g.beginPath(); g.moveTo(50, 8); g.lineTo(50, 34); g.stroke(); g.fillStyle = P.lamp; g.beginPath(); g.moveTo(44, 34); g.lineTo(56, 34); g.lineTo(60, 44); g.lineTo(40, 44); g.closePath(); g.fill(); g.stroke();
    const gr = g.createRadialGradient(50, 46, 2, 50, 70, 70); gr.addColorStop(0, P.glow); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(8, 8, 84, H);
    g.restore();
    g.fillStyle = '#8f3f26'; g.beginPath(); g.moveTo(8, 8); g.lineTo(17, 14); g.lineTo(17, H - 4); g.lineTo(8, H); g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke();   // the door itself, swung back against the frame
    circ(g, 14.5, 108, 1.6, BRASS, .6);
  }, { seed: 77, pad: 3, bw: 1.6 });

  const portrait = (wrong, seed) => cut(.7, .9, (g, H) => {
    rect(g, 0, 0, 100, H, '#4a3320', 1.6); rect(g, 6, 6, 88, H - 12, BRASS, 1); rect(g, 12, 12, 76, H - 24, '#3a4032', 1.2);
    poly(g, [[18, H - 12], [26, 86], [42, 78], [58, 78], [74, 86], [82, H - 12]], '#231b16', 1.2);
    poly(g, [[44, 78], [50, 90], [56, 78]], BONE, 1);
    circ(g, 50, 56, 17, '#cdb892', 1.3, INK, 22);
    poly(g, [[32, 52], [35, 34], [50, 28], [65, 34], [68, 52], [62, 42], [50, 38], [38, 42]], '#231b16', 1);
    if (SK === 'calm') { g.beginPath(); g.moveTo(45, 69); g.quadraticCurveTo(50, 73, 55, 69); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(); } else line(g, 46, 70, 54, 70, 1.2);
    if (wrong && WR === 'asleep') { [43, 57].forEach(x => { g.beginPath(); g.moveTo(x - 4, 55); g.quadraticCurveTo(x, 59, x + 4, 55); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(); }); } // dozed off
    else if (wrong) hole(g, () => { circ(g, 43, 56, 4.6, '#000', 0); circ(g, 57, 56, 4.6, '#000', 0); });
    else { circ(g, 43, 56, 1.5, INK, 0); circ(g, 57, 56, 1.5, INK, 0); if (SK === 'calm') { line(g, 39, 50.5, 47, 50, 1); line(g, 53, 50, 61, 50.5, 1); } else { line(g, 39, 51, 47, 52, 1); line(g, 53, 52, 61, 51, 1); } }
  }, { seed: seed || 15, pad: 3, bw: 1.4 });

  // v5.2: the same sitter, caught doing something else. 0-4 are mild (any room, any setting); 5-11 are for the night and for those who did not ask for Gentle.
  const sitter = (k) => cut(.7, .9, (g, H) => {
    rect(g, 0, 0, 100, H, '#4a3320', 1.6); rect(g, 6, 6, 88, H - 12, BRASS, 1); rect(g, 12, 12, 76, H - 24, '#3a4032', 1.2);
    if (k === 9) { line(g, 30, H - 14, 70, H - 14, 1.2); line(g, 36, H - 14, 36, 84, 1.2); line(g, 64, H - 14, 64, 84, 1.2); line(g, 32, 84, 68, 84, 1.6); return; }   // nobody: only the chair
    const coat = () => { poly(g, [[18, H - 12], [26, 86], [42, 78], [58, 78], [74, 86], [82, H - 12]], '#231b16', 1.2); if (k !== 3) poly(g, [[44, 78], [50, 90], [56, 78]], BONE, 1); };
    const hair = () => poly(g, [[32, 52], [35, 34], [50, 28], [65, 34], [68, 52], [62, 42], [50, 38], [38, 42]], '#231b16', 1);
    const head = () => circ(g, 50, 56, 17, '#cdb892', 1.3, INK, 22);
    const mouth = () => line(g, 46, 70, 54, 70, 1.2);
    const eyes = (dx, dy) => { circ(g, 43 + (dx || 0), 56 + (dy || 0), 1.5, INK, 0); circ(g, 57 + (dx || 0), 56 + (dy || 0), 1.5, INK, 0); };
    if (k === 11) {   // far too close to the glass
      circ(g, 50, 60, 36, '#cdb892', 1.3, INK, 26); poly(g, [[14, 46], [22, 18], [50, 12], [78, 18], [86, 46], [70, 30], [50, 24], [30, 30]], '#231b16', 1);
      circ(g, 36, 58, 8, BONE, 1.2); circ(g, 64, 58, 8, BONE, 1.2); circ(g, 37, 59, 2, INK, 0); circ(g, 63, 59, 2, INK, 0); line(g, 40, 86, 60, 86, 1.4); return;
    }
    coat();
    if (k === 10) { g.save(); g.translate(50, 72); g.rotate(1.25); g.translate(-50, -72); head(); hair(); eyes(); mouth(); g.restore(); return; }   // the head lies on the shoulder
    head();
    if (k === 3) { circ(g, 50, 54, 16, '#231b16', 1); return; }                                   // turned its back
    hair();
    if (k === 0) { eyes(-2.4); mouth(); }                                                         // looking to one side
    else if (k === 1) { eyes(2.4); mouth(); }                                                     // and to the other
    else if (k === 2) { [43, 57].forEach(x => { g.beginPath(); g.moveTo(x - 4, 55); g.quadraticCurveTo(x, 59, x + 4, 55); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(); }); mouth(); }   // dozing
    else if (k === 4) { eyes(0, 2); line(g, 39, 49, 47, 47.5, 1); line(g, 53, 47.5, 61, 49, 1); g.beginPath(); g.moveTo(44, 68); g.quadraticCurveTo(50, 74, 56, 68); g.strokeStyle = INK; g.lineWidth = 1.2; g.stroke(); }   // amused
    else if (k === 5) { circ(g, 43, 56, 5, BONE, 1); circ(g, 57, 56, 5, BONE, 1); circ(g, 43, 56, 1.1, INK, 0); circ(g, 57, 56, 1.1, INK, 0); mouth(); }   // staring
    else if (k === 6) { eyes(); g.beginPath(); g.moveTo(36, 64); g.quadraticCurveTo(50, 80, 64, 64); g.quadraticCurveTo(50, 70, 36, 64); g.closePath(); g.fillStyle = BONE; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.1; g.stroke(); for (let x = 40; x <= 60; x += 4) line(g, x, 66, x, 72, .7); }   // a smile with too much in it
    else if (k === 8) hole(g, () => { circ(g, 43, 56, 4.6, '#000', 0); circ(g, 57, 56, 4.6, '#000', 0); circ(g, 50, 69, 3.4, '#000', 0); });   // cut out
    // k === 7: no face at all
  }, { seed: 15, pad: 3, bw: 1.4 });

  // a card stood on the mantel: it looks blank from the front
  const noteCard = () => cut(.3, .2, (g, H) => {
    poly(g, [[4, H - 2], [10, 6], [96, 2], [92, H - 4]], BONE, 1.4);
    for (let y = 16; y < H - 12; y += 9) line(g, 16, y, 86, y - 2, .5, 'rgba(29,23,18,.12)');
    poly(g, [[80, 3], [96, 2], [93, 16]], '#d6caa9', .9);
  }, { seed: 41, den: 520, bw: 2.6 });

  const clock = (h) => cut(.5, .5, (g) => {
    if (h != null) { // a clock whose hour hand can be set
      circ(g, 50, 50, 48, '#4a3320', 1.6); circ(g, 50, 50, 40, BONE, 1.2);
      for (let k = 0; k < 12; k++) { const a = k / 12 * 6.2832; line(g, 50 + Math.cos(a) * 33, 50 + Math.sin(a) * 33, 50 + Math.cos(a) * 38, 50 + Math.sin(a) * 38, k % 3 ? 1 : 2.2); }
      const a = (h % 12) / 12 * 6.2832 - 1.5708; line(g, 50, 50, 50, 20, 1.8); line(g, 50, 50, 50 + Math.cos(a) * 21, 50 + Math.sin(a) * 21, 3); circ(g, 50, 50, 2.6, RUST, .8); return;
    }
    circ(g, 50, 50, 48, '#4a3320', 1.6); circ(g, 50, 50, 40, BONE, 1.2);
    for (let k = 0; k < 12; k++) { const a = k / 12 * 6.2832; line(g, 50 + Math.cos(a) * 33, 50 + Math.sin(a) * 33, 50 + Math.cos(a) * 38, 50 + Math.sin(a) * 38, k % 3 ? 1 : 2.2); }
    line(g, 50, 50, 44, 26, 2.6); line(g, 50, 50, 22, 44, 1.8); circ(g, 50, 50, 2.6, RUST, .8);
  }, { seed: 16, pad: 3 });

  const keyBoard = () => cut(1.05, .72, (g, H, r) => {
    rect(g, 0, 0, 100, H, '#5a3924', 1.4); rect(g, 4, 4, 92, H - 8, '#6f4a2e', .9);
    g.fillStyle = BONE; g.font = '5.5px Georgia,serif'; g.textAlign = 'center'; g.fillText('K E Y S', 50, 11);
    let n = 0;
    for (let row = 0; row < 2; row++) for (let i = 0; i < 6; i++, n++) {
      const x = 12 + i * 15.2, y = 20 + row * 24;
      circ(g, x, y, 1.6, BRASS, .7);
      if (n === 2) continue; // the empty hook: its key hangs in front, on a thread
      if (r() < .78) { circ(g, x, y + 5, 2.8, null, 1, BRASS); line(g, x, y + 8, x, y + 17, 1.6, BRASS); line(g, x, y + 15, x + 3, y + 15, 1.4, BRASS); }
    }
  }, { seed: 17, pad: 3, bw: 1.2 });

  const deskLamp = () => cut(.46, .56, (g, H) => {
    rect(g, 30, H - 8, 40, 8, BRASS); rect(g, 47, 38, 6, H - 46, BRASS);
    poly(g, [[10, 40], [18, 12], [82, 12], [90, 40]], '#7f9440', 1.5);
    line(g, 20, 18, 80, 18, 1, 'rgba(255,246,222,.5)');
    poly(g, [[14, 40], [86, 40], [82, 45], [18, 45]], '#f6d79a', 1);
  }, { seed: 18, den: 380 });

  const bell = () => cut(.2, .15, (g, H) => { rect(g, 6, H - 12, 88, 12, '#2b221b'); poly(g, [[14, H - 12], [22, 26], [50, 10], [78, 26], [86, H - 12]], BRASS, 2.5); circ(g, 50, 7, 6, BRASS, 2); }, { seed: 19, den: 520, bw: 4 });

  const bills = () => cut(.38, .3, (g, H) => {
    [[8, 16, -.08], [12, 10, .06], [6, 4, -.02]].forEach((p, i) => {
      g.save(); g.translate(p[0], p[1]); g.rotate(p[2]); rect(g, 0, 0, 80, H - 22, i === 2 ? BONE : '#d6caa9', 1);
      if (i === 2) { g.fillStyle = RUST; g.font = 'bold 9px Georgia,serif'; g.fillText(SK === 'calm' ? 'WITH THANKS' : 'PAST DUE', 8, 14); for (let y = 22; y < H - 30; y += 6) line(g, 8, y, 60 + (y % 12), y, .7, 'rgba(29,23,18,.5)'); }
      g.restore();
    });
  }, { seed: 20, den: 420, bw: 1.6 });

  const armchair = () => cut(1.05, 1.2, (g, H, r) => {
    poly(g, [[16, 78], [14, 20], [24, 4], [76, 4], [86, 20], [84, 78]], '#6f7f3a', 1.5);
    for (let x = 24; x < 80; x += 8) line(g, x, 8, x, 74, .8, 'rgba(29,23,18,.28)');
    poly(g, [[2, 46], [18, 44], [20, 96], [2, 96]], '#7d8f42', 1.5); poly(g, [[98, 46], [82, 44], [80, 96], [98, 96]], '#7d8f42', 1.5);
    poly(g, [[18, 70], [82, 70], [84, 88], [16, 88]], '#8a9c4a', 1.4);
    rect(g, 4, 88, 92, 16, '#5d6a30', 1.5);
    rect(g, 8, 104, 8, H - 105, WOOD2); rect(g, 84, 104, 8, H - 105, WOOD2);
    circ(g, 50, 30, 3, RUST, .8); hatch(g, 6, 48, 88, 52, 50, r, .25);
  }, { seed: 22 });

  const floorLamp = () => cut(.56, 1.8, (g, H) => {
    rect(g, 47, 70, 6, H - 80, '#2b221b'); poly(g, [[24, H - 1], [34, H - 11], [66, H - 11], [76, H - 1]], '#2b221b');
    poly(g, [[8, 74], [26, 6], [74, 6], [92, 74]], '#e9bf78', 1.6);
    for (let x = 10; x < 92; x += 6) line(g, x, 74, x, 84, 1.4, RUST);
    line(g, 30, 12, 16, 70, .8, 'rgba(29,23,18,.3)'); line(g, 70, 12, 84, 70, .8, 'rgba(29,23,18,.3)');
  }, { seed: 23 });

  const fireplace = () => cut(1.7, 1.45, (g, H, r) => {
    rect(g, 0, 0, 100, 9, '#3b2a1d', 1.2); rect(g, 4, 9, 92, H - 9, '#b9aa88', 1.2);
    for (let y = 9; y < H; y += 9) { line(g, 4, y, 96, y, .7, 'rgba(29,23,18,.45)'); for (let x = 4 + ((y / 9) % 2) * 8; x < 96; x += 16) line(g, x, y, x, y + 9, .7, 'rgba(29,23,18,.45)'); }
    poly(g, [[24, H], [24, 40], [34, 28], [66, 28], [76, 40], [76, H]], '#120e0b', 1.4);
    poly(g, [[32, H], [38, H - 6], [50, H - 9], [63, H - 5], [68, H]], '#4a433c', .8);
    if (SK === 'calm') { poly(g, [[38, H - 6], [41, H - 20], [45, H - 13], [50, H - 30], [55, H - 14], [59, H - 22], [62, H - 6]], '#f2a25c', .8); poly(g, [[44, H - 7], [47, H - 15], [50, H - 21], [54, H - 13], [56, H - 7]], '#ffe08a', 0); }
    hatch(g, 6, 12, 88, H - 14, 60, r, .2);
  }, { seed: 24, pad: 2, bw: 1 });

  const windowMoon = () => cut(1.15, 1.6, (g, H) => {
    rect(g, 0, 0, 100, H, '#3b2a1d', 1.4); rect(g, 7, 7, 86, H - 14, '#141a24', 1);
    if (SK === 'calm') { circ(g, 64, 36, 13, '#fff0b0', 0); [[30, 60, 9], [39, 57, 11], [49, 61, 8], [66, 96, 8], [75, 93, 10], [84, 97, 7]].forEach(c => circ(g, c[0], c[1], c[2], '#ffffff', 0)); poly(g, [[7, H - 7], [7, 118], [30, 104], [52, 116], [74, 102], [93, 114], [93, H - 7]], '#b9d6b4', .8); }
    else { circ(g, 62, 42, 15, '#e9e2c4', 1); circ(g, 57, 38, 3, 'rgba(29,23,18,.15)', 0); circ(g, 66, 47, 2, 'rgba(29,23,18,.15)', 0); }
    line(g, 50, 7, 50, H - 7, 3, '#3b2a1d'); line(g, 7, H / 2, 93, H / 2, 3, '#3b2a1d');
    poly(g, [[7, 7], [30, 7], [22, 60], [16, H - 7], [7, H - 7]], '#7d3520', 1.2); poly(g, [[93, 7], [70, 7], [78, 60], [84, H - 7], [93, H - 7]], '#7d3520', 1.2);
  }, { seed: 25, pad: 2, bw: 1 });

  const musicTable = () => cut(.62, .98, (g, H) => {
    rect(g, 46, 62, 8, H - 70, WOOD2); poly(g, [[24, H - 1], [50, H - 12], [76, H - 1], [66, H - 1], [50, H - 6], [34, H - 1]], WOOD2);
    circ(g, 50, 60, 46, WOOD, 1.4, INK, 5);
    rect(g, 28, 30, 44, 26, RUST, 1.5); rect(g, 26, 24, 48, 7, '#7d3520', 1.3);
    circ(g, 50, 43, 6, BRASS, 1); line(g, 72, 42, 82, 42, 2, BRASS); line(g, 82, 42, 82, 34, 2, BRASS); circ(g, 82, 32, 2.4, BONE, .8);
  }, { seed: 26 });

  const sconce = () => cut(.3, .46, (g, H) => {
    poly(g, [[36, H - 2], [42, 70], [58, 70], [64, H - 2]], BRASS, 1.6); poly(g, [[14, 70], [28, 10], [72, 10], [86, 70]], '#e9bf78', 1.8);
  }, { seed: 27, den: 420, bw: 3 });

  const rug = () => cut(2.6, 1.7, (g, H) => {
    circ(g, 50, H / 2, 49, '#7d3520', 1, INK, H / 2 - 1); circ(g, 50, H / 2, 41, '#a2472a', .8, BONE, H / 2 - 8);
    circ(g, 50, H / 2, 30, '#6f7f3a', .8, INK, H / 2 - 16); circ(g, 50, H / 2, 16, '#a2472a', .8, BONE, H / 2 - 24);
  }, { seed: 28, pad: 2, bw: 1, den: 150 });

  // ---- house dressing: furniture, clutter, pictures, lamps. All in the same palette, so the day skin recolours it.
  const bookshelf = (seed) => cut(1.0, 1.9, (g, H, r) => {
    rect(g, 0, 0, 100, H, '#4a3320', 1.6); rect(g, 5, 5, 90, H - 12, '#3b2a1d', 1);
    const cols = [RUST, '#7d3520', '#6f7f3a', BRASS, '#8f3f26', '#2b221b', '#cdb892', '#5d6a30', '#d6caa9'];
    for (let s = 0; s < 5; s++) {
      const y0 = 8 + s * 35, yb = y0 + 30; rect(g, 5, yb, 90, 4, '#6a4329', 1);
      let x = 8; while (x < 86) {
        const w = 3.5 + r() * 4.5, h = 17 + r() * 11;
        if (r() < .1) { x += 5; continue; }
        if (r() < .08 && x < 70) { poly(g, [[x, yb], [x + 5, yb - h], [x + 5 + w, yb - h + 2], [x + w, yb]], cols[r() * cols.length | 0], .8); x += w + 7; continue; }
        if (r() < .06 && x < 74) { circ(g, x + 6, yb - 6, 6, BRASS, .9, INK, 6); x += 14; continue; }
        const c = cols[r() * cols.length | 0]; rect(g, x, yb - h, w, h, c, .8); line(g, x + .8, yb - h + 4, x + w - .8, yb - h + 4, .6, 'rgba(255,246,222,.4)'); x += w + .4;
      }
    }
    hatch(g, 6, 6, 88, H - 14, 70, r, .18);
  }, { seed: 50 + (seed || 0), pad: 3, bw: 1.4 });

  const dresser = () => cut(1.3, 1.95, (g, H, r) => {
    rect(g, 2, 0, 96, 6, '#3b2a1d', 1.2); rect(g, 5, 6, 90, 78, '#6a4329', 1.4); rect(g, 9, 9, 82, 72, '#3b2a1d', 1);
    [32, 57].forEach(y => rect(g, 5, y, 90, 3.5, '#6f4a2e', .9));
    [[20, 22], [40, 22], [60, 22], [80, 22], [24, 47], [50, 47], [76, 47]].forEach(p => { circ(g, p[0], p[1], 8.5, BONE, 1); circ(g, p[0], p[1], 5.2, null, .7, RUST); });
    [16, 30, 44, 60, 74, 86].forEach(x => { rect(g, x - 3, 71, 6, 8, '#d6caa9', .8); line(g, x + 3, 73, x + 5, 76, .9); });
    rect(g, 0, 84, 100, 7, '#6f4a2e', 1.4); rect(g, 3, 91, 94, H - 97, WOOD, 1.4);
    [[8, 96, 26, 16], [37, 96, 26, 16], [66, 96, 26, 16]].forEach(p => { rect(g, p[0], p[1], p[2], p[3], '#9a6c44', 1); circ(g, p[0] + p[2] / 2, p[1] + 8, 1.8, BRASS, .7); });
    [[8, 116, 40, H - 126], [52, 116, 40, H - 126]].forEach(p => { rect(g, p[0], p[1], p[2], p[3], '#9a6c44', 1); rect(g, p[0] + 5, p[1] + 5, p[2] - 10, p[3] - 10, null, .8, 'rgba(29,23,18,.5)'); });
    circ(g, 45, 132, 1.8, BRASS, .7); circ(g, 55, 132, 1.8, BRASS, .7);
    rect(g, 6, H - 6, 8, 6, WOOD2); rect(g, 86, H - 6, 8, 6, WOOD2); hatch(g, 4, 92, 92, H - 98, 50, r, .2);
  }, { seed: 51, pad: 3, bw: 1.4 });

  const sideboard = () => cut(1.5, .9, (g, H, r) => {
    rect(g, 0, 0, 100, 5, '#3b2a1d', 1.2); rect(g, 3, 5, 94, H - 12, WOOD, 1.4);
    [[7, 9, 26, 10], [37, 9, 26, 10], [67, 9, 26, 10]].forEach(p => { rect(g, p[0], p[1], p[2], p[3], '#9a6c44', .9); circ(g, p[0] + 13, p[1] + 5, 1.4, BRASS, .6); });
    [[7, 23, 41, H - 34], [52, 23, 41, H - 34]].forEach(p => { rect(g, p[0], p[1], p[2], p[3], '#9a6c44', .9); rect(g, p[0] + 4, p[1] + 4, p[2] - 8, p[3] - 8, null, .7, 'rgba(29,23,18,.5)'); });
    circ(g, 45, 38, 1.4, BRASS, .6); circ(g, 55, 38, 1.4, BRASS, .6);
    rect(g, 6, H - 7, 6, 7, WOOD2); rect(g, 88, H - 7, 6, 7, WOOD2); hatch(g, 4, 6, 92, H - 14, 40, r, .2);
  }, { seed: 52, pad: 3, bw: 1.2 });

  const sofa = () => cut(1.8, .98, (g, H, r) => {
    poly(g, [[8, 34], [10, 8], [20, 2], [80, 2], [90, 8], [92, 34]], '#7d3520', 1.4);
    [26, 38, 50, 62, 74].forEach(x => circ(g, x, 16, .9, BRASS, .4));
    poly(g, [[0, 22], [10, 20], [12, 46], [0, 46]], RUST, 1.3); poly(g, [[100, 22], [90, 20], [88, 46], [100, 46]], RUST, 1.3);
    rect(g, 10, 30, 39, 10, RUST, 1.1); rect(g, 51, 30, 39, 10, RUST, 1.1); rect(g, 2, 40, 96, 8, '#7d3520', 1.3);
    poly(g, [[60, 30], [64, 16], [78, 18], [76, 31]], '#7f9440', 1);
    rect(g, 5, 48, 5, H - 49, WOOD2); rect(g, 90, 48, 5, H - 49, WOOD2); hatch(g, 4, 22, 92, 24, 50, r, .22);
  }, { seed: 53 });

  const stool = () => cut(.42, .52, (g, H) => {
    line(g, 26, 14, 14, H - 2, 5, WOOD2); line(g, 74, 14, 86, H - 2, 5, WOOD2); line(g, 50, 14, 50, H - 4, 5, WOOD2); line(g, 22, 70, 78, 70, 3, WOOD2);
    circ(g, 50, 10, 44, WOOD, 1.8, INK, 8);
  }, { seed: 54, den: 380, bw: 3 });

  const plant = (k) => cut(.7, 1.15, (g, H, r) => {
    poly(g, [[30, H - 44], [70, H - 44], [64, H - 1], [36, H - 1]], RUST, 1.5); rect(g, 27, H - 50, 46, 8, '#7d3520', 1.4);
    for (let i = 0; i < 9; i++) {
      const a = -1.5708 + (i - 4) * .3 + (r() - .5) * .12, L = 70 + r() * 42, ex = 50 + Math.cos(a) * L * .62, ey = H - 48 + Math.sin(a) * L, w = 9 + r() * 4, nx = -Math.sin(a) * w, ny = Math.cos(a) * w * .5;
      g.beginPath(); g.moveTo(50, H - 48); g.quadraticCurveTo((50 + ex) / 2 + nx, (H - 48 + ey) / 2 + ny, ex, ey); g.quadraticCurveTo((50 + ex) / 2 - nx, (H - 48 + ey) / 2 - ny, 50, H - 48);
      g.fillStyle = k ? (i % 2 ? '#6f7f3a' : '#5d6a30') : (i % 2 ? '#7f9440' : '#6f7f3a'); g.fill(); g.strokeStyle = INK; g.lineWidth = 1; g.stroke(); line(g, 50, H - 48, ex, ey, .5, 'rgba(29,23,18,.4)');
    }
  }, { seed: 55 + (k || 0) });

  const umbrellas = () => cut(.36, .9, (g, H) => {
    line(g, 38, 60, 28, 6, 3, '#2b221b'); line(g, 28, 6, 20, 12, 3, '#2b221b'); poly(g, [[34, 30], [44, 34], [46, 110], [40, 112]], '#2b221b', 1);
    line(g, 62, 60, 70, 2, 3, WOOD2); circ(g, 76, 4, 6, null, 3, WOOD2); poly(g, [[58, 26], [68, 28], [62, 112], [56, 110]], RUST, 1);
    poly(g, [[18, 96], [82, 96], [76, H - 1], [24, H - 1]], BRASS, 1.8); line(g, 18, 104, 82, 104, 1.2); line(g, 22, H - 10, 78, H - 10, 1.2);
  }, { seed: 57, den: 380, bw: 3 });

  const longClock = (h) => cut(.5, 2.02, (g, H, r) => {
    poly(g, [[10, 26], [22, 4], [78, 4], [90, 26]], '#3b2a1d', 1.4); rect(g, 8, 26, 84, 88, '#4a3320', 1.5);
    circ(g, 50, 68, 33, BONE, 1.3); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.2832; line(g, 50 + Math.cos(a) * 26, 68 + Math.sin(a) * 26, 50 + Math.cos(a) * 31, 68 + Math.sin(a) * 31, k % 3 ? 1.2 : 2.6); }
    const a = ((h == null ? 4 : h) % 12) / 12 * 6.2832 - 1.5708; line(g, 50, 68, 50, 44, 2.2); line(g, 50, 68, 50 + Math.cos(a) * 17, 68 + Math.sin(a) * 17, 3.6); circ(g, 50, 68, 3, RUST, .8);
    rect(g, 18, 114, 64, H - 150, '#6a4329', 1.5); rect(g, 30, 126, 40, H - 176, '#141a24', 1.2);
    line(g, 50, 126, 46, H - 86, 1.6, BRASS); circ(g, 45, H - 78, 9, BRASS, 1.2);
    rect(g, 8, H - 36, 84, 36, '#4a3320', 1.5); rect(g, 18, H - 28, 64, 20, null, 1, 'rgba(29,23,18,.6)'); hatch(g, 10, 28, 80, H - 30, 60, r, .2);
  }, { seed: 58, pad: 3, bw: 1.6 });

  const mirror = () => cut(.62, .86, (g, H) => {
    circ(g, 50, H / 2, 49, BRASS, 1.6, INK, H / 2 - 1); circ(g, 50, H / 2, 42, '#4a3320', 1, INK, H / 2 - 8); circ(g, 50, H / 2, 38, '#3a4032', 1.2, INK, H / 2 - 12);
    g.save(); g.beginPath(); g.ellipse(50, H / 2, 37, H / 2 - 13, 0, 0, 7); g.clip();
    line(g, 20, 100, 62, 22, 9, 'rgba(255,246,222,.16)'); line(g, 44, 118, 80, 50, 4, 'rgba(255,246,222,.13)'); g.restore();
    circ(g, 50, 4, 5, BRASS, 1.2);
  }, { seed: 59, pad: 3, bw: 1.4 });

  // small framed pictures: 0 landscape, 1 oval silhouette, 2 pressed fern, 3 the house, 4 a ship, 5 a moth under glass
  const picture = (k) => { k = k || 0; const tall = k === 1 || k === 2 || k === 5; return cut(tall ? .38 : .56, tall ? .5 : .42, (g, H, r) => {
    rect(g, 0, 0, 100, H, k % 2 ? '#3b2a1d' : '#4a3320', 1.8); rect(g, 7, 7, 86, H - 14, BONE, 1.2);
    const x0 = 14, y0 = 14, w = 72, h = H - 28;
    if (k === 0) { rect(g, x0, y0, w, h, '#b9aa88', .8); circ(g, 68, y0 + h * .3, 7, '#e9bf78', .7); poly(g, [[x0, y0 + h], [x0, y0 + h * .62], [36, y0 + h * .42], [56, y0 + h * .66], [74, y0 + h * .5], [x0 + w, y0 + h * .68], [x0 + w, y0 + h]], '#6f7f3a', .9); poly(g, [[x0, y0 + h], [x0, y0 + h * .82], [50, y0 + h * .72], [x0 + w, y0 + h * .86], [x0 + w, y0 + h]], '#5d6a30', .8); }
    else if (k === 1) { circ(g, 50, H / 2, 30, '#d6caa9', 1, INK, h / 2 - 2); poly(g, [[34, H / 2 + h * .42], [38, H / 2 + 12], [44, H / 2 + 6], [40, H / 2 - 8], [44, H / 2 - 22], [56, H / 2 - 26], [64, H / 2 - 16], [63, H / 2 - 4], [68, H / 2 + 2], [62, H / 2 + 5], [60, H / 2 + 12], [68, H / 2 + h * .42]], '#231b16', 0); }
    else if (k === 2) { rect(g, x0, y0, w, h, '#d6caa9', .8); line(g, 50, y0 + h - 6, 50, y0 + 10, 1.4, '#5d6a30'); for (let y = y0 + 14; y < y0 + h - 12; y += 9) { const L = 6 + (y - y0) * .22; line(g, 50, y + 6, 50 - L, y, 2.2, '#6f7f3a'); line(g, 50, y + 6, 50 + L, y, 2.2, '#6f7f3a'); } }
    else if (k === 3) { rect(g, x0, y0, w, h, '#b9aa88', .8); poly(g, [[28, y0 + h], [28, y0 + h * .45], [50, y0 + h * .16], [72, y0 + h * .45], [72, y0 + h]], '#7d3520', 1); rect(g, 45, y0 + h * .68, 10, h * .32, '#231b16', .7); [[34, .5], [58, .5]].forEach(p => rect(g, p[0], y0 + h * p[1], 8, 8, '#e9bf78', .7)); rect(g, 46, y0 + h * .3, 8, 7, '#231b16', .7); }
    else if (k === 4) { rect(g, x0, y0, w, h, '#b9aa88', .8); rect(g, x0, y0 + h * .7, w, h * .3, '#3a4032', .7); poly(g, [[30, y0 + h * .7], [36, y0 + h * .84], [66, y0 + h * .84], [74, y0 + h * .7]], '#4a3320', 1); line(g, 50, y0 + h * .7, 50, y0 + 6, 1.4); poly(g, [[52, y0 + 8], [70, y0 + h * .62], [52, y0 + h * .62]], BONE, .9); poly(g, [[48, y0 + 14], [34, y0 + h * .62], [48, y0 + h * .62]], '#d6caa9', .9); }
    else { rect(g, x0, y0, w, h, '#d6caa9', .8); poly(g, [[50, H / 2 - 4], [26, H / 2 - 20], [22, H / 2 + 4], [40, H / 2 + 8]], '#b9aa88', 1); poly(g, [[50, H / 2 - 4], [74, H / 2 - 20], [78, H / 2 + 4], [60, H / 2 + 8]], '#b9aa88', 1); poly(g, [[44, H / 2 + 8], [34, H / 2 + 22], [48, H / 2 + 14]], '#cdb892', .8); poly(g, [[56, H / 2 + 8], [66, H / 2 + 22], [52, H / 2 + 14]], '#cdb892', .8); circ(g, 50, H / 2 + 2, 3, '#231b16', 0, null, 12); circ(g, 34, H / 2 - 6, 3, '#231b16', 0); circ(g, 66, H / 2 - 6, 3, '#231b16', 0); line(g, 50, H / 2 + 18, 50, H / 2 + 20, 2, BRASS); }
  }, { seed: 60 + k, pad: 3, bw: 1.6, den: 420 }); };

  const stove = () => cut(1.25, 1.75, (g, H, r) => {
    rect(g, 58, 0, 12, 62, '#2b221b', 1.4); rect(g, 55, 20, 18, 4, '#4a433c', 1);
    rect(g, 0, 62, 100, 7, '#4a433c', 1.4); rect(g, 3, 69, 94, H - 75, '#2b221b', 1.5);
    rect(g, 9, 76, 38, 34, '#231b16', 1.2); rect(g, 14, 82, 28, 8, '#120e0b', .9); for (let x = 16; x < 41; x += 4) line(g, x, 83, x, 89, 1, RUST);
    rect(g, 53, 76, 38, 34, '#231b16', 1.2); circ(g, 72, 93, 2.2, BRASS, .8); rect(g, 9, 114, 82, H - 126, '#231b16', 1.2); line(g, 20, 120, 80, 120, 2.4, BRASS);
    rect(g, 6, H - 6, 8, 6, '#120e0b'); rect(g, 86, H - 6, 8, 6, '#120e0b');
    // a kettle, and a pan
    poly(g, [[14, 62], [16, 46], [36, 46], [38, 62]], BRASS, 1.4); line(g, 36, 50, 46, 44, 2.4, BRASS); g.beginPath(); g.arc(26, 46, 9, Math.PI, 0); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke(); circ(g, 26, 45, 2, '#2b221b', .7);
    rect(g, 78, 54, 18, 8, '#4a433c', 1.2); line(g, 78, 56, 66, 52, 2.4, '#4a433c');
    hatch(g, 5, 70, 90, H - 78, 60, r, .2);
  }, { seed: 66, pad: 3, bw: 1.4 });

  const shelfJars = (seed) => cut(1.2, .46, (g, H, r) => {
    rect(g, 0, H - 9, 100, 5, WOOD, 1.2); poly(g, [[10, H - 4], [10, H], [16, H - 4]], WOOD2, .8); poly(g, [[90, H - 4], [90, H], [84, H - 4]], WOOD2, .8);
    let x = 5; const cols = ['#d6caa9', RUST, '#7f9440', BRASS, '#b9aa88', '#7d3520'];
    while (x < 86) { const w = 7 + r() * 5, h = 13 + r() * 12, c = cols[r() * cols.length | 0]; rect(g, x, H - 9 - h, w, h, c, 1); rect(g, x + 1, H - 12 - h, w - 2, 3.4, '#2b221b', .7); if (r() < .6) rect(g, x + 1.5, H - 9 - h * .62, w - 3, h * .3, BONE, .5); x += w + 1.5 + r() * 3; }
  }, { seed: 67 + (seed || 0), den: 300, bw: 1.6 });

  const potRack = () => cut(1.15, .66, (g, H) => {
    line(g, 2, 5, 98, 5, 3, '#2b221b'); [8, 92].forEach(x => line(g, x, 0, x, 5, 2.4, '#2b221b'));
    [[16, 10], [36, 14], [58, 9]].forEach((p, i) => { line(g, p[0], 5, p[0], 12 + i * 3, 1.4); line(g, p[0], 12 + i * 3, p[0], 26 + i * 2, 3.2, '#4a433c'); circ(g, p[0], 26 + i * 2 + p[1], p[1], i === 1 ? BRASS : '#4a433c', 1.4); circ(g, p[0], 26 + i * 2 + p[1], p[1] - 3.5, null, .7, 'rgba(255,246,222,.3)'); });
    line(g, 78, 5, 78, 34, 2, BRASS); circ(g, 78, 39, 5.5, BRASS, 1.2); line(g, 90, 5, 90, 30, 2, WOOD2); poly(g, [[86, 30], [94, 30], [93, 46], [87, 46]], WOOD, 1);
  }, { seed: 69, den: 300, bw: 1.8 });

  const candles = (lit) => cut(.3, .46, (g, H) => {
    rect(g, 30, H - 7, 40, 7, BRASS, 1.5); rect(g, 46, 80, 8, H - 86, BRASS, 1.4);
    g.beginPath(); g.moveTo(14, 70); g.quadraticCurveTo(50, 104, 86, 70); g.strokeStyle = BRASS; g.lineWidth = 5; g.stroke();
    [[14, 34], [50, 22], [86, 34]].forEach(p => { rect(g, p[0] - 6, p[1] + 34, 12, 4, BRASS, 1); rect(g, p[0] - 4, p[1], 8, 34, BONE, 1.2); line(g, p[0], p[1], p[0], p[1] - 4, 1.2);
      if (lit !== 0) { poly(g, [[p[0], p[1] - 20], [p[0] + 5, p[1] - 8], [p[0], p[1] - 3], [p[0] - 5, p[1] - 8]], '#e9bf78', .8); } });
  }, { seed: 70, den: 520, bw: 3 });

  const vase = (k) => cut(.3, .52, (g, H, r) => {
    for (let i = 0; i < 7; i++) { const a = -1.5708 + (i - 3) * .27, L = 52 + r() * 34, ex = 50 + Math.cos(a) * L * .8, ey = H - 62 + Math.sin(a) * L; line(g, 50, H - 60, ex, ey, 1.4, '#5d6a30'); if (k) { poly(g, [[ex, ey - 9], [ex + 3.5, ey + 4], [ex - 3.5, ey + 4]], '#b9aa88', .7); } else circ(g, ex, ey, 7 + r() * 3, i % 2 ? RUST : '#e9bf78', 1); }
    poly(g, [[38, H - 64], [62, H - 64], [58, H - 48], [72, H - 22], [64, H - 1], [36, H - 1], [28, H - 22], [42, H - 48]], k ? '#3a4032' : '#8f3f26', 1.6); line(g, 34, H - 22, 66, H - 22, 1, BONE);
  }, { seed: 71 + (k || 0), den: 520, bw: 3 });

  const teaset = () => cut(.5, .24, (g, H) => {
    rect(g, 0, H - 5, 100, 5, BRASS, 1.2);
    poly(g, [[14, H - 5], [10, H - 26], [18, H - 36], [38, H - 36], [46, H - 26], [42, H - 5]], BONE, 1.5); line(g, 10, H - 24, 2, H - 32, 2.6, BONE); g.beginPath(); g.arc(46, H - 20, 7, -1.2, 1.2); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke(); circ(g, 28, H - 38, 3, RUST, .8); line(g, 14, H - 18, 42, H - 18, 1.2, RUST);
    [[62, 0], [84, 0]].forEach(p => { poly(g, [[p[0] - 7, H - 16], [p[0] + 7, H - 16], [p[0] + 5, H - 6], [p[0] - 5, H - 6]], BONE, 1.2); line(g, p[0] - 9, H - 5.5, p[0] + 9, H - 5.5, 1.6, BONE); line(g, p[0] - 6, H - 12, p[0] + 6, H - 12, .9, RUST); });
  }, { seed: 73, den: 520, bw: 2.4 });

  const books = () => cut(.34, .2, (g, H) => {
    [[4, H - 13, 90, 12, RUST, 0], [8, H - 25, 80, 12, '#6f7f3a', .03], [2, H - 37, 86, 12, '#7d3520', -.02], [14, H - 47, 66, 10, BRASS, .05]].forEach(b => { g.save(); g.translate(b[0], b[1]); g.rotate(b[5]); rect(g, 0, 0, b[2], b[3], b[4], 1.2); rect(g, 3, 2.5, b[2] - 6, b[3] - 5, BONE, 0); rect(g, 0, 0, 12, b[3], b[4], 1); g.restore(); });
  }, { seed: 74, den: 520, bw: 2.4 });

  const pigeonholes = () => cut(1.35, .9, (g, H, r) => {
    rect(g, 0, 0, 100, H, '#5a3924', 1.4);
    for (let row = 0; row < 4; row++) for (let i = 0; i < 6; i++) {
      const x = 3.5 + i * 15.6, y = 4 + row * 15.6; rect(g, x, y, 14, 14, '#3d2718', .8);
      const k = r(); if (k < .45) { poly(g, [[x + 2, y + 13], [x + 3, y + 5 + r() * 3], [x + 11, y + 4 + r() * 3], [x + 12, y + 13]], k < .2 ? '#d6caa9' : BONE, .6); if (k < .12) rect(g, x + 8, y + 6, 2.4, 2.4, RUST, 0); }
      else if (k < .6) { circ(g, x + 7, y + 4, 1.1, BRASS, .5); line(g, x + 7, y + 5, x + 7, y + 11, 1.2, BRASS); }
      rect(g, x + 4, y + 14.2, 6, 1.6, BRASS, 0);
    }
  }, { seed: 75, pad: 3, bw: 1.2 });

  const trunk = () => cut(.92, .82, (g, H, r) => {
    rect(g, 2, H - 44, 96, 44, '#7d3520', 1.5); [22, 78].forEach(x => rect(g, x - 4, H - 44, 8, 44, '#4a3320', 1)); rect(g, 44, H - 28, 12, 9, BRASS, 1); line(g, 2, H - 30, 98, H - 30, 1);
    rect(g, 10, H - 72, 76, 28, '#6f7f3a', 1.5); [26, 70].forEach(x => rect(g, x - 3, H - 72, 6, 28, '#4a3320', 1)); rect(g, 43, H - 62, 10, 7, BRASS, 1); g.beginPath(); g.arc(48, H - 72, 9, Math.PI, 0); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
    rect(g, 22, H - 88, 46, 16, '#cdb892', 1.4); rect(g, 28, H - 83, 12, 7, BONE, .7); rect(g, 52, H - 84, 9, 9, RUST, .7); hatch(g, 4, H - 70, 92, 68, 50, r, .2);
  }, { seed: 76 });

  const boots = () => cut(.36, .32, (g, H) => {
    [[6, 0], [52, 4]].forEach(p => { poly(g, [[p[0] + 4, p[1] + 6], [p[0] + 22, p[1] + 6], [p[0] + 22, H - 26], [p[0] + 40, H - 14], [p[0] + 40, H - 2], [p[0] + 2, H - 2]], '#2b221b', 1.8); line(g, p[0] + 2, H - 7, p[0] + 40, H - 7, 1.4, '#4a3320'); rect(g, p[0] + 3, p[1] + 2, 20, 6, '#4a3320', 1.2); });
  }, { seed: 77, den: 520, bw: 2.6 });

  const pendant = () => cut(.6, .44, (g, H) => {
    rect(g, 46, 0, 8, 14, BRASS, 1.2); poly(g, [[4, H - 12], [26, 12], [74, 12], [96, H - 12]], '#e9bf78', 1.8);
    for (let x = 6; x < 97; x += 7) line(g, x, H - 12, x, H - 3, 1.6, RUST); line(g, 30, 18, 14, H - 16, .8, 'rgba(29,23,18,.3)'); line(g, 70, 18, 86, H - 16, .8, 'rgba(29,23,18,.3)');
  }, { seed: 78, den: 380, bw: 2.4 });

  const chandelier = () => cut(.95, .62, (g, H) => {
    rect(g, 47, 0, 6, 26, BRASS, 1.2); circ(g, 50, 30, 7, BRASS, 1.4);
    [[8, 1], [28, .6], [72, .6], [92, 1]].forEach(p => { g.beginPath(); g.moveTo(50, 32); g.quadraticCurveTo((50 + p[0]) / 2, 62, p[0], 40); g.strokeStyle = BRASS; g.lineWidth = 3.4; g.stroke(); rect(g, p[0] - 4, 36, 8, 4, BRASS, 1); rect(g, p[0] - 2.6, 20, 5.2, 16, BONE, 1); poly(g, [[p[0], 8], [p[0] + 3.4, 15], [p[0], 19], [p[0] - 3.4, 15]], '#e9bf78', .7); });
    [20, 50, 80].forEach(x => { line(g, x, 46, x, 54, .9, BRASS); poly(g, [[x, 54], [x + 2.6, 59], [x, 64], [x - 2.6, 59]], BONE, .7); });
  }, { seed: 79, den: 380, bw: 2 });

  const cobweb = () => cut(.8, .8, (g) => {
    const S = 'rgba(230,220,195,.5)'; for (let k = 0; k <= 5; k++) { const a = k / 5 * 1.5708; line(g, 0, 0, Math.cos(a) * 98, Math.sin(a) * 98, .7, S); }
    for (let d = 16; d < 96; d += 15) { g.beginPath(); for (let k = 0; k <= 5; k++) { const a = k / 5 * 1.5708, rr = d * (k % 2 ? .93 : 1), x = Math.cos(a) * rr, y = Math.sin(a) * rr; k ? g.lineTo(x, y) : g.moveTo(x, y); } g.strokeStyle = S; g.lineWidth = .6; g.stroke(); }
    circ(g, 44, 38, 2.4, INK, 0); for (let k = 0; k < 4; k++) { line(g, 44, 38, 38 - k, 33 + k * 3, .6); line(g, 44, 38, 50 + k, 33 + k * 3, .6); }
  }, { seed: 80, border: false, pad: 1 });

  const sack = () => cut(.56, .74, (g, H, r) => {
    poly(g, [[30, 16], [20, 4], [36, 9], [50, 3], [62, 9], [80, 4], [70, 16], [88, 44], [92, H - 14], [80, H - 1], [20, H - 1], [8, H - 14], [12, 44]], '#cdb892', 1.8);
    line(g, 30, 16, 70, 16, 3.2, WOOD2); g.fillStyle = RUST; g.font = 'bold 15px Georgia,serif'; g.textAlign = 'center'; g.fillText('FLOUR', 50, 68); rect(g, 22, 76, 56, 3, RUST, 0); rect(g, 22, 44, 56, 3, RUST, 0);
    g.fillStyle = INK; g.font = '9px Georgia,serif'; g.fillText('40 lb', 50, 96); hatch(g, 14, 22, 72, H - 28, 50, r, .25);
  }, { seed: 81, den: 320 });

  // v9.5 the skittle alley: a wooden ball with three finger holes, and a painted skittle
  const ball = () => cut(.46, .46, (g, H, r) => {
    circ(g, 50, 50, 46, WOOD, 2); circ(g, 50, 50, 37, null, 1, 'rgba(29,23,18,.3)'); g.save(); g.beginPath(); g.ellipse(50, 50, 46, 46, 0, 0, 6.2832); g.clip();
    for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(18 + i * 3, 70 - i * 5, 60 + i * 9, 30 + i * 6, -.5, 0, 6.2832); g.strokeStyle = 'rgba(60,36,18,.35)'; g.lineWidth = 1.4; g.stroke(); } g.restore();
    [[40, 34], [58, 30], [52, 50]].forEach(v => circ(g, v[0], v[1], 6, INK, 0)); circ(g, 30, 28, 9, 'rgba(255,246,222,.28)', 0); hatch(g, 14, 14, 72, 72, 30, r, .2);
  }, { seed: 91, den: 420, bw: 3 });
  const skittle = () => cut(.2, .52, (g, H) => {
    const m = 50; g.beginPath(); g.moveTo(m - 13, 20); g.bezierCurveTo(m - 30, -8, m + 30, -8, m + 13, 20); g.bezierCurveTo(m + 8, 60, m + 42, 110, m + 38, H - 40); g.bezierCurveTo(m + 36, H - 10, m + 26, H - 2, m, H - 2);
    g.bezierCurveTo(m - 26, H - 2, m - 36, H - 10, m - 38, H - 40); g.bezierCurveTo(m - 42, 110, m - 8, 60, m - 13, 20); g.closePath(); g.fillStyle = '#f1e7cf'; g.fill(); g.strokeStyle = INK; g.lineWidth = 3.4; g.stroke();
    g.save(); g.clip(); rect(g, 0, 44, 100, 9, RUST, 0); rect(g, 0, 60, 100, 9, RUST, 0); g.fillStyle = 'rgba(40,26,12,.14)'; g.fillRect(m + 12, 0, 60, H); g.restore();
  }, { seed: 92, den: 520, bw: 5, pad: 8 });

  const crate = () => cut(.62, .5, (g, H, r) => {
    [[26, 14, 10, '#7f9440'], [44, 10, 12, RUST], [64, 13, 10, '#e9bf78'], [80, 16, 8, '#7f9440'], [34, 20, 9, RUST]].forEach(v => circ(g, v[0], v[1] + 8, v[2], v[3], 1.1));
    rect(g, 2, 24, 96, H - 25, WOOD, 1.5); [40, 56].forEach(y => line(g, 2, y, 98, y, 1)); [14, 86].forEach(x => rect(g, x - 4, 24, 8, H - 25, WOOD2, 1)); hatch(g, 4, 26, 92, H - 28, 30, r, .25);
  }, { seed: 82, den: 320 });

  // the cat: the one thing in the house that moves the way it likes
  const cat = () => cut(.44, .44, (g, H) => {
    const F = '#2b221b';
    g.beginPath(); g.moveTo(70, H - 6); g.quadraticCurveTo(100, H - 6, 92, H - 40); g.strokeStyle = INK; g.lineWidth = 9; g.stroke(); g.strokeStyle = F; g.lineWidth = 6.4; g.stroke();
    poly(g, [[26, H - 1], [22, 56], [34, 36], [58, 36], [72, 56], [76, H - 1]], F, 1.6);
    poly(g, [[24, 40], [22, 8], [38, 20], [56, 20], [70, 6], [70, 40], [60, 50], [34, 50]], F, 1.6);
    circ(g, 37, 33, 4.6, '#9bb34a', .8, INK, 3.4); circ(g, 57, 33, 4.6, '#9bb34a', .8, INK, 3.4); line(g, 37, 30, 37, 36, 1.4); line(g, 57, 30, 57, 36, 1.4);
    poly(g, [[45, 41], [49, 41], [47, 44]], RUST, .5); line(g, 40, H - 1, 40, H - 22, 1, 'rgba(255,246,222,.25)'); line(g, 60, H - 1, 60, H - 22, 1, 'rgba(255,246,222,.25)');
  }, { seed: 83, den: 420, bw: 2.4 });

  const noticeboard = () => cut(.84, .62, (g, H, r) => {
    rect(g, 0, 0, 100, H, '#4a3320', 1.6); rect(g, 5, 5, 90, H - 10, '#9a6c44', 1);
    [[10, 10, 24, 30, -.06, BONE], [38, 8, 26, 20, .05, '#d6caa9'], [68, 12, 22, 32, -.03, BONE], [14, 44, 30, 20, .04, '#d6caa9'], [48, 34, 18, 26, -.08, BONE], [70, 48, 20, 16, .07, '#cdb892']].forEach(p => {
      g.save(); g.translate(p[0], p[1]); g.rotate(p[4]); rect(g, 0, 0, p[2], p[3], p[5], .8); for (let y = 6; y < p[3] - 3; y += 4.5) line(g, 3, y, p[2] - 3 - r() * 6, y, .5, 'rgba(29,23,18,.45)'); circ(g, p[2] / 2, 2.4, 1.5, RUST, .5); g.restore();
    });
  }, { seed: 84, pad: 3, bw: 1.4 });

  const telephone = () => cut(.26, .34, (g, H) => {
    poly(g, [[20, H - 1], [28, H - 16], [72, H - 16], [80, H - 1]], '#2b221b', 1.8); rect(g, 44, 30, 12, H - 46, '#2b221b', 1.6);
    poly(g, [[38, 30], [34, 8], [66, 8], [62, 30]], '#2b221b', 1.8); circ(g, 50, 8, 16, BRASS, 1.6, INK, 5);
    line(g, 56, 60, 86, 52, 2.4, '#2b221b'); poly(g, [[80, 34], [94, 34], [96, 66], [78, 66]], '#2b221b', 1.6); circ(g, 50, H - 9, 5, BONE, .9);
  }, { seed: 85, den: 520, bw: 3 });

  const radio = () => cut(.44, .36, (g, H, r) => {
    poly(g, [[4, H - 1], [4, 30], [22, 4], [78, 4], [96, 30], [96, H - 1]], WOOD, 1.8);
    poly(g, [[16, 48], [16, 34], [30, 14], [70, 14], [84, 34], [84, 48]], '#cdb892', 1.2); for (let x = 22; x < 82; x += 6) line(g, x, 20, x, 47, 1, 'rgba(29,23,18,.45)');
    rect(g, 30, 54, 40, 10, '#e9bf78', 1); line(g, 44, 54, 44, 64, 1.2, RUST); circ(g, 16, 62, 5.5, BRASS, 1); circ(g, 84, 62, 5.5, BRASS, 1); hatch(g, 6, 30, 88, H - 32, 20, r, .2);
  }, { seed: 86, den: 520, bw: 2.4 });

  const coatHooks = () => cut(1.0, 1.05, (g, H, r) => {
    rect(g, 0, 2, 100, 8, WOOD2, 1.4); [12, 37, 63, 88].forEach(x => { circ(g, x, 6, 2.2, BRASS, .8); line(g, x, 8, x, 13, 2, BRASS); });
    poly(g, [[2, 14], [12, 11], [22, 14], [27, 60], [24, 96], [1, 96], [0, 58]], '#3a4032', 1.4); line(g, 12, 16, 12, 96, .9);
    poly(g, [[54, 14], [63, 11], [72, 14], [78, 52], [74, 82], [52, 82], [49, 50]], '#7d3520', 1.4); line(g, 63, 16, 63, 82, .9); [34, 52, 68].forEach(y => circ(g, 66, y, 1.2, BRASS, .5));
    poly(g, [[30, 13], [44, 13], [42, 20], [40, 62], [34, 62], [32, 20]], '#e9bf78', 1.1); for (let y = 22; y < 60; y += 7) line(g, 33, y, 41, y, 1.6, RUST);
    circ(g, 88, 18, 11, '#2b221b', 1.2, INK, 3.4); poly(g, [[81, 17], [82, 9], [94, 9], [95, 17]], '#2b221b', 1.2); hatch(g, 2, 16, 76, 78, 50, r, .22);
  }, { seed: 87 });

  const letters = () => cut(.5, .4, (g, H, r) => {
    [[10, 12, -.3, BONE], [38, 6, .2, '#d6caa9'], [30, 40, .5, BONE], [56, 36, -.15, '#cdb892'], [8, 48, .1, '#d6caa9']].forEach(p => { g.save(); g.translate(p[0], p[1]); g.rotate(p[2]); rect(g, 0, 0, 34, 21, p[3], 1); line(g, 0, 0, 17, 11, .7); line(g, 34, 0, 17, 11, .7); rect(g, 26, 2.5, 5, 6, RUST, 0); g.restore(); });
  }, { seed: 88, den: 380, bw: 1.6 });

  const bowl = () => cut(.34, .22, (g, H) => {
    [[30, 18, RUST], [48, 12, '#7f9440'], [66, 18, RUST], [56, 24, '#e9bf78']].forEach(v => circ(g, v[0], v[1] + 6, 12, v[2], 1.1));
    poly(g, [[6, 30], [94, 30], [78, H - 6], [22, H - 6]], '#8f3f26', 1.8); rect(g, 30, H - 6, 40, 5, '#7c341e', 1.2); line(g, 12, 38, 88, 38, 1.2, BONE);
  }, { seed: 89, den: 520, bw: 2.6 });

  const bread = () => cut(.44, .16, (g, H) => {
    rect(g, 0, H - 6, 100, 6, WOOD, 1.2); g.beginPath(); g.ellipse(36, H - 6, 30, 22, 0, Math.PI, 0); g.closePath(); g.fillStyle = '#9a6c44'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.4; g.stroke();
    [22, 34, 46].forEach(x => line(g, x, H - 22, x + 5, H - 12, 1.2, '#cdb892')); line(g, 70, H - 8, 96, H - 16, 2.4, '#4a433c'); line(g, 62, H - 7, 72, H - 9, 3, WOOD2);
  }, { seed: 90, den: 520, bw: 2.2 });

  const mop = () => cut(.4, 1.3, (g, H) => {
    line(g, 62, 4, 44, H - 50, 3.4, WOOD); poly(g, [[30, H - 52], [58, H - 54], [62, H - 30], [26, H - 30]], BONE, 1.2); for (let x = 30; x < 60; x += 5) line(g, x, H - 50, x - 1, H - 31, .8, 'rgba(29,23,18,.4)');
    poly(g, [[14, H - 34], [86, H - 34], [78, H - 1], [22, H - 1]], '#4a433c', 1.8); g.beginPath(); g.arc(50, H - 34, 34, Math.PI, 0); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke(); line(g, 18, H - 24, 82, H - 24, 1);
  }, { seed: 91, den: 300, bw: 2.4 });

  const cloche = () => cut(.4, .27, (g, H) => {
    rect(g, 0, H - 5, 100, 5, '#b9aa88', 1.2); g.beginPath(); g.ellipse(50, H - 5, 40, H - 16, 0, Math.PI, 0); g.closePath(); g.fillStyle = '#b9aa88'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke();
    circ(g, 50, 8, 5, BRASS, 1.2); g.beginPath(); g.ellipse(50, H - 5, 30, H - 26, 0, Math.PI * 1.1, Math.PI * 1.5); g.strokeStyle = 'rgba(255,246,222,.5)'; g.lineWidth = 2; g.stroke();
  }, { seed: 92, den: 520, bw: 2.4 });

  // seen from above, for laying flat
  const plate = () => cut(.46, .3, (g, H) => {
    circ(g, 50, H / 2, 24, BONE, 1.4); circ(g, 50, H / 2, 15, null, .9, RUST);
    line(g, 12, H / 2 - 16, 12, H / 2 + 20, 2.2, '#b9aa88'); [9, 12, 15].forEach(x => line(g, x, H / 2 - 20, x, H / 2 - 10, 1.2, '#b9aa88'));
    line(g, 88, H / 2 - 4, 88, H / 2 + 20, 2.2, '#b9aa88'); poly(g, [[86, H / 2 - 20], [90, H / 2 - 20], [91, H / 2 - 4], [86, H / 2 - 4]], '#b9aa88', .6);
  }, { seed: 93, den: 420, bw: 1.6 });

  const runner = () => cut(1.1, 3.2, (g, H) => {
    rect(g, 0, 0, 100, H, '#7d3520', 1.2); rect(g, 8, 6, 84, H - 12, '#a2472a', .9, BONE); rect(g, 16, 14, 68, H - 28, null, .9, '#6f7f3a');
    for (let y = 34; y < H - 20; y += 44) { poly(g, [[50, y - 14], [66, y], [50, y + 14], [34, y]], '#6f7f3a', .9, BONE); circ(g, 50, y, 4, BRASS, 0); }
    for (let x = 3; x < 100; x += 5) { line(g, x, 0, x, -3, 1, BONE); line(g, x, H, x, H + 3, 1, BONE); }
  }, { seed: 94, pad: 4, bw: 0, border: false, den: 150 });

  // the loose board: a lighter plank let into the floor, with four brass screws and a scuffed middle
  const board = () => cut(1.0, 1.0, (g, H) => {
    rect(g, 2, 2, 96, H - 4, '#cdb892', 2.2); [34, 66].forEach(x => line(g, x, 3, x, H - 3, 1.2, 'rgba(29,23,18,.55)'));
    [[10, 10], [90, 10], [10, H - 10], [90, H - 10]].forEach(p => { circ(g, p[0], p[1], 3.4, BRASS, 1); line(g, p[0] - 2, p[1] - 2, p[0] + 2, p[1] + 2, .9); });
    circ(g, 50, H / 2, 30, 'rgba(29,23,18,.12)', 0); circ(g, 50, H / 2, 20, 'rgba(29,23,18,.12)', 0);
    g.strokeStyle = RUST; g.lineWidth = 2; g.setLineDash([5, 4]); g.strokeRect(7, 7, 86, H - 14); g.setLineDash([]);
  }, { seed: 95, pad: 2, bw: 1, den: 200 });

  const tableSet = () => cut(.5, .34, (g, H) => {   // a jug and two glasses
    poly(g, [[10, H - 1], [8, 20], [14, 8], [36, 8], [40, 20], [38, H - 1]], '#3a4032', 1.6); g.beginPath(); g.arc(40, H / 2, 9, -1.3, 1.3); g.strokeStyle = INK; g.lineWidth = 1.8; g.stroke(); line(g, 12, 26, 37, 26, 1, BONE);
    [[60, 0], [82, 0]].forEach(p => { poly(g, [[p[0] - 7, H - 30], [p[0] + 7, H - 30], [p[0] + 5, H - 1], [p[0] - 5, H - 1]], '#b9aa88', 1.2); line(g, p[0] - 5.5, H - 16, p[0] + 5.5, H - 16, 1, RUST); });
  }, { seed: 96, den: 520, bw: 2.4 });

  function glow() {   // a soft pool of lamplight, drawn straight (never recoloured)
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,236,190,1)'); gr.addColorStop(.25, 'rgba(255,214,150,.5)'); gr.addColorStop(.6, 'rgba(255,190,110,.14)'); gr.addColorStop(1, 'rgba(255,180,100,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return tex(c);
  }

  // The Tenant: torn, not cut, from ruled green ledger paper. No ink outline. Two holes for eyes.
  // The Lodger (calm skin): a tall crane, folded, not torn, from pale patterned paper. One sleepy shut eye.
  const lodger = () => cut(.92, 2.12, (g, H) => {
    const PA = '#fdf9ee', PB = '#e8eef0', PC = '#d9e6ea', LN = '#8a8f9c';
    [[44, 150, 42, 224], [57, 150, 59, 224]].forEach(l => { poly(g, [[l[0] - 1.6, l[1]], [l[0] + 1.6, l[1]], [l[2] + 1.2, l[3]], [l[2] - 1.2, l[3]]], '#e6c06a', .8, LN); poly(g, [[l[2] - 8, l[3] + 4], [l[2], l[3] - 3], [l[2] + 8, l[3] + 4]], '#e6c06a', .8, LN); });
    poly(g, [[70, 118], [96, 150], [72, 152]], PC, 1.1, LN);                                         // tail
    poly(g, [[20, 122], [48, 98], [78, 112], [84, 146], [62, 160], [36, 158]], PA, 1.2, LN);          // body
    poly(g, [[34, 118], [72, 110], [88, 156], [52, 150]], PB, 1.1, LN);                               // folded wing
    line(g, 34, 118, 88, 156, .7, LN); line(g, 52, 150, 72, 110, .7, LN); line(g, 20, 122, 62, 160, .6, 'rgba(138,143,156,.6)');
    poly(g, [[36, 120], [50, 99], [57, 34], [48, 26], [45, 62]], PA, 1.2, LN);                        // neck
    line(g, 50, 99, 51, 30, .6, 'rgba(138,143,156,.7)');
    poly(g, [[48, 26], [52, 9], [62, 17], [57, 34]], PA, 1.2, LN);                                    // head
    poly(g, [[52, 9], [62, 17], [58, 8]], '#e09a7c', .9, LN);                                         // crown
    poly(g, [[49, 13], [26, 27], [50, 23]], '#7d8c9c', .9, LN);                                       // beak
    g.beginPath(); g.moveTo(52, 19); g.quadraticCurveTo(54.5, 22, 57, 19); g.strokeStyle = '#5a4e48'; g.lineWidth = 1; g.stroke();
    g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(120,160,190,.5)';
    for (let y = 104; y < 160; y += 7) for (let x = 22 + (y % 14 ? 3.5 : 0); x < 96; x += 7) { g.beginPath(); g.arc(x, y, .9, 0, 7); g.fill(); }
    g.restore();
  }, { seed: 98, pad: 4, bw: 1.8 });

  const tenantTorn = () => cut(.92, 2.12, (g, H, r) => {
    const body = torn([[27, H], [29, 120], [31, 50], [41, 43], [46, 40], [54, 40], [60, 43], [70, 50], [72, 120], [75, H]], r, 1.3, 3);
    const armL = torn([[31, 50], [22, 56], [15, 124], [11, 158], [13, 178], [15, 160], [17, 181], [19, 160], [21, 178], [23, 156], [26, 120], [30, 70]], r, 1.0, 3);
    const armR = torn([[70, 50], [79, 56], [86, 128], [89, 160], [87, 181], [85, 162], [83, 184], [81, 162], [79, 180], [77, 158], [74, 122], [71, 70]], r, 1.0, 3);
    const head = []; for (let k = 0; k < 30; k++) { const a = k / 30 * 6.2832, j = 1 + (r() - .5) * .12; head.push([51 + Math.cos(a) * 11.5 * j + Math.sin(a) * 1.5, 23 + Math.sin(a) * 16 * j]); }
    const parts = [armL, armR, body, head];
    parts.forEach(p => poly(g, p, '#dfe8b4', 3.2, '#dfe8b4')); // pale torn fibre rim
    parts.forEach(p => poly(g, p, '#8ea343', 0));
    g.save(); g.globalCompositeOperation = 'source-atop';
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(20,24,8,.45)'); g.fillStyle = gr; g.fillRect(0, 0, 100, H);
    for (let y = 6; y < H; y += 6.5) line(g, 0, y, 100, y, .5, 'rgba(60,70,120,.38)');
    line(g, 38, 0, 38, H, .7, 'rgba(162,71,42,.6)');
    g.strokeStyle = 'rgba(29,23,18,.42)'; g.lineWidth = .7;
    for (let y = 58; y < H - 8; y += 6.5) { if (r() < .25) continue; let x = 41; g.beginPath(); g.moveTo(x, y - 1); const end = 48 + r() * 22; while (x < end) { x += 1.5; g.lineTo(x, y - 1 - r() * 2.4); } g.stroke(); }
    g.restore();
    hole(g, () => { circ(g, 46, 21, 2.7, '#000', 0); circ(g, 57, 20, 3.2, '#000', 0, null, 2.6); });
  }, { seed: 99, border: false, pad: 4 });

  // ---- upstairs
  const wardrobe = () => cut(1.6, 2.3, (g, H, r) => {
    rect(g, 0, 4, 100, 8, '#3b2a1d', 1.4); rect(g, 3, 12, 94, H - 20, '#6a4329', 1.6); rect(g, 6, H - 8, 10, 8, '#3b2a1d', 1); rect(g, 84, H - 8, 10, 8, '#3b2a1d', 1);
    [8, 52].forEach(x => { rect(g, x, 18, 40, H - 52, '#6f4a2e', 1.3); rect(g, x + 5, 24, 30, 44, '#6a4329', 1); rect(g, x + 5, 74, 30, H - 114, '#6a4329', 1); });
    circ(g, 45, 78, 2.2, BRASS, .9); circ(g, 55, 78, 2.2, BRASS, .9); rect(g, 8, H - 30, 84, 18, '#6f4a2e', 1.3); circ(g, 30, H - 21, 2, BRASS, .9); circ(g, 70, H - 21, 2, BRASS, .9);
    poly(g, [[20, 4], [50, -3], [80, 4]], '#3b2a1d', 1.2); hatch(g, 4, 14, 92, H - 24, 70, r, .18);
  }, { seed: 31 });
  const linen = (k) => cut(1.4, 2.0, (g, H, r) => {
    rect(g, 0, 0, 100, H, '#6a4329', 1.6); rect(g, 4, 4, 92, H - 8, '#3b2a1d', 1);
    for (let i = 0; i < 5; i++) {
      const h = (H - 10) / 5, y = 6 + i * h; rect(g, 4, y + h - 3, 92, 3, '#6f4a2e', .9);
      let x = 7; while (x < 88) { const w = Math.min(12 + r() * 10, 93 - x), n = 1 + (r() * 4 | 0); for (let j = 0; j < n; j++) rect(g, x, y + h - 3 - (j + 1) * 4.6, w, 4.6, [BONE, '#d6caa9', '#cdb892', k ? RUST : '#6f7f3a'][(r() * 4) | 0], .8); x += w + 3; }
    }
  }, { seed: 41 + (k || 0) });
  const dome = () => cut(.42, .5, (g, H) => {
    rect(g, 4, H - 8, 92, 8, '#3b2a1d', 1.2); g.beginPath(); g.moveTo(12, H - 8); g.lineTo(12, 48); g.quadraticCurveTo(12, 6, 50, 6); g.quadraticCurveTo(88, 6, 88, 48); g.lineTo(88, H - 8); g.strokeStyle = BONE; g.lineWidth = 3.4; g.stroke();
    g.beginPath(); g.moveTo(24, 70); g.quadraticCurveTo(24, 26, 44, 18); g.strokeStyle = 'rgba(255,246,222,.6)'; g.lineWidth = 2.4; g.stroke(); circ(g, 50, 5, 4, BRASS, 1);
  }, { border: false });
  const pear = () => cut(.17, .22, (g, H) => {
    g.beginPath(); g.moveTo(50, 22); g.bezierCurveTo(74, 30, 70, 58, 86, 82); g.bezierCurveTo(98, 112, 70, H - 2, 50, H - 2); g.bezierCurveTo(30, H - 2, 2, 112, 14, 82); g.bezierCurveTo(30, 58, 26, 30, 50, 22);
    g.fillStyle = '#7f9440'; g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke(); line(g, 50, 22, 56, 4, 4, WOOD2); circ(g, 36, 84, 7, 'rgba(255,246,222,.35)', 0);
  }, { bw: 5 });
  const bed = () => cut(2.0, 1.1, (g, H, r) => {
    rect(g, 0, 0, 7, H, '#3b2a1d', 1.3); rect(g, 93, 14, 7, H - 14, '#3b2a1d', 1.3); circ(g, 3.5, 0, 4, BRASS, 1); circ(g, 96.5, 14, 3.5, BRASS, 1);
    rect(g, 7, H - 22, 86, 10, '#6a4329', 1.2); rect(g, 7, H - 34, 86, 12, BONE, 1.2); poly(g, [[40, H - 36], [93, H - 36], [93, H - 14], [36, H - 14]], '#8f3f26', 1.3); rect(g, 10, H - 42, 22, 9, '#d6caa9', 1.1);
    for (let x = 46; x < 92; x += 9) line(g, x, H - 34, x - 3, H - 16, .8, 'rgba(255,246,222,.3)'); rect(g, 9, H - 12, 5, 12, '#3b2a1d', 1); rect(g, 86, H - 12, 5, 12, '#3b2a1d', 1);
  }, { seed: 51 });
  const stairs = () => cut(2.4, 2.6, (g, H, r) => {
    const n = 9, w = 100 / n, h = (H - 12) / n, pts = [[0, H]];
    for (let i = 0; i < n; i++) { pts.push([i * w, H - (i + 1) * h]); pts.push([(i + 1) * w, H - (i + 1) * h]); } pts.push([100, H]);
    poly(g, pts, '#6a4329', 1.6);
    for (let i = 0; i < n; i++) { rect(g, i * w, H - (i + 1) * h, w, 2.4, '#6f4a2e', .8); line(g, i * w + w / 2, H - (i + 1) * h - 14, i * w + w / 2, H - (i + 1) * h, 1.6, '#3b2a1d'); }
    line(g, w / 2 - 4, H - h - 15, 100 - w / 2 + 4, H - n * h - 15, 3.4, '#3b2a1d'); rect(g, 0, H - h - 22, 5, 22, '#3b2a1d', 1); circ(g, 2.5, H - h - 24, 3.4, BRASS, 1); hatch(g, 4, H - 60, 92, 58, 60, r, .16);
  }, { seed: 61 });
  const post = () => cut(.34, 1.25, (g, H) => { rect(g, 30, 40, 40, H - 60, '#6a4329', 3); rect(g, 18, H - 24, 64, 24, '#3b2a1d', 3); rect(g, 20, 30, 60, 14, '#3b2a1d', 3); circ(g, 50, 16, 16, BRASS, 3); line(g, 42, 60, 42, H - 34, 2, 'rgba(255,246,222,.25)'); }, { bw: 4 });
  const hatbox = () => cut(.5, .36, (g, H) => { rect(g, 6, 20, 88, H - 20, '#cdb892', 1.6); rect(g, 2, 8, 96, 16, '#8f3f26', 1.6); for (let x = 14; x < 92; x += 14) rect(g, x, 26, 6, H - 28, '#8f3f26', .6); g.beginPath(); g.moveTo(34, 8); g.quadraticCurveTo(50, -3, 66, 8); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); });
  const moth = () => cut(.3, .22, (g, H) => {
    poly(g, [[50, 30], [8, 6], [2, 44], [30, 52]], BONE, 2.4); poly(g, [[50, 30], [92, 6], [98, 44], [70, 52]], BONE, 2.4); poly(g, [[50, 40], [24, 54], [34, H - 4]], '#d6caa9', 2.2); poly(g, [[50, 40], [76, 54], [66, H - 4]], '#d6caa9', 2.2);
    rect(g, 46, 22, 8, 40, '#3b2a1d', 1.6); circ(g, 22, 28, 6, RUST, 1.4); circ(g, 78, 28, 6, RUST, 1.4); line(g, 48, 22, 40, 8, 1.6); line(g, 52, 22, 60, 8, 1.6);
  }, { bw: 4 });
  const trapdoor = () => cut(1.0, 1.0, (g, H) => {
    rect(g, 0, 0, 100, 100, '#3b2a1d', 1.6); rect(g, 7, 7, 86, 86, '#6a4329', 1.4); [28, 50, 72].forEach(x => line(g, x, 8, x, 92, 1, '#3b2a1d')); rect(g, 7, 20, 86, 6, '#6f4a2e', 1); rect(g, 7, 74, 86, 6, '#6f4a2e', 1); circ(g, 50, 50, 7, null, 2.4, BRASS);
  }, { seed: 71 });
  const ladder = () => cut(.55, 2.95, (g, H) => {
    rect(g, 4, 0, 12, H, '#6a4329', 3); rect(g, 84, 0, 12, H, '#6a4329', 3); for (let y = 24; y < H - 10; y += 48) rect(g, 14, y, 72, 9, '#6f4a2e', 2.4);
  }, { bw: 3.4, seed: 73 });
  const sign = (text) => cut(.7, .2, (g, H) => {
    rect(g, 0, 0, 100, H, BRASS, 1.4); rect(g, 3, 3, 94, H - 6, BONE, .8); g.fillStyle = INK; g.font = 'bold 9.5px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(text), 50, H / 2 + .5, 88);
  }, { pad: 3, bw: 1.4 });
  // v3.9: the folding table. A sheet at each stage, and what three folds can make of it
  const sheet = (n) => cut(.5, .5, (g, H) => {
    if (!n) { poly(g, [[8, 8], [92, 8], [92, 92], [8, 92]], BONE, 2.4); g.setLineDash([5, 5]); line(g, 8, 8, 92, 92, 1.2); line(g, 92, 8, 8, 92, 1.2); g.setLineDash([]); }
    else if (n === 1) { poly(g, [[8, 88], [92, 88], [50, 14]], BONE, 2.4); g.setLineDash([5, 5]); line(g, 50, 14, 50, 88, 1.2); g.setLineDash([]); }
    else { poly(g, [[22, 88], [78, 88], [64, 40], [36, 40]], BONE, 2.4); poly(g, [[36, 40], [64, 40], [50, 18]], '#d6caa9', 2); }
  }, { bw: 3, den: 420 });
  const fold3 = (k) => cut(.6, .42, (g, H) => {
    if (k === 'boat') { poly(g, [[4, 40], [96, 40], [76, 64], [24, 64]], BONE, 2.4); poly(g, [[34, 40], [66, 40], [50, 8]], '#d6caa9', 2.2); }
    else if (k === 'hat') { poly(g, [[10, 62], [90, 62], [50, 6]], BONE, 2.4); poly(g, [[4, 62], [96, 62], [90, 50], [10, 50]], '#d6caa9', 2.2); }
    else if (k === 'dart') { poly(g, [[4, 30], [96, 20], [40, 44]], BONE, 2.4); poly(g, [[40, 44], [96, 20], [52, 62]], '#d6caa9', 2.2); }
    else if (k === 'key') { circ(g, 20, 34, 15, BONE, 2.4); circ(g, 20, 34, 5, '#d6caa9', 1.6); poly(g, [[34, 29], [92, 29], [92, 39], [84, 39], [84, 52], [76, 52], [76, 39], [68, 39], [68, 48], [60, 48], [60, 39], [34, 39]], BONE, 2.4); }
    else { poly(g, [[14, 40], [26, 14], [48, 22], [66, 8], [86, 26], [80, 48], [92, 58], [62, 66], [40, 58], [20, 64]], BONE, 2.4); line(g, 26, 14, 40, 58, 1.2); line(g, 48, 22, 80, 48, 1.2); line(g, 66, 8, 62, 66, 1.2); }
  }, { bw: 3, den: 420 });
  // v3.6: a blank paper copy of the guest
  const echo = () => cut(.62, 1.72, (g, H) => {
    poly(g, [[30, 62], [70, 62], [84, 150], [72, 152], [66, H - 4], [52, H - 4], [50, 190], [48, H - 4], [34, H - 4], [28, 152], [16, 150]], BONE, 2.4); circ(g, 50, 34, 22, BONE, 2.4);
    g.setLineDash([5, 5]); line(g, 50, 62, 50, 186, 1.2); line(g, 30, 110, 70, 110, 1.2); g.setLineDash([]);
  }, { bw: 3, den: 420 });
  // v4.6: a hooded figure in a paper cloak for "Eyes Narrow Shut". The face is a folded blank; k = 1 shows a glint in the hood.
  const hood = (k) => cut(.78, 1.95, (g, H) => {
    poly(g, [[50, 4], [70, 30], [76, 62], [94, H - 6], [6, H - 6], [24, 62], [30, 30]], '#7d3520', 2.6);
    poly(g, [[50, 4], [70, 30], [76, 62], [50, 74], [24, 62], [30, 30]], '#8f3f26', 2.2);
    poly(g, [[50, 20], [64, 40], [50, 62], [36, 40]], k ? '#e9bf78' : BONE, 2);
    line(g, 50, 20, 50, 62, 1.2); line(g, 36, 40, 64, 40, 1.2);
    if (k) { circ(g, 50, 37, 5, INK, 1); poly(g, [[47, 40], [53, 40], [55, 54], [45, 54]], INK, 1); }
    g.setLineDash([5, 5]); line(g, 50, 74, 50, H - 10, 1.2, BONE); g.setLineDash([]);
    line(g, 24, 62, 14, H - 30, 1.4); line(g, 76, 62, 86, H - 30, 1.4);
    rect(g, 6, H - 16, 88, 6, BRASS, 1.5);
  }, { bw: 3, den: 420, seed: 31 });
  // v3.4: an open eye for the wallpaper
  // v6.6: the title block of a drawing, for The Late Reflection: the House's own plan of the room
  const plan = () => cut(1.2, .72, (g, H) => {
    rect(g, 0, 0, 100, H, BONE, 1.6); rect(g, 4, 4, 92, H - 8, null, .7);
    g.fillStyle = INK; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = 'bold 8px Georgia,serif'; g.fillText('THE LATE REFLECTION', 8, 11, 84); line(g, 4, 17, 96, 17, .7);
    // the plan: a room, a glass across it, a figure this side and the same figure further back on the other
    rect(g, 8, 21, 40, 34, null, 1); g.setLineDash([2, 2]); line(g, 8, 38, 48, 38, 1); g.setLineDash([]);
    circ(g, 20, 47, 2.6, INK, 0); circ(g, 34, 29, 2.6, null, 1); g.setLineDash([1.5, 1.5]); line(g, 20, 47, 34, 47, .7); line(g, 34, 47, 34, 32, .7); g.setLineDash([]);
    line(g, 52, 21, 52, 55, .6); g.font = '5.6px Georgia,serif';
    [['DRAWN BY', 'THE HOUSE'], ['SCALE', '1 : 1'], ['LATE BY', '2 BLINKS'], ['GLASS', 'ONE, SLOW']].forEach((t, i) => { const y = 25.5 + i * 8.5; g.fillText(t[0], 55, y, 18); g.font = 'bold 5.6px Georgia,serif'; g.fillText(t[1], 74, y, 21); g.font = '5.6px Georgia,serif'; if (i < 3) line(g, 52, y + 4.2, 96, y + 4.2, .5); });
  }, { pad: 3, bw: 1.4, den: 420 });
  const eye = () => cut(.34, .18, (g, H) => {
    g.beginPath(); g.moveTo(4, H / 2); g.quadraticCurveTo(50, -10, 96, H / 2); g.quadraticCurveTo(50, H + 10, 4, H / 2); g.closePath(); g.fillStyle = BONE; g.fill(); g.strokeStyle = INK; g.lineWidth = 3; g.stroke();
    circ(g, 50, H / 2, 13, RUST, 2); circ(g, 50, H / 2, 6, INK, 1);
  }, { border: false, den: 600 });
  // v3.3: a numbered ledger for the library, and a single lit candle for the counting room
  const tome = (n) => cut(.26, .36, (g, H) => {
    rect(g, 6, 2, 88, H - 4, RUST, 4); rect(g, 6, 14, 88, 8, BRASS, 2); rect(g, 6, H - 24, 88, 8, BRASS, 2); rect(g, 22, 40, 56, 56, BONE, 3);
    g.fillStyle = INK; g.font = 'bold 44px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 50, 70);
  }, { bw: 5, den: 700 });
  const candle = (out) => cut(.08, .3, (g, H) => {
    rect(g, 24, 112, 52, H - 114, BONE, 5); line(g, 50, 112, 50, 96, 5); if (!out) poly(g, [[50, 16], [74, 76], [50, 104], [26, 76]], '#e9bf78', 4); else { g.beginPath(); g.moveTo(50, 92); g.quadraticCurveTo(62, 70, 48, 52); g.quadraticCurveTo(40, 38, 52, 20); g.strokeStyle = 'rgba(29,23,18,.45)'; g.lineWidth = 3; g.stroke(); }   // v5.5: snuffed, a thread of smoke
  }, { bw: 5, den: 900 });
  // v2.2: jars with a number on the label, the lump that is owed, vine pieces, a valve wheel, a pair of feet
  const jar = (n) => cut(.2, .3, (g, H) => {
    rect(g, 22, 0, 56, 14, BRASS, 3); poly(g, [[14, 16], [86, 16], [96, 34], [96, H - 2], [4, H - 2], [4, 34]], '#7f9440', 4); rect(g, 16, 58, 68, 56, BONE, 3);
    g.fillStyle = INK; g.font = 'bold 52px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 50, 88);
  }, { bw: 5, den: 700 });
  const weight = (n) => cut(.34, .34, (g, H) => {
    circ(g, 50, 14, 10, null, 5, BRASS); poly(g, [[30, 24], [70, 24], [94, H - 2], [6, H - 2]], '#3b2a1d', 3.4); g.fillStyle = BONE; g.font = 'bold 40px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 50, 66);
  }, { bw: 4, den: 600 });
  const sprig = (k) => cut(.5, .3, (g, H) => {
    g.beginPath(); g.moveTo(50, H); g.quadraticCurveTo(k ? 62 : 38, H / 2, 50, 0); g.strokeStyle = '#5d6a30'; g.lineWidth = 6; g.stroke();
    const leaf = (x, y, d) => { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + d * 24, y - 22, x + d * 44, y - 6); g.quadraticCurveTo(x + d * 22, y + 10, x, y); g.fillStyle = d > 0 ? '#7f9440' : '#6f7f3a'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke(); };
    leaf(k ? 56 : 44, 44, k ? 1 : -1); leaf(k ? 46 : 54, 20, k ? -1 : 1);
  }, { bw: 3, pad: 4 });
  const bud = (open) => cut(.44, .44, (g, H) => {
    if (open) { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.2832; poly(g, [[50, 50], [50 + Math.cos(a - .3) * 34, 50 + Math.sin(a - .3) * 34], [50 + Math.cos(a) * 48, 50 + Math.sin(a) * 48], [50 + Math.cos(a + .3) * 34, 50 + Math.sin(a + .3) * 34]], i % 2 ? '#8f3f26' : RUST, 1.6); } circ(g, 50, 50, 17, BRASS, 1.6); rect(g, 44, 46, 16, 5, INK, 0); circ(g, 42, 48.5, 6, null, 2.4, INK); }
    else { poly(g, [[50, 16], [72, 44], [64, 80], [36, 80], [28, 44]], '#7f9440', 2); line(g, 50, 18, 50, 78, 1.4); line(g, 40, 34, 44, 78, 1, 'rgba(29,23,18,.5)'); line(g, 60, 34, 56, 78, 1, 'rgba(29,23,18,.5)'); }
  }, { bw: 3 });
  const pot = () => cut(.5, .4, (g, H) => { rect(g, 6, 0, 88, 16, '#7d3520', 2); poly(g, [[12, 16], [88, 16], [76, H - 1], [24, H - 1]], RUST, 2.2); line(g, 22, 34, 78, 34, 1.4, BONE); }, { bw: 3 });
  const shears = () => cut(.4, .2, (g, H) => { line(g, 34, 14, 96, 32, 5, '#d6caa9'); line(g, 34, 36, 96, 18, 5, '#d6caa9'); circ(g, 18, 12, 11, null, 5, RUST); circ(g, 18, 38, 11, null, 5, RUST); circ(g, 44, 25, 3, INK, 0); }, { bw: 3 });
  const valve = () => cut(.46, .46, (g, H) => {
    circ(g, 50, 50, 42, null, 9, RUST); for (let i = 0; i < 4; i++) { const a = i / 4 * 3.1416; line(g, 50 - Math.cos(a) * 40, 50 - Math.sin(a) * 40, 50 + Math.cos(a) * 40, 50 + Math.sin(a) * 40, 6, RUST); } circ(g, 50, 50, 10, BRASS, 2); circ(g, 50, 12, 4, BONE, 1);
  }, { bw: 3 });
  const feet = () => cut(.5, .5, (g, H) => {
    [[32, 1], [68, -1]].forEach(p => { g.save(); g.translate(p[0], 54); g.rotate(-.12 * p[1]); g.beginPath(); g.ellipse(0, 0, 12, 28, 0, 0, 6.2832); g.fillStyle = '#3b2a1d'; g.fill(); g.beginPath(); g.ellipse(0, -40, 10, 7, 0, 0, 6.2832); g.fill(); g.restore(); });
  }, { border: false });
  const dial = () => cut(.6, .6, (g, H) => {
    circ(g, 50, 50, 48, '#3b2a1d', 2); circ(g, 50, 50, 40, BONE, 1.4); g.fillStyle = INK; g.font = 'bold 13px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let k = 0; k < 10; k++) { const a = -1.5708 + k / 10 * 6.2832; g.fillText(String(k), 50 + Math.cos(a) * 31, 50 + Math.sin(a) * 31 + .5); line(g, 50 + Math.cos(a + .314) * 36, 50 + Math.sin(a + .314) * 36, 50 + Math.cos(a + .314) * 40, 50 + Math.sin(a + .314) * 40, 1); }
    circ(g, 50, 50, 15, BRASS, 1.6); circ(g, 50, 50, 5, '#3b2a1d', 0);
  }, { bw: 3, den: 520 });
  const tenant = () => FIG === 'lodger' ? lodger() : tenantTorn();

  // Ledger glyph for the Approach rule: a shut eye, and a thing that has come closer. No words.
  function approachGlyph(c) {
    const g = c.getContext('2d'), W = c.width, s = W / 100; g.scale(s, s); g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(8, 30); g.quadraticCurveTo(26, 46, 44, 30); g.stroke();
    [[14, 38, 11, 45], [26, 41, 26, 49], [38, 38, 41, 45]].forEach(l => { g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(l[2], l[3]); g.stroke(); });
    g.setLineDash([3, 4]); g.strokeRect(80, 22, 12, 16); g.setLineDash([]);
    g.strokeRect(54, 22, 12, 16);
    g.beginPath(); g.moveTo(78, 30); g.lineTo(69, 30); g.moveTo(73, 26); g.lineTo(69, 30); g.lineTo(73, 34); g.stroke();
  }

  return { setSkin(k, o) { o = o || {}; SK = k === 'calm' ? 'calm' : 'eerie'; FIG = o.fig || (SK === 'calm' ? 'lodger' : 'torn'); WR = o.wrong || (SK === 'calm' ? 'asleep' : 'holes'); OPEN = !!o.open; WEIRD = o.weird | 0; EYES = o.eyes !== false; }, col: C, lodger, rng, wall, floor, card, panel, tornEdge, crease, key, pig, keepsake, portal, chair, coatStand, door, portrait, sitter, clock, keyBoard, deskLamp, bell, bills, armchair, floorLamp, fireplace, windowMoon, musicTable, sconce, rug, tenant, noteCard, approachGlyph, bookshelf, dresser, sideboard, sofa, stool, plant, umbrellas, longClock, mirror, picture, stove, shelfJars, potRack, candles, vase, teaset, books, pigeonholes, trunk, boots, pendant, chandelier, cobweb, sack, ball, skittle, crate, cat, noticeboard, telephone, radio, coatHooks, letters, bowl, bread, mop, cloche, plate, runner, board, tableSet, wardrobe, linen, dome, pear, bed, stairs, post, hatbox, moth, hatch: trapdoor, ladder, sign, jar, weight, sprig, bud, pot, shears, valve, feet, dial, tome, candle, eye, echo, glow, ceiling, blob, mote, BONE, INK, RUST, GREEN, sheet, fold3, hood, plan };
})();
