/* BlinkFold: offline play.
   Keeps one complete, verified copy of the game on the device, so the Home Screen app starts with no signal.
   Works with update.js and version.json (stamped by tools/stamp.js on every deploy):
   - a build is downloaded whole into its own cache, each file checked against the stamp, and only then marked complete;
   - pages are always served from the newest complete build, so files from two builds are never mixed;
   - version.json is never cached: online, update.js sees a new stamp, asks this worker to fetch that build, then reloads
     at a safe moment; offline, the poll fails quietly and the game carries on from the saved copy.
   The web fonts (Google Fonts) are saved too, in their own cache. */
'use strict';
const BUILD = 'blinkfold-build-', FONTS = 'blinkfold-fonts-1', VOICE = 'blinkfold-voice-1';
const SCOPE = self.registration.scope, MARK = SCOPE + '__complete__';
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];
let memo = null;   // the cache pages are served from (forgotten whenever a new build completes)

async function sha256(buf) {
  if (!(self.crypto && crypto.subtle)) return null;
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
  let s = ''; for (const b of d) s += b.toString(16).padStart(2, '0'); return s;
}
const urlOf = f => f === 'index.html' ? SCOPE : new URL(f, SCOPE).href;

// The newest build that finished downloading, or null. Chosen by its stamp time, never by the order the device lists its caches in
// (v9.4.1: if a device listed an older build first, the page reloaded into the old copy, saw the new stamp, and reloaded again forever).
async function active() {
  if (memo) return memo;
  let best = null;
  for (const n of (await caches.keys()).filter(n => n.startsWith(BUILD))) {
    const c = await caches.open(n), m = await c.match(MARK); if (!m) continue;
    let d = {}; try { d = await m.json(); } catch (e) { }
    const t = Date.parse(d.built || '') || 0;
    if (!best || t >= best.t) best = { name: n, cache: c, version: d.version || n.slice(BUILD.length), t };
  }
  return (memo = best);
}
// A build that has just been saved (or was already saved) is the one pages get from now on: the reload that follows must land in it.
async function use(name, version) { memo = { name, cache: await caches.open(name), version, t: Date.now() }; }

const jobs = {};
// Download one build whole. Resolves when it is saved and verified; throws if any file is missing or does not match the stamp yet.
function precache(v) {
  if (!v || !v.version || !v.files) return Promise.reject(new Error('no stamp'));
  const name = BUILD + v.version;
  if (jobs[name]) return jobs[name];
  return (jobs[name] = (async () => {
    try {
      if (await caches.has(name)) { const c = await caches.open(name); if (await c.match(MARK)) { await use(name, v.version); return; } await caches.delete(name); }
      const got = await Promise.all(Object.keys(v.files).map(async f => {
        const r = await fetch(urlOf(f), { cache: 'reload' });
        if (!r.ok) throw new Error(f + ' ' + r.status);
        const buf = await r.arrayBuffer(), h = await sha256(buf);
        if (h && h !== v.files[f]) throw new Error(f + ' does not match the stamp yet');
        const headers = new Headers(); const t = r.headers.get('content-type'); if (t) headers.set('content-type', t);
        return [urlOf(f), new Response(buf, { status: 200, headers })];
      }));
      const c = await caches.open(name);
      await Promise.all(got.map(g => c.put(g[0], g[1])));
      await c.put(MARK, new Response(JSON.stringify({ version: v.version, built: v.built || null }), { headers: { 'content-type': 'application/json' } }));
      await use(name, v.version);
      saveFonts(c).catch(() => { });
    } finally { delete jobs[name]; }
  })());
}
// Drop every build but the one in use. Called when a page is (re)loaded, so a running page never loses its files.
async function prune(keep) {
  for (const n of await caches.keys()) if (n.startsWith(BUILD) && n !== keep && !jobs[n]) await caches.delete(n);
}

