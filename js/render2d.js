import { HERBS, HERB_REGROW } from './brewing.js';
// 等角斜視（Isometric）：地面為 2:1 菱形格，世界 x 往右下、y 往左下；人物與細物件直立，建築畫成可見兩個側面＋屋頂。
// 場景與 UI 全部由 Canvas 2D 繪製，WebGL 僅用於官方 Spine 骨架圖集。
import { TILE, RAR, MATS, CROPS, IC } from './data.js';
import { Ground, GROUND_DECOR, drawObj, hash, W, H, WAYPOINTS, PLOTS } from './world.js';
import * as World from './world.js';
const OUTPOSTS = World.OUTPOSTS || [];
import { SpineAtlas } from './spine2d.js';
import { drawProp, finish } from './props2d.js';

export const R = { cam: { x: 0, y: 0, shake: 0, zoom: .9, iso: true }, locked: false, scale: 1 };
// 自動解析度：實際幀時間持續偏高就降低畫布解析度，順暢後再慢慢調回（避免在較慢的顯示卡上卡頓）
function adapt() {
  const now = performance.now(), dt = now - (R._fl || now); R._fl = now; if (dt <= 0 || dt > 120 || document.hidden) return;
  R.frameMs = (R.frameMs || 16.7) * .94 + dt * .06; if (now - (R._ad || 0) < 2000) return; R._ad = now;
  if (R.frameMs > 21 && R.scale > .55) { R._bad = { s: R.scale, until: now + 30000 }; R.scale = Math.max(.55, +(R.scale - .1).toFixed(2)); R.resize(); }
  else if (R.frameMs < 17.8 && R.scale < 1 && !(R._bad && now < R._bad.until && R.scale + .05 >= R._bad.s)) { R.scale = Math.min(1, +(R.scale + .05).toFixed(2)); R.resize(); }
}
let G, canvas, ctx, vw, vh, dpr, ground, ox = 0, oy = 0, zoom = .9;
const C = Math.SQRT1_2, SQUASH = .5, BUCKET = TILE * 8, CY = .55, LIFT = .7, Q = Math.PI / 4;
const buckets = new Map(), art = new Map(), icons = new Map();
const readyObjects = new WeakSet(), objectJobs = new Set(); let objectScheduled = false, warmContext;
const originalArt = new Set(['tree','pine','rock','icerock','crystal','cliff','building','car','rubble','lamp','tent','crates','fire','banner','grass','flower','debris','drift']);
// 畫成兩面斜角方塊的建築；其餘（樹、燈、旗、岩石、角色）維持直立
const ISO_BOX = new Set(['brick','hut','church','tower','container','traincar','bunker','hull','kitchen','trough']);
const BOX_DEPTH = { container: 110, traincar: 120, hull: 190, kitchen: 90, trough: 70, bunker: 150, hut: 170 };
// 世界座標 → 畫面座標（鏡頭 R.cam 為畫面中心對應的世界點）
const coord = (x, y) => { const dx = x - R.cam.x, dy = y - R.cam.y; return [vw / 2 + (dx - dy) * C * zoom + ox, vh * CY + (dx + dy) * C * .5 * zoom + oy]; };
const lift = h => h * zoom * LIFT;
const visible = (x, y, margin = 200) => x > -margin && x < vw + margin && y > -margin && y < vh + margin;
const image = src => { if (!icons.has(src)) { const i = new Image(); i.src = src; icons.set(src, i); } return icons.get(src); };
const icon = (id, x, y, size) => { const i = image(G.ui?.iconId(id) || IC(id)); if (i.complete && i.naturalWidth) ctx.drawImage(i, x - size / 2, y - size / 2, size, size); };
const toWorld = (sx, sy, cx = R.cam.x, cy = R.cam.y, z = zoom) => { const a = (sx - vw / 2) / (C * z), b = (sy - vh * CY) / (C * .5 * z); return { x: cx + (a + b) / 2, y: cy + (b - a) / 2 }; };
// 畫面四角對應的世界外框
function viewBox(margin = 0, cx = R.cam.x, cy = R.cam.y) {
  const p = [toWorld(0, 0, cx, cy), toWorld(vw, 0, cx, cy), toWorld(0, vh, cx, cy), toWorld(vw, vh, cx, cy)];
  return { x0: Math.min(...p.map(q => q.x)) - margin, x1: Math.max(...p.map(q => q.x)) + margin, y0: Math.min(...p.map(q => q.y)) - margin, y1: Math.max(...p.map(q => q.y)) + margin };
}
const CPX = TILE * 8;
const chunkVisible = (cx, cy) => { const pts = [[cx, cy], [cx + 1, cy], [cx, cy + 1], [cx + 1, cy + 1]].map(([a, b]) => coord(a * CPX, b * CPX)); const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]); return Math.max(...xs) > -CPX * .3 && Math.min(...xs) < vw + 2 * GM + CPX * .3 && Math.max(...ys) > -CPX * .3 && Math.min(...ys) < vh + 2 * GM + CPX * .3; };
R.resetCamera = () => { R.cam.followX = R.cam.followY = 0; R.cam.ready = false; };
R.prepare = async () => {
  const bb = viewBox(0, G.P.x, G.P.y);
  ground.prewarm({ x: bb.x0, y: bb.y0 }, bb.x1 - bb.x0, bb.y1 - bb.y0, chunkVisible);
  const jobs = G.world.objs.filter(o => {
    const x = (o.x + .5) * TILE, y = (o.y + .5) * TILE;
    return x > bb.x0 - 300 && x < bb.x1 + 600 && y > bb.y0 - 300 && y < bb.y1 + 600 && !GROUND_DECOR.has(o.k);
  });
  const scratch = document.createElement('canvas').getContext('2d');
  const props = new Promise(resolve => {
    const drain = () => {
      const t = performance.now();
      while (jobs.length && performance.now() - t < 4) { const o = jobs.shift(); if (originalArt.has(o.k)) drawObj(scratch, o, 0, 0, 0); else { R.buildBudget = 1; propArt(o); } readyObjects.add(o); }
      if (!jobs.length) resolve(); else schedule();
    };
    const schedule = () => { if (typeof requestIdleCallback === 'function') requestIdleCallback(drain, { timeout: 50 }); else setTimeout(drain, 0); };
    schedule();
  });
  await Promise.all([ground.ready(), props]);
};

