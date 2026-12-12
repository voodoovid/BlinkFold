// Injected into the page: helpers for scripted play.
window.QA = (() => {
  const S = window.__shuteye, G = S.G, B = S.B, T3 = THREE;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const nowS = () => performance.now() / 1000;
  const log = [];
  const note = (...a) => log.push(a.join(' '));
  async function until(fn, ms, what) { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (fn()) return true; await sleep(40); } if (what) note('TIMEOUT ' + what); return false; }
  const posOf = t => t.host || t;
  const thing = id => S.room.things.find(t => t.id === id) || (S.room.hits.find(m => m.userData.thing && m.userData.thing.id === id) || { userData: {} }).userData.thing || null;
  const meshes = t => S.room.hits.filter(m => m.userData.thing === t);
  function centre(t) {
    const box = new T3.Box3(); let n = 0; S.room.group.updateMatrixWorld(true);
    meshes(t).forEach(m => { if (!m.visible) return; let p = m.parent, vis = true; while (p) { if (!p.visible) vis = false; p = p.parent; } if (!vis) return; box.expandByObject(m); n++; });
    if (!n) { const p = posOf(t); return new T3.Vector3(p.x, t.eyeY == null ? 1.1 : t.eyeY, p.z); }
    return box.getCenter(new T3.Vector3());
  }
  function face(p, y) { const dx = p.x - G.x, dz = p.z - G.z, dy = (y == null ? p.y : y) - (S.room.eyeH || 1.6); G.yaw = Math.atan2(-dx, -dz); G.pitch = Math.max(-1.05, Math.min(1.05, Math.atan2(dy, Math.hypot(dx, dz)))); }
  const inRects = (x, z) => S.room.walk.some(r => !r.off && x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1);
  const blocked = (x, z) => S.room.things.some(t => t.solid && !t.hang && !t.gone && t.ng !== 2 && Math.hypot(x - t.x, z - t.z) < t.r && Math.hypot(G.x - t.x, G.z - t.z) >= t.r);
  // every spot that can be walked to from where the player stands
  function reach() {
    const st = .1, key = (i, j) => i + ',' + j, seen = new Map(), q = [[Math.round(G.x / st), Math.round(G.z / st)]]; seen.set(key(q[0][0], q[0][1]), q[0]);
    while (q.length) { const c = q.shift(); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(d => { const i = c[0] + d[0], j = c[1] + d[1], k = key(i, j); if (seen.has(k)) return; const x = i * st, z = j * st; if (!inRects(x, z) || blocked(x, z)) return; seen.set(k, [i, j]); q.push([i, j]); }); }
    return [...seen.values()].map(c => ({ x: c[0] * st, z: c[1] * st }));
  }
  // walk (teleport, along a path that exists) to the reachable spot nearest to a point, no closer than keep
  function goto(p, keep) { keep = keep || 0; let best = null, bd = 1e9; reach().forEach(c => { const d = Math.hypot(c.x - p.x, c.z - p.z); if (d >= keep && d < bd) { bd = d; best = c; } }); if (!best) return 1e9; G.x = best.x; G.z = best.z; G.walk = G.pending = null; return bd; }
  async function near(t, keep) { const p = posOf(t), d = goto(p, keep == null ? Math.min(.9, t.reach * .6) : keep); return d; }
  async function frames(n) { for (let i = 0; i < (n || 2); i++) await new Promise(r => requestAnimationFrame(r)); }
  const shown = o => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const tapHit = (nx, ny) => { const ray = new T3.Raycaster(); ray.setFromCamera(new T3.Vector2(nx, ny), S.cam); const hs = ray.intersectObjects(S.room.hits, false).filter(h => { const q = h.object.userData.thing; return q.use && !q.gone && q !== G.seat && h.object.visible && (q.ng !== 2 || q.ghostUse); }); return hs.length ? hs[0].object.userData.thing : null; };
  // where on the screen a thing can actually be tapped from here (its own pixels, not something in front of it), or null
  function spot(t) {
    S.cam.position.set(G.x, S.room.eyeH || 1.6, G.z); S.cam.rotation.set(G.pitch, G.yaw, 0); S.cam.updateMatrixWorld(true);
    const box = new T3.Box3(); let n = 0; S.room.group.updateMatrixWorld(true); meshes(t).forEach(m => { if (shown(m)) { box.expandByObject(m); n++; } }); if (!n) return null;
    let x0 = 1, x1 = -1, y0 = 1, y1 = -1; for (let i = 0; i < 8; i++) { const v = new T3.Vector3(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(S.cam); if (v.z > 1) continue; x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    x0 = Math.max(x0, -.9); x1 = Math.min(x1, .9); y0 = Math.max(y0, -.8); y1 = Math.min(y1, .9); let best = null, bd = 1e9, cnt = 0;
    const N = 16, hit = []; for (let i = 0; i <= N; i++) { hit.push([]); for (let j = 0; j <= N; j++) { const h = tapHit(x0 + (x1 - x0) * i / N, y0 + (y1 - y0) * j / N) === t; hit[i].push(h); if (h) cnt++; } }
    // prefer a point whose neighbours are also the thing, so a thread or an edge is not chosen when a solid part shows
    for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { if (!hit[i][j]) continue; let nb = 0; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(q => { if ((hit[i + q[0]] || [])[j + q[1]]) nb++; }); const d = Math.abs(i - N / 2) + Math.abs(j - N / 2) + (4 - nb) * N; if (d < bd || best == null) { bd = d; best = { nx: x0 + (x1 - x0) * i / N, ny: y0 + (y1 - y0) * j / N }; } }
    if (best) best.share = cnt / ((N + 1) * (N + 1)); return best;
  }
  // use a thing the way a finger would: stand within reach where it can be seen, look at it, tap it where it shows on the screen
  async function use(id, o) {
    o = o || {}; const t = typeof id === 'string' ? thing(id) : id; if (!t) { note('NO THING ' + id); return false; }
    const p = posOf(t), cells = o.stay ? [{ x: G.x, z: G.z }] : reach().filter(c => { const d = Math.hypot(c.x - p.x, c.z - p.z); return d <= t.reach * .92 && d >= (o.keep == null ? .5 : o.keep); }).sort((a, b) => Math.hypot(a.x - G.x, a.z - G.z) - Math.hypot(b.x - G.x, b.z - G.z));
    if (!cells.length) { let bd = 1e9; reach().forEach(c => { bd = Math.min(bd, Math.hypot(c.x - p.x, c.z - p.z)); }); note('UNREACHABLE ' + t.id + ' nearest ' + bd.toFixed(2) + ' reach ' + t.reach); return false; }
    let sp = null; const step = Math.max(1, Math.floor(cells.length / 60));
    for (let i = 0; i < cells.length && !sp; i += step) { G.x = cells[i].x; G.z = cells[i].z; face(centre(t)); sp = spot(t); }
    if (!sp) { note('CANNOT SEE ' + t.id + ' from any of ' + cells.length + ' spots within reach'); return false; }
    if (sp.share < .12) note('SMALL TARGET ' + t.id + ' ' + (sp.share * 100).toFixed(0) + '% of its box');
    G.walk = G.pending = null; await frames(3);
    if (G.mode !== 'play' || B.phase !== 'open') note('TAP WHILE ' + G.mode + '/' + B.phase);
    const r = document.getElementById('view').getBoundingClientRect(); S.tap(r.left + (sp.nx + 1) / 2 * r.width, r.top + (1 - sp.ny) / 2 * r.height); await frames(2); return true;
  }
  // look at a thing long enough for it to count as looked at
  async function gaze(id, o) {
    o = o || {}; const t = typeof id === 'string' ? thing(id) : id; if (!t) { note('NO THING ' + id); return false; }
    if (o.from) { G.x = o.from.x; G.z = o.from.z; }
    face(centre(t)); await frames(2); await sleep(320); await frames(2);
    let ok = G.last === t;
    if (!ok && o.move !== false) { const p = posOf(t), cells = reach().filter(c => { const d = Math.hypot(c.x - p.x, c.z - p.z); return d > 1 && d < 3.5; }); for (let i = 0; i < cells.length && !ok; i += Math.max(1, cells.length / 12 | 0)) { G.x = cells[i].x; G.z = cells[i].z; face(centre(t)); await frames(2); await sleep(300); await frames(2); ok = G.last === t; } if (ok) note('gaze needed a move for ' + t.id); } if (!ok && !o.quiet) note('GAZE MISS ' + t.id + ' got ' + (G.last ? G.last.id : 'nothing')); return ok;
  }
  async function open() { return until(() => B.phase === 'open' && nowS() > B.forced && G.mode === 'play', 20000, 'eyes never opened, mode ' + G.mode + ' phase ' + B.phase); }
  // hold the eye button for secs, or until fn says to let go
  async function blink(secs, fn) {
    S.src.btn = true; await until(() => B.phase === 'shut' && B.stepped, 3000, 'never shut');
    if (fn) await until(fn, (secs || 20) * 1000, 'blink condition'); else await sleep((secs || 1.3) * 1000);
    S.src.btn = false; await until(() => B.phase === 'open', 4000, 'never reopened'); await frames(2);
  }
  async function start(ix, o) {
    o = o || {}; B.forced = 0; B.onDark = null; B.line = null; S.src.btn = S.src.key = S.src.palm = S.src.face = false; G.loop = o.loop || null; G.seat = null; G.bargain = null;
    document.querySelectorAll('.overlay.on').forEach(e => e.classList.remove('on')); document.body.classList.remove('veil'); document.body.classList.add('play');
    await until(() => B.phase === 'open', 3000); S.loadRoom(ix); if (o.loop) G.loop = o.loop; if (G.sensor) window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 0, beta: 70, gamma: 0 }));   // a lean left over from another room's test must not carry on
    G.mode = 'play'; await frames(3); log.length = 0;
    if (!inRects(G.x, G.z) || blocked(G.x, G.z)) note('START NOT WALKABLE');
  }
  // walk in real time at the game's walking speed, only while the eyes are open; stops at walls
  async function walk(p, stop) { let last = performance.now(); for (;;) { await frames(1); const n = performance.now(), dt = Math.min(.1, (n - last) / 1000); last = n; if (G.mode !== 'play') return false; if (B.phase !== 'open') continue; const dx = p.x - G.x, dz = p.z - G.z, d = Math.hypot(dx, dz); if (d < .08) return true; if (stop && stop()) return false; const st = Math.min(d, 1.9 * dt), nx = G.x + dx / d * st, nz = G.z + dz / d * st; if (!inRects(nx, nz)) { note('WALK blocked at ' + nx.toFixed(2) + ',' + nz.toFixed(2)); return false; } G.x = nx; G.z = nz; G.yaw = Math.atan2(-dx, -dz); } }
  const leaving = () => !!G.glide || ((G.mode === 'moving' || G.mode === 'end') && nowS() < B.forced);   // v6.4: going through a door starts with a short glide, still in play mode
  return { walk, S, G, B, sleep, until, thing, meshes, centre, face, reach, goto, near, use, gaze, blink, open, start, leaving, note, log, frames, inRects, blocked };
})();