// Fonts: best effort. Reads the stylesheet link out of the saved page, saves the stylesheet and every font file it names.
async function saveFonts(c) {
  const page = await c.match(SCOPE); if (!page) return;
  const html = await page.text(), fc = await caches.open(FONTS);
  const links = html.match(/https:\/\/fonts\.googleapis\.com\/css2?[^"'\s>]+/g) || [];
  for (const raw of links) {
    const link = raw.replace(/&amp;/g, '&');
    let r = await fc.match(link);
    if (!r) { r = await fetch(link); if (!r.ok) continue; await fc.put(link, r.clone()); }
    const css = await r.text(), files = css.match(/https:\/\/fonts\.gstatic\.com\/[^)"'\s]+/g) || [];
    await Promise.all(files.map(async u => { if (await fc.match(u)) return; const f = await fetch(u); if (f.ok) await fc.put(u, f); }));
  }
}
async function font(q) {
  const fc = await caches.open(FONTS), hit = await fc.match(q.url);
  if (hit) return hit;
  const r = await fetch(q);
  if (r.ok || r.type === 'opaque') fc.put(q.url, r.clone()).catch(() => { });
  return r;
}

// The Natural House voice: each recording is named by its own hash, so a saved copy never goes stale. Saved the first time it is fetched
// (only when that voice is chosen), so it also plays offline afterwards; an older recording of the same room is dropped.
async function voice(q, u) {
  const vc = await caches.open(VOICE), hit = await vc.match(u.href);
  if (hit) return hit;
  const r = await fetch(q);
  if (r.ok) {
    const room = u.pathname.split('/').pop().split('.')[0];
    vc.put(u.href, r.clone()).then(async () => { for (const k of await vc.keys()) { const p = new URL(k.url).pathname.split('/').pop(); if (k.url !== u.href && p.split('.')[0] === room) await vc.delete(k); } }).catch(() => { });
  }
  return r;
}

async function serve(e, u) {
  const q = e.request, a = await active();
  if (!a) return fetch(q);
  const home = q.mode === 'navigate' || u.href.split(/[?#]/)[0] === SCOPE || u.pathname === new URL('index.html', SCOPE).pathname;
  if (q.mode === 'navigate') e.waitUntil(prune(a.name));
  const hit = await a.cache.match(home ? SCOPE : u.origin + u.pathname);
  return hit || fetch(q);
}

self.addEventListener('install', e => {
  self.skipWaiting();
  // Try to save the current build straight away. If the deploy is half-way (stamp and files disagree), carry on anyway:
  // update.js asks again on its next check.
  e.waitUntil(fetch(new URL('version.json', SCOPE).href + '?t=' + Date.now(), { cache: 'no-store' })
    .then(r => r.ok ? r.json() : null).then(v => v && precache(v)).catch(() => { }));
});
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET') return;
  const u = new URL(q.url);
  if (u.origin !== location.origin) { if (FONT_HOSTS.indexOf(u.hostname) >= 0) e.respondWith(font(q)); return; }
  if (!u.href.startsWith(SCOPE)) return;
  if (/\/version\.json$/.test(u.pathname)) return;                 // always from the network: this is how updates are noticed
  if (q.cache === 'reload' || q.cache === 'no-store') return;      // explicit refetches go to the network
  if (/\/voice\/[^/]+\.mp3$/.test(u.pathname)) { e.respondWith(voice(q, u)); return; }
  e.respondWith(serve(e, u));
});

// update.js talks to the worker here. Replies go back on the port it sends.
self.addEventListener('message', e => {
  const d = e.data || {}, port = e.ports && e.ports[0]; if (!port) return;
  if (d.type === 'precache') e.waitUntil(precache(d.v).then(() => port.postMessage({ ok: true }), err => port.postMessage({ ok: false, error: String(err && err.message || err) })));
  else if (d.type === 'version') e.waitUntil(active().then(a => port.postMessage({ ok: true, version: a ? a.version : null }), () => port.postMessage({ ok: false })));
});