R.init = game => {
  G = game; canvas = document.getElementById('game'); ctx = canvas.getContext('2d', { alpha: false });
  document.getElementById('gl').style.display = 'none'; canvas.style.cursor = 'crosshair';
  G.atlas = new SpineAtlas(); G.atlas.onFrame = () => R.dirty = true; ground = new Ground(G.world);
  for (const o of G.world.objs) { if (GROUND_DECOR.has(o.k)) continue; const key = `${Math.floor(o.x / 8)},${Math.floor(o.y / 8)}`; if (!buckets.has(key)) buckets.set(key, []); buckets.get(key).push(o); }
  // 高 DPI／4K 螢幕限制遊戲畫布約 207 萬像素，HUD 維持原生解析度。
  const resize = R.resize = () => { vw = innerWidth; vh = innerHeight; dpr = Math.min(1.5, devicePixelRatio || 1, Math.sqrt(2073600 / (vw * vh))) * R.scale; canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr); canvas.style.width = vw + 'px'; canvas.style.height = vh + 'px'; R.dpr = dpr; R.dirty = true; };
  addEventListener('resize', resize); resize();
  canvas.addEventListener('wheel', e => {
    e.preventDefault(); const rect = canvas.getBoundingClientRect(), x = e.clientX - rect.left, y = e.clientY - rect.top, before = R.mouseWorld(x, y);
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? vh : 1);
    zoom = R.cam.zoom = Math.max(.6, Math.min(1.35, zoom * Math.exp(-Math.max(-250, Math.min(250, delta)) * .0015)));
    // 以游標為縮放中心：讓游標下的世界點保持不動
    const after = toWorld(x - ox, y - oy, 0, 0); R.cam.x = before.x - after.x; R.cam.y = before.y - after.y;
    R.cam.followX = R.cam.x - G.P.x; R.cam.followY = R.cam.y - G.P.y;
  }, { passive: false });
  addEventListener('keydown', e => { if (e.key === 'Home' && !G.ui?.cur) { R.resetCamera(); e.preventDefault(); } });
  if (document.pointerLockElement) document.exitPointerLock();
};
// WASD 依畫面方向：上＝世界 (−1,−1)、右＝世界 (1,−1)
R.camAxes = () => ({ fx: -C, fy: -C, rx: C, ry: -C });
R.h = () => 0;
R.mouseWorld = (x, y) => toWorld(x - ox, y - oy);
R.project = (x, y, height = 0) => { const p = coord(x, y); p[1] -= height * TILE * zoom; return [...p, visible(...p)]; };

