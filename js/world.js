// 世界：程式生成地形、障礙物、出怪點，並以預先渲染的區塊繪製地面。
import { TILE, ZONES } from './data.js';

export const W = 150, H = 100;
const rngOf = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const hash = (x, y, s = 0) => { let h = x * 374761393 + y * 668265263 + s * 2147483647; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const sm = t => t * t * (3 - 2 * t);
export function noise(x, y, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
  const u = sm(xf), v = sm(yf);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, y, s) => noise(x, y, s) * .6 + noise(x * 2.1, y * 2.1, s + 7) * .28 + noise(x * 4.3, y * 4.3, s + 13) * .12;

export const CAMP = { x: 11, y: 50 };
export const GATES = [{ x: 55, ys: [[44, 52], [16, 21]] }, { x: 105, ys: [[48, 55], [80, 85]] }];
export const BOSSES = [{ zone: 1, x: 40, y: 15 }, { zone: 2, x: 92, y: 85 }, { zone: 3, x: 138, y: 22 }];
export const WAYPOINTS = [{ id: 'camp', name: '前進營地', x: 13, y: 53 }, { id: 'w1', name: '荒野哨站', x: 34, y: 70 }, { id: 'w2', name: '切城外圍', x: 66, y: 44 }, { id: 'w3', name: '凍原營火', x: 116, y: 60 }];

// 區域邊界帶雜訊
export function zoneIndexAt(tx, ty) {
  const n = (noise(tx * .08, ty * .08, 99) - .5) * 6;
  if (Math.hypot(tx - CAMP.x, ty - CAMP.y) < 9 + n * .3) return 0;
  if (tx + n < 55) return 1;
  if (tx + n < 105) return 2;
  return 3;
}

export function genWorld(seed = 20261206) {
  const rnd = rngOf(seed);
  const block = new Uint8Array(W * H);   // 0 可走、1 障礙、2 水
  const zone = new Uint8Array(W * H);
  const objs = [];
  const idx = (x, y) => y * W + x;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) zone[idx(x, y)] = zoneIndexAt(x, y);
  const free = (x, y, r = 0) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = x + i, Y = y + j; if (X < 1 || Y < 1 || X >= W - 1 || Y >= H - 1 || block[idx(X, Y)]) return false; } return true; };
  const reserved = [];
  const isReserved = (x, y) => reserved.some(r => Math.hypot(x - r.x, y - r.y) < r.r);
  reserved.push({ x: CAMP.x, y: CAMP.y, r: 9 });
  BOSSES.forEach(b => reserved.push({ x: b.x, y: b.y, r: 8 }));
  WAYPOINTS.forEach(w => reserved.push({ x: w.x, y: w.y, r: 3.5 }));

  // 外框
  for (let x = 0; x < W; x++) { block[idx(x, 0)] = block[idx(x, H - 1)] = 1; }
  for (let y = 0; y < H; y++) { block[idx(0, y)] = block[idx(W - 1, y)] = 1; }
  // 道路（記錄，生成障礙時避開）
  const roads = [[CAMP.x, CAMP.y, 34, 70], [CAMP.x, CAMP.y, 40, 22], [34, 70, 56, 48], [40, 22, 56, 18], [56, 48, 66, 44], [66, 44, 92, 80], [66, 44, 104, 51], [56, 18, 80, 30], [80, 30, 104, 51], [104, 51, 116, 60], [116, 60, 138, 24], [92, 80, 106, 82], [106, 82, 130, 80]];
  const roadPts = [];
  roads.forEach(([x0, y0, x1, y1]) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let i = 0; i <= n; i++) { const t = i / n; const wob = Math.sin(t * Math.PI * 3 + x0) * 2.2 * Math.sin(t * Math.PI); roadPts.push({ x: x0 + (x1 - x0) * t + wob * .6, y: y0 + (y1 - y0) * t + wob }); } });
  const nearRoad = (x, y, d) => roadPts.some(p => Math.abs(p.x - x) < d && Math.abs(p.y - y) < d && Math.hypot(p.x - x, p.y - y) < d);

  // 區域交界：岩壁，留缺口
  GATES.forEach(g => {
    for (let y = 1; y < H - 1; y++) {
      if (g.ys.some(([a, b]) => y >= a && y <= b)) continue;
      const off = Math.round((noise(y * .15, g.x, 5) - .5) * 6);
      const th = 2 + (noise(y * .3, g.x, 8) > .55 ? 1 : 0);
      for (let k = 0; k < th; k++) { const x = g.x + off + k - 1; block[idx(x, y)] = 1; }
      objs.push({ k: 'cliff', x: g.x + off, y, z: zone[idx(g.x + off, y)], v: rnd() });
    }
  });
  // 水域
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const z = zone[idx(x, y)]; if (!z || z === 2) continue;
    const n = fbm(x * .07, y * .07, 31 + z);
    if (n > .74 && !isReserved(x, y) && !nearRoad(x, y, 3)) block[idx(x, y)] = 2;
  }
  // 障礙物與裝飾
  const put = (k, x, y, size = 0, extra = {}) => {
    if (!free(x, y, size) || isReserved(x, y) || nearRoad(x, y, 2.2 + size)) return false;
    for (let j = -size; j <= size; j++) for (let i = -size; i <= size; i++) block[idx(x + i, y + j)] = 1;
    objs.push({ k, x, y, z: zone[idx(x, y)], v: rnd(), size, ...extra }); return true;
  };
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const z = zone[idx(x, y)]; if (block[idx(x, y)]) continue;
    const dens = fbm(x * .11, y * .11, 3 + z * 11);
    const r = rnd();
    if (z === 1) {
      if (dens > .58 && r < .32) put('tree', x, y);
      else if (r < .012) put('rock', x, y);
      else if (r < .02) put('crystal', x, y);
      else if (r < .09) objs.push({ k: 'grass', x: x + rnd() - .5, y: y + rnd() - .5, z, v: rnd(), deco: 1 });
      else if (r < .1) objs.push({ k: 'flower', x: x + rnd() - .5, y: y + rnd() - .5, z, v: rnd(), deco: 1 });
    } else if (z === 2) {
      if (dens > .6 && r < .05 && x % 5 === 0 && y % 4 === 0) put('building', x, y, 1, { hgt: 60 + rnd() * 90 });
      else if (r < .012) put('car', x, y);
      else if (r < .025) put('rubble', x, y);
      else if (r < .032) put('crystal', x, y);
      else if (r < .036) put('lamp', x, y);
      else if (r < .07) objs.push({ k: 'debris', x: x + rnd() - .5, y: y + rnd() - .5, z, v: rnd(), deco: 1 });
    } else if (z === 3) {
      if (dens > .55 && r < .3) put('pine', x, y);
      else if (r < .015) put('icerock', x, y);
      else if (r < .02) put('crystal', x, y);
      else if (r < .06) objs.push({ k: 'drift', x: x + rnd() - .5, y: y + rnd() - .5, z, v: rnd(), deco: 1 });
    }
  }
  // 營地
  const campObjs = [['tent', -4, -3], ['tent', 4, -4], ['crates', -6, 2], ['crates', 6, 3], ['fire', 0, 0], ['banner', 0, -6], ['tent', -3, 5]];
  campObjs.forEach(([k, dx, dy]) => { const x = CAMP.x + dx, y = CAMP.y + dy; block[idx(x, y)] = k === 'fire' ? 0 : 1; objs.push({ k, x, y, z: 0, v: rnd() }); });
  // 出怪點
  const packs = [];
  for (let i = 0; i < 4000 && packs.length < 95; i++) {
    const x = 3 + Math.floor(rnd() * (W - 6)), y = 3 + Math.floor(rnd() * (H - 6));
    const z = zone[idx(x, y)]; if (!z || !free(x, y, 1) || isReserved(x, y) || Math.hypot(x - CAMP.x, y - CAMP.y) < 16) continue;
    if (packs.some(p => Math.hypot(p.x - x, p.y - y) < 7)) continue;
    const Z = ZONES[z]; const t = z === 1 ? Math.min(1, Math.hypot(x - CAMP.x, y - CAMP.y) / 50) : z === 2 ? (x - 55) / 50 : (x - 105) / 44;
    const lv = Math.round(Z.lv[0] + (Z.lv[1] - Z.lv[0]) * Math.max(0, Math.min(1, t)));
    packs.push({ x, y, z, lv, elite: rnd() < .14 });
  }
  return { block, zone, objs, packs, roadPts, idx, W, H };
}

