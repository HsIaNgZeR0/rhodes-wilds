// 手機／平板觸控操作：左側浮動搖桿移動、右側攻擊鍵（按住連打）＋技能／翻滾／互動，自動瞄準最近的敵人。
import { G } from './game.js';
import { R } from './render2d.js';

const coarse = matchMedia('(pointer: coarse)').matches || /[?&]touch=1/.test(location.search);
export const touchMode = coarse;
if (coarse) setup();

function setup() {
  G.touchMode = true; document.body.classList.add('touch');
  const hud = document.getElementById('hud');
  const add = html => { const t = document.createElement('div'); t.innerHTML = html; const el = t.firstElementChild; hud.appendChild(el); return el; };
  const zone = add('<div id="joyzone"><div id="joy"><i></i></div></div>');
  const atk = add('<button id="tatk" aria-label="攻擊"><svg viewBox="0 0 24 24"><path d="M14.5 3 21 3 21 9.5 9 21.5 6.5 19 4 21.5 2.5 20 5 17.5 2.5 15Z"/></svg></button>');
  const act = add('<button id="tact" aria-label="互動"><span>互動</span></button>');
  const cap = add('<button id="tcap" aria-label="捕獲">捕獲</button>');
  add('<div id="rotate"><div><b>⟳</b>請將裝置轉為橫向遊玩</div></div>');
  const joy = zone.querySelector('#joy'), knob = joy.querySelector('i');

  // 浮動搖桿：在左側任意處按下即以該點為中心
  let jid = null, ox = 0, oy = 0; const RAD = 56;
  const rest = () => { joy.classList.remove('on'); joy.style.left = joy.style.top = ''; knob.style.transform = ''; G.joy.x = G.joy.y = 0; jid = null; };
  zone.addEventListener('pointerdown', e => {
    if (jid !== null || G.ui?.cur) return; e.preventDefault(); jid = e.pointerId; zone.setPointerCapture(jid);
    const r = zone.getBoundingClientRect(); ox = e.clientX; oy = e.clientY;
    joy.classList.add('on'); joy.style.left = ox - r.left + 'px'; joy.style.top = oy - r.top + 'px';
  });
  zone.addEventListener('pointermove', e => {
    if (e.pointerId !== jid) return; let dx = e.clientX - ox, dy = e.clientY - oy; const l = Math.hypot(dx, dy);
    if (l > RAD) { dx = dx / l * RAD; dy = dy / l * RAD; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    const k = Math.min(1, l / RAD); if (k < .18) { G.joy.x = G.joy.y = 0; return; }
    G.joy.x = dx / RAD; G.joy.y = dy / RAD;
  });
  const end = e => { if (e.pointerId === jid) rest(); };
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);

  // 自動瞄準：附近有敵人就對準最近的，否則朝目前面向
  const aim = () => {
    const P = G.P; if (!P) return; let best = null, bd = 720;
    for (const e of G.enemies) { if (e.dead || e.gone || !e.ready) continue; const d = Math.hypot(e.x - P.x, e.y - P.y); if (d < bd) { bd = d; best = e; } }
    const tx = best ? best.x : P.x + (P.aimX ?? 1) * 200, ty = best ? best.y : P.y + (P.aimY ?? 0) * 200;
    const [sx, sy] = R.project(tx, ty); G.mouse.x = sx; G.mouse.y = sy;
  };
  const attack = G.attack, cast = G.cast; G.attack = () => { aim(); attack(); }; G.cast = i => { aim(); cast(i); };

  const hold = (el, down, up) => {
    el.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); el.classList.add('press'); down(); });
    const off = () => { el.classList.remove('press'); up?.(); };
    el.addEventListener('pointerup', off); el.addEventListener('pointercancel', off); el.addEventListener('pointerleave', off);
  };
  hold(atk, () => { G.mouse.down = true; }, () => { G.mouse.down = false; });
  hold(act, () => G.interact());
  hold(cap, () => G.capture(0));
  // 翻滾鍵原本只有鍵盤，觸控改按下即觸發；技能與藥品改用 pointerdown 免去點擊延遲
  hud.addEventListener('pointerdown', e => {
    if (e.target.closest('.slot.dodge')) { e.preventDefault(); G.dodge(); return; }
    const s = e.target.closest('[data-cast]'); if (s) { e.preventDefault(); G.cast(+s.dataset.cast); return; }
    const p = e.target.closest('[data-pot]'); if (p) { e.preventDefault(); G.usePotion(G.S.belt[+p.dataset.pot]); }
  });
  hud.addEventListener('click', e => { if (e.target.closest('[data-cast],[data-pot]')) e.stopImmediatePropagation(); }, true);

  // 雙指縮放鏡頭
  const pts = new Map(); let pinch = 0;
  const cv = document.getElementById('game');
  cv.addEventListener('pointerdown', e => { if (e.pointerType === 'touch') pts.set(e.pointerId, e); });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, e); if (pts.size !== 2) return;
    const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    if (pinch) R.cam.zoom = Math.max(.6, Math.min(1.35, R.cam.zoom * d / pinch)); pinch = d; G.mouse.down = false;
  });
  const lift = e => { pts.delete(e.pointerId); pinch = 0; };
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);

  // 互動鍵只在附近有可互動對象時出現，文字跟著提示走
  let last = '';
  const tick = () => {
    const hint = G.P && !G.P.dead && !G.ui?.cur ? (G.ui?._hint || '') : '';
    const label = hint.replace(/<[^>]+>/g, '').replace(/^按 F ?/, '').slice(0, 10);
    if (label !== last) { last = label; act.classList.toggle('show', !!label); act.querySelector('span').textContent = label || '互動'; }
    const P = G.P, showCapture = !!P && !P.dead && !G.ui?.cur && G.enemies.some(e => e.E.animal && !e.dead && e.ready && Math.hypot(e.x - P.x, e.y - P.y) < 260); if (cap.classList.contains('show') !== showCapture) cap.classList.toggle('show', showCapture);
    if (G.ui?.cur && jid !== null) rest();
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  // 自動入場後，首次觸控才嘗試全螢幕與橫向（瀏覽器需要手勢）。
  document.addEventListener('pointerdown', () => {
    const el = document.documentElement;
    (el.requestFullscreen?.({ navigationUI: 'hide' }) || Promise.resolve()).then(() => screen.orientation?.lock?.('landscape')).catch(() => {});
  }, { once: true });
}