function ellipse(x, y, rx, ry, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); }
// 固定名牌只光柵化一次；傷害數字不放入快取，避免擠掉常用文字。
const labelCache = new Map();
function label(text, x, y, color = '#dce7e8', size = 12, cache = true) {
  const font = `600 ${size}px system-ui`;
  if (!cache) { ctx.font=font;ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#0b131cdd';ctx.strokeText(text,x,y);ctx.fillStyle=color;ctx.fillText(text,x,y);return; }
  const key = size+'|'+color+'|'+text; let item = labelCache.get(key);
  if (!item) {
    const canvas=document.createElement('canvas'),g=canvas.getContext('2d'),scale=2;
    g.font=font; const w=Math.ceil(g.measureText(text).width+8),h=Math.ceil(size*1.7+8),base=size+4;
    canvas.width=w*scale;canvas.height=h*scale;g.scale(scale,scale);g.font=font;g.textAlign='center';g.lineWidth=3;g.strokeStyle='#0b131cdd';g.strokeText(text,w/2,base);g.fillStyle=color;g.fillText(text,w/2,base);
    item={canvas,w,h,base};labelCache.set(key,item);if(labelCache.size>256)labelCache.delete(labelCache.keys().next().value);
  }
  ctx.drawImage(item.canvas,x-item.w/2,y-item.base,item.w,item.h);
}

// 新地區沿用共用的平面布景形狀，造型在首次可見時快取。
function propArt(o) {
  const key = `${o.k}:${Math.floor(o.v * 3)}:${o.z}:${o.big ? 1 : 0}:${Math.round(o.hgt || 0)}:${o.collapsed ? 1 : 0}:${o.k === 'tower' ? Math.floor(o.hgt / 3.2) : 0}`;
  if (art.has(key)) return art.get(key);
  if (R.buildBudget <= 0) return null; // 每幀最多新建一張布景圖，避免進入新區域時一次卡住
  const custom = drawProp(o); if (custom) { R.buildBudget--; trim(custom); art.set(key, custom); return custom; }
  const c = document.createElement('canvas'); c.width = o.k === 'tower' ? 640 : 420; c.height = o.k === 'tower' ? 1100 : 440; const g = c.getContext('2d');
  const x = c.width / 2, foot = c.height - 38, k = o.k, snow = o.z === 3;
  const box = (w, h, depth, color) => {
    const top = foot - h;
    g.fillStyle = color; g.fillRect(x - w / 2, top, w, h);
    g.fillStyle = snow ? '#dae4e8' : '#8e9188'; g.fillRect(x - w / 2, top - 6, w, 6);
  };
  if (['tower','brick','hut','pagoda','lighthouse','hull','bunker','container','traincar','wreck'].includes(k)) {
    const tall = ['tower','brick','pagoda','lighthouse'].includes(k), w = k === 'tower' ? 410 : k === 'hull' ? 320 : tall ? 150 : k === 'bunker' ? 140 : 120;
    const h = k === 'hull' ? 150 : k === 'tower' ? o.collapsed ? 200 : Math.max(410, Math.min(830, o.hgt * 64)) : k === 'lighthouse' ? 270 : k === 'pagoda' ? 210 : k === 'brick' ? 190 : 95;
    box(w, h, tall ? 70 : 48, k === 'brick' ? '#875a4b' : k === 'container' ? '#586c6b' : k === 'pagoda' ? '#ddd3b5' : '#646d71');
    if (tall || k === 'hull') {
      for (let yy = foot - h + 24; yy < foot - 45; yy += 48) {
        g.fillStyle = '#292e36'; g.fillRect(x - w / 2, yy + 32, w, 4);
        for (let xx = x - w / 2 + 15; xx < x + w / 2 - 18; xx += 35) { g.fillStyle = o.collapsed || hash(xx, yy, o.x) > .25 ? '#1b303b' : '#d9b56a'; g.fillRect(xx, yy, 19, 26); g.fillStyle = '#a4aca2'; g.fillRect(xx - 2, yy + 26, 23, 3); }
      }
      g.fillStyle = '#1a242c'; g.fillRect(x - 19, foot - 55, 38, 55);
    } else if (k === 'container' || k === 'traincar') { for (let xx = x - w / 2 + 10; xx < x + w / 2; xx += 12) { g.fillStyle = '#18262b55'; g.fillRect(xx, foot - h, 3, h); } }
  } else if (['mesa','blackrock','karst','coral','deadtree','ypine'].includes(k)) {
    const tall = ['deadtree','ypine','karst'].includes(k), h = tall ? 190 : k === 'mesa' ? 150 : 90;
    g.fillStyle = k === 'blackrock' ? '#454d59' : k === 'coral' ? '#9c8b84' : k === 'ypine' ? '#61705e' : '#8d8775';
    g.beginPath(); g.moveTo(x - 65, foot); g.lineTo(x - 42, foot - h * .72); g.lineTo(x - 12, foot - h); g.lineTo(x + 25, foot - h * .85); g.lineTo(x + 58, foot - 22); g.closePath(); g.fill();
  } else if (['lamp','gaslamp','lantern','kbanner','rflag'].includes(k)) {
    g.fillStyle = '#343b40'; g.fillRect(x - 3, foot - 148, 6, 148); g.fillStyle = k.includes('flag') || k === 'kbanner' ? '#a04d40' : '#ebc47e'; g.fillRect(x, foot - 145, 38, 48);
  } else if (['fence','kfence','barricade','barrier','pipe','rail'].includes(k)) {
    g.fillStyle = k === 'rail' ? '#737f83' : '#7b7564'; g.fillRect(x - 35, foot - 30, 70, 8); g.fillRect(x - 30, foot - 50, 7, 50); g.fillRect(x + 24, foot - 50, 7, 50); if (k !== 'rail') g.fillRect(x - 35, foot - 49, 70, 8);
  } else if (k === 'hwy') {
    g.fillStyle = '#656b6c'; g.fillRect(x - 110, foot - 220, 220, 25); g.fillStyle = '#858782'; g.fillRect(x - 85, foot - 205, 28, 205); g.fillRect(x + 57, foot - 205, 28, 205);
  } else { box(55, 35, 26, '#656a64'); }
  finish(c, g, c.width, c.height, foot, o.v); R.buildBudget--;
  const value = trim({ canvas: c, foot, width: c.width, hgt: c.height - 60 }); art.set(key, value); return value;
}

// 裁掉布景圖四周透明留白，逐幀貼圖只畫實際有內容的範圍（大幅減少填色量）
function trim(a) {
  const c = a.canvas, w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data;
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) if (d[(y * w + x) * 4 + 3] > 4) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) { a.tc = c; a.tx = a.ty = 0; return a; }
  x0 = Math.max(0, x0 - 2); y0 = Math.max(0, y0 - 2); x1 = Math.min(w - 1, x1 + 2); y1 = Math.min(h - 1, y1 + 2);
  const t = document.createElement('canvas'); t.width = x1 - x0 + 1; t.height = y1 - y0 + 1; t.getContext('2d').drawImage(c, -x0, -y0);
  a.tc = t; a.tx = x0; a.ty = y0; return a;
}
// 建築立面資訊：實體範圍、屋頂色與側面暗化版（第一次使用時計算）
function facade(a) {
  if (a.fac) return a.fac;
  const c = a.canvas, g = c.getContext('2d'), w = c.width, d = g.getImageData(0, 0, w, a.foot).data;
  let x0 = w, x1 = 0, y0 = a.foot;
  for (let y = 0; y < a.foot; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 140) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; }
  if (x1 <= x0) { x0 = 0; x1 = w - 1; y0 = 0; }
  // 屋頂色：取立面最上緣中段的顏色並稍微提亮
  const mid = Math.floor((x0 + x1) / 2), yy = Math.min(a.foot - 1, y0 + 4), i = (yy * w + mid) * 4;
  const roof = `rgb(${Math.min(255, d[i] * 1.08 + 10) | 0},${Math.min(255, d[i + 1] * 1.08 + 10) | 0},${Math.min(255, d[i + 2] * 1.08 + 10) | 0})`;
  const dark = document.createElement('canvas'); dark.width = w; dark.height = c.height; const dg = dark.getContext('2d');
  dg.drawImage(c, 0, 0); dg.globalCompositeOperation = 'source-atop'; dg.fillStyle = 'rgba(12,18,30,.42)'; dg.fillRect(0, 0, w, c.height);
  return a.fac = { x0, x1, y0, fw: x1 - x0 + 1, h: a.foot - y0, roof, dark };
}
// 兩面斜角方塊：南面＝原立面、東面＝暗化立面、頂面＝屋頂色菱形
function isoBox(o, a, wx, wy) {
  const f = facade(a), Lx = Math.max(TILE, f.fw), Ly = BOX_DEPTH[o.k] || Math.max(TILE, (2 * (o.size || 0) + 1) * TILE * .9);
  const x0 = wx - Lx / 2, x1 = wx + Lx / 2, y0 = wy - Ly / 2, y1 = wy + Ly / 2, H = f.h;
  const P = G.P, [px, py] = coord(P.x, P.y), [lx] = coord(x0, y1), [rx] = coord(x1, y0), [, top] = coord(x0, y0);
  const behind = P.x + P.y < wx + wy && px > lx && px < rx && py < coord(x1, y1)[1] && py > top - lift(0) - H * zoom - 40;
  ctx.save(); if (behind) ctx.globalAlpha = .38;
  // 接地影
  const s = [[x0, y1], [x1, y1], [x1, y0]].map(([x, y]) => coord(x, y)); ctx.fillStyle = 'rgba(8,12,18,.28)'; ctx.beginPath(); ctx.moveTo(s[0][0] - 4, s[0][1] + 6); ctx.lineTo(s[1][0], s[1][1] + 12); ctx.lineTo(s[2][0] + 14, s[2][1] + 4); ctx.lineTo(s[2][0], s[2][1]); ctx.lineTo(s[1][0], s[1][1]); ctx.lineTo(s[0][0], s[0][1]); ctx.fill();
  // 南面（沿世界 +x）
  const k1 = Lx / f.fw, k2 = Ly / f.fw, [ax, ay] = coord(x0, y1), [bx, by] = coord(x1, y1);
  ctx.save(); ctx.translate(ax, ay); ctx.transform(C * zoom * k1, .5 * C * zoom * k1, 0, zoom, 0, 0); ctx.drawImage(a.canvas, f.x0, f.y0, f.fw, f.h, 0, -f.h, f.fw, f.h); ctx.restore();
  // 東面（沿世界 −y）
  ctx.save(); ctx.translate(bx, by); ctx.transform(C * zoom * k2, -.5 * C * zoom * k2, 0, zoom, 0, 0); ctx.drawImage(f.dark, f.x0, f.y0, f.fw, f.h, 0, -f.h, f.fw, f.h); ctx.restore();
  // 屋頂
  const r = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => { const p = coord(x, y); return [p[0], p[1] - H * zoom]; });
  ctx.fillStyle = f.roof; ctx.beginPath(); r.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,240,210,.08)'; ctx.fill(); ctx.strokeStyle = 'rgba(16,20,26,.75)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.beginPath(); ctx.moveTo(...r[3]); ctx.lineTo(...r[0]); ctx.lineTo(...r[1]); ctx.stroke();
  ctx.restore();
}

