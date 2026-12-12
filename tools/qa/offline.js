// Offline play (sw.js). Needs a stamped copy of the game served on 8766 and writable at /tmp/site:
//   rm -rf /tmp/site && mkdir /tmp/site && git archive HEAD | tar -x -C /tmp/site && (cd /tmp/site && node tools/stamp.js && python3 -m http.server 8766 &)
const { chromium } = require('playwright'); const { execSync } = require('child_process'); const fs = require('fs');
const say = (ok, name, d) => console.log((ok ? 'PASS ' : 'FAIL ') + name + (d ? ' : ' + d : ''));
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }); const page = await ctx.newPage(); const errs = []; page.on('pageerror', e => errs.push(e.message));
  let loads = 0; page.on('load', () => loads++);
  const up = () => page.waitForFunction(() => window.__shuteye && window.ShutEyeUpdate, null, { timeout: 20000 }).then(() => true, () => false);
  const state = () => page.evaluate(async () => ({ cur: ShutEyeUpdate.current, off: ShutEyeUpdate.offline, ctl: !!navigator.serviceWorker.controller, ver: __shuteye.VERSION, caches: await caches.keys(), fonts: (await (await caches.open('blinkfold-fonts-1')).keys()).length, face: document.fonts.check('16px "Abril Fatface"') }));
  const bump = () => { fs.appendFileSync('/tmp/site/art.js', '\n// bump ' + Date.now() + '\n'); execSync('node tools/stamp.js', { cwd: '/tmp/site' }); return JSON.parse(fs.readFileSync('/tmp/site/version.json', 'utf8')).version; };

  // 1. first online visit saves the game
  await page.goto('http://localhost:8766/'); await up();
  await page.waitForFunction(() => ShutEyeUpdate.offline, null, { timeout: 40000 }).catch(() => { });
  let s = await state(); say(s.off && s.ctl && s.caches.some(n => n === 'blinkfold-build-' + s.cur), 'first visit: game saved on the device', JSON.stringify(s));
  say(s.fonts > 1, 'fonts saved', s.fonts + ' files');
  const v0 = s.cur;

  // 2. no signal: the app still starts and plays
  await ctx.setOffline(true); const e0 = errs.length;
  await page.reload().catch(() => { }); let ok = await up(); s = ok ? await state() : {};
  say(ok && s.cur === v0 && errs.length === e0, 'offline: reload starts the game from the saved copy', JSON.stringify(s));
  say(!!s.face, 'offline: web fonts still drawn');
  await page.goto('http://localhost:8766/index.html').catch(() => { }); ok = await up(); say(ok, 'offline: index.html address works too');
  if (ok) { await page.tap('#begin'); await page.waitForTimeout(300); await page.tap('#clockin').catch(() => { }); await page.waitForTimeout(1500); const m = await page.evaluate(() => __shuteye.G.mode); say(m !== 'title', 'offline: a shift starts', 'mode ' + m); }
  const l0 = loads; await page.waitForTimeout(34000);
  say(loads === l0 && errs.length === e0, 'offline: update polling fails quietly (no reload, no errors)', 'loads ' + loads + ' errors ' + (errs.length - e0));

  // 3. back online with a new build: picked up, reloaded, and the new build is the one saved
  await page.goto('http://localhost:8766/').catch(() => { }); await up();
  const v1 = bump(); await ctx.setOffline(false); const l1 = loads;
  await page.evaluate(() => window.dispatchEvent(new Event('online'))); await page.waitForTimeout(20000); ok = await up(); s = await state();
  say(loads > l1 && s.cur === v1, 'online again: new build downloaded and reloaded', v0 + ' -> ' + s.cur + ' (stamp ' + v1 + ')');
  const bumped = await page.evaluate(() => fetch('art.js').then(r => r.text()).then(t => /\/\/ bump \d+\s*$/.test(t)));
  say(bumped, 'the reloaded page runs the new files');
  say(s.caches.filter(n => n.startsWith('blinkfold-build-')).length === 1, 'old saved copy removed', s.caches.join(','));
  await ctx.setOffline(true); await page.reload().catch(() => { }); ok = await up(); s = ok ? await state() : {};
  say(ok && s.cur === v1, 'offline after the update: starts on the new build', JSON.stringify(s));

  // 4. a half-published deploy (files changed, stamp disagrees) is never saved or used
  await ctx.setOffline(false);
  const good = fs.readFileSync('/tmp/site/version.json', 'utf8'); const j = JSON.parse(good); j.version = 'deadbeef0000'; j.files['art.js'] = '0'.repeat(64); fs.writeFileSync('/tmp/site/version.json', JSON.stringify(j));
  const l2 = loads; await page.evaluate(() => window.dispatchEvent(new Event('online'))); await page.waitForTimeout(20000); s = await state();
  say(loads === l2 && s.cur === v1 && !s.caches.some(n => /deadbeef/.test(n)), 'mismatched stamp: no reload, nothing saved', JSON.stringify(s.caches));
  fs.writeFileSync('/tmp/site/version.json', good);
  const l3 = loads; await page.waitForTimeout(20000); say(loads === l3, 'no reload loop on an unchanged build', 'loads ' + loads);
  console.log(errs.length ? 'ERRORS ' + errs.join('|') : 'no page errors'); await b.close();
})();
