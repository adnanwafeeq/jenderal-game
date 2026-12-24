// Semua gambar digambar sebagai SVG: kartu, potret prajurit, dan logo.
const Art = (() => {
  const PIP = [
    'M12 1.8a4.9 4.9 0 0 0-4.3 7.2A5 5 0 1 0 10.9 16c-.1 2.6-.9 4.400-2.400 6h7c-1.500-1.600-2.300-3.400-2.400-6a5 5 0 1 0 3.200-7A4.900 4.900 0 0 0 12 1.800Z',
    'M12 1.500 20 12 12 22.500 4 12Z',
    'M12 1.800c5 5 9.500 8.400 9.500 12.600 0 2.800-2.100 4.600-4.500 4.600-1.700 0-3.100-.8-3.900-2 .2 2.300 1 3.700 2.400 5h-7c1.400-1.300 2.200-2.700 2.400-5-.8 1.200-2.200 2-3.900 2-2.400 0-4.500-1.800-4.500-4.600C2.500 10.200 7 6.800 12 1.800Z',
    'M12 21.500C5 15.300 2 11.700 2 7.900 2 5 4.200 3 6.800 3 9 3 11 4.200 12 6.200 13 4.200 15 3 17.200 3 19.800 3 22 5 22 7.900c0 3.800-3 7.400-10 13.600Z'
  ];
  const INK = ['#17202e', '#b8182b', '#17202e', '#b8182b'];
  const pip = (s, x, y, size, fill, flip) => `<path d="${PIP[s]}" fill="${fill || INK[s]}" transform="translate(${x} ${y}) ${flip ? 'rotate(180) ' : ''}scale(${size / 24}) translate(-12 -12)"/>`;
  const star = (x, y, r, fill) => { let p = ''; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .42 : r; p += (x + Math.cos(a) * q).toFixed(2) + ',' + (y + Math.sin(a) * q).toFixed(2) + ' '; } return `<polygon points="${p}" fill="${fill}"/>`; };

  // Potret bergaya cetak saring, viewBox 0 0 100 100
  const PEOPLE = [
    { cap: 'peak', c: '#24486f', skin: '#c98a5b', hair: '#1c1512', mus: 1, uni: '#24486f', bg: '#8fb3cf' },
    { cap: 'beret', c: '#a02331', skin: '#d79c6c', hair: '#2a1a14', long: 1, uni: '#3d4f3a', bg: '#d9b98a' },
    { cap: 'helmet', c: '#4c5f3f', skin: '#a56b42', hair: '#15100d', uni: '#4c5f3f', bg: '#b9c49a' },
    { cap: 'songkok', c: '#15181f', skin: '#c38558', hair: '#15100d', glass: 1, uni: '#d8d2c0', bg: '#c97f5a' },
    { cap: 'beret', c: '#1f6b52', skin: '#b87849', hair: '#1c1512', beard: 1, uni: '#2c3e35', bg: '#e3c77d' },
    { cap: 'peak', c: '#d8d2c0', skin: '#dba679', hair: '#3a2219', long: 1, uni: '#e6e0cf', bg: '#5f86a8' },
    { cap: 'helmet', c: '#7b6a45', skin: '#8d5836', hair: '#15100d', mus: 1, uni: '#7b6a45', bg: '#a9bfc0' },
    { cap: 'peak', c: '#6e1f2a', skin: '#cc9063', hair: '#b9b4aa', mus: 1, beard: 1, uni: '#6e1f2a', bg: '#cfcabb' }
  ];
  function bust(p) {
    const brass = '#e0a63c', dark = 'rgba(12,16,26,.32)';
    const cap = {
      peak: `<path d="M22 33Q19 17 50 13Q81 17 78 33L73 40H27Z" fill="${p.c}"/><path d="M27 34H73V41H27Z" fill="${dark}"/><path d="M26 41Q50 36 74 41L77 46Q50 41 23 46Z" fill="#11151d"/>${star(50, 27, 6, brass)}`,
      beret: `<path d="M27 39Q22 22 44 17Q74 11 82 27Q84 35 73 38Q50 33 27 39Z" fill="${p.c}"/><path d="M27 36Q50 30 73 35V40Q50 35 27 41Z" fill="${dark}"/>${star(37, 28, 5, brass)}`,
      helmet: `<path d="M22 41Q22 14 50 14Q78 14 78 41L82 44Q50 38 18 44Z" fill="${p.c}"/><path d="M50 14Q78 14 78 41L82 44Q66 41 56 40.500Q66 24 50 14Z" fill="${dark}"/>${star(46, 28, 5, brass)}`,
      songkok: `<path d="M28 40L31 18Q50 13 69 18L72 40Q50 34 28 40Z" fill="${p.c}"/><path d="M55 15.500Q64 16 69 18L72 40Q66 38 60 37.500Z" fill="rgba(255,255,255,.12)"/>`
    }[p.cap];
    return `${p.long ? `<path d="M26 40Q18 70 29 80H71Q82 70 74 40Z" fill="${p.hair}"/>` : ''}
      <path d="M8 100Q10 80 36 76H64Q90 80 92 100Z" fill="${p.uni}"/><path d="M50 82L64 76Q90 80 92 100H50Z" fill="${dark}"/>
      <path d="M41 66H59V79L50 88L41 79Z" fill="${p.skin}"/><path d="M41 68Q50 78 59 68V73Q50 82 41 73Z" fill="${dark}"/>
      <path d="M41 78L50 88L45 94L34 78ZM59 78L50 88L55 94L66 78Z" fill="#f1ead8" opacity=".9"/>
      ${star(24, 90, 4, brass)}${star(76, 90, 4, brass)}
      <path d="M29 38H71V54Q70 73 50 75Q30 73 29 54Z" fill="${p.skin}"/><path d="M54 38H71V54Q70 73 52 75Q64 62 58 38Z" fill="${dark}" opacity=".6"/>
      ${p.long ? '' : `<path d="M28 38H33V50H29ZM72 38H67V50H71Z" fill="${p.hair}"/>`}
      ${p.beard ? `<path d="M29 54Q34 60 41 59Q50 56 59 59Q66 60 71 54Q71 78 50 80Q29 78 29 54Z" fill="${p.hair}"/>` : ''}
      <path d="M36 47H45M55 47H64" stroke="${p.hair}" stroke-width="2.600"/><circle cx="41" cy="52" r="2.300" fill="#14171e"/><circle cx="59" cy="52" r="2.300" fill="#14171e"/>
      ${p.glass ? '<g fill="none" stroke="#14171e" stroke-width="1.800"><circle cx="41" cy="52" r="6.500"/><circle cx="59" cy="52" r="6.500"/><path d="M47.500 52H52.500"/></g>' : ''}
      <path d="M50 52L47 60H52" fill="none" stroke="${dark}" stroke-width="2"/>
      ${p.mus ? `<path d="M50 62Q43 60 38 66Q45 68 50 65Q55 68 62 66Q57 60 50 62Z" fill="${p.hair}"/>` : `<path d="M44 66Q50 69 56 66" fill="none" stroke="#5c2a20" stroke-width="2"/>`}
      ${cap}`;
  }
  const portrait = i => { const p = PEOPLE[i % 8]; return `<svg viewBox="0 0 100 100" aria-hidden="true"><rect width="100" height="100" fill="${p.bg}"/>${bust(p)}</svg>`; };

  const L = 32, C = 50, Rr = 68;
  const LAY = {
    3: [[C, 34], [C, 70], [C, 106]], 4: [[L, 36], [Rr, 36], [L, 104], [Rr, 104]], 5: [[L, 36], [Rr, 36], [C, 70], [L, 104], [Rr, 104]],
    6: [[L, 36], [Rr, 36], [L, 70], [Rr, 70], [L, 104], [Rr, 104]], 7: [[L, 36], [Rr, 36], [C, 53], [L, 70], [Rr, 70], [L, 104], [Rr, 104]],
    8: [[L, 36], [Rr, 36], [C, 53], [L, 70], [Rr, 70], [C, 87], [L, 104], [Rr, 104]],
    9: [[L, 32], [Rr, 32], [L, 57], [Rr, 57], [C, 70], [L, 83], [Rr, 83], [L, 108], [Rr, 108]],
    10: [[L, 32], [Rr, 32], [C, 45], [L, 57], [Rr, 57], [L, 83], [Rr, 83], [C, 95], [L, 108], [Rr, 108]]
  };
  const cache = {};
  function face(id) {
    if (cache[id]) return cache[id];
    let g;
    if (id >= 52) {
      const col = id === 53 ? '#b8182b' : '#17202e', alt = id === 53 ? '#e0a63c' : '#8a94a6';
      const idx = `<text x="12" y="17" font-size="12" class="jk" fill="${col}">${[...'JOKER'].map((c, i) => `<tspan x="12" y="${19 + i * 13}">${c}</tspan>`).join('')}</text>`;
      g = `${idx}<g transform="rotate(180 50 70)">${idx}</g>
        <path d="M50 58Q30 50 24 34Q38 32 44 46Q46 28 50 22Q54 28 56 46Q62 32 76 34Q70 50 50 58Z" fill="${col}"/><path d="M50 58Q54 40 50 22Q54 28 56 46Q62 32 76 34Q70 50 50 58Z" fill="${alt}"/>
        <circle cx="24" cy="34" r="4" fill="${alt}"/><circle cx="50" cy="20" r="4" fill="${col}"/><circle cx="76" cy="34" r="4" fill="${col}"/>
        <path d="M31 56Q50 50 69 56Q71 84 50 98Q29 84 31 56Z" fill="#f3ead6" stroke="${col}" stroke-width="2.500"/>
        <path d="M37 65L45 69L37 71ZM63 65L55 69L63 71Z" fill="${col}"/><path d="M36 77Q50 85 64 77Q61 91 50 92Q39 91 36 77Z" fill="${col}"/><path d="M40 80.500Q50 85 60 80.500L58 84Q50 87.500 42 84Z" fill="#f3ead6"/>
        <path d="M30 96L40 92L50 102L60 92L70 96L64 112L57 104L50 116L43 104L36 112Z" fill="${col}"/>`;
    } else {
      const r = id >> 2, s = id & 3, n = Rules.RANKS[r], k = INK[s];
      const idx = `<text x="13.500" y="22" font-size="${n === '10' ? 19 : 22}" class="ix" fill="${k}">${n}</text>${pip(s, 13.5, 33, 14)}`;
      let mid = '';
      if (LAY[n]) mid = LAY[n].map(([x, y]) => pip(s, x, y, 19, null, y > 70)).join('');
      else if (n === 'A') mid = `<circle cx="50" cy="70" r="29" fill="none" stroke="${k}" stroke-width="1.200"/><circle cx="50" cy="70" r="25.500" fill="none" stroke="${k}" stroke-width=".6"/>${pip(s, 50, 70, 36)}`;
      else if (n === '2') mid = `<path d="M27 32H73V100L50 114L27 100Z" fill="${k}"/><path d="M30 35H70V98.500L50 110.500L30 98.500Z" fill="none" stroke="#f3ead6" stroke-width="1"/>${pip(s, 50, 78, 32, '#f7f0df')}${star(38, 47, 5, '#e0a63c')}${star(50, 47, 5, '#e0a63c')}${star(62, 47, 5, '#e0a63c')}`;
      else {
        const who = { J: { cap: 'helmet', mus: 0 }, Q: { cap: 'beret', long: 1 }, K: { cap: 'peak', mus: 1, beard: 1 } }[n];
        const main = s & 1 ? '#a81d2e' : '#24344f';
        mid = `<rect x="25" y="28" width="50" height="84" fill="${s & 1 ? '#f0cdb0' : '#c4d2dc'}" stroke="${k}" stroke-width="1.200"/><svg x="25.600" y="33" width="48.800" height="78.400" viewBox="14 8 72 92" preserveAspectRatio="xMidYMax slice">${bust({ skin: '#cf9667', hair: '#1c1512', c: main, uni: main, ...who })}</svg>${pip(s, 67, 37, 11)}`;
      }
      g = `${idx}<g transform="rotate(180 50 70)">${idx}</g>${mid}`;
    }
    return (cache[id] = `<svg viewBox="0 0 100 140" aria-hidden="true"><rect x=".5" y=".5" width="99" height="139" rx="7" fill="#f7f0df" stroke="#cdbf9f"/>${g}</svg>`);
  }
  const back = (() => {
    let p = '';
    for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) p += star(18 + x * 16, 22 + y * 16, y === 3 && x === 2 ? 0 : 3.2, '#5b86ad');
    return `<svg viewBox="0 0 100 140" aria-hidden="true"><rect x=".5" y=".5" width="99" height="139" rx="7" fill="#f7f0df" stroke="#cdbf9f"/><rect x="6" y="6" width="88" height="128" rx="3" fill="#1b3c5f"/><rect x="9" y="9" width="82" height="122" rx="1" fill="none" stroke="#5b86ad"/>${p}<circle cx="50" cy="70" r="17" fill="#1b3c5f" stroke="#e0a63c" stroke-width="1.500"/>${star(50, 70, 11, '#e0a63c')}</svg>`;
  })();
  function card(id) {
    const d = document.createElement('div');
    d.className = 'card'; if (id != null) d.dataset.id = id;
    d.innerHTML = `<div class="in"><div class="f">${id == null ? back : face(id)}</div><div class="b">${back}</div></div>`;
    return d;
  }
  const cardName = id => id >= 52 ? (id === 53 ? 'Joker Merah' : 'Joker Hitam') : Rules.RANKS[id >> 2] + ' ' + Rules.SUITS[id & 3];
  const suitIcon = s => `<svg class="pip" viewBox="0 0 24 24" aria-hidden="true"><path d="${PIP[s]}" fill="currentColor"/></svg>`;

  // Logo huruf stensil
  const G = { J: 'M44 0V56Q44 73 27 73Q10 73 10 56V52', E: 'M12 0V80M12 7H46M12 40H41M12 73H46', N: 'M12 80V0M48 0V80M12 2L48 78', D: 'M12 0V80M12 7H27Q48 7 48 27V53Q48 73 27 73H12', R: 'M12 0V80M12 7H31Q47 7 47 24Q47 41 31 41H12M29 41L48 80', A: 'M9 80L30 3L51 80M17 55H43', L: 'M12 0V80M12 73H46' };
  const logo = n => {
    let x = 0, p = '', cut = '';
    [...'JENDERAL'].forEach(c => { p += `<path d="${G[c]}" transform="translate(${x} 0)"/>`; cut += `<rect x="${x + 3}" y="${c === 'A' ? 36 : c === 'E' ? 21 : c === 'L' || c === 'J' ? 30 : 54}" width="54" height="4.500"/>`; x += c === 'N' || c === 'A' ? 62 : 57; });
    return `<svg viewBox="0 0 ${x - 4} 80" role="img" aria-label="Jenderal"><mask id="st${n}"><rect width="${x}" height="80" fill="#fff"/><g fill="#000">${cut}</g></mask><g mask="url(#st${n})" fill="none" stroke="currentColor" stroke-width="14" stroke-linejoin="bevel">${p}</g></svg>`;
  };
  return { card, portrait, cardName, suitIcon, logo, star };
})();