function prop(o) {
  const wx = (o.x + .5) * TILE, wy = (o.y + .5) * TILE, [x, y] = coord(wx, wy);
  if (!readyObjects.has(o) && !['grass','flower','debris','drift'].includes(o.k)) {
    queueObject(o); ctx.fillStyle = '#424c4966'; ctx.fillRect(x - 28 * zoom, y - 12 * zoom, 56 * zoom, 18 * zoom); return;
  }
  const a = originalArt.has(o.k) ? null : propArt(o); if (!originalArt.has(o.k) && !a) return;
  if (a && ISO_BOX.has(o.k)) return isoBox(o, a, wx, wy);
  ctx.save(); ctx.translate(x, y); ctx.scale(zoom, zoom);
  // 玩家在高物件後方、且畫面上被遮住時淡化
  const P = G.P, [px, py] = coord(P.x, P.y), hw = (a ? a.width / 2 - 40 : 60) * zoom, hh = (a ? (a.hgt || a.foot) : 160) * zoom;
  const fade = P.x + P.y < wx + wy && Math.abs(px - x) < hw && py < y && py > y - hh;
  if (fade && !['grass','flower','debris','drift','rubble','rock'].includes(o.k)) ctx.globalAlpha = .38;
  if (originalArt.has(o.k)) drawObj(ctx, o, 0, 0, G.t);
  else ctx.drawImage(a.tc, -a.width / 2 + a.tx, -a.foot + a.ty);
  ctx.restore();
}
function queueObject(o) {
  if (readyObjects.has(o)) return; objectJobs.add(o);
  if (objectScheduled) return; objectScheduled = true;
  const work = () => {
    objectScheduled = false; warmContext ||= document.createElement('canvas').getContext('2d'); const start = performance.now();
    while (objectJobs.size && performance.now() - start < 2) {
      const item = objectJobs.values().next().value; objectJobs.delete(item);
      if (originalArt.has(item.k)) drawObj(warmContext, item, 0, 0, 0); else { R.buildBudget = 1; propArt(item); } readyObjects.add(item);
    }
    if (objectJobs.size) queueObject(objectJobs.values().next().value);
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(work, { timeout: 50 }); else setTimeout(work, 0);
}

function actor(entity, slot, player = false) {
  const [x, y] = coord(entity.x, entity.y), on = visible(x, y, 150);
  if (!slot) { if (on) { ellipse(x, y, 13 * zoom, 5 * zoom, '#13202966'); label('載入中', x, y - 25 * zoom, '#9aaab8', 10); } return; }
  slot.cull = !on; if (!on) return;
  // 畫面左右＝世界 cos − sin
  // 朝向加上遲滯與最短維持時間，避免接近正上／正下移動時左右來回翻面
  if (player) slot.face = entity.face || 1;
  else {
    let sx; if (G.npcs?.includes(entity)) { const d = Math.hypot(G.P.x - entity.x, G.P.y - entity.y); sx = d < 320 ? (G.P.x - entity.x) - (G.P.y - entity.y) : 0; } else sx = Math.cos(entity.ang || 0) - Math.sin(entity.ang || 0);
    let want = entity._face || 1; if (Math.abs(sx) > .3 * (G.npcs?.includes(entity) ? 40 : 1)) want = sx > 0 ? 1 : -1;
    if (want !== entity._face && (entity._faceAt === undefined || G.t - entity._faceAt > .22)) { entity._face = want; entity._faceAt = G.t; }
    slot.face = (entity._face || 1) * (entity.E?.flip ? -1 : 1);
  }
  const scale = zoom * slot.pixelToWorld, r = slot.rect();
  ellipse(x, y + 2 * zoom, (entity.r || 22) * zoom * .85, (entity.r || 22) * zoom * .42, '#0a151855');
  ctx.save(); if (entity.dead || player && G.P.iframe > 0 && G.P.dodgeT <= 0) ctx.globalAlpha = .5;
  if (r.valid !== false && r.y >= 0) { const dx = Math.round((x - r.w * scale / 2) * dpr) / dpr, dy = Math.round((y - (r.h - slot.foot) * scale) * dpr) / dpr; ctx.drawImage(G.atlas.sheet, r.x, r.y, r.w, r.h, dx, dy, r.w * scale, r.h * scale);
    if (!player && entity.flash > 0 && !entity.dead) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, entity.flash / .12) * .7; ctx.drawImage(G.atlas.sheet, r.x, r.y, r.w, r.h, dx, dy, r.w * scale, r.h * scale); } }
  ctx.restore();
}

