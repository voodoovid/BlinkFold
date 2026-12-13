/* ShutEye: update check.
   A Home Screen web app on iOS can sit in the background for days and wake up still running old code.
   So: every 15 seconds while visible, and whenever the app comes back to the front, fetch version.json
   (stamped on every deploy by tools/stamp.js). If it differs from the build this copy last loaded,
   download the new files, check them against the stamp, then reload, but only at a safe moment
   (title, end screen, or the dark between rooms), which the game signals through ShutEyeUpdate.safe().
   version.json is written by the Stamp version workflow; never by hand.
   Offline play: sw.js (a service worker) keeps a complete, verified copy of the game on the device. When it is running,
   it does the downloading for this script, and the page reloads into the new copy; with no signal the poll fails quietly. */
(function () {
  'use strict';
  const KEY = 'shuteye.build', EVERY = 15000, URL_ = 'version.json';
  const U = window.ShutEyeUpdate = {
    current: null,      // the build this copy is running
    ready: null,        // a newer build, downloaded and verified, waiting for a safe moment
    idle: null,         // set by the game: () => true when a reload would cost the player nothing
    beforeReload: null, // set by the game: saves progress
    onReady: null,      // set by the game: shows the "update ready" row in the pause menu
    offline: false,     // true once the running build is saved on the device for play with no signal
    check, apply, safe
  };
  if (!/^https?:$/.test(location.protocol) || !window.fetch) return;
  const get = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const set = v => { try { localStorage.setItem(KEY, v); } catch (e) { } };
  U.current = get();
  let busy = false, lastCheck = 0, failed = null, failN = 0, asked = false;
  // v9.4.1: never reload in a loop. Each reload for a build is counted for this session; after two that did not land in that build,
  // the game stays on the copy it has (the title screen kept reloading under the player's finger on an iPad Home Screen app).
  const RL = 'blinkfold.reloads';
  const rlGet = () => { try { return JSON.parse(sessionStorage.getItem(RL)) || {}; } catch (e) { return {}; } };
  const rlSet = o => { try { sessionStorage.setItem(RL, JSON.stringify(o)); } catch (e) { } };

  // The service worker (sw.js): saves the game for offline play. Absent on the very first visit and in old browsers.
  const SW = 'serviceWorker' in navigator ? navigator.serviceWorker : null;
  if (SW) { const reg = () => SW.register('sw.js').catch(() => { }); if (document.readyState === 'complete') reg(); else window.addEventListener('load', reg); }
  function ask(msg, ms) {
    return new Promise((ok, no) => {
      const w = SW && SW.controller; if (!w) return no(new Error('no worker'));
      const ch = new MessageChannel(), t = setTimeout(() => no(new Error('worker timed out')), ms);
      ch.port1.onmessage = e => { clearTimeout(t); ok(e.data || {}); };
      try { w.postMessage(msg, [ch.port2]); } catch (e) { clearTimeout(t); no(e); }
    });
  }
  // Make sure the build this copy runs is saved on the device (does nothing if it already is).
  async function keep(v) {
    if (U.offline || !(SW && SW.controller)) return;
    try { const r = await ask({ type: 'precache', v }, 120000); if (r.ok) U.offline = true; } catch (e) { }
  }

  async function sha256(buf) {
    if (!(window.crypto && crypto.subtle)) return null;   // not a secure context: skip verification
    const d = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
    let s = ''; for (const b of d) s += b.toString(16).padStart(2, '0'); return s;
  }
  // Pull every shipped file past the HTTP cache (cache:'reload' also refreshes the cached copy the reload will use),
  // and make sure what arrived is what the stamp describes. A half-propagated deploy fails here and is retried on the next poll.
  async function download(v) {
    if (SW && SW.controller) {   // the worker saves the whole build, verified, for the reload and for offline play
      const r = await ask({ type: 'precache', v }, 120000);
      if (!r.ok) throw new Error(r.error || 'worker could not save the build');
      return;
    }
    for (const f of Object.keys(v.files || {})) {
      const r = await fetch(f === 'index.html' ? './' : f, { cache: 'reload' });
      if (!r.ok) throw new Error(f + ' ' + r.status);
      const h = await sha256(await r.arrayBuffer());
      if (h && h !== v.files[f]) throw new Error(f + ' does not match the stamp yet');
    }
  }
  async function check() {
    if (busy || document.hidden || U.ready) return;
    busy = true; lastCheck = Date.now();
    try {
      // Served from the saved copy? Then that copy's build id is the one this page is running.
      if (!asked && SW && SW.controller) { asked = true; try { const a = await ask({ type: 'version' }, 4000); if (a.ok && a.version) { U.current = a.version; set(a.version); U.offline = true; } } catch (e) { } }
      const r = await fetch(URL_ + '?t=' + Date.now(), { cache: 'no-store' });
      if (!r.ok) return;
      const v = await r.json();
      if (!v || !v.version) return;
      if (!U.current) { U.current = v.version; set(v.version); await keep(v); return; }   // first run on this device: nothing to compare with
      if (v.version === U.current) { await keep(v); rlSet({}); return; }
      const rl = rlGet(); if (rl.v === v.version && rl.n >= 2) return;      // reloaded for it twice already and still not running it
      if (failed === v.version && failN >= 20) return;                     // give up on a build that never verifies
      try { await download(v); } catch (e) { failN = failed === v.version ? failN + 1 : 1; failed = v.version; return; }
      U.ready = v.version;
      if (U.onReady) try { U.onReady(v.version); } catch (e) { }
      safe();
    } catch (e) { /* offline, or no version.json here: try again later */ }
    finally { busy = false; }
  }
  function apply() {
    if (!U.ready) return;
    try { if (U.beforeReload) U.beforeReload(); } catch (e) { }
    set(U.ready);          // recorded first, so a reload can never loop on the same build
    const rl = rlGet(); rlSet({ v: U.ready, n: rl.v === U.ready ? (rl.n || 0) + 1 : 1 });
    location.reload();
  }
  function safe() { if (U.ready && (!U.idle || U.idle())) apply(); }
  const soon = () => { if (!document.hidden && Date.now() - lastCheck > 3000) check(); else if (!document.hidden) safe(); };

  setInterval(() => { if (!document.hidden) { if (U.ready) safe(); else check(); } }, EVERY);
  document.addEventListener('visibilitychange', soon);
  window.addEventListener('pageshow', soon);   // iOS restores a frozen page without reloading it
  window.addEventListener('focus', soon);
  window.addEventListener('online', soon);
  check();
})();
