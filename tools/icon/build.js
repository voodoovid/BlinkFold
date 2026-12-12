const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path');
const { ICONS, NAMES } = require('./icons.js');
const cur = 'data:image/png;base64,' + fs.readFileSync(require('path').join(__dirname, '../../icons/icon-512.png') ).toString('base64');
const svg = (i, cls = '') => i < 8 ? `<svg class="${cls}" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">${ICONS[i](i * 10 + (cls ? 5 : 1) + (cls === 'x' ? 3 : 0))}</svg>` : `<img class="${cls}" src="${cur}">`;
const html = `<!doctype html><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Abril+Fatface&family=Special+Elite&display=swap" rel="stylesheet">
<style>body{margin:0;background:#15110e;color:#e6dcc3;font-family:'Special Elite',monospace;width:1200px}
h2{margin:0;padding:34px 40px 6px;font-size:34px;font-weight:400}p{margin:0;padding:0 40px 10px;font-size:20px;color:#b9ad8f}
.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:34px 30px;padding:20px 40px 30px}
.cell{position:relative}.cell svg,.cell img{display:block;width:100%;aspect-ratio:1;border-radius:22.4%;box-shadow:0 10px 30px #000a}
.num{position:absolute;left:-10px;top:-10px;width:64px;height:64px;border-radius:50%;background:#f1b765;color:#1d1712;font:400 40px 'Abril Fatface';display:flex;align-items:center;justify-content:center;box-shadow:0 3px 8px #000a}
.cap{text-align:center;font-size:21px;padding-top:12px}
.phone{margin:10px 40px 44px;border-radius:44px;padding:40px 26px 34px;background:linear-gradient(160deg,#39507a,#7a5a86 55%,#c98a6a);display:grid;grid-template-columns:repeat(9,1fr);gap:0}
.phone.lt{background:linear-gradient(160deg,#dfe7ee,#f3ead8)}
.app{text-align:center;position:relative}.app svg,.app img{width:90px;height:90px;border-radius:22.4%;display:block;margin:0 auto}
.app span{display:block;font:500 17px -apple-system,'Liberation Sans',sans-serif;color:#fff;margin-top:8px;text-shadow:0 1px 3px #0008}.lt .app span{color:#111;text-shadow:none}
.app b{display:block;font:400 22px 'Abril Fatface';color:#f1b765;margin-top:6px}.lt .app b{color:#a2472a}
#one svg{width:1024px;height:1024px;display:block}</style>
<div id="sheet"><h2>BlinkFold icon options</h2><p>1 to 8 are new. 9 is the current icon.</p>
<div class="grid">${NAMES.map((nm, i) => `<div class="cell">${svg(i)}<div class="num">${i + 1}</div><div class="cap">${nm}</div></div>`).join('')}</div>
<h2>At Home Screen size</h2><p>Shown at the size they appear on an iPhone, on a dark and a light wallpaper.</p>
${['', 'lt'].map(c => `<div class="phone ${c}">${NAMES.map((nm, i) => `<div class="app">${svg(i, c ? 'x' : 's')}<span>BlinkFold</span><b>${i + 1}</b></div>`).join('')}</div>`).join('')}</div>
<div id="one"></div>`;
(async () => {
  const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 1000 }, deviceScaleFactor: 2 });
  await p.setContent(html, { waitUntil: 'networkidle' }); await p.evaluate(() => document.fonts.ready);
  console.log(await p.evaluate(() => [...document.fonts].map(f => f.family + ':' + f.status).join(',')));
  await p.locator('#sheet').screenshot({ path: path.join(out, 'icon-options.png') });
  const pick = process.argv[3];
  if (pick) { const p1 = await b.newPage({ viewport: { width: 1024, height: 1024 }, deviceScaleFactor: 1 });
    await p1.setContent(`<link href="https://fonts.googleapis.com/css2?family=Abril+Fatface&display=swap" rel="stylesheet"><style>body{margin:0}svg{display:block;width:1024px;height:1024px}</style>${svg(pick - 1)}`, { waitUntil: 'networkidle' }); await p1.evaluate(() => document.fonts.ready);
    await p1.screenshot({ path: path.join(out, `icon-${pick}-1024.png`) }); }
  await b.close();
})();
