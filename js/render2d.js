// 固定斜俯視：地面依 43 度壓縮、人物直立，使用腳底深度排序。
// 場景與 UI 全部由 Canvas 2D 繪製，WebGL 僅用於官方 Spine 骨架圖集。
import { TILE, RAR, MATS, CROPS, IC } from './data.js';
import { Ground, GROUND_DECOR, drawObj, hash, W, H, WAYPOINTS, PLOTS } from './world.js';
import * as World from './world.js';
const OUTPOSTS = World.OUTPOSTS || [];
import { SpineAtlas } from './spine2d.js';
import { drawProp, finish } from './props2d.js';

export const R = { cam: { x: 0, y: 0, shake: 0, zoom: .9, angle: 43 }, locked: false };
let G, canvas, ctx, vw, vh, dpr, ground, ox = 0, oy = 0, zoom = .9;
const SQUASH = Math.sin(43 * Math.PI / 180), BUCKET = TILE * 8;
const buckets = new Map(), art = new Map(), icons = new Map();
const readyObjects = new WeakSet(), objectJobs = new Set(); let objectScheduled = false, warmContext;
const originalArt = new Set(['tree','pine','rock','icerock','crystal','cliff','building','car','rubble','lamp','tent','crates','fire','banner','grass','flower','debris','drift']);
const coord = (x, y) => [(x - R.cam.x) * zoom + ox, (y - R.cam.y) * SQUASH * zoom + oy];
const visible = (x, y, margin = 200) => x > -margin && x < vw + margin && y > -margin && y < vh + margin;
const image = src => { if (!icons.has(src)) { const i = new Image(); i.src = src; icons.set(src, i); } return icons.get(src); };
const icon = (id, x, y, size) => { const i = image(G.ui?.iconId(id) || IC(id)); if (i.complete && i.naturalWidth) ctx.drawImage(i, x - size / 2, y - size / 2, size, size); };
R.resetCamera = () => { R.cam.followX = R.cam.followY = 0; R.cam.ready = false; };
R.prepare = async () => {
  const cam = { x: G.P.x - vw / (2 * zoom), y: G.P.y - vh * .57 / (SQUASH * zoom) };
  ground.prewarm(cam, vw / zoom, vh / (SQUASH * zoom));
  const jobs = G.world.objs.filter(o => {
    const x = (o.x + .5) * TILE, y = (o.y + .5) * TILE;
    return x > cam.x - 300 && x < cam.x + vw / zoom + 300 && y > cam.y - 250 && y < cam.y + vh / (SQUASH * zoom) + 1200 && !GROUND_DECOR.has(o.k);
  });
  const scratch = document.createElement('canvas').getContext('2d');
  const props = new Promise(resolve => {
    const drain = () => {
      const t = performance.now();
      while (jobs.length && performance.now() - t < 4) { const o = jobs.shift(); if (originalArt.has(o.k)) drawObj(scratch, o, 0, 0, 0); else propArt(o); readyObjects.add(o); }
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
  const resize = () => { vw = innerWidth; vh = innerHeight; dpr = Math.min(1.5, devicePixelRatio || 1, Math.sqrt(2073600 / (vw * vh))); canvas.width = Math.round(vw * dpr); canvas.height = Math.round(vh * dpr); canvas.style.width = vw + 'px'; canvas.style.height = vh + 'px'; R.dpr = dpr; R.dirty = true; };
  addEventListener('resize', resize); resize();
  canvas.addEventListener('wheel', e => {
    e.preventDefault(); const rect = canvas.getBoundingClientRect(), x = e.clientX - rect.left, y = e.clientY - rect.top, before = R.mouseWorld(x, y);
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? vh : 1);
    zoom = R.cam.zoom = Math.max(.65, Math.min(1.35, zoom * Math.exp(-Math.max(-250, Math.min(250, delta)) * .0015)));
    R.cam.x = before.x - (x - ox) / zoom; R.cam.y = before.y - (y - oy) / (SQUASH * zoom);
    // 鏡頭繼續跟隨移動，但不把剛選定的縮放中心拉回玩家。
    R.cam.followX = R.cam.x - (G.P.x - vw / (2 * zoom)); R.cam.followY = R.cam.y - (G.P.y - vh * .57 / (SQUASH * zoom));
  }, { passive: false });
  addEventListener('keydown', e => { if (e.key === 'Home' && !G.ui?.cur) { R.resetCamera(); e.preventDefault(); } });
  if (document.pointerLockElement) document.exitPointerLock();
};
R.camAxes = () => ({ fx: 0, fy: -1, rx: 1, ry: 0 });
R.h = () => 0;
R.mouseWorld = (x, y) => ({ x: (x - ox) / zoom + R.cam.x, y: (y - oy) / (SQUASH * zoom) + R.cam.y });
R.project = (x, y, height = 0) => { const p = coord(x, y); p[1] -= height * TILE * zoom; return [...p, visible(...p)]; };

function ellipse(x, y, rx, ry, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); }
function label(text, x, y, color = '#dce7e8', size = 12) {
  ctx.font = `600 ${size}px system-ui`; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#0b131cdd'; ctx.strokeText(text, x, y); ctx.fillStyle = color; ctx.fillText(text, x, y);
}

// 新地區沿用共用的平面布景形狀，造型在首次可見時快取。
function propArt(o) {
  const key = `${o.k}:${Math.floor(o.v * 3)}:${o.z}:${o.big ? 1 : 0}:${Math.round(o.hgt || 0)}:${o.collapsed ? 1 : 0}:${o.k === 'tower' ? Math.floor(o.hgt / 3.2) : 0}`;
  if (art.has(key)) return art.get(key);
  if (R.buildBudget <= 0) return null; // 每幀最多新建兩張布景圖，避免進入新區域時一次卡住
  const custom = drawProp(o); if (custom) { R.buildBudget--; art.set(key, custom); return custom; }
  const c = document.createElement('canvas'); c.width = o.k === 'tower' ? 640 : 420; c.height = o.k === 'tower' ? 1100 : 440; const g = c.getContext('2d');
  const x = c.width / 2, foot = c.height - 38, k = o.k, snow = o.z === 3;
  const box = (w, h, depth, color) => {
    const top = foot - h, skew = depth * .5, dy = depth * .35;
    g.fillStyle = '#0b101540'; g.beginPath(); g.ellipse(x + 12, foot + 4, w * .65, 13, 0, 0, 7); g.fill();
    g.fillStyle = color; g.fillRect(x - w / 2, top, w, h);
    g.fillStyle = '#252f36'; g.beginPath(); g.moveTo(x + w / 2, top); g.lineTo(x + w / 2 + skew, top - dy); g.lineTo(x + w / 2 + skew, foot - dy); g.lineTo(x + w / 2, foot); g.fill();
    g.fillStyle = snow ? '#dae4e8' : '#8e9188'; g.beginPath(); g.moveTo(x - w / 2, top); g.lineTo(x - w / 2 + skew, top - dy); g.lineTo(x + w / 2 + skew, top - dy); g.lineTo(x + w / 2, top); g.fill();
  };
  if (['tower','brick','hut','pagoda','lighthouse','hull','bunker','container','traincar','wreck'].includes(k)) {
    const tall = ['tower','brick','pagoda','lighthouse'].includes(k), w = k === 'tower' ? 410 : k === 'hull' ? 320 : tall ? 150 : k === 'bunker' ? 140 : 120;
    const h = k === 'hull' ? 150 : k === 'tower' ? o.collapsed ? 200 : Math.max(410, Math.min(830, o.hgt * 64)) : k === 'lighthouse' ? 270 : k === 'pagoda' ? 210 : k === 'brick' ? 190 : 95;
    box(w, h, tall ? 70 : 48, k === 'brick' ? '#875a4b' : k === 'container' ? '#586c6b' : k === 'pagoda' ? '#ddd3b5' : '#646d71');
    if (tall || k === 'hull') {
      for (let yy = foot - h + 24; yy < foot - 45; yy += 48) {
        g.fillStyle = '#292e36'; g.fillRect(x - w / 2, yy + 32, w, 4);
        for (let xx = x - w / 2 + 15; xx < x + w / 2 - 18; xx += 35) { g.fillStyle = '#1b303b'; g.fillRect(xx, yy, 19, 26); g.fillStyle = '#a4aca2'; g.fillRect(xx - 2, yy + 26, 23, 3); }
      }
      g.fillStyle = '#1a242c'; g.fillRect(x - 19, foot - 55, 38, 55);
    } else if (k === 'container' || k === 'traincar') { for (let xx = x - w / 2 + 10; xx < x + w / 2; xx += 12) { g.fillStyle = '#18262b55'; g.fillRect(xx, foot - h, 3, h); } }
    if (k === 'pagoda') { g.fillStyle = '#354841'; for (let yy = foot - h; yy < foot - 30; yy += 70) { g.beginPath(); g.moveTo(x - 92, yy); g.lineTo(x, yy - 30); g.lineTo(x + 92, yy); g.lineTo(x + 100, yy - 5); g.lineTo(x + 80, yy + 12); g.lineTo(x - 80, yy + 12); g.fill(); } }
  } else if (['mesa','blackrock','karst','coral','deadtree','ypine'].includes(k)) {
    const tall = ['deadtree','ypine','karst'].includes(k), h = tall ? 190 : k === 'mesa' ? 150 : 90;
    g.fillStyle = k === 'blackrock' ? '#454d59' : k === 'coral' ? '#9c8b84' : k === 'ypine' ? '#61705e' : '#8d8775';
    g.beginPath(); g.moveTo(x - 65, foot); g.lineTo(x - 42, foot - h * .72); g.lineTo(x - 12, foot - h); g.lineTo(x + 25, foot - h * .85); g.lineTo(x + 58, foot - 22); g.closePath(); g.fill();
    g.fillStyle = '#c4baa933'; g.beginPath(); g.moveTo(x - 42, foot - h * .72); g.lineTo(x - 12, foot - h); g.lineTo(x + 12, foot - 20); g.lineTo(x - 25, foot); g.fill();
  } else if (['lamp','gaslamp','lantern','kbanner','rflag'].includes(k)) {
    g.fillStyle = '#343b40'; g.fillRect(x - 3, foot - 148, 6, 148); g.fillStyle = k.includes('flag') || k === 'kbanner' ? '#a04d40' : '#ebc47e'; g.fillRect(x, foot - 145, 38, 48);
  } else if (k === 'pavilion') {
    box(130, 90, 45, '#ddd7bf'); g.fillStyle = ['#873e39','#345b7e','#927b3e'][Math.floor(o.v * 3)]; g.beginPath(); g.moveTo(x - 90, foot - 88); g.lineTo(x, foot - 190); g.lineTo(x + 90, foot - 88); g.closePath(); g.fill();
  } else if (['fence','kfence','barricade','barrier','pipe','rail'].includes(k)) {
    g.fillStyle = k === 'rail' ? '#737f83' : '#7b7564'; g.fillRect(x - 35, foot - 30, 70, 8); g.fillRect(x - 30, foot - 50, 7, 50); g.fillRect(x + 24, foot - 50, 7, 50); if (k !== 'rail') g.fillRect(x - 35, foot - 49, 70, 8);
  } else if (['kitchen','trough','hay','barrel'].includes(k)) {
    box(k === 'kitchen' ? 90 : 60, k === 'hay' ? 45 : 55, 30, k === 'hay' ? '#b49b5e' : '#6d6a59');
  } else if (k === 'hwy') {
    g.fillStyle = '#656b6c'; g.fillRect(x - 110, foot - 220, 220, 25); g.fillStyle = '#858782'; g.fillRect(x - 85, foot - 205, 28, 205); g.fillRect(x + 57, foot - 205, 28, 205);
  } else { box(55, 35, 26, '#656a64'); }
  finish(c, g, c.width, c.height, foot, o.v); R.buildBudget--;
  const value = { canvas: c, foot: foot - (k === 'tower' ? 140 : 0), width: c.width }; art.set(key, value); return value;
}

function prop(o) {
  const [x, y] = coord((o.x + .5) * TILE, (o.y + .5) * TILE);
  ctx.save(); ctx.translate(x, y); ctx.scale(zoom, zoom);
  if (!readyObjects.has(o) && !['grass','flower','debris','drift'].includes(o.k)) {
    queueObject(o); ctx.fillStyle = '#424c4966'; ctx.fillRect(-28, -12, 56, 18); ctx.restore(); return;
  }
  // 站在高物件背後時僅淡化遮住玩家的部分，腳底排序仍保留。
  const a = originalArt.has(o.k) ? null : propArt(o); if (!originalArt.has(o.k) && !a) { ctx.restore(); return; }
  const big = !!a?.hgt && a.hgt > 260;
  const tall = o.k === 'tower' || big, halfWidth = o.k === 'tower' ? 240 : big ? Math.max(110, a.width / 2 - 30) : 100, coverDepth = o.k === 'tower' ? Math.min(830, (o.hgt || 8) * TILE) / SQUASH + 180 : big ? a.hgt / SQUASH : 210;
  const fade = o.y * TILE > G.P.y && Math.abs((o.x + .5) * TILE - G.P.x) < halfWidth && ((o.y + .5) * TILE - G.P.y) < coverDepth;
  if (fade && !['grass','flower','debris','drift','rubble','rock'].includes(o.k)) ctx.globalAlpha = .38;
  if (originalArt.has(o.k)) drawObj(ctx, o, 0, 0, G.t);
  else ctx.drawImage(a.canvas, -a.width / 2, -a.foot);
  ctx.restore();
}
function queueObject(o) {
  if (readyObjects.has(o)) return; objectJobs.add(o);
  if (objectScheduled) return; objectScheduled = true;
  const work = () => {
    objectScheduled = false; warmContext ||= document.createElement('canvas').getContext('2d'); const start = performance.now();
    while (objectJobs.size && performance.now() - start < 2) {
      const item = objectJobs.values().next().value; objectJobs.delete(item);
      if (originalArt.has(item.k)) drawObj(warmContext, item, 0, 0, 0); else propArt(item); readyObjects.add(item);
    }
    if (objectJobs.size) queueObject(objectJobs.values().next().value);
  };
  if (typeof requestIdleCallback === 'function') requestIdleCallback(work, { timeout: 50 }); else setTimeout(work, 0);
}

function actor(entity, slot, player = false) {
  const [x, y] = coord(entity.x, entity.y), on = visible(x, y, 150);
  if (!slot) { if (on) { ellipse(x, y, 13 * zoom, 5 * zoom, '#13202966'); label('載入中', x, y - 25 * zoom, '#9aaab8', 10); } return; }
  slot.cull = !on; if (!on) return;
  slot.face = player ? (entity.face || 1) : Math.cos(entity.ang || 0) >= 0 ? 1 : -1;
  if (entity.E?.flip) slot.face *= -1;
  const scale = zoom * slot.pixelToWorld, r = slot.rect();
  ellipse(x, y + 3 * zoom, (entity.r || 22) * zoom * .8, 7 * zoom, '#0a151855');
  ctx.save(); if (entity.dead || player && G.P.iframe > 0 && G.P.dodgeT <= 0) ctx.globalAlpha = .5;
  if (r.valid !== false && r.y >= 0) { const dx = x - r.w * scale / 2, dy = y - (r.h - slot.foot) * scale; ctx.drawImage(G.atlas.sheet, r.x, r.y, r.w, r.h, dx, dy, r.w * scale, r.h * scale);
    if (!player && entity.flash > 0 && !entity.dead) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = Math.min(1, entity.flash / .12) * .7; ctx.drawImage(G.atlas.sheet, r.x, r.y, r.w, r.h, dx, dy, r.w * scale, r.h * scale); } }
  ctx.restore();
}

