#!/usr/bin/env node
/* Genera header.svg (pixel art animado) según la hora de Colombia.
   Uso: node header.js            → hora actual en America/Bogota
        node header.js 21         → fuerza una hora (0-23), útil para probar
   Lo corre cada hora la acción .github/workflows/header.yml. */
const fs = require('fs');

const W = 250, H = 75, S = 8;          // lienzo en "píxeles" y escala (250×75 → 2000×600)
const argHour = process.argv[2];
const hour = argHour !== undefined
  ? Number(argHour) % 24
  : Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Bogota' }).format(new Date()));

const phase = hour >= 5 && hour < 8 ? 'amanecer'
  : hour >= 8 && hour < 17 ? 'dia'
  : hour >= 17 && hour < 20 ? 'atardecer'
  : 'noche';

const PAL = {
  amanecer: {
    sky: ['#3B3A7A', '#5E4C99', '#9C6BB0', '#D98BA8', '#F4A99A', '#FAC59A', '#FDE0A8', '#FFF0C8'],
    hills: ['#8A6A9E', '#6E5488', '#55416F'], field: ['#3F6B3A', '#335C31'], row: '#5E9A48', row2: '#7DBA55',
    crops: ['#D9DE6A', '#9CCB62'], sun: { x: 176, y: 44, r: 10, c1: '#FFF4CF', c2: '#FFD9A0' },
    tag: '#FFF1D6', text: '#FFFFFF', shadow: 'rgba(60,30,80,.6)', stars: 6, clouds: '#FFE6E0', mist: true
  },
  dia: {
    sky: ['#2F7FE0', '#3A8BE6', '#4A99EC', '#5DA8F0', '#72B6F3', '#89C4F5', '#A3D2F7', '#BEE0F9'],
    hills: ['#6FA0C8', '#5A8DB8', '#4A7AA5'], field: ['#3E8A3A', '#337A31'], row: '#5DAA45', row2: '#86C95A',
    crops: ['#E6E36A', '#A6D86A'], sun: { x: 200, y: 14, r: 8, c1: '#FFFBE0', c2: '#FFE89A' },
    tag: '#E8F3FF', text: '#FFFFFF', shadow: 'rgba(10,50,110,.45)', stars: 0, clouds: '#FFFFFF'
  },
  atardecer: {
    sky: ['#2B1B54', '#47206B', '#6E2A7A', '#A23A78', '#D9536B', '#F2775A', '#F9A04E', '#FCC65A'],
    hills: ['#7A2F6E', '#5A2560', '#3F1D52'], field: ['#2E5A2C', '#244A24'], row: '#4F8A3A', row2: '#6FAE45',
    crops: ['#C9D24A', '#88C057'], sun: { x: 188, y: 36, r: 11, c1: '#FFF1B8', c2: '#FFD58A' },
    tag: '#FFE7B0', text: '#FFFFFF', shadow: 'rgba(40,10,60,.55)', stars: 26, clouds: null, stripes: '#F9A04E'
  },
  noche: {
    sky: ['#05071A', '#080C24', '#0C122F', '#111A3B', '#162247', '#1C2B53', '#22345E', '#2A3E69'],
    hills: ['#1B2445', '#141B37', '#0E142A'], field: ['#0F2418', '#0B1C12'], row: '#1A3D24', row2: '#24502E',
    crops: ['#2E5B33', '#3A6B3C'], moon: { x: 196, y: 16, r: 7 },
    tag: '#BFD4FF', text: '#FFFFFF', shadow: 'rgba(0,0,10,.6)', stars: 70, clouds: null, fireflies: true
  }
}[phase];

/* ---------- Lienzo base ---------- */
let seed = 11;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const grid = Array.from({ length: H }, () => Array(W).fill(null));
const px = (i, j, c) => { if (i >= 0 && i < W && j >= 0 && j < H) grid[j][i] = c; };