export const solid = (w, px, py) => { const x = Math.floor(px / TILE), y = Math.floor(py / TILE); if (x < 0 || y < 0 || x >= W || y >= H) return true; return w.block[y * W + x] !== 0; };

// ───────── 地面區塊預渲染 ─────────
const CH = 8, CPX = CH * TILE;
const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const ZC = ZONES.map(z => z.ground.map(hex));
export function groundColor(w, x, y) {
  const z = w.zone[y * W + x], pal = ZC[z];
  const n = fbm(x * .09, y * .09, 17 + z);
  const a = pal[Math.floor(n * pal.length * .999)], b = pal[(Math.floor(n * pal.length * .999) + 1) % pal.length];
  const f = (n * pal.length) % 1, j = (hash(x, y, 4) - .5) * 4;
  return [a[0] + (b[0] - a[0]) * f + j, a[1] + (b[1] - a[1]) * f + j, a[2] + (b[2] - a[2]) * f + j];
}
export class Ground {
  constructor(w) { this.w = w; this.cache = new Map(); }
  chunk(cx, cy) {
    const key = cx + ',' + cy; let c = this.cache.get(key); if (c) return c;
    c = document.createElement('canvas'); c.width = c.height = CPX; const g = c.getContext('2d'); const w = this.w;
    const x0 = cx * CH, y0 = cy * CH;
    // 底色（多畫一圈以便邊緣融合）
    for (let y = y0 - 1; y <= y0 + CH; y++) for (let x = x0 - 1; x <= x0 + CH; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const [r, gg, b] = groundColor(w, x, y);
      g.fillStyle = `rgb(${r | 0},${gg | 0},${b | 0})`; g.fillRect((x - x0) * TILE, (y - y0) * TILE, TILE, TILE);
    }
    for (let y = y0 - 1; y <= y0 + CH; y++) for (let x = x0 - 1; x <= x0 + CH; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const [r, gg, b] = groundColor(w, x, y);
      for (let q = 0; q < 2; q++) {
      const px = (x - x0 + .5) * TILE + (hash(x, y, 1 + q * 7) - .5) * 48, py = (y - y0 + .5) * TILE + (hash(x, y, 2 + q * 7) - .5) * 48, R = TILE * (1.05 + hash(x, y, 9 + q) * .5);
      const gr = g.createRadialGradient(px, py, 4, px, py, R);
      gr.addColorStop(0, `rgba(${r | 0},${gg | 0},${b | 0},.8)`); gr.addColorStop(1, `rgba(${r | 0},${gg | 0},${b | 0},0)`);
      g.fillStyle = gr; g.fillRect(px - R, py - R, R * 2, R * 2); }
    }
    // 道路
    g.lineCap = 'round';
    const pts = w.roadPts.filter(p => p.x > x0 - 3 && p.x < x0 + CH + 3 && p.y > y0 - 3 && p.y < y0 + CH + 3);
    for (const p of pts) {
      const z = w.zone[Math.floor(p.y) * W + Math.floor(p.x)] || 0;
      const col = z === 2 ? 'rgba(52,52,56,.55)' : z === 3 ? 'rgba(170,180,195,.45)' : 'rgba(150,120,80,.45)';
      const px = (p.x - x0 + .5) * TILE, py = (p.y - y0 + .5) * TILE;
      const gr = g.createRadialGradient(px, py, 0, px, py, TILE * 1.5);
      gr.addColorStop(0, col); gr.addColorStop(.7, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(px - TILE * 1.5, py - TILE * 1.5, TILE * 3, TILE * 3);
    }
    // 細節：草紋、裂縫、雪光、水
    for (let y = y0; y < y0 + CH; y++) for (let x = x0; x < x0 + CH; x++) {
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const z = w.zone[y * W + x], px = (x - x0) * TILE, py = (y - y0) * TILE, b = w.block[y * W + x];
      if (b === 2) { drawWater(g, px, py, z, w, x, y); continue; }
      for (let i = 0; i < 6; i++) {
        const h = hash(x, y, 20 + i), qx = px + hash(x, y, 30 + i) * TILE, qy = py + hash(x, y, 40 + i) * TILE;
        if (z === 1 || z === 0) { g.strokeStyle = `rgba(${h > .5 ? '40,60,20' : '170,190,110'},.35)`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(qx, qy); g.lineTo(qx + (h - .5) * 5, qy - 6 - h * 5); g.stroke(); }
        else if (z === 2) { if (h > .8) { g.strokeStyle = 'rgba(25,25,28,.45)'; g.lineWidth = 1; g.beginPath(); g.moveTo(qx, qy); g.lineTo(qx + 14 * (h - .9) * 10, qy + 8); g.lineTo(qx + 20, qy + 3); g.stroke(); } else if (h < .1) { g.fillStyle = 'rgba(30,30,30,.25)'; g.beginPath(); g.ellipse(qx, qy, 10, 6, 0, 0, 7); g.fill(); } }
        else if (z === 3) { if (h > .7) { g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(qx, qy, 2, 2); } else if (h < .12) { g.fillStyle = 'rgba(150,170,195,.25)'; g.beginPath(); g.ellipse(qx, qy, 14, 5, 0, 0, 7); g.fill(); } }
      }
    }
    this.cache.set(key, c);
    if (this.cache.size > 160) this.cache.delete(this.cache.keys().next().value);
    return c;
  }
  draw(ctx, cam, vw, vh) {
    const cx0 = Math.floor(cam.x / CPX), cy0 = Math.floor(cam.y / CPX), cx1 = Math.floor((cam.x + vw) / CPX), cy1 = Math.floor((cam.y + vh) / CPX);
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      if (cx < 0 || cy < 0 || cx * CH >= W || cy * CH >= H) continue;
      ctx.drawImage(this.chunk(cx, cy), Math.round(cx * CPX - cam.x), Math.round(cy * CPX - cam.y));
    }
  }
}
function drawWater(g, px, py, z, w, x, y) {
  const ice = z === 3;
  g.fillStyle = ice ? '#9fc6de' : '#2f5d74'; g.fillRect(px, py, TILE, TILE);
  // 岸邊：鄰格非水則畫淺色邊
  const edge = (dx, dy) => w.block[(y + dy) * W + x + dx] !== 2;
  g.fillStyle = ice ? 'rgba(235,245,255,.7)' : 'rgba(190,175,120,.6)';
  if (edge(0, -1)) g.fillRect(px, py, TILE, 7); if (edge(0, 1)) g.fillRect(px, py + TILE - 5, TILE, 5);
  if (edge(-1, 0)) g.fillRect(px, py, 6, TILE); if (edge(1, 0)) g.fillRect(px + TILE - 6, py, 6, TILE);
  g.strokeStyle = ice ? 'rgba(255,255,255,.5)' : 'rgba(160,210,230,.35)'; g.lineWidth = 1.5;
  for (let i = 0; i < 2; i++) { const qx = px + hash(x, y, 50 + i) * 40 + 6, qy = py + hash(x, y, 60 + i) * 50 + 8; g.beginPath(); g.moveTo(qx, qy); g.lineTo(qx + 16, qy + (ice ? 10 : 0)); g.stroke(); }
}

