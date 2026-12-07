// 世界：程式生成地形、障礙物、出怪點，並以預先渲染的區塊繪製地面。
import { finish } from './props2d.js';
import { TILE, ZONES } from './data.js';

export const W = 220, H = 252;
export const SOUTH = 141;   // 南半部（第 4～7 區）起始列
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

export const CAMP = { x: 16, y: 66 };
// 家園：營地南方的圍籬區（農田、炊事台、獸欄）
export const HOME = { x0: 4, y0: 76, x1: 31, y1: 100 };
export const PLOTS = []; for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) PLOTS.push({ x: 6 + c, y: 80 + r + (r > 1 ? 1 : 0) });
export const KITCHEN = { x: 17, y: 81 }, PEN = { x0: 19, y0: 86, x1: 29, y1: 98 }, HOMESIGN = { x: 10, y: 78 };
export const GATES = [{ x: 78, y0: 1, y1: 140, ys: [[60, 70], [22, 30], [108, 116]] }, { x: 152, y0: 1, y1: 140, ys: [[64, 74], [28, 36], [110, 118]] },
  { x: 165, y0: 141, y1: 250, ys: [[176, 186], [222, 230]] }, { x: 110, y0: 141, y1: 250, ys: [[160, 168], [204, 212]] }, { x: 55, y0: 141, y1: 250, ys: [[178, 186], [226, 232]] }];
// 南北交界：只有凍原南方的冰谷可以通往維多利亞
export const HWALL = { y: 140, x0: 1, x1: 218, xs: [[178, 190]] };
export const BOSSES = [{ zone: 1, x: 58, y: 20 }, { zone: 2, x: 128, y: 118 }, { zone: 3, x: 198, y: 30 }, { zone: 4, x: 200, y: 222 }, { zone: 5, x: 132, y: 232 }, { zone: 6, x: 82, y: 222 }, { zone: 7, x: 24, y: 214 }];
export const WAYPOINTS = [{ id: 'camp', name: '前進營地', x: 19, y: 70 }, { id: 'w1', name: '外環檢查站', x: 46, y: 104 }, { id: 'w1b', name: '高架橋下', x: 50, y: 44 },
  { id: 'w2', name: '切城外圍', x: 92, y: 64 }, { id: 'w2b', name: '中央廣場', x: 122, y: 92 }, { id: 'w3', name: '凍原營火', x: 166, y: 84 }, { id: 'w3b', name: '廢棄車站', x: 196, y: 58 },
  { id: 'w4', name: '倫蒂尼姆外城', x: 186, y: 154 }, { id: 'w4b', name: '蒸汽工廠區', x: 192, y: 196 }, { id: 'w5', name: '騎士驛站', x: 148, y: 172 }, { id: 'w5b', name: '競技場外圍', x: 128, y: 210 },
  { id: 'w6', name: '漁村廢墟', x: 92, y: 166 }, { id: 'w6b', name: '燈塔岬角', x: 70, y: 208 }, { id: 'w7', name: '山門', x: 40, y: 166 }, { id: 'w7b', name: '雲海亭', x: 18, y: 190 }];
// 各區簡易營地：首次抵達需消耗前哨信標＋龍門幣＋當地素材開設；開設後可傳送，半徑 SAFE_R 格內敵人不刷新、無法靠近、不造成傷害
export const SAFE_R = 8;
export const OUTPOSTS = [{ id: 'o1', zone: 1, name: '外環前哨營', x: 30, y: 30 }, { id: 'o2', zone: 2, name: '切城前哨營', x: 108, y: 40 }, { id: 'o3', zone: 3, name: '凍原前哨營', x: 182, y: 100 },
  { id: 'o4', zone: 4, name: '維多利亞前哨營', x: 204, y: 172 }, { id: 'o5', zone: 5, name: '卡西米爾前哨營', x: 140, y: 192 }, { id: 'o6', zone: 6, name: '伊比利亞前哨營', x: 96, y: 192 }, { id: 'o7', zone: 7, name: '大炎前哨營', x: 34, y: 196 }];
OUTPOSTS.forEach(o => WAYPOINTS.push({ id: o.id, name: o.name, x: o.x, y: o.y, outpost: o }));
export const inSafe = (G, px, py) => { for (const o of OUTPOSTS) if (G.S.wp[o.id] && Math.hypot(px / 64 - o.x - .5, py / 64 - o.y - .5) < SAFE_R) return o; return null; };