// cielo en bandas con tramado
const bandH = 5.2;
for (let j = 0; j < 52; j++) {
  const f = Math.min(j, 43) / bandH, b = Math.floor(f), t = f - b;
  for (let i = 0; i < W; i++) {
    const use = (t > 0.5 && (i + j) % 2 === 0) ? b + 1 : b;
    px(i, j, PAL.sky[Math.min(use, PAL.sky.length - 1)]);
  }
}
// sol
if (PAL.sun) {
  const { x, y, r, c1, c2 } = PAL.sun;
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    const d = Math.hypot(i, j);
    if (d <= r && y + j < 46) px(x + i, y + j, d > r - 1.5 ? c2 : c1);
  }
  if (PAL.stripes) [y + 2, y + 5].forEach(yy => { for (let i = -r; i <= r; i++) if (grid[yy] && grid[yy][x + i] === c1) px(x + i, yy, PAL.stripes); });
}
// luna (creciente)
if (PAL.moon) {
  const { x, y, r } = PAL.moon;
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    if (Math.hypot(i, j) <= r && Math.hypot(i - 3, j - 2) > r - 1) px(x + i, y + j, Math.hypot(i, j) > r - 1.2 ? '#C9D6F2' : '#EEF3FF');
  }
}
// colinas
const hill = (base, amp, freq, ph, col) => {
  for (let i = 0; i < W; i++) {
    const h = Math.round(base - amp * Math.sin(i * freq + ph) - amp * 0.5 * Math.sin(i * freq * 2.3 + ph * 1.7));
    for (let j = h; j < 52; j++) px(i, j, col);
  }
};
hill(44, 3, 0.035, 1.2, PAL.hills[0]);
hill(47, 2.5, 0.05, 3, PAL.hills[1]);
hill(50, 2, 0.07, 0.5, PAL.hills[2]);
// campo con surcos en perspectiva
const fieldTop = 50, vx = 150;
for (let j = fieldTop; j < H; j++) {
  const t = (j - fieldTop) / (H - fieldTop);
  for (let i = 0; i < W; i++) px(i, j, t < 0.25 ? PAL.field[0] : PAL.field[1]);
}
for (let k = -30; k <= 30; k++) {
  const bx = vx + k * 14;
  for (let j = fieldTop; j < H; j++) {
    const t = (j - fieldTop) / (H - fieldTop);
    const i = Math.round(vx + (bx - vx) * t);
    px(i, j, PAL.row); if (t > 0.45) px(i + 1, j, PAL.row2);
  }
}
for (let k = 0; k < 160; k++) {
  const j = fieldTop + 2 + Math.floor(rnd() * (H - fieldTop - 2));
  px(Math.floor(rnd() * W), j, rnd() > 0.6 ? PAL.crops[0] : PAL.crops[1]);
}
// torre con antena (IoT)
const tx = 228, ty = 34, tower = phase === 'dia' ? '#2A3A55' : '#160F24';
for (let j = ty; j < 52; j++) { px(tx, j, tower); if ((j - ty) % 3 === 0) { px(tx - 1, j, tower); px(tx + 1, j, tower); } }
px(tx, ty - 1, tower);
// placa tipo microcontrolador
const bx0 = 206, by0 = 58;
for (let j = 0; j < 7; j++) for (let i = 0; i < 12; i++) px(bx0 + i, by0 + j, '#1E3A8A');
for (let j = 2; j < 5; j++) for (let i = 4; i < 8; i++) px(bx0 + i, by0 + j, '#0F172A');
for (let i = 0; i < 12; i += 2) { px(bx0 + i, by0 - 1, '#E5C35A'); px(bx0 + i, by0 + 7, '#E5C35A'); }

/* ---------- Píxeles → rectángulos (une tramos del mismo color por fila) ---------- */
let base = '';
for (let j = 0; j < H; j++) {
  let i = 0;
  while (i < W) {
    const c = grid[j][i]; let k = i + 1;
    while (k < W && grid[j][k] === c) k++;
    if (c) base += `<rect x="${i}" y="${j}" width="${k - i}" height="1" fill="${c}"/>`;
    i = k;
  }
}

/* ---------- Capas animadas ---------- */
let anim = '';
// estrellas que titilan
for (let k = 0; k < PAL.stars; k++) {
  const i = Math.floor(rnd() * W), j = Math.floor(rnd() * (phase === 'noche' ? 38 : 12));
  if (i < 120 && j > 6 && j < 30) continue; // deja limpio detrás del texto
  const d = (rnd() * 4).toFixed(2), dur = (2 + rnd() * 3).toFixed(2);
  anim += `<rect class="tw" x="${i}" y="${j}" width="1" height="1" fill="${rnd() > 0.5 ? '#FFFFFF' : '#C9B8FF'}" style="animation-duration:${dur}s;animation-delay:-${d}s"/>`;
}
// nubes que pasan
if (PAL.clouds) {
  const cloud = (cx, cy) => `<g fill="${PAL.clouds}"><rect x="${cx}" y="${cy}" width="14" height="2"/><rect x="${cx + 3}" y="${cy - 2}" width="7" height="2"/><rect x="${cx + 9}" y="${cy - 1}" width="4" height="1"/><rect x="${cx - 2}" y="${cy + 2}" width="18" height="1" opacity=".7"/></g>`;
  [[0, 10, 70], [1, 20, 95], [2, 6, 120]].forEach(([n, y, dur]) => {
    anim += `<g class="drift" style="animation-duration:${dur}s;animation-delay:-${n * dur / 3}s">${cloud(0, y)}</g>`;
  });
}
// neblina del amanecer
if (PAL.mist) anim += `<rect class="mist" x="-10" y="48" width="${W + 20}" height="4" fill="#FFF0E6"/>`;
// pájaros (de día, al amanecer y al atardecer)
if (phase !== 'noche') {
  const bird = (x, y) => `<g class="flap" style="transform-origin:${x}px ${y}px"><rect x="${x - 1}" y="${y - 1}" width="1" height="1"/><rect x="${x}" y="${y}" width="1" height="1"/><rect x="${x + 1}" y="${y - 1}" width="1" height="1"/></g>`;
  anim += `<g class="fly" fill="#1A1030">${bird(0, 16)}${bird(7, 13)}${bird(14, 17)}</g>`;
}
// luciérnagas de noche
if (PAL.fireflies) {
  for (let k = 0; k < 22; k++) {
    const i = Math.floor(rnd() * W), j = 52 + Math.floor(rnd() * 20);
    anim += `<rect class="ff" x="${i}" y="${j}" width="1" height="1" fill="#E9FF7A" style="animation-delay:-${(rnd() * 3).toFixed(2)}s"/>`;
  }
}
// señal Wi‑Fi que late sobre la antena
const arc = (pts, cls) => `<g class="${cls}" fill="#5CF2FF">${pts.map(([i, j]) => `<rect x="${i}" y="${j}" width="1" height="1"/>`).join('')}</g>`;
anim += arc([[tx, ty - 2]], 'w0');
anim += arc([[tx - 2, ty - 3], [tx - 1, ty - 4], [tx, ty - 4], [tx + 1, ty - 4], [tx + 2, ty - 3]], 'w1');
anim += arc([[tx - 3, ty - 5], [tx - 2, ty - 6], [tx - 1, ty - 7], [tx, ty - 7], [tx + 1, ty - 7], [tx + 2, ty - 6], [tx + 3, ty - 5]], 'w2');
// LED de la placa
anim += `<rect class="led" x="${bx0 + 10}" y="${by0 + 1}" width="1" height="1" fill="#5CF2FF"/>`;

