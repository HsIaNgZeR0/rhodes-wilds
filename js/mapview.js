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
  let width = 0, height = 0, dpr = 1, drag = null, hover = null;
  const locate = () => { view.x = width / 2 - G.P.x / 64 * view.scale; view.y = height / 2 - G.P.y / 64 * view.scale; draw(); };
  const reset = () => { view.scale = view.fit; view.x = (width - W * view.scale) / 2; view.y = (height - H * view.scale) / 2; draw(); };
  const point = event => { const r = canvas.getBoundingClientRect(); return { x: event.clientX - r.left, y: event.clientY - r.top }; };
  const marker = (w, color, radius) => { const x = view.x + (w.x + .5) * view.scale, y = view.y + (w.y + .5) * view.scale; ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2); ctx.fill(); };
  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#111b22'; ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = false; ctx.drawImage(G.minimap, view.x, view.y, W * view.scale, H * view.scale);
    for (const b of BOSSES) { const x = view.x + (b.x + .5) * view.scale, y = view.y + (b.y + .5) * view.scale; ctx.strokeStyle = '#ee7c6c'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 7, 0, 7); ctx.stroke(); }
    for (const w of WAYPOINTS) marker(w, G.S.wp[w.id] ? '#99ddeb' : '#7b898d', w.outpost ? 4 : 3);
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
    view.x = width / 2 - center.x * view.scale; view.y = height / 2 - center.y * view.scale; draw();
  };
  canvas.addEventListener('wheel', e => {
    e.preventDefault(); e.stopPropagation(); const p = point(e), delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? height : 1);
    zoomMapAt(view, p.x, p.y, Math.exp(-Math.max(-300, Math.min(300, delta)) * .002)); draw();
  }, { passive: false });
  canvas.addEventListener('pointerdown', e => { if (e.button !== 0) return; const p = point(e); drag = { id: e.pointerId, x: p.x, y: p.y, ox: view.x, oy: view.y, moved: false }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('dragging'); });
  canvas.addEventListener('pointermove', e => {
    const p = point(e);
    if (drag) { const dx = p.x - drag.x, dy = p.y - drag.y; if (Math.hypot(dx, dy) > 4) drag.moved = true; view.x = drag.ox + dx; view.y = drag.oy + dy; }
    hover = WAYPOINTS.find(w => Math.hypot(view.x + (w.x + .5) * view.scale - p.x, view.y + (w.y + .5) * view.scale - p.y) < 10) || BOSSES.map(b => ({ ...b, name: ENEMIES[ZONES[b.zone].boss].name })).find(b => Math.hypot(view.x + (b.x + .5) * view.scale - p.x, view.y + (b.y + .5) * view.scale - p.y) < 10);
    draw();
  });
  canvas.addEventListener('pointerup', e => { if (!drag || drag.id !== e.pointerId) return; const clicked = !drag.moved; drag = null; canvas.classList.remove('dragging'); if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId); if (clicked && hover?.id && G.S.wp[hover.id]) { G.teleport(hover.id); G.ui.close(); } });
  canvas.addEventListener('pointercancel', () => { drag = null; canvas.classList.remove('dragging'); });
  canvas.addEventListener('pointerleave', () => { if (!drag) { hover = null; draw(); } });
  host.querySelector('[data-map-reset]').onclick = reset;
  host.querySelector('[data-map-locate]').onclick = locate;
  const observer = new ResizeObserver(resize); observer.observe(canvas); resize();
  return () => observer.disconnect();
}