// 地面上的圓（世界圓在等角下為 2:1 橢圓）
function groundRing(x, y, radius, color, width = 2, fill = false) {
  const [sx, sy] = coord(x, y); ctx.beginPath(); ctx.ellipse(sx, sy, Math.max(1, radius * zoom), Math.max(1, radius * zoom * SQUASH), 0, 0, 7);
  ctx.strokeStyle = color; ctx.lineWidth = width; if (fill) { ctx.fillStyle = color; ctx.fill(); } else ctx.stroke();
}
function effects() {
  for (const f of G.fx) {
    if (f.t < 0) continue; const progress = Math.min(1, f.t / f.d); let [x, y] = coord(f.x || 0, f.y || 0); y -= lift(f.h || 0); ctx.save(); ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = f.c || '#ffe5a0'; ctx.fillStyle = f.c || '#ffe5a0'; ctx.lineWidth = 3;
    if (f.k === 'bolt') { const a = coord(f.x1, f.y1), b = coord(f.x2, f.y2); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo((a[0] + b[0]) / 2 + 8, (a[1] + b[1]) / 2 - 8); ctx.lineTo(...b); ctx.stroke(); }
    else if (f.k === 'slash' || f.k === 'cut') { const a = (f.a || 0) + Q; ctx.beginPath(); ctx.ellipse(x, y, (f.R || 80) * zoom, (f.R || 80) * zoom * SQUASH, 0, a - (f.arc || 1.2) / 2, a + (f.arc || 1.2) / 2); ctx.stroke(); }
    else if (f.k === 'sword') { ctx.beginPath(); ctx.moveTo(x, y - (1 - progress) * 120 * zoom); ctx.lineTo(x, y + 15); ctx.stroke(); }
    else if (f.k === 'after') ellipse(x, y - 40 * zoom, 12 * zoom, 30 * zoom, '#7fd4ff44');
    else groundRing(f.x, f.y, (f.R || 50) * (.3 + progress * .7), f.c || '#ffda8a', 3);
    ctx.restore();
  }
}