function groundRing(x, y, radius, color, width = 2, fill = false) {
  const [sx, sy] = coord(x, y); ctx.beginPath(); ctx.ellipse(sx, sy, Math.max(1, radius * zoom), Math.max(1, radius * zoom * SQUASH), 0, 0, 7);
  ctx.strokeStyle = color; ctx.lineWidth = width; if (fill) { ctx.fillStyle = color; ctx.fill(); } else ctx.stroke();
}
function effects() {
  for (const f of G.fx) {
    if (f.t < 0) continue; const progress = Math.min(1, f.t / f.d), [x, y] = coord(f.x || 0, f.y || 0); ctx.save(); ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = f.c || '#ffe5a0'; ctx.fillStyle = f.c || '#ffe5a0'; ctx.lineWidth = 3;
    if (f.k === 'bolt') { const a = coord(f.x1, f.y1), b = coord(f.x2, f.y2); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo((a[0] + b[0]) / 2 + 8, (a[1] + b[1]) / 2 - 8); ctx.lineTo(...b); ctx.stroke(); }
    else if (f.k === 'slash' || f.k === 'cut') { ctx.beginPath(); ctx.ellipse(x, y, (f.R || 80) * zoom, (f.R || 80) * zoom * SQUASH, 0, (f.a || 0) - (f.arc || 1.2) / 2, (f.a || 0) + (f.arc || 1.2) / 2); ctx.stroke(); }
    else if (f.k === 'sword') { ctx.beginPath(); ctx.moveTo(x, y - (1 - progress) * 120 * zoom); ctx.lineTo(x, y + 15); ctx.stroke(); }
    else if (f.k === 'after') ellipse(x, y - 40 * zoom, 12 * zoom, 30 * zoom, '#7fd4ff44');
    else groundRing(f.x, f.y, (f.R || 50) * (.3 + progress * .7), f.c || '#ffda8a', 3);
    ctx.restore();
  }
}

