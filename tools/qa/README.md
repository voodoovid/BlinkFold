# Scripted playthrough (not shipped)

Plays every room in a phone-sized portrait browser the way a person would: looks at things, holds the eye button to blink, taps things where they show on screen. Needs Node and Playwright with Chromium.

    python3 -m http.server 8765          # in the repo root
    node tools/qa/run.js                 # all rooms; `node tools/qa/run.js stairs,attic` for some
    GENTLE=1 node tools/qa/run.js        # with the Gentle setting
    ARG=tilt node tools/qa/run.js stairs # Stairwell by a simulated phone lean (also ARG=keys)
    ARG=walk node tools/qa/run.js ledger # Ledger Room bargains: walk, forget, trade
    node tools/qa/edge.js                # real touch input, pause menu, chooser, reload
    node tools/qa/edge2.js               # spare doors and moths, caught, fall, Gentle in play, end screen
    node tools/qa/edge3.js               # landscape cover, iPad and small-phone sizes
    node tools/qa/wrong.js               # each room played wrong first, then finished
    node tools/qa/overlap.js             # come-and-go props and spare doors that land on other dressing
    node tools/qa/mem.js                 # graphics memory across room loads (should stay flat)
    node tools/qa/loop.js                # how visible each Passage change is (writes ./loop/*.png; run from a scratch folder)
    node tools/qa/upd.js                 # auto-update check; needs a stamped copy served on 8766 and writable at /tmp/site
    node tools/qa/offline.js             # offline play (sw.js): same setup as upd.js

`lib.js` (helpers: reachability flood fill, look, tap, blink) and `solvers.js` (one solution per room id) are injected into the page and use `window.__shuteye`. A new room needs a solver in `solvers.js` and its id in `IDS` in `run.js`, in ROOMS order. A solver returns a string when it fails; a room passes when the solver ends with the room being left.

- `hints.js`: in every room, checks that the goal hint, the House line box and the caption do not overlap after a blink.
- `aim.js`: times how long the "Aim:" goal hint takes to appear, with and without blinking first.
- `QA.walk(p)` in lib.js walks in real time at the game's 1.9 m/s (used for timed rooms: Flooded Cellar, The Long Stare, Footprints).

- Fold rooms (pleat, origami, half, steps) are solved by touching the tab, then looking at it, then blinking, so the solves hold whether a crease is chosen by touch or by gaze.
- Taps aim at a solid part of a thing (a point whose neighbours also hit it), not at a hanging thread.
- Under three parallel workers the Flooded Cellar, Lamp Room and Attic solves can miss on timing; run them alone to confirm.