const GM = 280; let layer, lctx, L = null;
function drawGroundLayer() {
  const W2 = vw + GM * 2, H2 = vh + GM * 2;
  if (!layer || layer.width !== Math.round(W2 * dpr) || layer.height !== Math.round(H2 * dpr)) { layer = document.createElement('canvas'); layer.width = Math.round(W2 * dpr); layer.height = Math.round(H2 * dpr); lctx = layer.getContext('2d', { alpha: false }); L = null; }
  // 目前鏡頭下，快取層鏡頭點在畫面上的位移
  const shift = () => { const dx = L.x - R.cam.x, dy = L.y - R.cam.y; return [(dx - dy) * C * zoom, (dx + dy) * C * .5 * zoom]; };
  let redo = !L || Math.abs(L.z - zoom) > .0005 || L.preview && ground.version !== L.ver;
  if (!redo) { const [sx, sy] = shift(); redo = Math.abs(sx) > GM * .8 || Math.abs(sy) > GM * .8; }
  if (redo) {
    const main = ctx, sox = ox, soy = oy; ctx = lctx; ox = GM; oy = GM;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#1e2629'; ctx.fillRect(0, 0, W2, H2);
    const p = [toWorld(-GM, -GM), toWorld(vw + GM, -GM), toWorld(-GM, vh + GM), toWorld(vw + GM, vh + GM)];
    const bb = { x0: Math.min(...p.map(q => q.x)), x1: Math.max(...p.map(q => q.x)), y0: Math.min(...p.map(q => q.y)), y1: Math.max(...p.map(q => q.y)) };
    ctx.save(); const [gx, gy] = coord(bb.x0, bb.y0); ctx.translate(gx, gy); ctx.transform(C * zoom, .5 * C * zoom, -C * zoom, .5 * C * zoom, 0, 0);
    ground.usedPreview = false; ground.draw(ctx, { x: bb.x0, y: bb.y0 }, bb.x1 - bb.x0, bb.y1 - bb.y0, chunkVisible); ctx.restore();
    ctx = main; ox = sox; oy = soy;
    L = { x: R.cam.x, y: R.cam.y, z: zoom, ver: ground.version, preview: ground.usedPreview }; R.layerRedraws = (R.layerRedraws || 0) + 1;
  }
  const [sx, sy] = shift();
  // 只複製畫面內的區域（快取層比畫面大很多，整張貼會浪費填色）
  const lx = GM - sx - ox, ly = GM - sy - oy, k = layer.width / W2;
  ctx.drawImage(layer, lx * k, ly * k, vw * k, vh * k, 0, 0, vw, vh);
}
// 除錯：R.prof = {} 時逐段強制 GPU 完成並記錄耗時（毫秒累計）
const mark = name => { if (!R.prof) return; ctx.getImageData(0, 0, 1, 1); const t = performance.now(); R.prof[name] = (R.prof[name] || 0) + t - (R._pt || t); R._pt = t; };
R.render = () => {
  adapt(); R.buildBudget = 1; if (R.prof) { ctx.getImageData(0, 0, 1, 1); R._pt = performance.now(); }
  const started = performance.now(), P = G.P; if (!P) return;
  zoom += (R.cam.zoom - zoom) * .15;
  const targetX = P.x + (R.cam.followX || 0), targetY = P.y + (R.cam.followY || 0);
  if (!R.cam.ready) { R.cam.x = targetX; R.cam.y = targetY; R.cam.ready = true; }
  const smooth = 1 - Math.exp(-Math.max(.001, G.t - (R.lastT || G.t - .016)) * 10); R.lastT = G.t;
  R.cam.x += (targetX - R.cam.x) * smooth; R.cam.y += (targetY - R.cam.y) * smooth;
  ox = (Math.random() - .5) * R.cam.shake; oy = (Math.random() - .5) * R.cam.shake * SQUASH; R.cam.shake *= .86;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#1e2629'; ctx.fillRect(0, 0, vw, vh); ctx.imageSmoothingEnabled = true;
  // 地面：整片先畫進比畫面大一圈的快取層，鏡頭移動只平移貼上；超出邊界、縮放或區塊完成時才重畫
  drawGroundLayer(); mark('ground');
  // 家園地塊與作物保持在地面層，角色可以從前方經過。
  PLOTS.forEach((p, i) => { const [x, y] = coord((p.x + .5) * TILE, (p.y + .5) * TILE), saved = G.S.plots[i]; if (!visible(x, y)) return;
    ellipse(x, y, 30 * zoom, 15 * zoom, '#594c3f');
    if (saved && CROPS[saved.crop]) { const amount = Math.min(1, (Date.now() - saved.t0) / 1000 / CROPS[saved.crop].grow); const h = (10 + amount * 20) * zoom; for (let k = -1; k <= 1; k++) { ctx.strokeStyle = amount >= 1 ? '#c2a96d' : '#7b9362'; ctx.lineWidth = 3 * zoom; ctx.beginPath(); ctx.moveTo(x + k * 12 * zoom, y + 4); ctx.lineTo(x + k * 12 * zoom + 4, y - h); ctx.stroke(); } if (amount >= 1) icon(saved.crop, x, y - h - 10, 22 * zoom); }
  });
  // 敵人出手預警：近戰為紅色扇形、遠程為瞄準線，越接近出手越亮
  for (const e of G.enemies) { if (e.dead || e.state !== 'wind') continue; const T = e.windMax || .55, k = 1 - Math.max(0, e.windT) / T, [sx, sy] = coord(e.x, e.y); if (!visible(sx, sy)) continue; ctx.save();
    if (e.E.range) { const [tx, ty] = coord(e.targetX, e.targetY); ctx.globalAlpha = .25 + k * .55; ctx.strokeStyle = '#ff4a3a'; ctx.lineWidth = 1 + k * 2; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke(); }
    else { const Rr = (e.r + G.P.r + 46) * zoom, a = (e.ang || 0) + Q, arc = e.style?.arc || 1.8; ctx.translate(sx, sy); ctx.scale(1, SQUASH); ctx.globalAlpha = .18 + k * .4; ctx.fillStyle = '#ff3a2a'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, Rr, a - arc / 2, a + arc / 2); ctx.closePath(); ctx.fill(); ctx.globalAlpha = .7; ctx.strokeStyle = '#ff6a4a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, Rr * k, a - arc / 2, a + arc / 2); ctx.stroke(); }
    ctx.restore(); }
  for (const tele of G.tele) { ctx.save(); ctx.globalAlpha = .12 + .22 * Math.min(1, tele.t / tele.d); groundRing(tele.x, tele.y, tele.R, `rgb(${tele.c})`, 2, true); ctx.globalAlpha = .85; groundRing(tele.x, tele.y, tele.R, `rgb(${tele.c})`); ctx.restore(); }
  // 依「世界 x＋y」深度排序（越靠畫面下方越後畫）
  const queue = [], ob = viewBox(900);
  const minX = Math.floor(ob.x0 / BUCKET), maxX = Math.floor(ob.x1 / BUCKET), minY = Math.floor(ob.y0 / BUCKET), maxY = Math.floor(ob.y1 / BUCKET);
  for (let by = minY; by <= maxY; by++) for (let bx = minX; bx <= maxX; bx++) for (const o of buckets.get(`${bx},${by}`) || []) { const [x, y] = coord((o.x + .5) * TILE, (o.y + .5) * TILE); if (x > -700 && x < vw + 700 && y > -200 && y < vh + 1100) queue.push({ y: (o.x + o.y + 1) * TILE, draw: () => prop(o) }); }
  const addActor = (e, slot, player = false) => queue.push({ y: e.x + e.y, draw: () => actor(e, slot, player) });
  for (const e of G.enemies) if (!e.gone) addActor(e, e.sk);
  for (const n of G.npcs || []) addActor(n, n.sk);
  for (const pet of G.petEnts || []) addActor(pet, pet.sk);
  addActor(P, P.walk?.visible ? P.walk : P.battle, true);
  const herbNow = Date.now();
  for (const h of G.herbPatches || []) {
    const last = G.S.harvestedHerbs?.[h.key] || 0; if (last && herbNow - last < HERB_REGROW) continue;
    const [x,y] = coord(h.x,h.y); if (!visible(x,y,70)) continue;
    queue.push({ y: h.x + h.y, draw: () => {
      ellipse(x,y,12*zoom,5*zoom,'#172b2955');
      const im = image(IC(HERBS[h.id].icon)); if (im.complete && im.naturalWidth) ctx.drawImage(im,x-17*zoom,y-30*zoom,34*zoom,34*zoom);
      if (Math.hypot(h.x-P.x,h.y-P.y)<105) label(HERBS[h.id].name+' · F 採集',x,y-34*zoom,'#a9ecc7',11);
    } });
  }
  G.world.chests.forEach((c, i) => { const [x, y] = coord((c.x + .5) * TILE, (c.y + .5) * TILE); if (!visible(x, y, 40)) return; queue.push({ y: (c.x + c.y + 1) * TILE, draw: () => { const open = G.chestOpen(i); ctx.fillStyle = open ? '#514f43' : c.rare ? '#a98449' : '#566d73'; ctx.fillRect(x - 20 * zoom, y - 23 * zoom, 40 * zoom, 24 * zoom); ctx.fillStyle = '#adb6a3'; ctx.fillRect(x - 22 * zoom, y - (open ? 32 : 26) * zoom, 44 * zoom, 6 * zoom); if (!open && c.rare) label('稀有補給', x, y - 36 * zoom, '#e9c879', 10); } }); });
  for (const d of G.drops) { const [x, y] = coord(d.x, d.y); if (!visible(x, y, 80)) continue; queue.push({ y: d.x + d.y, draw: () => { if (d.gold) { ellipse(x, y - 6, 7 * zoom, 5 * zoom, '#ddba55'); } else { const id = d.stack; if (id) icon(id, x, y - 12 + d.z * .35, 26 * zoom); else if (d.item) { const im = image(G.ui.iconOf(G.base(d.item), d.item)); if (im.complete && im.naturalWidth) ctx.drawImage(im, x - 16, y - 30, 32, 32); label(d.item.name, x, y - 38, RAR[d.item.rar].c, 10); } } } }); }
  mark('tele'); queue.sort((a, b) => a.y - b.y); for (const item of queue) item.draw(); mark('queue');
  // 飛行物：邏輯座標比腳底高 50，畫在地面點上方並加影子與拖尾
  for (const p of G.projs) { const [gx2, gy2] = coord(p.x, p.y + 50), x = gx2, y = gy2 - lift(50), sp = Math.hypot(p.vx, p.vy) || 1, r = Math.max(3, p.r * zoom), c = p.c || '#a5dfff';
    ellipse(gx2, gy2, r * 1.1, r * .5, '#0a151866');
    const [tx0, ty0] = coord(p.x - p.vx / sp * 60, p.y + 50 - p.vy / sp * 60), tx = tx0, ty = ty0 - lift(50), gr = ctx.createLinearGradient(tx, ty, x, y); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, c); ctx.strokeStyle = gr; ctx.lineWidth = r * 1.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
    ctx.globalAlpha = .35; ellipse(x, y, r * 1.9, r * 1.9, c); ctx.globalAlpha = 1; ellipse(x, y, r, r, c); ellipse(x, y, r * .45, r * .45, '#ffffffcc'); }
  mark('proj'); effects(); mark('fx');
  for (const e of G.enemies) if (!e.dead && !e.gone && (e.hp < e.maxHp || e.elite || e.boss || e.aggro)) { const [x, y] = coord(e.x, e.y); if (!visible(x, y)) continue; const top = y - Math.min(170, e.fitPx || e.E.fit * .8) * zoom - 10; ctx.fillStyle = '#111a22bb'; ctx.fillRect(x - 25, top, 50, 5); ctx.fillStyle = e.elite || e.boss ? '#dba94a' : '#cf6864'; ctx.fillRect(x - 25, top, 50 * Math.max(0, e.hp / e.maxHp), 5); if (e.poise && (e.pressure > 0 || e.brokenUntil > G.t)) { ctx.fillStyle = '#182a34'; ctx.fillRect(x - 25, top + 7, 50, 3); ctx.fillStyle = '#7feaff'; ctx.fillRect(x - 25, top + 7, 50 * (e.brokenUntil > G.t ? 1 : Math.min(1, e.pressure / e.poise)), 3); } label(`Lv${e.lv} ${e.E.name}${e.brokenUntil > G.t ? ' · 破勢' : e.state === 'recover' ? ' · 硬直' : ''}`, x, top - 5, e.elite || e.boss ? '#e7c98d' : '#dce7e8', 10); }
  for (const n of G.npcs || []) { const [x, y] = coord(n.x, n.y); if (!visible(x, y)) continue; label(n.name, x, y - 172 * zoom, '#9dd9e3'); label(n.role, x, y - 158 * zoom, '#b9c8ce', 10); }
  for (const w of [...WAYPOINTS, ...OUTPOSTS.filter(o => !WAYPOINTS.some(p => p.id === o.id))]) { const px = (w.x + .5) * TILE, py = (w.y + .5) * TILE, [x, y] = coord(px, py); if (!visible(x, y, 80)) continue; groundRing(px, py, 32, G.S.wp[w.id] ? '#84d2e1' : '#7c8789'); label(w.name, x, y - 30, '#b9e2e4', 10); }
  for (const text of G.texts) { const [x, y0] = coord(text.x, text.y), y = y0 - lift(text.h || 0); ctx.save(); ctx.globalAlpha = Math.max(0, 1 - text.t); const pop = text.t < .12 ? 1 + (.12 - text.t) * 4 : 1; label(String(text.v ?? text.text ?? '') + (text.big && !text.label ? '!' : ''), x, y - text.t * 35, text.c, Math.round((text.big ? text.label ? 22 : 28 : 17) * pop), false); ctx.restore(); }
  if (P.hurtT > 0) { ctx.fillStyle = `rgba(180,36,28,${P.hurtT * .35})`; ctx.fillRect(0, 0, vw, vh); }
  mark('labels'); R.metrics = { drawMs: performance.now() - started, visibleItems: queue.length, atlasSlots: G.atlas.slots.length, groundChunks: ground.cache.size, cachedLabels: labelCache.size };
  R.dirty = false;
};
