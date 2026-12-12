// BlinkFold icon concepts. Each returns an SVG string, viewBox 0 0 512 512.
const C = { bone: '#e6dcc3', day: '#f3ead8', ink: '#1d1712', night: '#0e0b09', rust: '#a2472a', lamp: '#f1b765', dusk: '#221a2b', plum: '#2a2030', edge: '#8f8468', green: '#8fbf9f', peach: '#d98a6a' };
const DISP = "font-family:'Abril Fatface',serif";

function defs(n) {
  return `<defs>
  <filter id="sh${n}" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="3" dy="7" stdDeviation="5" flood-color="#000" flood-opacity=".45"/></filter>
  <filter id="ss${n}" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="2" dy="4" stdDeviation="2.5" flood-color="#000" flood-opacity=".4"/></filter>
  <filter id="gr${n}"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="${n}"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .09 0"/><feComposite in2="SourceGraphic" operator="in"/></filter>
  <radialGradient id="vg${n}" cx="50%" cy="45%" r="75%"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".38"/></radialGradient>
  </defs>`;
}
const grain = n => `<rect width="512" height="512" fill="#fff" filter="url(#gr${n})"/><rect width="512" height="512" fill="url(#vg${n})"/>`;
function stripes(base, stripe, line, x0 = 0, w = 512, y0 = 0, h = 512) {
  let s = `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="${base}"/>`;
  for (let x = x0 + 8; x < x0 + w; x += 64) s += `<rect x="${x}" y="${y0}" width="26" height="${h}" fill="${stripe}"/><rect x="${x - 3}" y="${y0}" width="2" height="${h}" fill="${line}"/><rect x="${x + 27}" y="${y0}" width="2" height="${h}" fill="${line}"/>`;
  return s;
}
// closed eye: a lid curve with lashes below it
function shut(cx, cy, w, col, sw, lashes = 5, len = .28) {
  const h = w * .32; let s = `<path d="M${cx - w / 2} ${cy} Q${cx} ${cy + h * 2} ${cx + w / 2} ${cy}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>`;
  for (let i = 0; i < lashes; i++) {
    const t = (i + 1) / (lashes + 1), x = cx - w / 2 + w * t, y = cy + 2 * h * 2 * t * (1 - t) * 1, a = (t - .5) * 1.1;
    s += `<path d="M${x} ${y + sw * .3} l${Math.sin(a) * w * len} ${Math.cos(a) * w * len}" stroke="${col}" stroke-width="${sw}" stroke-linecap="round"/>`;
  }
  return s;
}
function tiles(word, x, y, size, rots, n, fills) {
  let s = '', cx = x;
  [...word].forEach((ch, i) => {
    const wide = { i: .42, l: .42, B: .82, F: .74, k: .68, n: .7, o: .66, d: .7 }[ch] * size, r = rots[i], dy = (i % 2 ? 7 : -3) * size / 120;
    const f = (fills && fills[i]) || [C.bone, C.ink];
    s += `<g transform="translate(${cx + wide / 2} ${y + dy}) rotate(${r})" filter="url(#ss${n})"><rect x="${-wide / 2}" y="${-size * .56}" width="${wide}" height="${size * 1.02}" rx="3" fill="${f[0]}"/><rect x="${-wide / 2}" y="${size * .4}" width="${wide}" height="${size * .06}" rx="2" fill="#000" opacity=".12"/><text x="0" y="${size * .3}" text-anchor="middle" style="${DISP};font-size:${size}px" fill="${f[1]}">${ch}</text></g>`;
    cx += wide + size * .045;
  });
  return s;
}