// 區域邊界帶雜訊
export function zoneIndexAt(tx, ty) {
  const n = (noise(tx * .08, ty * .08, 99) - .5) * 6;
  if (Math.hypot(tx - CAMP.x, ty - CAMP.y) < 10 + n * .3) return 0;
  if (tx >= HOME.x0 - 1 && tx <= HOME.x1 + 1 && ty >= HOME.y0 - 2 && ty <= HOME.y1 + 1) return 0;
  if (ty + n * .4 >= SOUTH) return tx + n >= 165 ? 4 : tx + n >= 110 ? 5 : tx + n >= 55 ? 6 : 7;
  if (tx + n < 78) return 1;
  if (tx + n < 152) return 2;
  return 3;
}
export const inHome = (tx, ty) => tx >= HOME.x0 && tx <= HOME.x1 && ty >= HOME.y0 && ty <= HOME.y1;

export function genWorld(seed = 20261206) {
  const rnd = rngOf(seed);
  const block = new Uint8Array(W * H);   // 0 可走、1 障礙、2 水
  const zone = new Uint8Array(W * H);
  const road = new Float32Array(W * H);  // 道路強度 0～1（地面著色與避開障礙）
  const street = new Uint8Array(W * H);  // 切城街道
  const objs = [];
  const idx = (x, y) => y * W + x;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) zone[idx(x, y)] = zoneIndexAt(x, y);
  const free = (x, y, r = 0) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const X = x + i, Y = y + j; if (X < 1 || Y < 1 || X >= W - 1 || Y >= H - 1 || block[idx(X, Y)]) return false; } return true; };
  const reserved = [];
  const isReserved = (x, y) => reserved.some(r => Math.hypot(x - r.x, y - r.y) < r.r);
  reserved.push({ x: CAMP.x, y: CAMP.y, r: 10 });
  BOSSES.forEach(b => reserved.push({ x: b.x, y: b.y, r: 9 }));
  WAYPOINTS.forEach(w => reserved.push({ x: w.x, y: w.y, r: w.outpost ? SAFE_R + 3 : 4 }));
  const homeArea = (x, y) => x >= HOME.x0 - 2 && x <= HOME.x1 + 2 && y >= HOME.y0 - 3 && y <= HOME.y1 + 2;

  for (let x = 0; x < W; x++) { block[idx(x, 0)] = block[idx(x, H - 1)] = 1; }
  for (let y = 0; y < H; y++) { block[idx(0, y)] = block[idx(W - 1, y)] = 1; }
  // 公路（外環高速公路與郊區道路）
  const roads = [[16, 66, 46, 104], [16, 66, 50, 44], [50, 44, 58, 22], [46, 104, 80, 112], [50, 44, 80, 26], [46, 104, 64, 70], [64, 70, 80, 65],
    [152, 69, 166, 84], [166, 84, 196, 58], [196, 58, 198, 32], [152, 32, 196, 58], [152, 114, 180, 112], [180, 112, 166, 84], [16, 66, 17, 78],
    [180, 112, 184, 140], [184, 140, 186, 154], [186, 154, 192, 196], [192, 196, 200, 222], [186, 154, 165, 181], [165, 181, 148, 172], [148, 172, 128, 210], [128, 210, 132, 232],
    [148, 172, 110, 164], [110, 164, 92, 166], [92, 166, 70, 208], [70, 208, 82, 222], [92, 166, 55, 182], [55, 182, 40, 166], [40, 166, 18, 190], [18, 190, 24, 214]];
  const roadPts = [];
  const stamp = (px, py, rad) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const x = Math.round(px) + dx, y = Math.round(py) + dy; if (x < 0 || y < 0 || x >= W || y >= H) continue; const v = Math.max(0, 1 - Math.hypot(x - px, y - py) / rad); if (v > road[idx(x, y)]) road[idx(x, y)] = v; } };
  roads.forEach(([x0, y0, x1, y1]) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let i = 0; i <= n; i++) { const t = i / n; const wob = Math.sin(t * Math.PI * 2 + x0) * 1.6 * Math.sin(t * Math.PI); const p = { x: x0 + (x1 - x0) * t + wob * .5, y: y0 + (y1 - y0) * t + wob }; roadPts.push(p); stamp(p.x, p.y, 2.6); } });
  // 切城：棋盤式街道
  for (let y = 2; y < H - 2; y++) for (let x = 79; x < 152; x++) { if (zone[idx(x, y)] !== 2) continue; if ((x - 80) % 13 < 3 || (y - 4) % 12 < 3) { street[idx(x, y)] = 1; road[idx(x, y)] = Math.max(road[idx(x, y)], .9); } }
  const nearRoad = (x, y) => road[idx(x, y)] > .05;

  // 區域交界岩壁（凍原側為冰崖、切城側為倒塌的城牆）
  GATES.forEach(g => {
    for (let y = g.y0; y < Math.min(H - 1, g.y1); y++) {
      if (g.ys.some(([a, b]) => y >= a && y <= b)) { for (let k = -3; k <= 3; k++) stamp(g.x + k, y, 2); continue; }
      const off = Math.round((noise(y * .15, g.x, 5) - .5) * 6);
      const th = 2 + (noise(y * .3, g.x, 8) > .55 ? 1 : 0);
      for (let k = 0; k < th; k++) { const x = g.x + off + k - 1; block[idx(x, y)] = 1; }
      objs.push({ k: 'cliff', x: g.x + off, y, z: zone[idx(g.x + off + 2, y)], v: rnd() });
    }
  });
  // 南北交界牆（凍原側為冰崖）
  for (let x = HWALL.x0; x <= HWALL.x1; x++) {
    if (HWALL.xs.some(([a, b]) => x >= a && x <= b)) { for (let k = -3; k <= 3; k++) stamp(x, HWALL.y + k, 2); continue; }
    const off = Math.round((noise(x * .15, 3, 6) - .5) * 4);
    for (let k = 0; k < 3; k++) block[idx(x, HWALL.y + off + k - 1)] = 1;
    if (x % 1 === 0) objs.push({ k: 'cliff', x, y: HWALL.y + off, z: zone[idx(x, HWALL.y - 4)], v: rnd() });
  }
  // 伊比利亞：南方海岸（深水不可走）
  for (let y = 200; y < H - 1; y++) for (let x = 56; x < 110; x++) { if (zone[idx(x, y)] !== 6) continue; const sea = H - 14 + (noise(x * .08, 1, 12) - .5) * 14; if (y > sea && !isReserved(x, y)) block[idx(x, y)] = 2; }
  // 水域：外環偶有積水窪地；凍原有結冰湖
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const z = zone[idx(x, y)]; if (z !== 1 && z !== 3 && z !== 4 && z !== 7) continue;
    const n = fbm(x * .07, y * .07, 31 + z);
    if (n > (z === 3 ? .72 : z === 7 ? .74 : .8) && !isReserved(x, y) && !nearRoad(x, y) && !homeArea(x, y)) block[idx(x, y)] = 2;
  }
  const put = (k, x, y, size = 0, extra = {}) => {
    if (x < 2 || y < 2 || x >= W - 2 || y >= H - 2) return false;
    if (!free(x, y, size) || isReserved(x, y) || homeArea(x, y)) return false;
    for (let j = -size; j <= size; j++) for (let i = -size; i <= size; i++) if (nearRoad(x + i, y + j)) return false;
    for (let j = -size; j <= size; j++) for (let i = -size; i <= size; i++) block[idx(x + i, y + j)] = 1;
    objs.push({ k, x, y, z: zone[idx(x, y)], v: rnd(), size, ...extra }); return true;
  };
  const deco = (k, x, y) => { if (!homeArea(x, y)) objs.push({ k, x: x + rnd() - .5, y: y + rnd() - .5, z: zone[idx(x, y)], v: rnd(), deco: 1 }); };
  // 高架公路：沿營地→高架橋下→北方的道路架設橋墩（可從橋下穿過）
  const hw = []; [[16, 66, 50, 44], [50, 44, 80, 26]].forEach(([x0, y0, x1, y1]) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 5); for (let i = 1; i < n; i++) { const t = i / n; hw.push({ x: Math.round(x0 + (x1 - x0) * t), y: Math.round(y0 + (y1 - y0) * t), a: Math.atan2(y1 - y0, x1 - x0) }); } });
  hw.forEach((p, i) => { if (isReserved(p.x, p.y) || p.x > 76) return; const nx = -Math.sin(p.a), ny = Math.cos(p.a); [-1, 1].forEach(s => { const x = Math.round(p.x + nx * 2.4 * s), y = Math.round(p.y + ny * 2.4 * s); if (x > 1 && y > 1) block[idx(x, y)] = 1; }); objs.push({ k: 'hwy', x: p.x, y: p.y, z: 1, a: p.a, v: rnd(), broken: i % 7 === 5 }); });
  // 切城：街區內放大樓
  for (let by = 4; by < H - 6; by += 12) for (let bx = 80; bx < 150; bx += 13) {
    const cx = bx + 3 + 4, cy = by + 3 + 4;
    if (zone[idx(cx, cy)] !== 2 || isReserved(cx, cy)) continue;
    const r = rnd();
    if (r < .62) { const sz = 3; let ok = true; for (let j = -sz; j <= sz; j++) for (let i = -sz; i <= sz; i++) if (block[idx(cx + i, cy + j)] || street[idx(cx + i, cy + j)]) ok = false; if (ok) { for (let j = -sz; j <= sz; j++) for (let i = -sz; i <= sz; i++) block[idx(cx + i, cy + j)] = 1; objs.push({ k: 'tower', x: cx, y: cy, z: 2, v: rnd(), size: sz, hgt: 4 + rnd() * 9, collapsed: rnd() < .35 }); continue; } }
    if (r < .8) put('building', cx, cy, 1, { hgt: 60 + rnd() * 90 });
  }
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) {
    const z = zone[idx(x, y)]; if (block[idx(x, y)]) continue;
    const dens = fbm(x * .11, y * .11, 3 + z * 11), r = rnd();
    if (z === 1) {   // 外環：乾燥荒原、工業郊區
      if (dens > .66 && r < .06) put('mesa', x, y, 1);
      else if (r < .006) put('deadtree', x, y);
      else if (r < .012) put('rock', x, y);
      else if (r < .02) put('crystal', x, y);
      else if (road[idx(x, y)] === 0 && Math.max(road[idx(x + 2, y)], road[idx(x - 2, y)], road[idx(x, y + 2)], road[idx(x, y - 2)]) > .3 && r < .07) put(rnd() < .5 ? 'container' : 'barrier', x, y, rnd() < .5 ? 0 : 0);
      else if (r < .03 && dens < .35) put('container', x, y);
      else if (r < .09) deco('shrub', x, y);
      else if (r < .11) deco('pebble', x, y);
    } else if (z === 2) {   // 切城廢墟
      if (street[idx(x, y)]) { if (r < .012) objs.push({ k: 'car', x, y, z, v: rnd(), deco: 1, solid: 0 }); else if (r < .03) deco('debris', x, y); else if (r < .034) deco('barrel', x, y); continue; }
      if (r < .03) put('rubble', x, y);
      else if (r < .042) put('barricade', x, y);
      else if (r < .05) put('crystal', x, y);
      else if (r < .056) put('lamp', x, y);
      else if (r < .06) put('rflag', x, y);
      else if (r < .1) deco('debris', x, y);
    } else if (z === 3) {   // 烏薩斯凍原
      if (dens > .55 && r < .28) put('pine', x, y);
      else if (r < .012) put('icerock', x, y);
      else if (r < .018) put('crystal', x, y);
      else if (r < .022) put('bunker', x, y, 1);
      else if (r < .07) deco('drift', x, y);
    } else if (z === 4) {   // 維多利亞：紅磚工廠、蒸汽管線、煤氣燈、霧
      if (dens > .58 && r < .05) put('brick', x, y, 2, { hgt: 2 + rnd() * 3 });
      else if (r < .004) put('chimney', x, y);
      else if (r < .012) put('pipe', x, y, 0, { a: rnd() < .5 ? 0 : 1 });
      else if (r < .018) put('gaslamp', x, y);
      else if (r < .024) put('container', x, y);
      else if (r < .03) put('crystal', x, y);
      else if (r < .07) deco('debris', x, y);
      else if (r < .08) deco('barrel', x, y);
    } else if (z === 5) {   // 卡西米爾：騎士營帳、競技旗、木柵、零星樹
      if (dens > .65 && r < .04) put('pavilion', x, y, 1);
      else if (r < .003) put('billboard', x, y, 1);
      else if (r < .01) put('tree', x, y);
      else if (r < .016) put('kbanner', x, y);
      else if (r < .022) put('hay', x, y);
      else if (r < .028) put('rock', x, y);
      else if (r < .034) put('kfence', x, y, 0, { a: rnd() < .5 ? 0 : 1 });
      else if (r < .09) deco('grass', x, y);
      else if (r < .1) deco('flower', x, y);
    } else if (z === 6) {   // 伊比利亞：黑礁、海嗣增生、沉船、漁村殘骸
      if (dens > .6 && r < .05) put('coral', x, y);
      else if (r < .0018) put('church', x, y, 2);
      else if (r < .016) put('blackrock', x, y);
      else if (r < .02) put('wreck', x, y, 2);
      else if (r < .026) put('hut', x, y, 1);
      else if (r < .03) put('crystal', x, y);
      else if (r < .08) deco('pebble', x, y);
    } else if (z === 7) {   // 大炎：喀斯特石柱、松、樓閣、燈籠
      if (dens > .62 && r < .06) put('karst', x, y, 1);
      else if (r < .002) put('paifang', x, y, 1);
      else if (r < .014) put('ypine', x, y);
      else if (r < .018) put('lantern', x, y);
      else if (r < .022) put('pagoda', x, y, 2);
      else if (r < .028) put('rock', x, y);
      else if (r < .08) deco('grass', x, y);
    }
  }
  // 伊比利亞燈塔、大炎樓閣（地標）
  for (let k = 0; k < 400 && !put('lighthouse', 64 + (k % 20) - 10, 232 - Math.floor(k / 20) * 2, 2); k++); put('pagoda', 30, 176, 2, { big: 1 }); put('pagoda', 14, 200, 2, { big: 1 });
  // 凍原鐵路（裝飾）與廢棄車廂
  for (let x = 153; x < W - 2; x++) { const y = 58 + Math.round(Math.sin(x * .05) * 3); objs.push({ k: 'rail', x, y, z: 3, v: rnd(), deco: 1 }); road[idx(x, y)] = Math.max(road[idx(x, y)], .35); if (x % 17 === 0 && !isReserved(x, y - 2)) put('traincar', x, y - 2, 1); }
  // 營地：羅德島帳篷、補給、營火、旗幟、登陸艦船體
  const campObjs = [['tent', -4, -3], ['tent', 4, -4], ['crates', -6, 2], ['crates', 6, 3], ['fire', 0, 0], ['banner', 0, -6], ['tent', -3, 5], ['hull', 0, -9]];
  campObjs.forEach(([k, dx, dy]) => { const x = CAMP.x + dx, y = CAMP.y + dy; if (k === 'hull') { for (let i = -5; i <= 5; i++) for (let j = -1; j <= 1; j++) block[idx(x + i, y + j)] = 1; } else block[idx(x, y)] = k === 'fire' ? 0 : 1; objs.push({ k, x, y, z: 0, v: rnd() }); });
  // 家園：圍籬、草地點綴
  for (let x = HOME.x0; x <= HOME.x1; x++) for (const y of [HOME.y0 - 1, HOME.y1 + 1]) { if (y === HOME.y0 - 1 && x >= 15 && x <= 18) continue; block[idx(x, y)] = 1; objs.push({ k: 'fence', x, y, z: 0, a: 0, v: rnd() }); }
  for (let y = HOME.y0; y <= HOME.y1; y++) for (const x of [HOME.x0 - 1, HOME.x1 + 1]) { block[idx(x, y)] = 1; objs.push({ k: 'fence', x, y, z: 0, a: 1, v: rnd() }); }
  for (let x = PEN.x0; x <= PEN.x1; x++) for (const y of [PEN.y0 - 1]) { if (x >= 23 && x <= 25) continue; block[idx(x, y)] = 1; objs.push({ k: 'fence', x, y, z: 0, a: 0, v: rnd() }); }
  for (let y = PEN.y0; y <= PEN.y1; y++) { block[idx(PEN.x0 - 1, y)] = 1; objs.push({ k: 'fence', x: PEN.x0 - 1, y, z: 0, a: 1, v: rnd() }); }
  block[idx(KITCHEN.x, KITCHEN.y)] = 1; objs.push({ k: 'kitchen', x: KITCHEN.x, y: KITCHEN.y, z: 0, v: 0 });
  objs.push({ k: 'trough', x: 27, y: 87, z: 0, v: 0 }); block[idx(27, 87)] = 1;
  for (let y = HOME.y0; y <= HOME.y1; y++) for (let x = HOME.x0; x <= HOME.x1; x++) if (rnd() < .12 && !PLOTS.some(p => p.x === x && p.y === y)) objs.push({ k: 'grass', x: x + rnd() - .5, y: y + rnd() - .5, z: 0, v: rnd(), deco: 1 });
  // 出怪點、獸群、補給箱
  const lvAt = (x, y, z) => { const Z = ZONES[z]; const t = z === 1 ? Math.min(1, Math.hypot(x - CAMP.x, y - CAMP.y) / 70) : z === 2 ? (x - 78) / 74 : z === 3 ? (x - 152) / 66 : z === 4 ? (y - 141) / 100 : z === 5 ? (165 - x) / 55 : z === 6 ? (110 - x) / 55 : (55 - x) / 55; return Math.round(Z.lv[0] + (Z.lv[1] - Z.lv[0]) * Math.max(0, Math.min(1, t))); };
  const packs = [], herds = [], chests = [];
  for (let i = 0; i < 9000 && packs.length < 250; i++) {
    const x = 3 + Math.floor(rnd() * (W - 6)), y = 3 + Math.floor(rnd() * (H - 6));
    const z = zone[idx(x, y)]; if (!z || !free(x, y, 1) || isReserved(x, y) || Math.hypot(x - CAMP.x, y - CAMP.y) < 18) continue;
    if (packs.some(p => Math.hypot(p.x - x, p.y - y) < 10)) continue;
    packs.push({ x, y, z, lv: lvAt(x, y, z), elite: rnd() < .14 });
  }
  for (let i = 0; i < 6000 && herds.length < 120; i++) {
    const x = 3 + Math.floor(rnd() * (W - 6)), y = 3 + Math.floor(rnd() * (H - 6));
    const z = zone[idx(x, y)]; if (!z || !free(x, y, 1) || street[idx(x, y)] || Math.hypot(x - CAMP.x, y - CAMP.y) < 14 || herds.some(p => Math.hypot(p.x - x, p.y - y) < 10) || packs.some(p => Math.hypot(p.x - x, p.y - y) < 5)) continue;
    herds.push({ x, y, z, lv: Math.max(1, lvAt(x, y, z) - 1), herd: 1, big: rnd() < .18 });
  }
  for (let i = 0; i < 6000 && chests.length < 140; i++) {
    const x = 3 + Math.floor(rnd() * (W - 6)), y = 3 + Math.floor(rnd() * (H - 6));
    const z = zone[idx(x, y)]; if (!z || !free(x, y, 0) || isReserved(x, y) || chests.some(p => Math.hypot(p.x - x, p.y - y) < 9)) continue;
    block[idx(x, y)] = 1; chests.push({ x, y, z, lv: lvAt(x, y, z), rare: rnd() < .15 });
  }
  // 前哨營地：清出空地並擺上帳篷、補給箱、營火、旗幟
  for (const o of OUTPOSTS) {
    for (let i = objs.length - 1; i >= 0; i--) if (Math.hypot(objs[i].x - o.x, objs[i].y - o.y) < 6.5) objs.splice(i, 1);
    for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const X = o.x + i, Y = o.y + j; if (X > 0 && Y > 0 && X < W - 1 && Y < H - 1 && Math.hypot(i, j) < 6.5 && block[idx(X, Y)] === 1) block[idx(X, Y)] = 0; }
    [['tent', -3, -2], ['tent', 3, -2], ['crates', -3, 2], ['fire', 0, 2], ['banner', 2, 3]].forEach(([k, dx, dy]) => { const x = o.x + dx, y = o.y + dy; if (k !== 'fire') block[idx(x, y)] = 1; objs.push({ k, x, y, z: o.zone, v: rnd(), op: 1 }); });
  }
  return { block, zone, objs, packs, herds, chests, roadPts, road, street, idx, W, H };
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
export const GROUND_DECOR = new Set(['grass', 'shrub', 'pebble', 'flower', 'debris', 'drift']);
let grain = null;
function grainTex() {
  if (grain) return grain; grain = document.createElement('canvas'); grain.width = grain.height = CPX; const g = grain.getContext('2d'), im = g.createImageData(CPX, CPX);
  for (let i = 0; i < im.data.length; i += 4) { const v = 128 + (Math.random() - .5) * 70; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); return grain;
}
export class Ground {
  constructor(w) {
    this.w = w; this.cache = new Map(); this.previews = new Map(); this.pending = new Map(); this.scheduled = false; this.cacheLimit = 48; this.waiters = []; this.decor = new Map();
    for (const o of w.objs) if (GROUND_DECOR.has(o.k)) { const key = Math.floor(o.x / CH) + ',' + Math.floor(o.y / CH); if (!this.decor.has(key)) this.decor.set(key, []); this.decor.get(key).push(o); }
  }
  ready() { return this.pending.size ? new Promise(resolve => this.waiters.push(resolve)) : Promise.resolve(); }
  queueChunk(cx, cy) {
    if (cx < 0 || cy < 0 || cx * CH >= W || cy * CH >= H) return;
    const key = cx + ',' + cy;
    if (this.cache.has(key) || this.pending.has(key)) return;
    this.pending.set(key, { cx, cy });
    this.schedule();
  }
  schedule() {
    if (this.scheduled || !this.pending.size) return;
    this.scheduled = true;
    const run = () => {
      this.scheduled = false; const started = performance.now(); let count = 0;
      // 詳細貼圖移出戰鬥幀，每個背景工作最多建立兩塊、約 4 毫秒。
      while (this.pending.size && count < 2 && performance.now() - started < 4) {
        const [key, p] = this.pending.entries().next().value; this.pending.delete(key); this.chunk(p.cx, p.cy); count++;
      }
      if (!this.pending.size) this.waiters.splice(0).forEach(resolve => resolve());
      this.schedule();
    };
    if (typeof requestIdleCallback === 'function') requestIdleCallback(run, { timeout: 100 }); else setTimeout(run, 0);
  }
  preview(cx, cy) {
    const key = cx + ',' + cy; if (this.previews.has(key)) return this.previews.get(key);
    const c = document.createElement('canvas'); c.width = c.height = CH; const g = c.getContext('2d');
    for (let yy = 0; yy < CH; yy++) for (let xx = 0; xx < CH; xx++) {
      const x = cx * CH + xx, y = cy * CH + yy; if (x >= W || y >= H) continue;
      const [r, green, b] = groundColor(this.w, x, y); const i = y * W + x;
      g.fillStyle = this.w.block[i] === 2 ? this.w.zone[i] === 3 ? '#bdced8' : '#4c7681' : this.w.road[i] > .35 ? '#8b806a' : `rgb(${r | 0},${green | 0},${b | 0})`; g.fillRect(xx, yy, 1, 1);
    }
    this.previews.set(key, c); if (this.previews.size > 64) this.previews.delete(this.previews.keys().next().value); return c;
  }
  prewarm(cam, vw, vh, vis) {
    const cx0 = Math.floor(cam.x / CPX) - 1, cy0 = Math.floor(cam.y / CPX) - 1, cx1 = Math.floor((cam.x + vw) / CPX) + 1, cy1 = Math.floor((cam.y + vh) / CPX) + 1;
    this.cacheLimit = Math.max(48, Math.min(160, (cx1 - cx0 + 1) * (cy1 - cy0 + 1)));
    for (const [key, p] of this.pending) if (p.cx < cx0 || p.cx > cx1 || p.cy < cy0 || p.cy > cy1) this.pending.delete(key);
    const cells = [], mx = (cx0 + cx1) / 2, my = (cy0 + cy1) / 2;
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) if (!vis || vis(cx, cy)) cells.push({ cx, cy, d: Math.abs(cx - mx) + Math.abs(cy - my) });
    cells.sort((a, b) => a.d - b.d).forEach(p => this.queueChunk(p.cx, p.cy));
  }
  chunk(cx, cy) {
    const key = cx + ',' + cy; let c = this.cache.get(key); if (c) { this.cache.delete(key); this.cache.set(key, c); return c; }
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
      const col = z === 2 ? 'rgba(52,52,56,.55)' : z === 3 ? 'rgba(170,180,195,.45)' : z === 4 ? 'rgba(62,58,56,.6)' : z === 5 ? 'rgba(176,146,96,.5)' : z === 6 ? 'rgba(196,186,160,.4)' : z === 7 ? 'rgba(160,156,140,.55)' : 'rgba(150,120,80,.45)';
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
        else if (z === 4) { if (h > .75) { g.fillStyle = 'rgba(40,40,38,.3)'; g.fillRect(qx, qy, 10, 6); } else if (h < .08) { g.fillStyle = 'rgba(20,22,26,.35)'; g.beginPath(); g.ellipse(qx, qy, 16, 6, 0, 0, 7); g.fill(); } }
        else if (z === 5) { g.strokeStyle = `rgba(${h > .5 ? '60,90,30' : '190,200,110'},.4)`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(qx, qy); g.lineTo(qx + (h - .5) * 6, qy - 8 - h * 6); g.stroke(); if (h > .94) { g.fillStyle = ['#e8d050', '#e06a6a', '#f0f0f0'][i % 3]; g.fillRect(qx, qy - 2, 3, 3); } }
        else if (z === 6) { if (h > .8) { g.fillStyle = 'rgba(220,214,196,.5)'; g.beginPath(); g.ellipse(qx, qy, 3, 2, 0, 0, 7); g.fill(); } else if (h < .1) { g.fillStyle = 'rgba(30,50,60,.35)'; g.beginPath(); g.ellipse(qx, qy, 18, 7, 0, 0, 7); g.fill(); } else if (h < .14) { g.fillStyle = 'rgba(160,40,60,.4)'; g.fillRect(qx, qy, 3, 3); } }
        else if (z === 7) { if (h > .6) { g.strokeStyle = `rgba(${h > .8 ? '50,70,40' : '120,140,80'},.4)`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(qx, qy); g.lineTo(qx + (h - .7) * 8, qy - 7); g.stroke(); } else if (h < .06) { g.fillStyle = 'rgba(40,40,36,.25)'; g.beginPath(); g.ellipse(qx, qy, 12, 5, 0, 0, 7); g.fill(); } }
        else if (z === 3) { if (h > .7) { g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(qx, qy, 2, 2); } else if (h < .12) { g.fillStyle = 'rgba(150,170,195,.25)'; g.beginPath(); g.ellipse(qx, qy, 14, 5, 0, 0, 7); g.fill(); } }
      }
    }
    // 細小裝飾只在產生地形時畫一次，不再每幀繪製大面積透明布景。
    for (const o of this.decor.get(key) || []) {
      const px = (o.x + .5 - x0) * TILE, py = (o.y + .5 - y0) * TILE;
      if (o.k === 'pebble') { g.fillStyle = '#77786d'; g.beginPath(); g.ellipse(px, py, 3 + o.v * 4, 2 + o.v * 2, o.v * 4, 0, 7); g.fill(); }
      else if (o.k === 'shrub') { g.strokeStyle = ['#9a8a5a','#a89664','#857a4e'][o.v * 3 | 0]; g.lineWidth = 1.5; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(px + i * 3, py); g.lineTo(px + i * 7, py - 9 - o.v * 7); g.stroke(); } }
      else drawObj(g, o, px, py, 0);
    }
    // 細緻顆粒與大尺度明暗，減少色塊感
    g.save(); g.globalCompositeOperation = 'soft-light'; g.globalAlpha = .55; g.drawImage(grainTex(), 0, 0); g.globalAlpha = 1;
    g.globalCompositeOperation = 'multiply'; for (let i = 0; i < 3; i++) { const px = hash(cx, cy, 70 + i) * CPX, py = hash(cx, cy, 80 + i) * CPX, R = CPX * (.3 + hash(cx, cy, 90 + i) * .3), gr = g.createRadialGradient(px, py, 0, px, py, R); gr.addColorStop(0, 'rgba(150,150,150,.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(px - R, py - R, R * 2, R * 2); }
    g.restore();
    this.cache.set(key, c); this.version = (this.version || 0) + 1;
    if (this.cache.size > this.cacheLimit) this.cache.delete(this.cache.keys().next().value);
    return c;
  }
  draw(ctx, cam, vw, vh, vis) {
    const cx0 = Math.floor(cam.x / CPX), cy0 = Math.floor(cam.y / CPX), cx1 = Math.floor((cam.x + vw) / CPX), cy1 = Math.floor((cam.y + vh) / CPX);
    for (let cy = cy0; cy <= cy1; cy++) for (let cx = cx0; cx <= cx1; cx++) {
      if (cx < 0 || cy < 0 || cx * CH >= W || cy * CH >= H || vis && !vis(cx, cy)) continue;
      const key = cx + ',' + cy, c = this.cache.get(key);
      if (c) { this.cache.delete(key); this.cache.set(key, c); }
      else { this.queueChunk(cx, cy); this.usedPreview = true; }
      ctx.drawImage(c || this.preview(cx, cy), cx * CPX - cam.x, cy * CPX - cam.y, CPX + 1.5, CPX + 1.5);
    }
    this.prewarm(cam, vw, vh, vis);
  }
}
function drawWater(g, px, py, z, w, x, y) {
  const ice = z === 3;
  g.fillStyle = ice ? '#9fc6de' : z === 6 ? '#1f3a46' : z === 7 ? '#4a8a7a' : z === 4 ? '#3a4a4c' : '#2f5d74'; g.fillRect(px, py, TILE, TILE);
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
function sprite(key, w, h, fn) { let c = spriteCache.get(key); if (!c) { c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); fn(g, w, h); finish(c, g, w, h, h, (key.length * 7 % 13 + 1) / 14); spriteCache.set(key, c); } return c; }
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
