// 地圖座標為格；以游標下的世界座標作為縮放錨點。
import { W, H, WAYPOINTS, BOSSES } from './world.js';
import { ZONES, ENEMIES } from './data.js';

export const mapPoint = (view, x, y) => ({ x: (x - view.x) / view.scale, y: (y - view.y) / view.scale });
export function zoomMapAt(view, x, y, factor) {
  const point = mapPoint(view, x, y);
  const scale = Math.max(view.fit, Math.min(view.fit * 8, view.scale * factor));
  view.scale = scale; view.x = x - point.x * scale; view.y = y - point.y * scale;
}

export function mountMap(G, canvas) {
  const ctx = canvas.getContext('2d'), view = { x: 0, y: 0, scale: 1, fit: 1 }, host = canvas.parentElement;
  let width = 0, height = 0, dpr = 1, drag = null, hover = null, frame = null, disposed = false;
  const bossMarkers = BOSSES.map(b => ({ ...b, name: ENEMIES[ZONES[b.zone].boss].name }));
  function scheduleDraw() { if (frame === null && !disposed) frame = requestAnimationFrame(() => { frame = null; if (!disposed) draw(); }); }
  const locate = () => { view.x = width / 2 - G.P.x / 64 * view.scale; view.y = height / 2 - G.P.y / 64 * view.scale; scheduleDraw(); };
  const reset = () => { view.scale = view.fit; view.x = (width - W * view.scale) / 2; view.y = (height - H * view.scale) / 2; scheduleDraw(); };
  const point = event => { const r = canvas.getBoundingClientRect(); return { x: event.clientX - r.left, y: event.clientY - r.top }; };
  const marker = (w, color, radius) => { const x = view.x + (w.x + .5) * view.scale, y = view.y + (w.y + .5) * view.scale; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill(); };
  // 傳送信標圖標：已啟用＝發光藍色菱形（前哨＝帳篷），未啟用＝灰色空心；放大後顯示名稱
  const beacon = w => {
    const on = !!G.S.wp[w.id], x = view.x + (w.x + .5) * view.scale, y = view.y + (w.y + .5) * view.scale, s = 9, hot = hover === w || picked === w;
    ctx.save(); ctx.translate(x, y);
    if (on) { ctx.fillStyle = hot ? 'rgba(127,212,255,.45)' : 'rgba(127,212,255,.22)'; ctx.beginPath(); ctx.arc(0, 0, s + 6, 0, 7); ctx.fill(); }
    ctx.lineWidth = 2; ctx.strokeStyle = on ? '#e9fbff' : '#8a979b'; ctx.fillStyle = on ? (w.outpost ? '#6dd58f' : '#3fa9d6') : 'rgba(40,48,52,.9)';
    ctx.beginPath(); if (w.outpost) { ctx.moveTo(0, -s); ctx.lineTo(s, s * .75); ctx.lineTo(-s, s * .75); } else { ctx.moveTo(0, -s); ctx.lineTo(s * .75, 0); ctx.lineTo(0, s); ctx.lineTo(-s * .75, 0); } ctx.closePath(); ctx.fill(); ctx.stroke();
    if (on && !w.outpost) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 2.2, 0, 7); ctx.fill(); }
    if (view.scale > view.fit * 2.2 || hot) { ctx.font = '600 11px system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = '#0b121d'; ctx.strokeText(w.name, 0, s + 15); ctx.fillStyle = on ? '#dff6ff' : '#9aa6aa'; ctx.fillText(w.name, 0, s + 15); }
    ctx.restore();
  };
  let picked = null; const dialog = host.querySelector('[data-tp-dialog]');
  const ask = w => {
    picked = w; scheduleDraw(); const on = !!G.S.wp[w.id], cost = G.tpCost(w.id), gold = G.S.gold, ok = on && gold >= cost;
    dialog.innerHTML = on ? `<b>傳送至「${w.name}」？</b><p>花費 <em class="${ok ? '' : 'no'}">${cost ? cost.toLocaleString() + ' 龍門幣' : '免費（就在附近）'}</em><small>持有 ${gold.toLocaleString()}</small></p><div><button data-tp-go ${ok ? '' : 'disabled'}>${ok ? '傳送' : '龍門幣不足'}</button><button data-tp-no>取消</button></div>` : `<b>${w.name}</b><p>尚未啟用。走到信標附近即可啟用。</p><div><button data-tp-no>關閉</button></div>`;
    dialog.hidden = false;
  };
  dialog.addEventListener('click', e => { if (e.target.closest('[data-tp-go]') && picked) { if (G.teleport(picked.id, true) !== false) G.ui.close(); } else if (e.target.closest('[data-tp-no]')) { dialog.hidden = true; picked = null; scheduleDraw(); } });
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#111b22'; ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = false; ctx.drawImage(G.minimap, view.x, view.y, W * view.scale, H * view.scale);
    for (const b of BOSSES) { const x = view.x + (b.x + .5) * view.scale, y = view.y + (b.y + .5) * view.scale; ctx.strokeStyle = '#ee7c6c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.stroke(); }
    for (const w of WAYPOINTS) beacon(w);
    marker({ x: G.P.x / 64 - .5, y: G.P.y / 64 - .5 }, '#ffda76', 5);
    if (hover) {
      const label = hover.name, x = Math.max(80, Math.min(width - 80, view.x + (hover.x + .5) * view.scale)), y = Math.max(30, Math.min(height - 15, view.y + (hover.y + .5) * view.scale - 15));
      ctx.font = '600 12px system-ui'; ctx.textAlign = 'center'; const tw = ctx.measureText(label).width + 18;
      ctx.fillStyle = '#0b121de8'; ctx.fillRect(x - tw / 2, y - 17, tw, 24); ctx.fillStyle = '#e5ecee'; ctx.fillText(label, x, y);
    }
    host.querySelector('[data-map-percent]').textContent = Math.round(view.scale / view.fit * 100) + '%';
    canvas.dataset.zoom = String(view.scale); canvas.dataset.offsetX = String(view.x); canvas.dataset.offsetY = String(view.y);
  }
  const resize = () => {
    const rect = canvas.getBoundingClientRect(); if (!rect.width || !rect.height) return;
    const center = width ? mapPoint(view, width / 2, height / 2) : { x: W / 2, y: H / 2 }, ratio = view.scale / view.fit;
    width = rect.width; height = rect.height; dpr = Math.min(2, devicePixelRatio || 1); canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    view.fit = Math.min((width - 24) / W, (height - 24) / H); view.scale = view.fit * ratio;
    view.x = width / 2 - center.x * view.scale; view.y = height / 2 - center.y * view.scale; scheduleDraw();
  };
  canvas.addEventListener('wheel', e => {
    e.preventDefault(); e.stopPropagation(); const p = point(e), delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1);
    zoomMapAt(view, p.x, p.y, Math.exp(-Math.max(-300, Math.min(300, delta)) * .002)); scheduleDraw();
  }, { passive: false });
  canvas.addEventListener('pointerdown', e => { if (e.button !== 0) return; const p = point(e); if (e.pointerType !== 'mouse') hover = WAYPOINTS.find(w => Math.hypot(view.x + (w.x + .5) * view.scale - p.x, view.y + (w.y + .5) * view.scale - p.y) < 22) || null; drag = { id: e.pointerId, x: p.x, y: p.y, ox: view.x, oy: view.y, moved: false }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('dragging'); });
  canvas.addEventListener('pointermove', e => {
    const p = point(e), previousHover = hover;
    if (drag) { const dx = p.x - drag.x, dy = p.y - drag.y; if (Math.hypot(dx, dy) > 4) drag.moved = true; view.x = drag.ox + dx; view.y = drag.oy + dy; }
    hover = WAYPOINTS.find(w => Math.hypot(view.x + (w.x + .5) * view.scale - p.x, view.y + (w.y + .5) * view.scale - p.y) < 16) || bossMarkers.find(b => Math.hypot(view.x + (b.x + .5) * view.scale - p.x, view.y + (b.y + .5) * view.scale - p.y) < 10);
    if (drag || hover !== previousHover) scheduleDraw();
  });
  canvas.addEventListener('pointerup', e => { if (!drag || drag.id !== e.pointerId) return; const clicked = !drag.moved; drag = null; canvas.classList.remove('dragging'); if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId); if (clicked && hover?.id && WAYPOINTS.includes(hover)) ask(hover); });
  canvas.addEventListener('pointercancel', () => { drag = null; canvas.classList.remove('dragging'); });
  canvas.addEventListener('pointerleave', () => { if (!drag) { hover = null; scheduleDraw(); } });
  host.querySelector('[data-map-reset]').onclick = reset;
  host.querySelector('[data-map-locate]').onclick = locate;
  const observer = new ResizeObserver(resize); observer.observe(canvas); resize();
  return () => { disposed = true; observer.disconnect(); if (frame !== null) cancelAnimationFrame(frame); };
}
