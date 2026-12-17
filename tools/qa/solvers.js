// One scripted solution per room, played the way a person would: look, blink with the eye button, tap.
window.SOLVE = (() => {
  const Q = window.QA, S = Q.S, G = Q.G, B = Q.B, R = () => S.room, th = Q.thing, note = Q.note;
  const sub = () => document.getElementById('sub').textContent;
  const lineUp = (board, it, k) => { const dx = board.x - it.x, dz = board.z - it.z, d = Math.hypot(dx, dz); return { x: board.x + dx / d * k, z: board.z + dz / d * k }; };
  const pickTab = async id => { const t = th(id); if (!t) return false; if (R().pick !== t.tab) await Q.use(id); await Q.sleep(250); if (R().pick !== t.tab) { note('TAB ' + id + ' not chosen, pick is ' + R().pick); return false; } Q.face(Q.centre(t)); await Q.frames(3); await Q.sleep(350); return true; };
  const pourDir = async dir => { const n0 = (R().pours || 0) + (R().slides || 0); S.src.btn = true; await Q.until(() => B.phase === 'shut' && B.stepped, 3000, 'never shut'); await Q.sleep(700); const P = S.P; if (dir === 'right') P.sx = 1; else if (dir === 'left') P.sx = -1; else if (dir === 'away') P.sy = 1; else P.sy = -1; await Q.sleep(500); S.src.btn = false; await Q.until(() => B.phase === 'open', 4000, 'never reopened'); await Q.frames(2); };
  return {
    async desk() {
      const key = th('key'); Q.goto({ x: -.5, z: -.85 });
      for (let i = 0; i < 6 && !G.hasKey; i++) { await Q.gaze('key'); await Q.blink(); if (Math.hypot(key.x - G.x, key.z - G.z) <= key.reach) await Q.use('key', { stay: true }); }
      if (!G.hasKey) return 'no key'; await Q.use('door');
    },
    async skittles() {   // v9.5: from the start the ball misses; then stand so a standing skittle is between you and the ball, as often as it takes
      const ball = th('ball'), pins = () => R().things.filter(t => /^pin/.test(t.id) && !t.gone);
      await Q.gaze('ball'); await Q.blink(); if (pins().length < 6) return 'the ball hit from the start spot';
      for (let i = 0; i < 14 && pins().length; i++) {
        const p = pins()[0], dx = p.x - ball.x, dz = p.z - ball.z, d = Math.hypot(dx, dz) || 1; let k = 1.6, c;
        do { c = { x: p.x + dx / d * k, z: p.z + dz / d * k }; k -= .2; } while (k > .3 && (Math.abs(c.x) > 2.6 || c.z < -3.2 || c.z > 3.0));
        Q.goto({ x: Math.max(-2.6, Math.min(2.6, c.x)), z: Math.max(-3.2, Math.min(3.0, c.z)) }); await Q.gaze('ball'); await Q.blink();
      }
      if (pins().length) return pins().length + ' skittles left'; await Q.sleep(300); await Q.use('door');
    },
    async kitchen() {   // v9.8: from the door end the flour stops short of the board; stand a good step beyond the board, in line with the flour, and it stops on it
      const sack = th('sack'), bd = { x: -1.0, z: .7 };
      for (let i = 0; i < 4; i++) { await Q.gaze('sack'); await Q.blink(); } if (R().itOn) return 'flour reached the board from where you start';
      for (let i = 0; i < 7 && !R().itOn; i++) { Q.goto(lineUp(bd, sack, 1.5)); await Q.gaze('sack'); await Q.blink(); }
      if (!R().itOn) return 'sack not on board at ' + sack.x.toFixed(2) + ',' + sack.z.toFixed(2); await Q.use('door');
    },
    async parlour() {   // v8.4: it keeps the key while it faces you; send it to the glass over the mantel and take the key from behind
      const ten = R().tenant; Q.goto({ x: 0, z: -.25 }); await Q.gaze(ten); await Q.blink();
      await Q.use('tkey', { stay: true }); if (G.hasKey) return 'key came off from the front';
      Q.goto({ x: 2.2, z: .6 }); for (let i = 0; i < 4 && Math.hypot(ten.x + 2.75, ten.z + .9) > .8; i++) { await Q.gaze('glass'); await Q.blink(); }
      if (!R().turned) return 'it never went to the glass'; Q.goto({ x: ten.x + 1.1, z: ten.z - .5 });
      await Q.use('tkey', { stay: true }); if (!G.hasKey) return 'no key from behind, tenant at ' + ten.x.toFixed(1) + ',' + ten.z.toFixed(1); await Q.use('door');
    },
    async dining() {   // v8.4: standing on the board it weighs nothing; put the armchair on the board, then fetch it into the chair so it sits
      const ten = R().tenant, arm = th('armchair'), bd = { x: .6, z: -.2 }, on = t => Math.hypot(t.x - bd.x, t.z - bd.z) < .55;
      Q.goto(lineUp(bd, ten, 1.4)); for (let i = 0; i < 5 && !on(ten); i++) { await Q.gaze(ten); await Q.blink(); }
      if (R().weighted) return 'the board dipped under it standing'; if (!on(ten)) return 'tenant never reached the board';
      Q.goto({ x: 2.6, z: -3.6 }); for (let i = 0; i < 3 && on(ten); i++) { await Q.gaze(ten); await Q.blink(); }   // draw it off again
      Q.goto(lineUp(bd, arm, .95)); for (let i = 0; i < 5 && !on(arm); i++) { await Q.gaze('armchair'); await Q.blink(); }
      if (!on(arm)) return 'armchair not on board at ' + arm.x.toFixed(2) + ',' + arm.z.toFixed(2);
      Q.goto(lineUp(arm, ten, 1.7)); for (let i = 0; i < 6 && !R().sat; i++) { await Q.gaze(ten); await Q.blink(); }
      if (!R().sat) return 'it never sat'; if (!R().itOn) return 'sat, but the board did not dip'; await Q.use('door');
    },
    async hall() {
      const wall = th('endwall');
      for (let i = 0; i < 8 && wall.z < -3.6; i++) { await Q.gaze(wall, { quiet: i > 0 }); await Q.blink(); }
      if (wall.z < -3.6) return 'wall never came: z ' + wall.z;
      const good = R().bad < 0 ? 'doorR' : 'doorL'; await Q.use(good); await Q.sleep(700);
      Q.goto({ x: -R().bad * .62, z: -5.2 }); await Q.sleep(300);
    },
    async landing() {
      // v8.9: the old answer (turn your back for three blinks) puts the key away with the wardrobe and leaves a locked door.
      await Q.use('key'); if (G.hasKey) return 'key taken with nothing to stand on';
      Q.face({ x: G.x, y: 1.6, z: G.z + 5 }); await Q.frames(3); await Q.blink(); await Q.blink(); await Q.blink();
      if (th('wardrobe').ng !== 2) return 'wardrobe still there'; if (R().debug().key) return 'key stayed when the wardrobe went';
      await Q.use('door'); if (Q.leaving()) return 'left by the old one-step answer';
      Q.goto({ x: 0, z: .6 }); await Q.gaze('wardrobe'); await Q.blink(); if (th('wardrobe').ng) return 'wardrobe did not come back';
      Q.goto({ x: .7, z: -1.2 });
      for (let i = 0; i < 8 && R().debug().cd > 1.6; i++) { await Q.gaze('wardrobe'); await Q.gaze('chair'); await Q.blink(); }
      const d = R().debug(); if (d.cd > 1.7 || d.chair === 2 || d.ward === 2) return 'chair not brought ' + JSON.stringify(d);
      await Q.gaze('wardrobe'); await Q.use('key'); if (!G.hasKey) return 'no key ' + JSON.stringify(R().debug());
      Q.goto({ x: 0, z: 1.5 }); Q.face({ x: G.x, y: 1.6, z: G.z + 5 }); await Q.frames(3); await Q.blink(); await Q.blink(); await Q.blink();
      if (th('wardrobe').ng !== 2) return 'wardrobe still there at the end'; await Q.use('door');
    },
    async linen() {
      // v8.9: the old answer (key for pear) puts the key on a tall stand, out of reach. The dome itself has to be muddled away.
      Q.goto({ x: -.2, z: 1.6 }); await Q.gaze('key'); await Q.gaze('pear'); await Q.blink();
      if (R().debug().key !== 1) return 'key did not go to the tall stand ' + JSON.stringify(R().debug()); await Q.use('key'); if (G.hasKey) return 'key taken from the tall stand';
      await Q.gaze('dome'); await Q.gaze('key'); await Q.blink(); const d = R().debug(); if (d.key !== 0 || d.dome !== 1) return 'dome did not trade with the key ' + JSON.stringify(d);
      await Q.use('key'); if (!G.hasKey) return 'no key'; await Q.use('door');
    },
    async nine() {
      Q.face({ x: G.x + 5, y: 1.6, z: G.z }); await Q.frames(3); await Q.blink(); await Q.blink(); await Q.blink();
      if (th('tenant').ng !== 2) return 'doorway tenant still there';
      if (R().tenant.ng !== 2) return 'the second tenant came back';
      Q.goto({ x: 0, z: -3.2 }); const door = th('door'); if (door.ng === 2) { Q.face(Q.centre(door)); await Q.frames(3); await Q.blink(); }
      if (door.ng === 2) return 'door did not come back'; await Q.use('door');
    },
    async stairs(how) {
      G.yaw = 0; G.pitch = 0; await Q.frames(2);
      for (const dir of ['right', 'away', 'left']) {
        const n0 = R().pours || 0;
        S.src.btn = true; await Q.until(() => B.phase === 'shut' && B.stepped, 3000, 'never shut'); await Q.sleep(700);
        if (how === 'keys') { const c = { right: 'ArrowRight', away: 'ArrowUp', left: 'ArrowLeft' }[dir]; window.dispatchEvent(new KeyboardEvent('keydown', { code: c })); window.dispatchEvent(new KeyboardEvent('keyup', { code: c })); await Q.sleep(400); }
        else { const P = S.P; if (dir === 'right') P.sx = 1; else if (dir === 'left') P.sx = -1; else P.sy = 1; await Q.sleep(400); }
        if ((R().pours || 0) !== n0 + 1) note('POUR ' + dir + ' by ' + how + ': pours ' + n0 + ' -> ' + (R().pours || 0) + ' tip: ' + document.getElementById('tip').textContent);
        else note('ok ' + dir + ': ' + document.getElementById('tip').textContent);
        S.src.btn = false; await Q.until(() => B.phase === 'open', 4000, 'never reopened'); await Q.sleep(300);
      }
      const tr = th('trunk'); if (!R().itOn) return 'trunk not on board: ' + tr.x.toFixed(2) + ',' + tr.z.toFixed(2); await Q.use('door');
    },
    async attic() {
      // v8.9: one long rest only winds four hours and the hands fly back if the clock is in view. Open facing away from it: 4 ticks, then 3.
      await Q.blink(20, () => B.beats >= 7); if (R().unlocked) return 'unlocked by one long rest';
      if (R().debug().hour !== 5) return 'clock did not run back when seen ' + JSON.stringify(R().debug());
      Q.face({ x: G.x, y: 1.6, z: G.z + 5 }); await Q.frames(3);
      await Q.blink(20, () => B.beats >= 4); if (R().debug().hour !== 9) return 'clock did not hold at nine ' + JSON.stringify(R().debug());
      Q.face({ x: G.x, y: 1.6, z: G.z + 5 }); await Q.frames(3);
      await Q.blink(20, () => B.beats >= 3); if (!R().unlocked) return 'not unlocked ' + JSON.stringify(R().debug()); await Q.use('door');
    },
    async box() {
      // v8.9: the door will not trade with the trunk. Bring the Tenant over, trade it back for the door, then fetch the key.
      await Q.gaze('door'); await Q.gaze('trunk'); await Q.blink(); if (th('door').z > 0) return 'door came over for the trunk'; if (!R().debug().refused) return 'no refusal counted';
      await Q.gaze('tenant'); await Q.gaze('trunk'); await Q.blink(); if (!R().debug().ten) return 'tenant did not come over'; if (G.mode !== 'play') return 'caught bringing it over';
      await Q.gaze('door'); await Q.gaze('tenant'); await Q.blink(); const d = R().debug(); if (!d.door || d.ten) return 'door and tenant did not trade ' + JSON.stringify(d);
      await Q.gaze('key'); await Q.gaze('stand'); await Q.blink(); if (th('key').z < 0) return 'key did not come over';
      await Q.use('key'); if (!G.hasKey) return 'no key'; await Q.use('door');
    },
    async lamps() { for (const l of ['lamp3', 'lamp3', 'lamp1', 'lamp1', 'lamp2']) { await Q.use(l); await Q.sleep(2200); } if (!R().level) return 'not level'; await Q.use('door'); },
    async scales() {
      // v9.1: no two jars make nine. Change what is owed (brass nine for the 4), then make the right pan agree (1 and 3).
      Q.goto({ x: -.3, z: -.6 });
      await Q.gaze('jar2'); await Q.gaze('jar4'); await Q.blink(); await Q.sleep(1500); if (R().open) return 'levelled with jars alone';
      await Q.gaze('jar4'); await Q.gaze('jar2'); await Q.blink();
      await Q.gaze('owed'); await Q.gaze('jar4'); await Q.blink(); if (R().debug().left !== 4) return 'owed weight did not trade ' + JSON.stringify(R().debug());
      await Q.gaze('jar2'); await Q.gaze('jar1'); await Q.blink();
      await Q.until(() => R().open, 6000, 'scales never level'); if (!R().open) return 'scales not level ' + JSON.stringify(R().debug()); await Q.use('door');
    },
    async gates() {   // v8.4: looking at a lowered gate does nothing; raise two, stare one of them down, pull the lever for the other two
      await Q.gaze('gate0'); await Q.blink(); if (R().drops) return 'a lowered gate moved'; await Q.use('lever1'); await Q.sleep(600); await Q.use('lever1'); await Q.sleep(600);
      await Q.use('lever0'); await Q.sleep(1500); await Q.gaze('gate1'); await Q.blink(); if (R().drops !== 1) return 'gate II did not come down: drops ' + R().drops;
      await Q.use('lever1'); await Q.sleep(1500); await Q.use('door');
    },
    async music() {
      for (let r = 0; r < 3; r++) {
        const seq = R().debug(); await Q.blink(20, () => B.beats >= seq.length); await Q.sleep(200);
        for (const i of (r === 2 ? seq.slice().reverse() : seq)) { await Q.use('bell' + i); await Q.sleep(150); }   // v5.0: third tune is played back to front
        await Q.sleep(700);
      }
      if (!R().open) return 'tunes not accepted'; await Q.use('door');
    },
    async shelf() { for (let i = 0; i < 4; i++) await Q.use('endR'); await Q.until(() => R().debug().bx > -.3, 15000, 'never crossed the crack'); await Q.use('endL'); await Q.until(() => R().open, 25000, 'ball never in cup ' + JSON.stringify(R().debug())); if (!R().open) return 'ball not in cup'; await Q.use('door'); },
    async gallery() {
      // v8.9: three pictures at each end, so standing back no longer shows all six. The sitter has to watch one end.
      const fix = async L => { for (const i of L) if (th('pic' + i).tilt) await Q.use('pic' + i); };
      await fix([0, 1, 2, 3, 4, 5]); Q.goto({ x: 0, z: 7.4 }); G.yaw = 0; G.pitch = 0; await Q.frames(3); await Q.sleep(400); await Q.blink();
      if (R().open) return 'opened by standing back, without the sitter';
      await fix([3, 4, 5]); Q.goto({ x: 0, z: 7.2 }); await Q.gaze('sitter', { move: false }); await Q.blink();
      let d = R().debug(); if (!(d.f[1] > .5)) return 'sitter not facing south ' + JSON.stringify(d); if (d.sees.slice(3).join('') !== '111') return 'sitter cannot see the south three ' + JSON.stringify(d);
      await fix([3, 4, 5]); await fix([0, 1, 2]); Q.goto({ x: .4, z: 2.6 }); G.yaw = 0; G.pitch = 0; await Q.frames(3); await Q.sleep(400); await Q.blink();
      if (!R().open) return 'not open ' + JSON.stringify(R().debug()); await Q.use('door');
    },
    async garden() {
      // v9.0: the vine stops at four joints, under the sun. Bring the blind (and the sun) down to it.
      await Q.blink(20, () => B.beats >= 7); if (R().bloom) return 'bloomed by resting alone'; if (R().debug().grown !== 4) return 'vine did not stop at four ' + JSON.stringify(R().debug());
      for (let i = 0; i < 2; i++) { await Q.gaze('blind', { move: false }); await Q.blink(.5); }
      if (!R().bloom) return 'no bloom ' + JSON.stringify(R().debug()); await Q.use('bud'); if (!G.hasKey) return 'no key from bud'; await Q.use('door');
    },
    async turn() {
      G.yaw = Math.PI; await Q.frames(3); await Q.blink(); const k = R().real; if (k < 0) return 'no door behind'; await Q.use('door' + k);
    },
    async loop() {
      for (let i = 0; i < 12 && !Q.leaving(); i++) {
        const an = G.loop ? G.loop.an : -1; await Q.use(an < 0 ? 'on' : 'back'); await Q.sleep(400);
        if (G.loop && G.loop.n >= 4) break; if (Q.leaving() && !G.loop) break;
        await Q.until(() => B.phase === 'open' && G.mode === 'play' && performance.now() / 1000 > B.forced, 15000, 'passage never refolded'); await Q.frames(3);
        if (!G.loop) break;
      }
    },
    async twelve() {
      const h = th('hatch'); Q.goto({ x: 1.2, z: .8 }); Q.face({ x: h.x, y: 2.97, z: h.z }); await Q.frames(3); await Q.blink();
      if (h.ng === 2) return 'hatch did not come back'; await Q.use('cord'); if (!R().down) return 'cord did nothing'; await Q.sleep(300); await Q.use('ladder');
    },
    async drawers() {   // v8.4: the trap: pull out an empty drawer, keep the eyes shut until the knocking stops, take the key from it
      const i = (R().debug().pos + 3) % 5; await Q.use('drawer' + i); await Q.sleep(300); if (G.hasKey) return 'key was in the drawer opened as a trap';
      await Q.blink(12, () => R().trapped); await Q.sleep(400); const d = R().debug(); if (!d.trapped || d.pos !== i) return 'key not trapped: ' + JSON.stringify(d);
      await Q.blink(4); if (R().debug().pos !== i) return 'key left the open drawer';
      await Q.use('drawer' + i); await Q.sleep(300); if (!G.hasKey) return 'key not taken from drawer ' + i; await Q.use('door');
    },
    async boiler() {   // v8.4: 11001 at the start; a blink with no valve in view flips all, a valve flips its neighbours only
      Q.face({ x: G.x, y: 1.6, z: G.z + 5 }); await Q.frames(3); await Q.blink(); if (R().debug().on !== '00110') return 'no breath: ' + JSON.stringify(R().debug());
      Q.goto({ x: -2.6, z: -2.2 }); for (const v of [1, 3, 0]) { await Q.gaze('valve' + v); await Q.blink(); }
      if (!R().open) return 'gauges not green: ' + JSON.stringify(R().debug()); await Q.sleep(900); await Q.use('door');
    },
    async lift() { await Q.use('lever'); await Q.blink(20, () => B.beats >= 1); await Q.blink(20, () => B.beats >= 2); if (!R().there) return 'not at five'; await Q.use('door'); },
    async dark() { await Q.use('key'); if (!G.hasKey) return 'no key'; await Q.blink(); if (!R().shifted) return 'door did not move'; await Q.use('door'); },   // v5.6: the door moves on the first blink after the key is taken
    async settings() {
      await Q.use('mine'); await Q.sleep(400); if (!G.seat) return 'did not sit'; await Q.gaze('far'); await Q.blink();
      if (G.z > -1.5) return 'did not cross'; G.seat = null; await Q.frames(3); await Q.use('door');
    },
    async view() {
      // v9.0: from the spot the coat stand is in the picture, and calling it from there keeps it in the picture. Call it aside first.
      const V = { x: 1.7, z: 3.4 }, D = { x: -1.3, y: 1.6, z: -5.97 }, at = async () => { G.x = V.x; G.z = V.z; Q.face(D); G.pitch = 0; await Q.frames(3); await Q.sleep(350); };
      await at(); await Q.blink(); if (R().open) return 'door made with the coat stand in the way'; if (!R().debug().spoiled) return 'spoilt picture not counted ' + JSON.stringify(R().debug());
      await at(); await Q.blink(); if (R().open) return 'door made on the second try from the spot';
      G.x = -2.2; G.z = -1.0; await Q.gaze('stand', { move: false }); await Q.blink(); if (th('stand').x > -.2) await Q.blink();
      await at(); if (R().debug().spoilt) return 'stand still in the way ' + JSON.stringify(R().debug()); await Q.blink();
      if (!R().open) return 'door not made ' + JSON.stringify(R().debug()); await Q.use('door');
    },
    async bridge() {
      const p = i => th('plank' + i);
      Q.goto({ x: -1.75, z: -1.0 }); Q.face({ x: p(1).x, y: .3, z: p(1).z }); await Q.frames(3); await Q.blink(); if (p(1).ng !== 0) return 'long plank did not come';
      Q.goto({ x: 1.45, z: -1.6 }); Q.face({ x: p(2).x, y: .3, z: p(2).z }); await Q.frames(3); await Q.blink(); if (p(2).ng !== 0) return 'last plank did not come';
      Q.goto({ x: 1.45, z: -4.4 }); if (G.z > -4) return 'could not cross, at ' + G.x + ',' + G.z; await Q.use('door');
    },
    async twin() {
      for (let r = 0; r < 3; r++) { const k = R().debug(); if (k < 0) return 'nothing odd'; await Q.use('pair' + k); if (r < 2) await Q.blink(); }
      if (!R().open) return 'not open'; await Q.use('door');
    },
    async ledger(deal) {
      const cords = R().things.filter(t => t.id === 'cord'), k = { walk: 0, forget: 1, trade: 2 }[deal || 'forget'];
      await Q.use(cords[k]); if (R().deal !== (deal || 'forget')) return 'deal not struck: ' + R().deal;
      const ten = R().tenant;
      if (k === 1) { Q.goto({ x: 0, z: 2 }); Q.face({ x: G.x + 5, y: 1.6, z: G.z }); await Q.frames(3); await Q.blink(); await Q.blink(); await Q.blink(); if (ten.ng !== 2) return 'tenant not put away'; }
      if (k === 0) { Q.goto({ x: 2.5, z: 3.0 }); await Q.until(() => Math.hypot(ten.x - G.x, ten.z - G.z) < 2.2, 12000, 'it never walked'); if (G.mode !== 'play') return 'caught'; }
      if (k === 2) { Q.goto({ x: 2.0, z: 2.5 }); await Q.blink(); if (!R().traded) return 'no trade'; if (G.mode !== 'play') return 'caught on trade'; }
      await Q.use('door');
    }
    ,
    async clocks() {
      // v5.1: only one clock stays stopped at a time. Left stopped for four beats, then the middle one for two.
      await Q.use('clock0'); await Q.sleep(300); await Q.blink(20, () => B.beats >= 4); if (R().debug().join() !== '10,12,6') note('after four beats clocks read ' + R().debug());
      await Q.use('clock1'); await Q.sleep(300); await Q.blink(20, () => B.beats >= 2); await Q.sleep(400);
      if (!R().open) return 'clocks read ' + R().debug(); await Q.use('door');
    },
    async portraits() {
      for (let i = 0; i < 3; i++) { await Q.blink(); const c = R().debug(); if (c < 0) return 'nothing changed'; await Q.use('port' + c); await Q.sleep(500); if (G.mode !== 'play') return 'caught'; }
      if (!R().open) return 'not open after three'; await Q.use('door');
    },
    async mirror() {   // v8.4: the key has no twin and will not come; fetch your own table up to the glass, its twin brings the key, then fetch the key through
      await Q.gaze('key'); await Q.blink(); if (R().came) return 'key came through from across the room';
      Q.goto({ x: -.9, z: -2.55 }); for (let i = 0; i < 6 && R().debug().key[1] < -4.5; i++) { await Q.gaze('table'); await Q.blink(); }
      if (R().debug().key[1] < -4.5) return 'twin table never reached the glass: ' + JSON.stringify(R().debug());
      await Q.gaze('key'); await Q.blink(); if (!R().came) return 'key did not come through: ' + JSON.stringify(R().debug()); await Q.use('key'); if (!G.hasKey) return 'no key'; await Q.use('door');
    },
    async safe() {
      const heard = []; for (let i = 0; i < 3; i++) { await Q.blink(4); heard.push(document.getElementById('said').textContent); }
      const d = R().debug(); note('code ' + d.code + ' said: ' + heard.join(' | ').slice(0, 200));
      for (let k = 0; k < 3; k++) { let n = 0; while (R().debug().val !== d.code[k] && n++ < 12) { await Q.use('dialR'); await Q.sleep(120); } await Q.use('dialSet'); await Q.sleep(300); }
      await Q.sleep(700); if (!R().open) return 'safe not open ' + JSON.stringify(R().debug()); await Q.use('door');
    },
    async watchers() {
      // v4.9: a fourth figure stands behind the start. Far corner from it, stare at it, let the three walk.
      Q.goto({ x: 3.1, z: 6.3 }); for (let i = 0; i < 5; i++) { Q.face({ x: -2.4, y: 1.2, z: 6.0 }); await Q.frames(3); await Q.blink(); if (G.mode !== 'play') return 'caught on blink ' + (i + 1); }
      await Q.sleep(800); if (!R().open) return 'not open ' + JSON.stringify(R().debug()); note('distances at open ' + R().debug().d); await Q.use('door');
    },
    async tide() {
      let ok = false, t0 = 0; for (let i = 0; i < 3 && !ok; i++) { Q.goto({ x: 0, z: 1.6 }); await Q.blink(20, () => R().debug() === 0); t0 = performance.now(); ok = await Q.walk({ x: 0, z: -4.4 }); if (!ok) { note('try ' + (i + 1) + ' missed, level ' + R().debug()); Q.log.splice(Q.log.findIndex(l => /^WALK blocked/.test(l)), 1); await Q.sleep(500); } }
      if (!ok) return 'did not cross in three tries, level ' + R().debug() + ' at z ' + G.z.toFixed(1); note('crossed in ' + ((performance.now() - t0) / 1000).toFixed(1) + ' s, wet ' + (R().wet || 0));
      await Q.use('door');
    },
    async wax() {
      for (const d of ['away', 'right', 'away', 'right', 'away']) { G.yaw = 0; await pourDir(d); }
      if (R().debug().join() !== '3,4') return 'ended at ' + R().debug(); await Q.use('door', { stay: true });
    },
    async books() {
      for (const p of [[1, 2], [2, 4], [3, 5], [4, 5]]) {   // v5.1: five ledgers 2 4 5 3 1, exactly four swaps allowed
        await Q.gaze('book' + p[0]); await Q.gaze('book' + p[1]); await Q.blink(); }
      await Q.sleep(600); if (R().debug().join('') !== '12345') return 'order ' + R().debug(); await Q.use('door');
    },
    async count() {
      for (let i = 0; i < 3; i++) { const n = R().debug().need; await Q.blink(30, () => B.beats >= n); await Q.sleep(400); if (R().debug().round !== i + 1 && !R().open) return 'round ' + i + ' wanted ' + n + ' beats, got ' + B.beats; }
      if (!R().open) return 'not open'; await Q.use('door');
    },
    async small() {
      // v5.5: door starts at its smallest and the figure is near. Stand at the far end with the door behind and the figure in front.
      Q.goto({ x: -1.5, z: -4.6 }); for (let i = 0; i < 4; i++) { Q.face({ x: 1.9, y: 1.2, z: -1.4 }); await Q.frames(3); await Q.blink(); if (G.mode !== 'play') return 'caught'; }
      await Q.sleep(900); if (!R().open) return 'door level ' + JSON.stringify(R().debug()); note('fig ended ' + R().debug().d + ' m away'); await Q.use('door');
    },
    async sun() {
      for (const i of [0, 1, 3]) { await Q.gaze('mir' + i); await Q.blink(); }
      await Q.sleep(1000); if (!R().open) return 'beam state ' + R().debug(); await Q.use('door');
    },
    async paper() {
      // v8.9: the watching wall shuts its eyes when faced. A straight touch must fail; a touch at the edge of the screen, facing the next wall, opens it.
      await Q.blink(); const w = R().debug().watch, c = [[0, -1], [1, 0], [0, 1], [-1, 0]], d = c[w], e = c[(w + 1) % 4];
      await Q.use('wall' + w); await Q.sleep(300); if (R().open) return 'a straight-on touch opened the wall';
      await Q.use('wall' + (w + 2) % 4); await Q.sleep(300); if (R().open) return 'the wrong wall opened';
      G.x = 1.4 * d[0] + 1.2 * e[0]; G.z = 1.4 * d[1] + 1.2 * e[1]; Q.face({ x: 3 * e[0] + 2.6 * d[0], z: 3 * e[1] + 2.6 * d[1] }, 1.5); await Q.frames(4); await Q.sleep(700);
      const dbg = R().debug(); if (dbg.facing === w) return 'still facing the watching wall'; if (!dbg.peek) return 'eyes not open while looking away ' + JSON.stringify(dbg);
      const v = S.cam.position.clone().set(2.8 * d[0] + 2.3 * e[0], 1.5, 2.8 * d[1] + 2.3 * e[1]).project(S.cam); if (Math.abs(v.x) > .95 || Math.abs(v.y) > .9) return 'watching wall not on screen ' + v.x.toFixed(2);
      const r = document.getElementById('view').getBoundingClientRect(); S.tap(r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height); await Q.frames(3);
      if (!R().open) return 'edge touch did not open it ' + JSON.stringify(R().debug()) + ' nx ' + v.x.toFixed(2); await Q.sleep(500); await Q.use('door');
    },
    async prints() {
      for (let i = 0; i < 3; i++) { await Q.blink(); if (G.mode !== 'play') return 'caught while luring'; }
      await Q.walk({ x: -2.6, z: 2 }); await Q.walk({ x: -2.3, z: -3.4 });
      for (let i = 0; i < 3; i++) { await Q.blink(); if (G.mode !== 'play') return 'caught at the dresser, blink ' + (i + 1) + ' ' + JSON.stringify(R().debug()); }
      if (R().debug().left) return 'drawers left ' + R().debug().left; await Q.use('key'); if (!G.hasKey) { await Q.use('chest'); } if (!G.hasKey) return 'no key'; await Q.use('door');
    },
    async pack() {
      for (const d of ['right', 'away', 'right', 'towards', 'left']) { G.yaw = 0; await pourDir(d); }
      await Q.sleep(600); if (!R().open) return 'crates at ' + JSON.stringify(R().debug()); await Q.use('door');
    },
    async warm() {   // v8.4: the trunk stands on the spot; fetch it off, then rest on the spot
      const d = R().debug(), sp = { x: d.sp[0], z: d.sp[1] }, k = Math.hypot(sp.x, sp.z) || 1, near = { x: sp.x - sp.x / k * 1.5, z: sp.z - sp.z / k * 1.5 }, trunk = th('trunk');
      Q.goto(near); await Q.blink(); if (R().found) return 'found with the trunk still on it'; if (!R().hot) return 'not hot beside the trunk';
      for (let i = 0; i < 4 && R().debug().under; i++) { Q.goto({ x: near.x - sp.x / k * 1.2, z: near.z - sp.z / k * 1.2 }); await Q.gaze('trunk'); await Q.blink(); }
      if (R().debug().under) return 'trunk would not come off the spot'; Q.goto(sp); await Q.blink(); if (!R().found) return 'not found standing on it, trunk at ' + trunk.x.toFixed(1) + ',' + trunk.z.toFixed(1);
      await Q.use('key'); if (!G.hasKey) return 'no key'; await Q.use('door');
    },
    async hide() {   // v9.9: he is always really behind a piece: go round and touch HIM. The piece itself only giggles; a wrong piece resets the count.
      const lod = th('lodger'); await Q.blink(); let at = R().debug().at; if (!lod.node.visible) return 'he is not there to be seen';
      await Q.use('pc' + at); await Q.sleep(300); if (R().debug().found !== 0) return 'touching the piece counted as a find';
      await Q.use('lodger'); await Q.sleep(400); if (R().debug().found !== 1) return 'first find failed at piece ' + at;
      for (let i = 2; i <= 3; i++) { await Q.gaze('pc' + (at + 1) % 5); await Q.blink(); const d = R().debug(); if (!d.forced || d.at !== (at + 4) % 5) return 'he was not forced: at ' + d.at + ' from ' + at; at = d.at;
        if (!lod.node.visible || Math.hypot(lod.x - d.pos[0], lod.z - d.pos[1]) > .1) return 'he vanished on hide ' + i; await Q.use('lodger'); await Q.sleep(400); if (R().debug().found !== i) return 'find ' + i + ' failed'; }
      if (!R().open) return 'not open'; await Q.use('door');
    },
    async sizes() {
      G.pitch = .6; await Q.frames(3); await Q.blink(); if (R().debug().level !== 2) return 'did not grow'; await Q.use('key'); if (!G.hasKey) return 'no key when tall';
      for (let i = 0; i < 2; i++) { G.pitch = -.6; await Q.frames(3); await Q.blink(); } if (R().debug().level !== 0) return 'did not shrink: ' + R().debug().level; await Q.use('door');
    },
    async dry() {
      const ten = R().tenant, safe = () => Math.hypot(ten.x - G.x, ten.z - G.z);
      for (const p of [{ x: 2.2, z: 2 }, { x: 2.2, z: -6.5 }, { x: 0, z: -7.6 }]) { await Q.walk(p); if (G.mode !== 'play') return 'caught going out ' + JSON.stringify(R().debug()); }
      await Q.until(() => B.phase === 'open' && G.mode === 'play', 4000); await Q.use('key', { stay: true }); if (!G.hasKey) return 'no key at ' + G.x.toFixed(1) + ',' + G.z.toFixed(1);
      const side = ten.x > 0 ? -2.2 : 2.2; for (const p of [{ x: side, z: G.z }, { x: side, z: 2.5 }, { x: 0, z: 3.6 }]) { await Q.walk(p); if (G.mode !== 'play') return 'caught coming back ' + JSON.stringify(R().debug()); }
      note('forced blinks ' + R().debug().forced + ', tenant ' + safe().toFixed(1) + ' m at the end'); await Q.until(() => B.phase === 'open' && G.mode === 'play', 4000); await Q.use('door', { stay: true });
    },
    async late() {
      Q.goto({ x: 2.2, z: 1.5 }); await Q.blink(); Q.goto({ x: 0, z: -2.2 }); await Q.blink(); Q.goto({ x: -1, z: 0 }); await Q.blink(); if (!R().debug().held) return 'reflection did not take the key ' + JSON.stringify(R().debug());
      Q.goto({ x: -1.9, z: 2.0 }); await Q.blink(); if (!R().debug().through) return 'key not posted ' + JSON.stringify(R().debug()); await Q.use('key'); if (!G.hasKey) return 'no key from the tray'; await Q.use('door');
    },
    async echo() {
      Q.goto({ x: -1.9, z: 2.6 }); await Q.blink(); Q.goto({ x: 0, z: .7 }); await Q.blink(); if (!R().debug().open[0]) return 'first gate shut ' + JSON.stringify(R().debug());
      if (!await Q.walk({ x: 0, z: -.4 })) return 'could not pass gate one'; Q.goto({ x: 1.9, z: -2.2 }); await Q.blink(); Q.goto({ x: 0, z: -4.3 }); await Q.blink(); if (!R().debug().open[1]) return 'second gate shut ' + JSON.stringify(R().debug());
      if (!await Q.walk({ x: 0, z: -5.4 })) return 'could not pass gate two'; await Q.use('door');
    }
    ,
    // Crease rooms (v7.2): touch each dotted line, then shut the eyes
    async dotted() {   // v9.13: all in view; two creases at most. Wrong first (both holes at once loses the key), let it out at the seam, then each hole on its own
      if (R().debug().want.join('') !== '00000') return 'does not start open: ' + JSON.stringify(R().debug());
      for (const id of ['crease0', 'crease1', 'crease4']) { if (!await Q.use(id, { stay: true })) return 'could not crease ' + id; await Q.sleep(150); }
      if (R().debug().on.join() !== '1,4') return 'third crease did not smooth the oldest: ' + JSON.stringify(R().debug()); await Q.blink();
      if (R().debug().want.join('') !== '01110') return 'wide fold wrong: ' + JSON.stringify(R().debug()); await Q.sleep(1600);
      await Q.use('door', { stay: true }); if (G.hasKey || S.room !== R()) return 'door opened without the key';
      if (!await Q.use('crease1', { stay: true })) return 'could not crease the seam'; await Q.blink(); await Q.sleep(1600);
      if (R().debug().want.join('') !== '00000') return 'seam not let out: ' + JSON.stringify(R().debug());
      for (const id of ['crease1', 'crease2']) { if (!await Q.use(id, { stay: true })) return 'could not crease ' + id; await Q.sleep(150); }
      await Q.blink(); if (R().debug().want.join('') !== '01000') return 'first hole not folded: ' + JSON.stringify(R().debug());
      await Q.sleep(1600); await Q.use('key'); if (!G.hasKey) return 'no key';
      for (const id of ['crease3', 'crease4']) { if (!await Q.use(id, { stay: true })) return 'could not crease ' + id; await Q.sleep(150); }
      await Q.blink(); if (R().debug().want.join('') !== '01010') return 'second hole not folded: ' + JSON.stringify(R().debug());
      await Q.sleep(1600); await Q.use('door');
    },
    async flat() {
      const fold = async (i, want) => { Q.goto({ x: [0, -1.4][i], z: [1.2, -3.2][i] }); await Q.frames(3); if (!await Q.use('creasem' + i, { stay: true })) return 'could not crease the figure ' + i; await Q.sleep(150); await Q.blink(); await Q.sleep(700); return R().debug().flat === want ? null : 'flat is ' + R().debug().flat + ' after figure ' + i; };
      let f = await fold(0, true); if (f) return f; f = await fold(1, false); if (f) return f; await Q.use('key'); if (!G.hasKey) return 'no key';
      f = await fold(1, true); if (f) return f; f = await fold(0, false); if (f) return f; await Q.use('door');
    },
    async torn() {
      const plan = [[1, 3], [1, 3], [3, 4], [1, 3]];
      for (const pr of plan) {
        for (const b of pr) { if (!await Q.use('creasec' + b, { stay: true })) return 'could not crease line ' + b; await Q.sleep(150); }
        if (R().debug().on.join() !== pr.join()) return 'creases not set: ' + JSON.stringify(R().debug());
        if (!await Q.gaze('tenR', { move: false })) return 'could not look at the right half'; if (R().debug().last !== 'tenR') return 'not looking at tenR: ' + JSON.stringify(R().debug());
        await Q.blink(); await Q.sleep(900);
      }
      if (!R().debug().whole) return 'door not whole: ' + JSON.stringify(R().debug()); await Q.use('door');
    },
    // Fold rooms: touch the tab, look at it, shut the eyes
    async pleat() {
      // v9.0: the key hangs in the hole, out of reach from the near side, and is folded away with it. Cross, then smooth the pleat out from the far side.
      await Q.use('key'); if (G.hasKey) return 'key reached from the near side';
      if (!await pickTab('tab2')) return 'could not choose the tab over the hole'; await Q.blink(); if (!R().debug().want[2]) return 'hole not pleated: ' + JSON.stringify(R().debug());
      if (!th('key').gone) return 'key not folded away with the hole';
      await Q.walk({ x: 1.2, z: G.z - 2.6 }); if (!await pickTab('tab2')) return 'could not choose the hole tab from the far side'; await Q.blink();
      if (R().debug().want[2]) return 'hole still pleated: ' + JSON.stringify(R().debug());
      await Q.use('key'); if (!G.hasKey) return 'no key ' + JSON.stringify(R().debug()); await Q.use('door');
    },
    async half() {
      if (!await pickTab('tab1')) return 'could not choose the middle crease'; await Q.blink(); const d = R().debug(); if (d.ten !== 'gone' || d.key < -1) return 'after fold ' + JSON.stringify(d);
      await Q.use('key'); if (!G.hasKey) return 'no key'; await Q.use('door');
    },
    async steps() {
      if (!await pickTab('tab0')) return 'could not choose the tab'; await Q.blink(); if (!R().debug().up) return 'stairs did not fold up';
      Q.goto({ x: 1.8, z: -2.6 }); if (R().debug().h < 1.3) return 'could not climb, height ' + R().debug().h; await Q.sleep(1500); await Q.use('key', { stay: true }); if (!G.hasKey) return 'no key on the ledge';
      Q.goto({ x: 0, z: 2.6 }); if (R().debug().h > 0) return 'could not come down'; await Q.sleep(1500);
      if (!await pickTab('tab0')) return 'could not choose the tab again'; await Q.blink(); if (R().debug().up) return 'stairs did not fold flat'; await Q.use('door');
    },
    async origami() {
      for (const k of ['V', 'M', 'V']) { if (!await pickTab('tab' + k)) return 'could not choose ' + k; await Q.blink(); }
      if (R().debug().cur !== 'key') return 'made ' + R().debug().cur; await Q.use('paper'); if (!G.hasKey) return 'no key'; await Q.use('door');
    }
    ,
    async solve() {
      for (const d of 'RRUURUUR') { G.yaw = d === 'R' ? -Math.PI / 2 : 0; G.pitch = 0; await Q.frames(3); await Q.blink(); }
      if (R().debug().join() !== '4,4') return 'ended on square ' + R().debug(); await Q.use('door', { stay: true });
    }
    ,
    // Eyes Narrow Shut: narrow once at the door to see it; then for each piece aim at a carrier, narrow, let go still aiming, and take it
    async narrow() {
      const door = th('door'); Q.goto({ x: 1.6, z: -2.4 }); Q.face({ x: door.x, y: 1.25, z: door.z }); await Q.frames(3); await Q.blink(2.5);
      if (!R().debug().seen) return 'door not seen through narrowed eyes';
      for (let i = 0; i < 3; i++) { const c = R().debug().carry[0], t = th('hood' + c); Q.goto({ x: t.x, z: t.z }, 1.0); Q.face({ x: t.x, y: 1.25, z: t.z }); await Q.frames(3); await Q.blink(2); await Q.sleep(300);
        if (R().debug().carry.indexOf(c) < 0) return 'carrier ' + c + ' passed its piece on while watched: ' + R().debug().carry; await Q.use('hood' + c, { stay: true }); await Q.sleep(400); if (G.mode !== 'play') return 'caught'; if (R().debug().got !== i + 1) return 'piece ' + (i + 1) + ' not taken ' + JSON.stringify(R().debug()); }
      if (!G.hasKey) return 'no key ' + JSON.stringify(R().debug()); await Q.use('door');
    },
    // The Concertina: fold C, B, A, then take the three pieces from the nearest square
    async fan() {
      for (const k of [2, 1, 0]) { if (!await pickTab('tab' + k)) return 'could not choose ' + k; await Q.blink(); await Q.sleep(600); }
      const d = R().debug(); if (d.pos.join() !== '0,0,0') return 'pieces at ' + d.pos; for (let i = 0; i < 3; i++) await Q.use('bit' + i); if (!G.hasKey) return 'no key'; await Q.use('door');
    },
    // Catatonic: blink, then pet whichever cat the room says moved, three times
    async catatonic() {
      for (let i = 0; i < 3; i++) { await Q.blink(); await Q.sleep(300); await Q.use('puss' + R().debug().moved); }
      if (!G.hasKey) return 'no key ' + JSON.stringify(R().debug()); await Q.use('door');
    },
    // Blink Floyd: rainbow on the gap for two blinks, on the pig for three, take the key, on the gap for two more, then through
    async floyd() {
      const aim = async k => { while (R().aim !== k) { await Q.use('prism', { stay: true }); await Q.sleep(150); } };
      await aim(1); await Q.blink(); await Q.blink(); await aim(2); await Q.blink(); await Q.blink(); await Q.blink(); await Q.use('pig'); if (!G.hasKey) return 'no key ' + JSON.stringify(R().debug());
      await aim(1); await Q.blink(); await Q.blink(); if (R().debug().n > 1) return 'gap still shut ' + JSON.stringify(R().debug()); await Q.use('door');
    },
    // The Fold-In: tuck away A, then C, then E (C first would make the Tenant whole)
    async foldin() {
      for (const k of [0, 2, 4]) { if (!await pickTab('tab' + k)) return 'could not choose ' + k; await Q.blink(); await Q.sleep(600); if (G.mode !== 'play') return 'caught after ' + k; }
      if (!R().debug().whole) return 'no door ' + JSON.stringify(R().debug()); await Q.use('door');
    },
    // The Paper Path: fold D, C, B; the door lands on the nearest square with the Tenant behind it
    async path() {
      for (const k of [3, 2, 1]) { if (!await pickTab('tab' + k)) return 'could not choose ' + k; await Q.blink(); await Q.sleep(600); if (G.mode !== 'play') return 'caught after ' + k; }
      if (!R().debug().won) return 'not whole ' + JSON.stringify(R().debug()); await Q.use('door');
    },
    // The Folded Map: east drops the Tenant down the hole, then north and west bring the key in
    async map() {
      for (const k of ['E', 'N', 'W']) { if (!await pickTab('tab' + k)) return 'could not choose ' + k; await Q.blink(); await Q.sleep(600); if (G.mode !== 'play') return 'caught after ' + k + ' ' + JSON.stringify(R().debug()); }
      const d = R().debug(); if (String(d.key) !== '1,1') return 'key at ' + d.key; await Q.use('key'); if (!G.hasKey) return 'no key'; await Q.use('door');
    }
  };
})();