const ICONS = [
  // 1: cut-paper letter tiles on night wallpaper (matches the title screen)
  n => `${defs(n)}${stripes('#1a1410', 'rgba(162,71,42,.30)', 'rgba(230,220,195,.07)')}
    ${tiles('Blink', 40, 196, 132, [-4, 3, -2, 4, -3], n)}
    ${tiles('Fold', 104, 372, 140, [2.5, -3, 3, -2], n, [[C.rust, C.bone]])}
    <g transform="translate(256 62)">${shut(0, 0, 84, C.lamp, 8, 3, .26)}</g>${grain(n)}`,

  // 2: day above, night below, the seam is a closed eyelid
  n => `${defs(n)}${stripes(C.day, 'rgba(217,138,106,.30)', 'rgba(74,64,58,.10)')}
    <text x="256" y="212" text-anchor="middle" style="${DISP};font-size:172px" fill="#3a2f29">Blink</text>
    <g filter="url(#sh${n})"><path d="M-10 262 Q256 344 522 262 V530 H-10Z" fill="${C.dusk}"/></g>
    <path d="M-10 262 Q256 344 522 262" fill="none" stroke="${C.lamp}" stroke-width="9"/>
    ${[.14, .3, .5, .7, .86].map(t => { const x = 512 * t, y = 262 + 164 * t * (1 - t) + 4, a = (t - .5) * .9; return `<path d="M${x} ${y} l${Math.sin(a) * 30} ${Math.cos(a) * 30}" stroke="${C.lamp}" stroke-width="8" stroke-linecap="round"/>`; }).join('')}
    <text x="256" y="474" text-anchor="middle" style="${DISP};font-size:172px" fill="${C.bone}">Fold</text>${grain(n)}`,

  // 3: lamp-yellow lettering, the o of Fold is a shut eye
  n => `${defs(n)}<rect width="512" height="512" fill="${C.night}"/><circle cx="256" cy="250" r="300" fill="#2a1c12" opacity=".8"/>
    <g filter="url(#ss${n})"><text x="256" y="226" text-anchor="middle" style="${DISP};font-size:178px" fill="${C.lamp}">Blink</text>
    <text x="76" y="424" style="${DISP};font-size:190px" fill="${C.bone}">F</text>
    <text x="318" y="424" style="${DISP};font-size:190px" fill="${C.bone}">ld</text></g>
    <g transform="translate(252 356)" filter="url(#ss${n})"><path d="M-62 0 Q0 -58 62 0 Q0 58 -62 0Z" fill="${C.rust}"/>${shut(0, -4, 104, C.bone, 9, 3, .2)}</g>${grain(n)}`,

  // 4: no text. Paper house at night, its windows are shut eyes
  n => `${defs(n)}<rect width="512" height="512" fill="${C.dusk}"/><circle cx="392" cy="112" r="50" fill="${C.lamp}"/><circle cx="412" cy="100" r="46" fill="${C.dusk}"/>
    <path d="M0 400 Q130 360 256 392 T512 380 V512 H0Z" fill="#17111d"/>
    <g filter="url(#sh${n})"><path d="M96 236 L256 96 L416 236 V452 H96Z" fill="${C.bone}"/><path d="M70 246 L256 84 L442 246 L420 262 L256 120 L92 262Z" fill="${C.rust}"/>
    <rect x="300" y="110" width="40" height="70" fill="${C.rust}"/></g>
    ${shut(180, 282, 92, C.ink, 10, 3, .24)}${shut(332, 282, 92, C.ink, 10, 3, .24)}
    <path d="M222 452 V372 Q256 340 290 372 V452Z" fill="${C.ink}"/><circle cx="278" cy="414" r="5" fill="${C.lamp}"/>${grain(n)}`,

  // 5: no text. Calm day wallpaper, a door standing ajar, a shut eye over it
  n => `${defs(n)}${stripes(C.day, 'rgba(143,191,159,.45)', 'rgba(74,64,58,.10)')}
    <rect x="0" y="446" width="512" height="66" fill="#c9a77c"/><rect x="0" y="440" width="512" height="10" fill="${C.bone}"/><rect x="0" y="440" width="512" height="3" fill="rgba(0,0,0,.18)"/>
    <g filter="url(#sh${n})"><rect x="160" y="196" width="192" height="250" fill="${C.ink}"/><path d="M160 196 L296 214 V446 H160Z" fill="${C.rust}"/><path d="M160 196 L296 214 V446 H160Z" fill="#000" opacity=".08"/><circle cx="272" cy="330" r="9" fill="${C.lamp}"/>
    <path d="M296 214 L352 196 V446 H296Z" fill="${C.lamp}" opacity=".9"/></g>
    <g filter="url(#ss${n})">${shut(256, 58, 170, '#3a2f29', 12, 5, .17)}</g>${grain(n)}`,

  // 6: no text. Dog-eared wallpaper, something peeking from the dark behind
  n => `${defs(n)}<rect width="512" height="512" fill="${C.night}"/>
    <g transform="translate(416 100) scale(.78)"><path d="M-78 0 Q0 -66 78 0 Q0 66 -78 0Z" fill="${C.bone}"/><circle cx="-8" cy="0" r="30" fill="${C.rust}"/><circle cx="-8" cy="0" r="14" fill="${C.ink}"/><circle cx="-16" cy="-8" r="5" fill="${C.bone}"/></g>
    <g filter="url(#sh${n})"><clipPath id="cp${n}"><path d="M0 0 H232 L512 280 V512 H0Z"/></clipPath><g clip-path="url(#cp${n})">${stripes(C.day, 'rgba(217,138,106,.34)', 'rgba(74,64,58,.10)')}
    <g transform="translate(0 40)">${shut(150, 250, 120, 'rgba(162,71,42,.75)', 11, 3, .24)}${shut(330, 400, 120, 'rgba(162,71,42,.75)', 11, 3, .24)}${shut(70, 420, 90, 'rgba(162,71,42,.55)', 9, 3, .24)}${shut(96, 90, 90, 'rgba(162,71,42,.55)', 9, 3, .24)}</g></g></g>
    <g filter="url(#sh${n})"><path d="M232 0 L512 280 L232 280Z" fill="#d9cdb0"/><path d="M232 0 L512 280 L232 280Z" fill="#000" opacity=".1"/></g>
    <path d="M232 0 L512 280" stroke="rgba(255,255,255,.35)" stroke-width="3"/>${grain(n)}`,

  // 7: monogram. A cut-paper B whose two bowls are shut eyes, with a folded corner
  n => `${defs(n)}<rect width="512" height="512" fill="${C.rust}"/>${stripes('rgba(0,0,0,0)', 'rgba(29,23,18,.14)', 'rgba(0,0,0,0)')}
    <g filter="url(#sh${n})"><path d="M120 70 H280 Q392 70 392 164 Q392 228 334 250 Q410 270 410 350 Q410 446 292 446 H120Z" fill="${C.bone}"/></g>
    <path d="M120 446 V376 L190 446Z" fill="${C.rust}"/><path d="M120 376 L190 376 L190 446Z" fill="#cfc3a6" filter="url(#ss${n})"/>
    ${shut(262, 142, 150, C.ink, 13, 3, .22)}${shut(270, 322, 164, C.ink, 13, 3, .22)}${grain(n)}`,

  // 8: a folded note. Blink on the top leaf, Fold on the leaf that folds toward you
  n => `${defs(n)}${stripes('#1a1410', 'rgba(162,71,42,.26)', 'rgba(230,220,195,.06)')}
    <g transform="rotate(-4 256 256)"><g filter="url(#sh${n})"><rect x="62" y="64" width="388" height="196" fill="${C.bone}"/></g>
    <text x="256" y="216" text-anchor="middle" style="${DISP};font-size:150px" fill="${C.ink}">Blink</text>
    <g filter="url(#sh${n})"><path d="M62 260 H450 L474 452 H38Z" fill="#f4ecd8"/></g>
    <path d="M62 260 H450 L454 290 H58Z" fill="#000" opacity=".12"/><path d="M62 260 H450" stroke="rgba(0,0,0,.35)" stroke-width="2" stroke-dasharray="10 8"/>
    <text x="256" y="424" text-anchor="middle" style="${DISP};font-size:168px" fill="${C.rust}">Fold</text></g>${grain(n)}`,
];
const NAMES = ['Cut letters', 'Day lid, night', 'Shut-eye o', 'Sleeping house', 'Door ajar', 'Peeking corner', 'B with shut eyes', 'Folded note', 'Current icon'];
if (typeof module !== 'undefined') module.exports = { ICONS, NAMES };