// ───────── 物件精靈（預渲染） ─────────
const spriteCache = new Map();
function sprite(key, w, h, fn) { let c = spriteCache.get(key); if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); spriteCache.set(key, c); } return c; }
const shadow = (g, x, y, rx, ry, a = .28) => { const gr = g.createRadialGradient(x, y, 0, x, y, rx); gr.addColorStop(0, `rgba(10,15,20,${a})`); gr.addColorStop(1, 'rgba(10,15,20,0)'); g.save(); g.scale(1, ry / rx); g.fillStyle = gr; g.beginPath(); g.arc(x, y * rx / ry, rx, 0, 7); g.fill(); g.restore(); };
function blob(g, x, y, r, c1, c2) { const gr = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }

const ART = {
  tree: v => sprite('tree' + (v * 4 | 0), 150, 190, (g, w, h) => {
    shadow(g, 75, 172, 50, 16, .35);
    g.fillStyle = '#5a3f2a'; g.fillRect(68, 110, 14, 64); g.fillStyle = '#7a5638'; g.fillRect(68, 110, 5, 64);
    const hue = [[78, 110, 48], [92, 120, 52], [70, 100, 60], [104, 116, 46]][v * 4 | 0];
    const C = (d, a = 1) => `rgba(${hue[0] + d},${hue[1] + d},${hue[2] + d * .5},${a})`;
    [[75, 92, 46], [48, 108, 32], [102, 106, 34], [62, 66, 34], [92, 62, 32], [76, 42, 28]].forEach(([x, y, r], i) => blob(g, x, y, r, C(40 - i * 2), C(-35)));
    g.fillStyle = 'rgba(255,255,220,.12)'; g.beginPath(); g.arc(62, 48, 16, 0, 7); g.fill();
  }),
  pine: v => sprite('pine' + (v * 3 | 0), 130, 200, (g) => {
    shadow(g, 65, 184, 42, 13, .3);
    g.fillStyle = '#4a3526'; g.fillRect(59, 150, 12, 36);
    for (let i = 0; i < 4; i++) {
      const y = 40 + i * 32, hw = 22 + i * 12;
      g.fillStyle = ['#2f5a4c', '#2a5245', '#264b40', '#22443a'][i]; g.beginPath(); g.moveTo(65, y - 34); g.lineTo(65 + hw, y + 26); g.lineTo(65 - hw, y + 26); g.fill();
      g.fillStyle = 'rgba(240,248,255,.92)'; g.beginPath(); g.moveTo(65, y - 34); g.lineTo(65 + hw * .55, y + 2); g.quadraticCurveTo(65, y + 10, 65 - hw * .7, y + 4); g.fill();
    }
  }),
  rock: v => sprite('rock' + (v * 3 | 0), 110, 90, (g) => {
    shadow(g, 55, 74, 44, 12);
    g.fillStyle = '#6d6a63'; g.beginPath(); g.moveTo(14, 72); g.lineTo(24, 34); g.lineTo(52, 18); g.lineTo(84, 30); g.lineTo(98, 70); g.closePath(); g.fill();
    g.fillStyle = '#8d8a82'; g.beginPath(); g.moveTo(24, 34); g.lineTo(52, 18); g.lineTo(84, 30); g.lineTo(60, 44); g.closePath(); g.fill();
    g.fillStyle = '#55524c'; g.beginPath(); g.moveTo(60, 44); g.lineTo(84, 30); g.lineTo(98, 70); g.lineTo(64, 74); g.closePath(); g.fill();
  }),
  icerock: v => sprite('icerock', 110, 100, (g) => {
    shadow(g, 55, 84, 44, 12);
    g.fillStyle = '#8eb3cc'; g.beginPath(); g.moveTo(16, 80); g.lineTo(30, 30); g.lineTo(55, 10); g.lineTo(82, 34); g.lineTo(96, 80); g.closePath(); g.fill();
    g.fillStyle = '#cfe6f5'; g.beginPath(); g.moveTo(30, 30); g.lineTo(55, 10); g.lineTo(60, 52); g.closePath(); g.fill();
    g.fillStyle = '#6f97b2'; g.beginPath(); g.moveTo(60, 52); g.lineTo(82, 34); g.lineTo(96, 80); g.lineTo(62, 82); g.closePath(); g.fill();
  }),
  crystal: v => sprite('crystal' + (v * 2 | 0), 120, 130, (g) => {
    shadow(g, 60, 112, 40, 12, .35);
    const gr = g.createRadialGradient(60, 90, 4, 60, 90, 60); gr.addColorStop(0, 'rgba(255,120,60,.35)'); gr.addColorStop(1, 'rgba(255,120,60,0)'); g.fillStyle = gr; g.fillRect(0, 30, 120, 100);
    [[60, 112, 16, 92, 0], [38, 112, 11, 58, -.35], [82, 112, 12, 64, .3], [50, 112, 8, 40, -.15]].forEach(([x, y, w, h, a]) => {
      g.save(); g.translate(x, y); g.rotate(a);
      g.fillStyle = '#2a2230'; g.beginPath(); g.moveTo(-w, 0); g.lineTo(-w * .8, -h * .75); g.lineTo(0, -h); g.lineTo(w * .8, -h * .75); g.lineTo(w, 0); g.fill();
      g.fillStyle = '#4a3a4c'; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -h); g.lineTo(w * .8, -h * .75); g.lineTo(w, 0); g.fill();
      g.strokeStyle = '#ff8c4a'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -h * .95); g.lineTo(0, -h * .2); g.stroke();
      g.restore();
    });
  }),
  cliff: (v, z) => sprite('cliff' + z + (v * 3 | 0), 120, 150, (g) => {
    const snow = z === 3, urban = z === 2;
    shadow(g, 60, 130, 60, 16, .4);
    const top = snow ? '#e8eff5' : urban ? '#7c7a76' : '#8c7f66', side = snow ? '#8aa1b5' : urban ? '#4d4b48' : '#5f5444', dark = snow ? '#6c8399' : urban ? '#3a3937' : '#4a4135';
    g.fillStyle = side; g.beginPath(); g.moveTo(4, 130); g.lineTo(8, 52); g.lineTo(112, 46); g.lineTo(116, 132); g.closePath(); g.fill();
    g.fillStyle = dark; for (let i = 0; i < 5; i++) { g.fillRect(14 + i * 21 + v * 6, 62 + (i % 2) * 18, 4, 50); }
    g.fillStyle = top; g.beginPath(); g.moveTo(0, 56); g.lineTo(18, 22); g.lineTo(60, 12 + v * 8); g.lineTo(104, 20); g.lineTo(120, 50); g.lineTo(60, 62); g.closePath(); g.fill();
  }),
  building: (v, z, o) => sprite('bld' + (v * 4 | 0) + (o.hgt | 0), 200, 360, (g) => {
    const hg = o.hgt, base = 330, top = base - 96 - hg;
    shadow(g, 100, base, 105, 26, .45);
    g.fillStyle = '#4c4a48'; g.fillRect(8, top + 40, 184, base - top - 40);                 // 正面
    g.fillStyle = '#5f5c58'; g.beginPath(); g.moveTo(8, top + 40); g.lineTo(28, top); g.lineTo(192, top); g.lineTo(192, top + 40); g.closePath(); g.fill(); // 頂
    // 斷裂頂邊
    g.fillStyle = '#3a3836'; g.beginPath(); g.moveTo(120 + v * 40, top); g.lineTo(150 + v * 20, top + 50); g.lineTo(192, top + 30); g.lineTo(192, top); g.fill();
    // 窗
    for (let r = 0; r < Math.floor(hg / 40) + 2; r++) for (let c = 0; c < 4; c++) {
      const lit = hash(r, c, v * 100 | 0) > .86, broke = hash(c, r, 7 + v * 50 | 0) > .6;
      g.fillStyle = lit ? 'rgba(255,170,90,.8)' : broke ? '#1b1a1c' : '#2a3a46';
      g.fillRect(22 + c * 44, top + 56 + r * 40, 26, 22);
    }
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(8, base - 18, 184, 18);
    g.fillStyle = '#ff7a3a'; g.globalAlpha = .5; g.fillRect(30 + v * 80, top + 40, 3, 30); g.globalAlpha = 1;
  }),
  car: v => sprite('car' + (v * 2 | 0), 140, 90, (g) => {
    shadow(g, 70, 72, 62, 14, .4);
    g.fillStyle = v < .5 ? '#5a3a30' : '#3c4650'; g.beginPath(); g.roundRect(10, 36, 120, 34, 6); g.fill();
    g.fillStyle = '#2a2a2c'; g.beginPath(); g.roundRect(34, 18, 66, 24, 6); g.fill();
    g.fillStyle = '#1a1a1a'; [[30, 70], [108, 70]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill(); });
    g.fillStyle = 'rgba(255,120,50,.25)'; g.fillRect(20, 40, 30, 6);
  }),
  rubble: v => sprite('rubble' + (v * 2 | 0), 110, 70, (g) => {
    shadow(g, 55, 58, 48, 10);
    for (let i = 0; i < 9; i++) { const x = 15 + hash(i, 1, v * 9 | 0) * 80, y = 30 + hash(i, 2, 3) * 26, s = 8 + hash(i, 3, 1) * 14; g.fillStyle = ['#6e6b66', '#57544f', '#86827b'][i % 3]; g.beginPath(); g.moveTo(x, y + s * .5); g.lineTo(x + s * .3, y - s * .5); g.lineTo(x + s, y - s * .3); g.lineTo(x + s * 1.1, y + s * .5); g.fill(); }
    g.strokeStyle = '#3a2a22'; g.lineWidth = 3; g.beginPath(); g.moveTo(20, 44); g.lineTo(86, 30); g.stroke();
  }),
  lamp: () => sprite('lamp', 60, 170, (g) => { shadow(g, 30, 160, 14, 5); g.fillStyle = '#2c2e32'; g.fillRect(27, 30, 6, 132); g.fillRect(27, 28, 22, 5); g.fillStyle = '#ffcf7a'; g.fillRect(42, 32, 10, 5); }),
  tent: v => sprite('tent', 170, 130, (g) => {
    shadow(g, 85, 112, 78, 16, .35);
    g.fillStyle = '#d8d4c8'; g.beginPath(); g.moveTo(10, 110); g.lineTo(85, 20); g.lineTo(160, 110); g.fill();
    g.fillStyle = '#b6b0a2'; g.beginPath(); g.moveTo(85, 20); g.lineTo(160, 110); g.lineTo(110, 110); g.fill();
    g.fillStyle = '#2b2b30'; g.beginPath(); g.moveTo(70, 110); g.lineTo(85, 66); g.lineTo(100, 110); g.fill();
    g.fillStyle = '#1e88c8'; g.fillRect(40, 72, 18, 4);
  }),
  crates: () => sprite('crates', 130, 110, (g) => {
    shadow(g, 65, 96, 60, 12);
    const box = (x, y, s) => { g.fillStyle = '#4a5560'; g.fillRect(x, y, s, s); g.fillStyle = '#5e6c78'; g.fillRect(x, y, s, 8); g.strokeStyle = '#2e353c'; g.lineWidth = 2; g.strokeRect(x + 1, y + 1, s - 2, s - 2); g.fillStyle = '#e8e8e8'; g.fillRect(x + s / 2 - 8, y + s / 2, 16, 4); };
    box(14, 46, 50); box(66, 52, 44); box(36, 8, 42);
  }),
  fire: () => sprite('fire', 90, 70, (g) => { shadow(g, 45, 52, 36, 10); g.fillStyle = '#4a3a2a'; g.fillRect(20, 44, 50, 8); g.fillRect(30, 40, 30, 6); }),
  banner: () => sprite('banner', 120, 220, (g) => {
    shadow(g, 60, 206, 30, 8); g.fillStyle = '#2b2e34'; g.fillRect(56, 20, 8, 190);
    g.fillStyle = '#1b1d22'; g.fillRect(64, 26, 50, 80); g.fillStyle = '#e8eef4';
    g.beginPath(); g.moveTo(89, 42); g.lineTo(104, 66); g.lineTo(89, 90); g.lineTo(74, 66); g.closePath(); g.fill();
    g.fillStyle = '#1b1d22'; g.beginPath(); g.moveTo(89, 54); g.lineTo(96, 66); g.lineTo(89, 78); g.lineTo(82, 66); g.closePath(); g.fill();
  }),
};
export function drawObj(ctx, o, sx, sy, t) {
  const k = o.k;
  if (k === 'grass') { ctx.strokeStyle = o.v > .5 ? '#5e7a36' : '#7f9a48'; ctx.lineWidth = 2.2; for (let i = 0; i < 5; i++) { const a = (i - 2) * .3 + Math.sin(t * 1.6 + o.x) * .08; ctx.beginPath(); ctx.moveTo(sx + (i - 2) * 3, sy); ctx.quadraticCurveTo(sx + (i - 2) * 4, sy - 9, sx + (i - 2) * 3 + Math.sin(a) * 16, sy - 14 - (i % 2) * 5); ctx.stroke(); } return; }
  if (k === 'flower') { ctx.fillStyle = ['#ffd75e', '#ff8fb0', '#ffffff'][o.v * 3 | 0]; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(sx + i * 7 - 7, sy - 4 - (i % 2) * 4, 3, 0, 7); ctx.fill(); } return; }
  if (k === 'debris') { ctx.fillStyle = 'rgba(40,38,36,.7)'; ctx.fillRect(sx - 8, sy - 3, 10 + o.v * 10, 4); ctx.fillStyle = 'rgba(120,115,110,.7)'; ctx.fillRect(sx + 4, sy - 6, 5, 5); return; }
  if (k === 'drift') { ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.ellipse(sx, sy, 22 + o.v * 14, 7, 0, 0, 7); ctx.fill(); ctx.fillStyle = 'rgba(170,190,210,.35)'; ctx.beginPath(); ctx.ellipse(sx + 3, sy + 3, 20 + o.v * 12, 4, 0, 0, 3.2); ctx.fill(); return; }
  const fn = ART[k]; if (!fn) return;
  const c = fn(o.v, o.z, o);
  const anchor = { tree: 172, pine: 184, rock: 74, icerock: 84, crystal: 112, cliff: 128, building: 330, car: 72, rubble: 58, lamp: 160, tent: 112, crates: 96, fire: 52, banner: 206 }[k];
  const sway = (k === 'tree' || k === 'pine') ? Math.sin(t * 1.2 + o.x * .7) * 1.5 : 0;
  ctx.drawImage(c, Math.round(sx - c.width / 2 + sway), Math.round(sy - anchor + TILE * .35));
  if (k === 'crystal') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .25 + Math.sin(t * 2 + o.x) * .1; const gr = ctx.createRadialGradient(sx, sy - 30, 0, sx, sy - 30, 70); gr.addColorStop(0, '#ff7a30'); gr.addColorStop(1, 'rgba(255,100,40,0)'); ctx.fillStyle = gr; ctx.fillRect(sx - 70, sy - 100, 140, 140); ctx.restore(); }
  if (k === 'fire') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 6; i++) { const f = (t * 2 + i / 6) % 1; ctx.fillStyle = `rgba(255,${150 - f * 100 | 0},40,${(1 - f) * .7})`; ctx.beginPath(); ctx.arc(sx + Math.sin(i * 2 + t * 3) * 8, sy + 8 - f * 50, 12 * (1 - f) + 3, 0, 7); ctx.fill(); } const gr = ctx.createRadialGradient(sx, sy, 0, sx, sy, 160); gr.addColorStop(0, 'rgba(255,150,60,.35)'); gr.addColorStop(1, 'rgba(255,150,60,0)'); ctx.fillStyle = gr; ctx.fillRect(sx - 160, sy - 160, 320, 320); ctx.restore(); }
  if (k === 'lamp') { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const gr = ctx.createRadialGradient(sx + 17, sy - 115, 0, sx + 17, sy - 115, 90); gr.addColorStop(0, 'rgba(255,200,120,.35)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); ctx.fillStyle = gr; ctx.fillRect(sx - 80, sy - 210, 200, 200); ctx.restore(); }
}