/* ---------- Texto ---------- */
const font = `-apple-system,BlinkMacSystemFont,'Segoe UI',Inter,Roboto,Helvetica,Arial,sans-serif`;
const saludo = { amanecer: 'Buenos días 🌅, soy', dia: 'Hola 👋, soy', atardecer: 'Buenas tardes 🌇, soy', noche: 'Buenas noches 🌙, soy' }[phase];
const textBlock = (dx, dy, fill) => `
  <text x="${88 + dx}" y="${200 + dy}" font-family="${font}" font-size="68" font-weight="500" fill="${fill}">${saludo}</text>
  <text x="${80 + dx}" y="${318 + dy}" font-family="${font}" font-size="118" font-weight="800" letter-spacing="-3" fill="${fill}">Luciano Mejía</text>
  <text x="${90 + dx}" y="${386 + dy}" font-family="${font}" font-size="34" font-weight="700" letter-spacing="6" fill="${fill === PAL.text ? PAL.tag : fill}">AGRO · SOFTWARE · IOT</text>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W * S}" height="${H * S}" viewBox="0 0 ${W * S} ${H * S}" role="img" aria-label="${saludo} Luciano Mejía. Agro, software e IoT.">
<style>
  .tw{animation:tw 3s ease-in-out infinite}
  @keyframes tw{0%,100%{opacity:1}50%{opacity:.15}}
  .drift{animation:drift 90s linear infinite}
  @keyframes drift{from{transform:translateX(-30px)}to{transform:translateX(${W + 10}px)}}
  .fly{animation:fly 26s linear infinite}
  @keyframes fly{from{transform:translate(-20px,4px)}50%{transform:translate(${W / 2}px,0)}to{transform:translate(${W + 20}px,5px)}}
  .flap{animation:flap .6s steps(2) infinite}
  @keyframes flap{0%{transform:scaleY(1)}50%{transform:scaleY(-1)}}
  .ff{animation:ff 2.4s ease-in-out infinite}
  @keyframes ff{0%,100%{opacity:0}40%,60%{opacity:1}}
  .mist{animation:mist 8s ease-in-out infinite alternate;opacity:.35}
  @keyframes mist{from{transform:translateX(-6px);opacity:.25}to{transform:translateX(6px);opacity:.45}}
  .w0,.w1,.w2{animation:wifi 2.4s steps(1) infinite;opacity:0}
  .w0{animation-delay:0s}.w1{animation-delay:.4s}.w2{animation-delay:.8s}
  @keyframes wifi{0%{opacity:0}10%,70%{opacity:1}80%,100%{opacity:0}}
  .led{animation:led 1.2s steps(1) infinite}
  @keyframes led{50%{opacity:.1}}
  @media (prefers-reduced-motion:reduce){*{animation:none!important}.w0,.w1,.w2{opacity:1}}
</style>
<g transform="scale(${S})" shape-rendering="crispEdges">${base}${anim}</g>
<defs><linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient></defs>
<rect x="0" y="0" width="${W * S * 0.6}" height="${50 * S}" fill="url(#fade)"/>
${textBlock(0, 6, PAL.shadow)}
${textBlock(0, 0, PAL.text)}
</svg>
`;

fs.writeFileSync('header.svg', svg);
console.log(`header.svg → ${phase} (hora ${hour}:00 en Colombia, ${Math.round(svg.length / 1024)} KB)`);
