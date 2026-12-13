const { newPage, begin, OUT, IDS } = require('./run.js'); const { chromium } = require('playwright');
const say = (ok, name, d) => console.log((ok ? 'PASS ' : 'FAIL ') + name + (d ? ' : ' + d : ''));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const { page, errs, ctx } = await newPage(b); await begin(page);
  // --- spare doors and moths, every room that has one
  const sec = await page.evaluate(async () => { const o = []; localStorage.removeItem('shuteye.v1'); QA.G.moths = {};
    for (let ix = 0; ix < QA.S.ROOMS.length; ix++) { await QA.start(ix); const R = QA.S.room, L = (R.odds || []).filter(e => e.secret); if (!L.length) continue;
      for (const e of L) { const res = []; for (let k = 0; k < e.spots.length; k++) { /* each spot it can appear at */ }
        e.m.visible = true; const d = e.m.userData.thing; const before = Object.keys(QA.G.moths).length; QA.log.length = 0;
        let ok = await QA.use(d); const cap1 = document.getElementById('caption').textContent; await QA.sleep(500); ok = ok && await QA.use(d); await QA.sleep(200); const cap2 = document.getElementById('caption').textContent;
        o.push((ix + 1) + ' ' + R.id + ': ' + cap1.slice(0, 40) + ' | ' + cap2.slice(0, 40) + ' | moths ' + before + '->' + Object.keys(QA.G.moths).length + (QA.log.length ? ' !! ' + QA.log.join('; ') : '')); } }
    return o; });
  sec.forEach(l => console.log('  ' + l)); const moths = await page.evaluate(() => Object.keys(QA.G.moths).length); say(moths === 15, 'moths collected from spare doors (twelve doors has its own)', moths + ' of 16');
  // each spare-door spot: is it reachable and not hidden behind furniture?
  const spots = await page.evaluate(async () => { const o = [];
    for (let ix = 0; ix < QA.S.ROOMS.length; ix++) { await QA.start(ix); const R = QA.S.room, L = (R.odds || []).filter(e => e.secret);
      for (const e of L) for (let k = 0; k < e.spots.length; k++) { const s = e.spots[k]; e.m.position.set(s[0], s[1], s[2]); e.m.rotation.y = s[3] || 0; e.m.visible = true; QA.log.length = 0; const d = e.m.userData.thing; G0 = { x: QA.G.x, z: QA.G.z };
        const p = { x: s[0], z: s[2] }, cells = QA.reach().filter(c => Math.hypot(c.x - p.x, c.z - p.z) <= d.reach * .92); if (!cells.length) o.push((ix + 1) + ' ' + R.id + ' spot ' + k + ' [' + s[0] + ',' + s[2] + '] out of reach'); } }
    return o; });
  say(!spots.length, 'every spare-door spot can be reached', spots.join(' ; '));
  // --- caught: parlour, let it come all the way
  let r = await page.evaluate(async () => { await QA.start(2); const ten = QA.S.room.tenant; QA.goto({ x: 0, z: -2.3 }); const c0 = QA.G.caught; for (let i = 0; i < 4 && QA.G.mode === 'play'; i++) { await QA.gaze(ten); await QA.blink(); }
    const m1 = QA.G.mode; await QA.until(() => QA.G.mode === 'play' && QA.B.phase === 'open' && performance.now() / 1000 > QA.B.forced, 15000, 'never recovered'); return { m1, caught: QA.G.caught - c0, ix: QA.G.ix, x: QA.G.x, z: QA.G.z, tz: QA.S.room.tenant.z, wrong: QA.G.wrong, log: QA.log.slice() }; });
  say(r.m1 !== 'play' && r.caught === 1 && r.ix === 2 && r.tz < -3, 'caught in the Parlour: room folds back, play resumes', JSON.stringify(r));
  // --- bridge: stand on a plank that goes
  r = await page.evaluate(async () => { await QA.start(27); QA.goto({ x: -1.75, z: -.5 }); QA.face({ x: QA.G.x, y: 1.6, z: QA.G.z + 5 }); await QA.frames(3); await QA.blink(); await QA.blink(); const m1 = QA.G.mode;
    await QA.until(() => QA.G.mode === 'play' && QA.B.phase === 'open' && performance.now() / 1000 > QA.B.forced, 15000, 'never recovered'); return { m1, z: QA.G.z, fell: QA.S.room.fell, log: QA.log.slice() }; });
  say(r.m1 === 'caught' && r.z > 1 && r.fell, 'bridge: falling folds you back to the edge', JSON.stringify(r));
  // --- gentle switched on from the pause menu in a dawn room
  r = await page.evaluate(async () => { await QA.start(10); document.getElementById('btnMenu').click(); await QA.sleep(200); document.getElementById('optGentle').click(); await QA.sleep(300); const m1 = QA.G.mode; await QA.until(() => QA.G.mode === 'play' && QA.B.phase === 'open', 8000, 'never came back'); const o = { m1, gentle: QA.G.opts.gentle, menuOn: document.getElementById('menu').classList.contains('on'), ix: QA.G.ix, mode: QA.G.mode }; document.getElementById('btnMenu').click(); await QA.sleep(200); document.getElementById('optGentle').click(); await QA.until(() => QA.G.mode === 'play' && QA.B.phase === 'open', 8000, 'never came back 2'); o.gentle2 = QA.G.opts.gentle; o.log = QA.log.slice(); return o; });
  say(r.gentle && !r.menuOn && r.mode === 'play' && r.ix === 10 && !r.gentle2, 'Gentle toggled in play at dawn: room refolds, play resumes', JSON.stringify(r));
  // gentle in a DAY room (look does not change): menu must stay sensible
  r = await page.evaluate(async () => { await QA.start(0); document.getElementById('btnMenu').click(); await QA.sleep(200); document.getElementById('optGentle').click(); await QA.sleep(500); const o = { mode: QA.G.mode, menuOn: document.getElementById('menu').classList.contains('on'), txt: document.getElementById('optGentle').textContent }; document.getElementById('optGentle').click(); await QA.sleep(200); document.querySelector('#menu [data-close]').click(); await QA.sleep(200); o.mode2 = QA.G.mode; return o; });
  say(r.mode === 'pause' && r.menuOn && r.txt === 'On' && r.mode2 === 'play', 'Gentle toggled in a day room: menu stays, play resumes on close', JSON.stringify(r));
  // --- menu opened in the moment of being caught
  r = await page.evaluate(async () => { await QA.start(2); const ten = QA.S.room.tenant; QA.goto({ x: 0, z: -2.3 }); for (let i = 0; i < 4 && QA.G.mode === 'play'; i++) { await QA.gaze(ten); await QA.blink(); }
    document.getElementById('btnMenu').click(); await QA.sleep(9000); const o = { mode: QA.G.mode, phase: QA.B.phase, menuOn: document.getElementById('menu').classList.contains('on') }; document.querySelector('#menu [data-close]').click(); await QA.sleep(300); o.mode2 = QA.G.mode; return o; });
  say(!(r.menuOn && r.mode === 'play'), 'menu opened while being caught does not leave the game running under the menu', JSON.stringify(r));
  // --- tap far away walks there and uses it (real tap on the canvas)
  await page.evaluate(async () => { await QA.start(0); QA.G.yaw = 0; QA.G.pitch = 0; const d = QA.thing('door'); QA.face(QA.centre(d)); await QA.frames(3); });
  const pt = await page.evaluate(() => { const v = QA.centre(QA.thing('door')).project(QA.S.cam), r = document.getElementById('view').getBoundingClientRect(); return { x: r.left + (v.x + 1) / 2 * r.width, y: r.top + (1 - v.y) / 2 * r.height }; });
  await page.touchscreen.tap(pt.x, pt.y); await page.waitForTimeout(3500); r = await page.evaluate(() => ({ cap: document.getElementById('caption').textContent, x: QA.G.x, z: QA.G.z }));
  say(/Locked/.test(r.cap), 'tap a far door: walks over and tries it', JSON.stringify(r));
  // --- whole-shift restart and room restart from the menu
  r = await page.evaluate(async () => { await QA.start(6); QA.G.blinks = 7; document.getElementById('btnMenu').click(); await QA.sleep(200); document.getElementById('optRoom').click(); await QA.until(() => QA.G.mode === 'play' && QA.B.phase === 'open', 8000, 'restart room'); const a = { ix: QA.G.ix, mode: QA.G.mode }; document.getElementById('btnMenu').click(); await QA.sleep(200); document.getElementById('optNight').click(); await QA.sleep(200); if (QA.G.mode !== 'pause' || !document.getElementById('askReset').classList.contains('on')) throw new Error('reset did not ask first'); document.getElementById('resetYes').click(); await QA.until(() => QA.G.mode === 'play' && QA.B.phase === 'open' && QA.G.ix === 0, 8000, 'restart shift'); return { a, ix: QA.G.ix, blinks: QA.G.blinks, log: QA.log.slice() }; });
  say(r.a.ix === 6 && r.ix === 0 && r.blinks === 0, 'start room over / start shift over', JSON.stringify(r));
  // --- the end screen and Walk it again
  r = await page.evaluate(async () => { await QA.start(29); const f = await SOLVE.ledger('forget'); await QA.until(() => document.getElementById('end').classList.contains('on'), 15000, 'no end screen'); const o = { f, end: document.getElementById('end').classList.contains('on'), ver: document.getElementById('endVer').textContent, saved: JSON.parse(localStorage.getItem('shuteye.v1')).ix }; document.getElementById('again').click(); await QA.sleep(600); o.mode = QA.G.mode; o.ix = QA.G.ix; o.phase = QA.B.phase; return o; });
  say(r.end && r.mode === 'play' && r.ix === 0 && r.saved === 0, 'end screen shows, Walk it again restarts', JSON.stringify(r));
  await page.screenshot({ path: OUT + '/e-after-end.png' });
  console.log(errs.length ? 'ERRORS ' + errs.join(' | ') : 'no console errors');
  await b.close();
})();