R.render = () => {
  R.buildBudget = 1;
  const started = performance.now(), P = G.P; if (!P) return;
  zoom += (R.cam.zoom - zoom) * .15;
  const targetX = P.x - vw / (2 * zoom) + (R.cam.followX || 0), targetY = P.y - vh * .57 / (SQUASH * zoom) + (R.cam.followY || 0);
  if (!R.cam.ready) { R.cam.x = targetX; R.cam.y = targetY; R.cam.ready = true; }
  const smooth = 1 - Math.exp(-Math.max(.001, G.t - (R.lastT || G.t - .016)) * 10); R.lastT = G.t;
  R.cam.x += (targetX - R.cam.x) * smooth; R.cam.y += (targetY - R.cam.y) * smooth;
  ox = (Math.random() - .5) * R.cam.shake; oy = (Math.random() - .5) * R.cam.shake * SQUASH; R.cam.shake *= .86;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#242d30'; ctx.fillRect(0, 0, vw, vh); ctx.imageSmoothingEnabled = true;
  ctx.save(); ctx.translate(ox, oy); ctx.scale(zoom, zoom * SQUASH); ground.draw(ctx, R.cam, vw / zoom, vh / (zoom * SQUASH)); ctx.restore();
  // 家園地塊與作物保持在地面層，角色可以從前方經過。
  PLOTS.forEach((p, i) => { const [x, y] = coord((p.x + .5) * TILE, (p.y + .5) * TILE), saved = G.S.plots[i]; if (!visible(x, y)) return;
    ellipse(x, y, 26 * zoom, 15 * zoom, '#594c3f');
    if (saved && CROPS[saved.crop]) { const amount = Math.min(1, (Date.now() - saved.t0) / 1000 / CROPS[saved.crop].grow); const h = (10 + amount * 20) * zoom; for (let k = -1; k <= 1; k++) { ctx.strokeStyle = amount >= 1 ? '#c2a96d' : '#7b9362'; ctx.lineWidth = 3 * zoom; ctx.beginPath(); ctx.moveTo(x + k * 12 * zoom, y + 4); ctx.lineTo(x + k * 12 * zoom + 4, y - h); ctx.stroke(); } if (amount >= 1) icon(saved.crop, x, y - h - 10, 22 * zoom); }
  });
  // 敵人出手預警：近戰為紅色扇形、遠程為瞄準線，越接近出手越亮
  for (const e of G.enemies) { if (e.dead || e.state !== 'wind') continue; const T = e.windMax || .55, k = 1 - Math.max(0, e.windT) / T, [sx, sy] = coord(e.x, e.y); if (!visible(sx, sy)) continue; ctx.save();
    if (e.E.range) { const [tx, ty] = coord(e.targetX, e.targetY); ctx.globalAlpha = .25 + k * .55; ctx.strokeStyle = '#ff4a3a'; ctx.lineWidth = 1 + k * 2; ctx.setLineDash([8, 6]); ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke(); }
    else { const R = (e.r + G.P.r + 46) * zoom, a = e.ang || 0; ctx.translate(sx, sy); ctx.scale(1, SQUASH); ctx.globalAlpha = .18 + k * .4; ctx.fillStyle = '#ff3a2a'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, a - (e.style?.arc || 1.8) / 2, a + (e.style?.arc || 1.8) / 2); ctx.closePath(); ctx.fill(); ctx.globalAlpha = .7; ctx.strokeStyle = '#ff6a4a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, R * k, a - .9, a + .9); ctx.stroke(); }
    ctx.restore(); }
  for (const tele of G.tele) { ctx.save(); ctx.globalAlpha = .12 + .22 * Math.min(1, tele.t / tele.d); groundRing(tele.x, tele.y, tele.R, `rgb(${tele.c})`, 2, true); ctx.globalAlpha = .85; groundRing(tele.x, tele.y, tele.R, `rgb(${tele.c})`); ctx.restore(); }
  const queue = [];
  const minX = Math.floor((R.cam.x - 300) / BUCKET), maxX = Math.floor((R.cam.x + vw / zoom + 300) / BUCKET), minY = Math.floor((R.cam.y - 250) / BUCKET), maxY = Math.floor((R.cam.y + vh / (zoom * SQUASH) + 1200) / BUCKET);
  for (let by = minY; by <= maxY; by++) for (let bx = minX; bx <= maxX; bx++) for (const o of buckets.get(`${bx},${by}`) || []) { const [x, y] = coord((o.x + .5) * TILE, (o.y + .5) * TILE); if (visible(x, y, o.deco ? 300 : 1000)) queue.push({ y: (o.y + .5) * TILE, draw: () => prop(o) }); }
  const addActor = (e, slot, player = false) => queue.push({ y: e.y, draw: () => actor(e, slot, player) });
  for (const e of G.enemies) if (!e.gone) addActor(e, e.sk);
  for (const n of G.npcs || []) addActor(n, n.sk);
  for (const pet of G.petEnts || []) addActor(pet, pet.sk);
  addActor(P, P.walk?.visible ? P.walk : P.battle, true);
  G.world.chests.forEach((c, i) => { const [x, y] = coord((c.x + .5) * TILE, (c.y + .5) * TILE); if (!visible(x, y, 40)) return; queue.push({ y: (c.y + .5) * TILE, draw: () => { const open = G.chestOpen(i); ctx.fillStyle = open ? '#514f43' : c.rare ? '#a98449' : '#566d73'; ctx.fillRect(x - 20 * zoom, y - 23 * zoom, 40 * zoom, 24 * zoom); ctx.fillStyle = '#adb6a3'; ctx.fillRect(x - 22 * zoom, y - (open ? 32 : 26) * zoom, 44 * zoom, 6 * zoom); if (!open && c.rare) label('稀有補給', x, y - 36 * zoom, '#e9c879', 10); } }); });
  for (const d of G.drops) { const [x, y] = coord(d.x, d.y); if (!visible(x, y, 80)) continue; queue.push({ y: d.y, draw: () => { if (d.gold) { ellipse(x, y - 6, 7 * zoom, 5 * zoom, '#ddba55'); } else { const id = d.stack; if (id) icon(id, x, y - 12 + d.z * .35, 26 * zoom); else if (d.item) { const im = image(G.ui.iconOf(G.base(d.item), d.item)); if (im.complete && im.naturalWidth) ctx.drawImage(im, x - 16, y - 30, 32, 32); label(d.item.name, x, y - 38, RAR[d.item.rar].c, 10); } } } }); }
  queue.sort((a, b) => a.y - b.y); for (const item of queue) item.draw();
  for (const p of G.projs) { const [x, y] = coord(p.x, p.y), [gx, gy] = coord(p.x, p.y + 50), sp = Math.hypot(p.vx, p.vy) || 1, L = 46 * zoom, r = Math.max(3, p.r * zoom), c = p.c || '#a5dfff';
    ellipse(gx, gy, r * 1.1, r * .45, '#0a151866');
    const tx = x - p.vx / sp * L, ty = y - p.vy / sp * L * SQUASH, gr = ctx.createLinearGradient(tx, ty, x, y); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, c); ctx.strokeStyle = gr; ctx.lineWidth = r * 1.4; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
    ctx.globalAlpha = .35; ellipse(x, y, r * 1.9, r * 1.9, c); ctx.globalAlpha = 1; ellipse(x, y, r, r, c); ellipse(x, y, r * .45, r * .45, '#ffffffcc'); }
  effects();
  for (const e of G.enemies) if (!e.dead && !e.gone && (e.hp < e.maxHp || e.elite || e.boss || e.aggro)) { const [x, y] = coord(e.x, e.y); if (!visible(x, y)) continue; const top = y - Math.min(145, e.E.fit * .8) * zoom - 10; ctx.fillStyle = '#111a22bb'; ctx.fillRect(x - 25, top, 50, 5); ctx.fillStyle = e.elite || e.boss ? '#dba94a' : '#cf6864'; ctx.fillRect(x - 25, top, 50 * Math.max(0, e.hp / e.maxHp), 5); if (e.poise && (e.pressure > 0 || e.brokenUntil > G.t)) { ctx.fillStyle = '#182a34'; ctx.fillRect(x - 25, top + 7, 50, 3); ctx.fillStyle = '#7feaff'; ctx.fillRect(x - 25, top + 7, 50 * (e.brokenUntil > G.t ? 1 : Math.min(1, e.pressure / e.poise)), 3); } label(`Lv${e.lv} ${e.E.name}${e.brokenUntil > G.t ? ' · 破勢' : e.state === 'recover' ? ' · 硬直' : ''}`, x, top - 5, e.elite || e.boss ? '#e7c98d' : '#dce7e8', 10); }
  for (const n of G.npcs || []) { const [x, y] = coord(n.x, n.y); if (!visible(x, y)) continue; label(n.name, x, y - 108 * zoom, '#9dd9e3'); label(n.role, x, y - 92 * zoom, '#b9c8ce', 10); }
  for (const w of [...WAYPOINTS, ...OUTPOSTS.filter(o => !WAYPOINTS.some(p => p.id === o.id))]) { const px = (w.x + .5) * TILE, py = (w.y + .5) * TILE, [x, y] = coord(px, py); if (!visible(x, y, 80)) continue; groundRing(px, py, 32, G.S.wp[w.id] ? '#84d2e1' : '#7c8789'); label(w.name, x, y - 30, '#b9e2e4', 10); }
  for (const text of G.texts) { const [x, y] = coord(text.x, text.y); ctx.save(); ctx.globalAlpha = Math.max(0, 1 - text.t); const pop = text.t < .12 ? 1 + (.12 - text.t) * 4 : 1; label(String(text.v ?? text.text ?? '') + (text.big && !text.label ? '!' : ''), x, y - text.t * 35, text.c, Math.round((text.big ? text.label ? 22 : 28 : 17) * pop)); ctx.restore(); }
  if (P.hurtT > 0) { ctx.fillStyle = `rgba(180,36,28,${P.hurtT * .35})`; ctx.fillRect(0, 0, vw, vh); }
  R.metrics = { drawMs: performance.now() - started, visibleItems: queue.length, atlasSlots: G.atlas.slots.length, groundChunks: ground.cache.size };
  R.dirty = false;
};
