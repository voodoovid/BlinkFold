const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const URL = process.env.URL || 'http://localhost:8765/index.html', OUT = process.env.OUT || require('path').join(require('os').tmpdir(), 'shuteye-qa');
fs.mkdirSync(OUT, { recursive: true });
const IDS = ['desk', 'skittles', 'kitchen', 'warm', 'hide', 'dotted', 'parlour', 'dining', 'drawers', 'hall', 'paper', 'landing', 'linen', 'gallery', 'loop', 'nine', 'stairs', 'attic', 'dark', 'count', 'box', 'view', 'twin', 'garden', 'pleat', 'flat', 'scales', 'turn', 'music', 'wax', 'origami', 'safe', 'small', 'portraits', 'twelve', 'prints', 'half', 'lift', 'steps', 'sizes', 'tide', 'mirror', 'gates', 'lamps', 'shelf', 'fan', 'pack', 'catatonic', 'clocks', 'books', 'boiler', 'floyd', 'dry', 'foldin', 'settings', 'watchers', 'torn', 'narrow', 'map', 'bridge', 'sun', 'path', 'echo', 'late', 'solve', 'ledger'];
async function newPage(browser, opts) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' }, opts || {}));
  if (process.env.NOSENSOR !== '1') await ctx.addInitScript(() => { if (window.DeviceOrientationEvent) DeviceOrientationEvent.requestPermission = () => Promise.resolve('granted'); });
  const page = await ctx.newPage(); const errs = [];
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text()); }); page.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await page.goto(URL); await page.waitForFunction(() => window.__shuteye);
  await page.addScriptTag({ path: path.join(__dirname, 'lib.js') }); await page.addScriptTag({ path: path.join(__dirname, 'solvers.js') });
  return { page, errs, ctx };
}
async function begin(page) { await page.tap('#begin'); await page.waitForTimeout(300); await page.tap('#clockin'); await page.waitForTimeout(300); }
module.exports = { newPage, begin, IDS, OUT, URL };
if (require.main === module) (async () => {
  const only = process.argv[2] ? process.argv[2].split(',') : null, gentle = process.env.GENTLE === '1', arg = process.env.ARG || null, shots = process.env.SHOTS !== '0';
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const jobs = IDS.map((id, ix) => ({ id, ix })).filter(j => !only || only.includes(j.id)), results = [];
  async function worker() {
    const { page, errs } = await newPage(browser); await begin(page);
    if (gentle) await page.evaluate(() => { __shuteye.setGentle(true, false); });
    for (let j; (j = jobs.shift());) {
      const t0 = Date.now(); errs.length = 0;
      let res;
      try {
        await page.evaluate(async ix => { await QA.start(ix); }, j.ix);
        await page.evaluate(() => { ['said', 'caption'].forEach(i => document.getElementById(i).classList.remove('on')); }); await page.waitForTimeout(shots ? 1600 : 1200); if (shots) await page.screenshot({ path: `${OUT}/${String(j.ix + 1).padStart(2, '0')}-${j.id}${gentle ? '-gentle' : ''}.png` });
        res = await page.evaluate(async ([id, arg]) => { let fail = null; try { fail = await SOLVE[id](arg); } catch (e) { fail = 'EXCEPTION ' + e.message + ' ' + (e.stack || '').split('\n')[1]; } await QA.sleep(300); const ok = !fail && QA.leaving(); return { ok, fail: fail || (ok ? null : 'did not leave: mode ' + QA.G.mode), log: QA.log.slice(), cap: document.getElementById('caption').textContent }; }, [j.id, arg]);
      } catch (e) { res = { ok: false, fail: 'RUNNER ' + e.message.split('\n')[0], log: [] }; }
      res.id = j.id; res.ix = j.ix; res.secs = ((Date.now() - t0) / 1000).toFixed(1); res.errs = errs.slice(); results.push(res);
      console.log((res.ok ? 'PASS ' : 'FAIL ') + String(j.ix + 1).padStart(2) + ' ' + j.id.padEnd(9) + res.secs + 's ' + (res.fail || '') + (res.log.length ? '\n      ' + res.log.join('\n      ') : '') + (res.errs.length ? '\n      ERR ' + res.errs.join('\n      ERR ') : ''));
    }
    await page.close();
  }
  await Promise.all([0, 1, 2].map(worker));
  await browser.close();
  console.log(results.filter(r => r.ok).length + ' of ' + results.length + ' passed');
})();
