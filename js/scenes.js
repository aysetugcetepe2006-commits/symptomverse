// Built-in illustrated fallback scenes (used when the AI service is unavailable).
// Each returns an SVG string, viewBox 1600x1000 (16:10), first-person point of view.
window.SVScenes = (function () {
  const rnd = (seed => () => (seed = (seed * 9301 + 49297) % 233280) / 233280)(7);
  const pick = arr => arr[Math.floor(rnd() * arr.length)];

  function supermarket() {
    const colors = ["#e4572e", "#29335c", "#f3a712", "#669bbc", "#a8c686", "#c1121f", "#fdf0d5", "#7b2cbf", "#2a9d8f", "#e9c46a"];
    let items = "";
    const rows = [190, 430, 670];
    rows.forEach((y, ri) => {
      let x = 90;
      while (x < 1500) {
        const w = 40 + Math.floor(rnd() * 50), h = 90 + Math.floor(rnd() * 80);
        const c = pick(colors);
        if (rnd() > .5) {
          items += `<rect x="${x}" y="${y + 200 - h}" width="${w}" height="${h}" rx="6" fill="${c}"/>
                    <rect x="${x + 6}" y="${y + 200 - h + h * .35}" width="${w - 12}" height="${h * .3}" fill="#fff" opacity=".75"/>`;
        } else {
          items += `<rect x="${x + w * .3}" y="${y + 200 - h - 18}" width="${w * .4}" height="22" rx="4" fill="#ddd"/>
                    <rect x="${x}" y="${y + 200 - h}" width="${w}" height="${h}" rx="${w / 2.6}" fill="${c}"/>
                    <rect x="${x + 4}" y="${y + 200 - h * .6}" width="${w - 8}" height="${h * .28}" fill="#fff" opacity=".7"/>`;
        }
        x += w + 10 + Math.floor(rnd() * 10);
      }
      items += `<rect x="60" y="${y + 200}" width="1480" height="26" fill="#9aa5b1"/><rect x="60" y="${y + 226}" width="1480" height="14" fill="#6c7a89"/>`;
    });
    return `<svg viewBox="0 0 1600 1000" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
      <rect width="1600" height="1000" fill="#eef1f2"/>
      <rect y="0" width="1600" height="120" fill="#f8fafb"/>
      ${[200, 600, 1000, 1400].map(x => `<rect x="${x - 90}" y="30" width="180" height="22" rx="11" fill="#ffffff" stroke="#dde3e6"/>`).join("")}
      <rect x="40" y="140" width="1520" height="800" fill="#d8dee3"/>
      <rect x="40" y="140" width="1520" height="40" fill="#2a9d8f"/>
      <text x="800" y="170" font-family="Inter,Arial" font-size="26" font-weight="700" fill="#fff" text-anchor="middle">AISLE 4 · DAIRY &amp; BREAKFAST</text>
      ${items}
      <rect y="940" width="1600" height="60" fill="#c9c3b5"/>
    </svg>`;
  }

  function cafe() {
    return `<svg viewBox="0 0 1600 1000" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
      <rect width="1600" height="1000" fill="#e9dcc7"/>
      <rect y="0" width="1600" height="560" fill="#d9c4a3"/>
      ${Array.from({ length: 16 }, (_, i) => `<rect x="${i * 100}" y="0" width="4" height="560" fill="#cbb28c"/>`).join("")}
      <rect x="520" y="60" width="560" height="340" rx="14" fill="#2b2b2b" stroke="#6b4f2e" stroke-width="18"/>
      <text x="800" y="120" fill="#f4efe6" font-family="Georgia" font-size="40" text-anchor="middle">MENU</text>
      ${["Espresso", "Cappuccino", "Flat white", "Tea", "Cheesecake", "Toast"].map((t, i) =>
        `<text x="580" y="${175 + i * 37}" fill="#f4efe6" font-family="Georgia" font-size="26">${t}</text><line x1="${600 + t.length * 13}" y1="${168 + i * 37}" x2="960" y2="${168 + i * 37}" stroke="#777" stroke-dasharray="3 6"/><text x="1020" y="${175 + i * 37}" fill="#f4efe6" font-family="Georgia" font-size="26" text-anchor="end">${(2.5 + i * .5).toFixed(2)}</text>`).join("")}
      <rect x="80" y="80" width="340" height="380" rx="10" fill="#bfe0ee" stroke="#8a6a44" stroke-width="16"/>
      <line x1="250" y1="80" x2="250" y2="460" stroke="#8a6a44" stroke-width="10"/>
      <circle cx="1330" cy="200" r="90" fill="#5e8c61"/><rect x="1300" y="270" width="60" height="120" fill="#7a5c3d"/>
      <rect x="1220" y="380" width="220" height="40" rx="6" fill="#8a6a44"/>
      <rect x="0" y="560" width="1600" height="440" fill="#a47148"/>
      <rect x="0" y="560" width="1600" height="40" fill="#7f5539"/>
      <rect x="260" y="470" width="120" height="90" rx="10" fill="#c0c0c0"/><rect x="280" y="440" width="80" height="40" rx="6" fill="#999"/>
      <g transform="translate(720 640)"><ellipse cx="80" cy="150" rx="140" ry="22" fill="#f4efe6"/><path d="M20 40 h120 l-14 110 h-92z" fill="#fff"/><path d="M140 60 q50 10 30 50 q-10 20 -38 18" fill="none" stroke="#fff" stroke-width="12"/><ellipse cx="80" cy="42" rx="60" ry="10" fill="#6f4518"/></g>
      <g transform="translate(1120 700)"><rect width="220" height="150" rx="8" fill="#f4efe6" transform="rotate(-6)"/><text x="30" y="60" font-family="Inter" font-size="22" fill="#555" transform="rotate(-6)">RECEIPT</text></g>
      <rect x="140" y="720" width="260" height="170" rx="10" fill="#6b4f2e" transform="rotate(4 270 800)"/>
    </svg>`;
  }

  function classroom() {
    let desks = "";
    [[200, 720], [620, 720], [1040, 720], [380, 860], [820, 860], [1260, 860]].forEach(([x, y]) => {
      desks += `<rect x="${x}" y="${y}" width="300" height="34" rx="6" fill="#c9a26b"/><rect x="${x + 20}" y="${y + 34}" width="14" height="120" fill="#555"/><rect x="${x + 266}" y="${y + 34}" width="14" height="120" fill="#555"/>`;
    });
    return `<svg viewBox="0 0 1600 1000" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
      <rect width="1600" height="1000" fill="#dfe8e4"/>
      <rect y="0" width="1600" height="640" fill="#e8efe9"/>
      <rect x="380" y="90" width="840" height="400" rx="10" fill="#fbfdfc" stroke="#9aa6a0" stroke-width="14"/>
      <text x="430" y="170" font-family="Comic Sans MS, Marker Felt, sans-serif" font-size="44" fill="#1f4e79">Anatomy of the Eye</text>
      <ellipse cx="800" cy="320" rx="150" ry="100" fill="none" stroke="#1f4e79" stroke-width="6"/><circle cx="700" cy="320" r="40" fill="none" stroke="#c1121f" stroke-width="6"/>
      <text x="980" y="300" font-family="Comic Sans MS, sans-serif" font-size="28" fill="#333">lens</text><text x="980" y="350" font-family="Comic Sans MS, sans-serif" font-size="28" fill="#333">retina</text>
      <rect x="380" y="490" width="840" height="18" fill="#9aa6a0"/>
      <rect x="80" y="120" width="220" height="300" fill="#bde0fe" stroke="#fff" stroke-width="14"/><line x1="190" y1="120" x2="190" y2="420" stroke="#fff" stroke-width="10"/>
      <circle cx="1400" cy="170" r="60" fill="#fff" stroke="#333" stroke-width="8"/><line x1="1400" y1="170" x2="1400" y2="130" stroke="#333" stroke-width="7"/><line x1="1400" y1="170" x2="1430" y2="185" stroke="#333" stroke-width="6"/>
      <rect x="1320" y="300" width="180" height="240" fill="#f1faee" stroke="#a8dadc" stroke-width="8"/>
      <rect y="640" width="1600" height="360" fill="#b9a38a"/>
      ${desks}
    </svg>`;
  }

  function street() {
    let bldg = "";
    const bc = ["#e5989b", "#b5838d", "#ffcdb2", "#a3b18a", "#cdb4db", "#bde0fe", "#ffd6a5"];
    let x = 0;
    while (x < 1600) {
      const w = 180 + Math.floor(rnd() * 120), h = 300 + Math.floor(rnd() * 250);
      bldg += `<rect x="${x}" y="${600 - h}" width="${w}" height="${h}" fill="${pick(bc)}"/>`;
      for (let wy = 600 - h + 30; wy < 560; wy += 70)
        for (let wx = x + 22; wx < x + w - 40; wx += 60) bldg += `<rect x="${wx}" y="${wy}" width="32" height="40" fill="#f8f9fa" opacity=".85"/>`;
      x += w + 6;
    }
    let stripes = "";
    for (let i = 0; i < 9; i++) stripes += `<polygon points="${330 + i * 110},760 ${400 + i * 110},760 ${380 + i * 130},1000 ${290 + i * 130},1000" fill="#f1f1f1"/>`;
    return `<svg viewBox="0 0 1600 1000" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice">
      <rect width="1600" height="1000" fill="#a9d6e5"/>
      <circle cx="1350" cy="110" r="60" fill="#fff3b0"/>
      ${bldg}
      <rect y="600" width="1600" height="70" fill="#adb5bd"/>
      <rect y="670" width="1600" height="330" fill="#495057"/>
      ${stripes}
      <rect x="120" y="420" width="12" height="250" fill="#343a40"/><rect x="92" y="380" width="68" height="120" rx="10" fill="#212529"/>
      <circle cx="126" cy="410" r="14" fill="#555"/><circle cx="126" cy="442" r="14" fill="#555"/><circle cx="126" cy="474" r="14" fill="#2dc653"/>
      <rect x="1420" y="470" width="10" height="200" fill="#343a40"/><circle cx="1425" cy="450" r="40" fill="#1d4ed8"/><text x="1425" y="464" font-size="40" fill="#fff" text-anchor="middle" font-family="Arial" font-weight="700">P</text>
      <g transform="translate(980 600)"><rect width="300" height="90" rx="26" fill="#e63946"/><rect x="40" y="-50" width="190" height="70" rx="20" fill="#e63946"/><rect x="60" y="-40" width="70" height="45" fill="#cde"/><rect x="140" y="-40" width="70" height="45" fill="#cde"/><circle cx="70" cy="90" r="28" fill="#222"/><circle cx="230" cy="90" r="28" fill="#222"/></g>
      <circle cx="560" cy="520" r="70" fill="#52796f"/><rect x="550" y="560" width="20" height="110" fill="#6b4f2e"/>
    </svg>`;
  }

  const map = { supermarket, cafe, classroom, street };
  return { render: env => (map[env] || supermarket)() };
})();
