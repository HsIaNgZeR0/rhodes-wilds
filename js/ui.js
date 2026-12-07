// 介面：HUD、背包、裝備、天賦、技能、地圖、委託、營地 NPC
import { G } from './game.js';
import { OPS, OP_IDS, ZONES, RAR, MATS, CONSUM, AFFIX, LEGEND, TREES, KEY_REQ, STAT_NAME, STAT_GLYPH, SLOTS, SLOT_NAME, BASE_ICON, ELITE_REQ, SKILL_LV, xpNeed, IC, ENEMIES } from './data.js';
import { iconOf as rawIcon, iconId } from './icons.js';
import { WAYPOINTS, BOSSES, W, H, PLOTS, OUTPOSTS, SAFE_R } from './world.js';
import { CROPS, FOODS, ANIMALS, SELL } from './data.js';
import { campPanel, campAction } from './camp.js';
import { mountMap } from './mapview.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = n => n >= 1e6 ? (n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? (n / 1e3).toFixed(1) + 'K' : Math.floor(n) + '';
const UI = G.ui = { cur: null, blocking: false };
UI.iconOf = (base, it) => (base.icon || BASE_ICON[base.name]) ? IC(base.icon || BASE_ICON[base.name]) : rawIcon({ svg: base.svg, c: RAR[it?.rar ?? 0].c });
UI.iconId = iconId;
const itemName = it => `${it.name}${it.plus ? ` +${it.plus}` : ''}`;
const statLine = (k, v) => { const A = AFFIX[k]; const name = { atk: '攻擊力', hp: '生命上限', def: '防禦力', res: '法術抗性', crit: '暴擊率', aspd: '攻擊速度', sp: '技力回復', move: '移動速度', critDmg: '暴擊傷害' }[k] || A?.n || k; const pct = ['crit', 'sp', 'move', 'critDmg', 'physP', 'artsP', 'physPen', 'dr', 'cdr', 'healIn'].includes(k); return `${name} ${v >= 0 ? '+' : ''}${Math.round(v * 10) / 10}${pct ? '%' : ''}`; };

// ───────── 物品提示 ─────────
function tipHtml(it, cmp = true) {
  const b = G.base(it), r = RAR[it.rar], mult = 1 + it.plus * .08;
  let h = `<div class="tt-head" style="--rc:${r.c}"><img src="${UI.iconOf(b, it)}"><div><div class="tt-name" style="color:${r.c}">${esc(itemName(it))}</div><div class="tt-sub">${r.name} · ${SLOT_NAME[it.slot] || it.slot} · 物品等級 ${it.ilvl}</div></div></div>`;
  h += `<div class="tt-main">${Object.entries(it.main).map(([k, v]) => `<div>${statLine(k, v * (k === 'move' ? 1 : mult))}</div>`).join('')}</div>`;
  if (it.aff.length) h += `<div class="tt-aff">${it.aff.map(([k, v]) => `<div>◆ ${AFFIX[k].n} ${AFFIX[k].f(v)}</div>`).join('')}</div>`;
  if (it.leg) h += `<div class="tt-leg">★ ${LEGEND.find(l => l.id === it.leg).t}</div>`;
  h += `<div class="tt-foot">評分 ${G.itemScore(it)}　售價 ${G.sellPrice(it)} 龍門幣${it.lock ? '　🔒 已鎖定' : ''}</div>`;
  const eq = G.eqOf(it);
  if (cmp && eq && eq !== it) { const d = G.itemScore(it) - G.itemScore(eq); h += `<div class="tt-cmp ${d >= 0 ? 'up' : 'down'}">對比已裝備：${d >= 0 ? '▲ +' : '▼ '}${d}</div>`; }
  return h;
}
const tip = $('#tooltip');
function showTip(html, e) { tip.innerHTML = html; tip.style.display = 'block'; moveTip(e); }
function moveTip(e) { const r = tip.getBoundingClientRect(); let x = e.clientX + 18, y = e.clientY + 12; if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 18; if (y + r.height > innerHeight - 8) y = innerHeight - r.height - 8; tip.style.left = x + 'px'; tip.style.top = y + 'px'; }
const hideTip = () => tip.style.display = 'none';
document.addEventListener('mousemove', e => { if (tip.style.display === 'block') moveTip(e); });
document.addEventListener('mouseover', e => {
  const el = e.target.closest('[data-tip]'); if (!el) return;
  const k = el.dataset.tip;
  if (k.startsWith('item:')) { const uid = +k.slice(5); const it = G.S.bag.find(x => x.uid === uid) || G.S.stash?.find(x => x.uid === uid) || Object.values(G.S.equip).find(x => x?.uid === uid) || UI.shopItems?.find(x => x.uid === uid); if (it) showTip(tipHtml(it), e); }
  else if (k.startsWith('stack:')) { const id = k.slice(6), m = MATS[id] || CONSUM[id]; showTip(`<div class="tt-name" style="color:${RAR[m.r ?? 1].c}">${esc(m.name)}</div><div class="tt-sub">持有 ${G.S.stack[id] || 0}</div><div class="tt-aff">${esc(m.desc || '用於強化、精英化等的素材。')}</div>`, e); }
  else showTip(`<div class="tt-aff">${k}</div>`, e);
});
document.addEventListener('mouseout', e => { if (e.target.closest('[data-tip]')) hideTip(); });

// 右上角選單圖示（線條風，仿本家主介面）
const MENU = [['bag', '背包', 'I'], ['talent', '天賦', 'T'], ['skill', '技能', 'K'], ['ops', '幹員', 'O'], ['map', '地圖', 'M'], ['quest', '委託', 'J'], ['help', '說明', 'H']];
const MICON = {
  bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/><path d="M9 13h6"/>',
  talent: '<circle cx="12" cy="19" r="2"/><circle cx="6" cy="6" r="2"/><circle cx="18" cy="6" r="2"/><circle cx="12" cy="10" r="2"/><path d="M12 17v-5M10.6 8.6 7.4 7.4M13.4 8.6l3.2-1.2"/>',
  skill: '<path d="M13 2 5 14h6l-1 8 8-12h-6z"/>',
  ops: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4.5 4-7 8-7s7 2.5 8 7"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  quest: '<rect x="5" y="4" width="14" height="17" rx="1"/><path d="M9 4V2h6v2M8 10h8M8 14h8M8 18h5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
};// ───────── HUD ─────────
function buildHud() {
  $('#hud').innerHTML = `
  <div id="pframe"><img id="pava"><div class="pinfo"><div id="pname"></div>
    <div class="bar hp"><i></i><span></span></div><div class="bar sp"><i></i><span></span></div><div class="bar xp"><i></i><span></span></div></div></div>
  <div id="buffs"></div>
  <div id="bossbar"><div class="bn"></div><div class="bar boss"><i></i><span></span></div></div>
  <div id="zonebanner"></div>
  <div id="topright"><canvas id="minimap" width="180" height="180"></canvas><div id="zname"></div><div id="gold"></div>
  </div><div id="menu">${MENU.map(([id, n, k]) => `<button data-open="${id}" title="${n}（${k}）"><svg viewBox="0 0 24 24">${MICON[id]}</svg><span>${n}</span><kbd>${k}</kbd></button>`).join('')}</div>
  <div id="tracker"></div>
  <div id="log"></div>
  <div id="actionbar"><div id="skills"></div><div class="slot dodge" data-tip="翻滾可取消普攻；命中前瞬間閃避：技力 +8，3 秒內下次普攻傷害 +50%（空白鍵或右鍵）"><b>⟳</b><em>SPACE</em><div class="cd"></div><b class="cdn"></b></div><div id="belt"></div></div>
  <div id="prompt"></div>`;
  $('#hud').addEventListener('click', e => { const b = e.target.closest('[data-open]'); if (b) UI.toggle(b.dataset.open); const s = e.target.closest('[data-cast]'); if (s) G.cast(+s.dataset.cast); const p = e.target.closest('[data-pot]'); if (p) G.usePotion(G.S.belt[+p.dataset.pot]); });
}
let lastOp;
// HUD 最多每秒更新 30 次；相同內容保留原 DOM，避免反覆重建圖片與排版。
const setHudHtml = (selector, html) => { const el = $(selector); if (el._hudHtml !== html) { el.innerHTML = html; el._hudHtml = html; } };
const setHudStyle = (el, name, value) => { value = String(value); if (el.style[name] !== value) el.style[name] = value; };
const setHudText = (el, text) => { text = String(text); if (el.textContent !== text) el.textContent = text; };
const setHudClass = (el, name, on) => { if (el.classList.contains(name) !== on) el.classList.toggle(name, on); };
UI.tick = (dt = 1 / 60) => {
  UI._hudElapsed = (UI._hudElapsed || 0) + dt;
  if (lastOp === G.S.op && UI._hudElapsed < 1 / 30) return;
  UI._hudElapsed = 0;
  const S = G.S, P = G.P, st = G.st, op = OPS[S.op];
  if (lastOp !== S.op) { lastOp = S.op; $('#pava').src = IC(S.op); buildSkills(); }
  setHudHtml('#pname', `${op.name}<span class="elite e${S.elite}">精英 ${S.elite}</span><span class="lv">Lv ${S.lv}</span>`);
  const setBar = (sel, v, m, txt) => { const el = $(sel); setHudStyle(el.querySelector('i'), 'width', (Math.max(0, Math.min(100, v / m * 100))).toFixed(1) + '%'); setHudText(el.querySelector('span'), txt); };
  setBar('.bar.hp', P.hp, st.maxHp, `${Math.ceil(P.hp)} / ${st.maxHp}`);
  setBar('.bar.sp', P.sp, 100, `技力 ${Math.floor(P.sp)}`);
  const need = xpNeed(S.lv); setBar('.bar.xp', S.xp, need, S.lv >= [20, 40, 60][S.elite] ? '等級上限（需精英化）' : `經驗 ${S.xp} / ${need}`);
  const combatHint = P.counterUntil > G.t ? '<div class="buff">反擊就緒 <b>普攻 ×1.5</b></div>' : P.comboUntil > G.t && P.combo ? `<div class="buff">連擊 <b>${P.combo}／3</b></div>` : '';
  setHudHtml('#buffs', combatHint + G.buffs.map(b => `<div class="buff">${esc(b.name)} <b>${Math.ceil(b.until - G.t)}s</b></div>`).join(''));
  setHudHtml('#gold', `<img src="${IC('GOLD')}"> ${fmt(S.gold)}　<span class="pw">戰力 ${st.power}</span>`);
  const Z = ZONES[G.zone]; setHudHtml('#zname', `${Z.name}<small>${Z.safe ? '安全區' : `Lv ${Z.lv[0]}–${Z.lv[1]}`}</small>`);
  // 技能列
  op.skills.forEach((sk, i) => {
    const el = $(`#skills [data-cast="${i}"]`); if (!el) return; const cost = G.skillCost(i), un = G.skillUnlocked(i);
    setHudClass(el, 'locked', !un); setHudClass(el, 'ready', un && P.sp >= cost && P.skillCd[i] <= 0);
    setHudStyle(el.querySelector('.cd'), 'height', un ? Math.max(0, 1 - P.sp / cost, P.skillCd[i] > 0 ? 1 : 0) * 100 + '%' : '100%');
    setHudText(el.querySelector('.cdn'), !un ? '' : P.skillCd[i] > 0 ? P.skillCd[i].toFixed(1) : P.sp < cost ? Math.ceil(cost - P.sp) : '');
  });
  setHudStyle($('.slot.dodge .cd'), 'height', (Math.max(0, P.dodgeCd / 1.1) * 100).toFixed(1) + '%');
  setHudText($('.slot.dodge .cdn'), P.dodgeCd > 0 ? P.dodgeCd.toFixed(1) : '');
  // 腰包
  const beltKey = S.belt.join(',');
  if (UI._beltKey !== beltKey) { UI._beltKey = beltKey; setHudHtml('#belt', S.belt.map((id, i) => CONSUM[id] ? `<div class="slot pot" data-pot="${i}" data-tip="stack:${id}"><img src="${iconId(id)}"><em>${i + 1}</em><span class="n"></span><div class="cd"></div><b class="cdn"></b></div>` : `<div class="slot empty"><em>${i + 1}</em></div>`).join('')); }
  $('#belt').querySelectorAll('.slot.pot').forEach(el => {
    const id = S.belt[+el.dataset.pot], c = CONSUM[id], n = S.stack[id] || 0, cdv = Math.max(0, P.potCd[id] || 0);
    setHudClass(el, 'none', n <= 0); setHudText(el.querySelector('.n'), n);
    setHudStyle(el.querySelector('.cd'), 'height', (cdv / c.cd * 100).toFixed(1) + '%');
    setHudText(el.querySelector('.cdn'), cdv > 0 ? Math.ceil(cdv) : '');
  });
  // 首領血條
  const boss = G.enemies.find(e => e.boss && !e.dead && e.aggro);
  setHudStyle($('#bossbar'), 'display', boss ? 'block' : 'none');
  if (boss) { setHudText($('#bossbar .bn'), `Lv${boss.lv}　${boss.E.name}`); setBar('.bar.boss', boss.hp, boss.maxHp, `${Math.ceil(boss.hp)} / ${boss.maxHp}`); }
  // 區域橫幅
  const zb = G.zoneBanner, zbe = $('#zonebanner');
  if (zb && G.t - zb.t < 3.2) { setHudStyle(zbe, 'opacity', Math.min(1, (3.2 - (G.t - zb.t)) / .8).toFixed(2)); setHudHtml('#zonebanner', `<div>${zb.name}</div><small>${ZONES.find(z => z.name === zb.name).safe ? '安全區域' : `建議等級 ${zb.lv[0]}–${zb.lv[1]}`}</small>`); } else setHudStyle(zbe, 'opacity', 0);
  // 追蹤
  const story = G.STORY[S.story];
  setHudHtml('#tracker', `<div class="tk-h">主線</div><div class="tk-story">${esc(story.t)}</div><div class="tk-h">委託</div>` + S.bounties.map(b => `<div class="tk ${b.have >= b.n ? 'done' : ''}">${esc(G.bountyText(b))} <b>${b.have}/${b.n}</b></div>`).join(''));
  // 訊息
  setHudHtml('#log', G.msgs.filter(m => G.t - m.t < 4).map(m => `<div style="color:${m.c};opacity:${Math.min(1, 4 - (G.t - m.t))}">${esc(m.text)}</div>`).join(''));
  // 提示
  const n = G.nearNpc();
  if (!P.dead && !UI.cur && (G._hintT = (G._hintT || 0) + 1) % 3 === 0) { const herb = G.nearHerb?.(); const ci = G.world.chests.findIndex((c, i) => Math.hypot((c.x + .5) * 64 - P.x, (c.y + .5) * 64 - P.y) < 110 && !G.chestOpen(i)); UI._hint = n ? `<small>按 F 與${n.name}對話</small>` : herb ? `<small>按 F 採集藥草（帶回調香師釀藥）</small>` : ci >= 0 ? `<small>按 F 打開${G.world.chests[ci].rare ? '稀有' : ''}補給箱</small>` : G.homeSpot() ? '<small>按 F 打開家園（農田／炊事台／獸欄）</small>' : ''; }
  setHudStyle($('#prompt'), 'display', P.dead || !UI.cur && UI._hint ? 'block' : 'none');
  if (!P.dead && UI._hint && !UI.cur) { setHudHtml('#prompt', UI._hint); }
  if (P.dead) setHudHtml('#prompt', `<div class="dead">作戰失敗</div><small>${Math.ceil(P.dead)} 秒後於營地重新部署</small>`);
  UI.blocking = !!UI.cur;
};
function buildSkills() {
  const op = OPS[G.S.op];
  $('#skills').innerHTML = op.skills.map((sk, i) => `<div class="slot skill" data-cast="${i}" data-tip="<b>${esc(sk.name)}</b>　Lv ${G.skillLevel(i)}<br>${esc(sk.text)}<br>消耗技力 ${G.skillCost(i)}${G.skillUnlocked(i) ? '' : `<br><span style=color:#ff9b3d>需要精英化 ${i}</span>`}"><img src="${IC(sk.id)}"><em>${'QER'[i]}</em><div class="cd"></div><b class="cdn"></b></div>`).join('');
}

// ───────── 面板 ─────────
const modal = $('#modal');
UI.toggle = name => UI.cur === name ? UI.close() : UI.openPanel(name);
UI.openPanel = name => { if (document.pointerLockElement) document.exitPointerLock(); UI.cur = name; UI.campTab = ''; UI.campFeedback = ''; G.paused = true; G.mouse.down = false; render(); modal.style.display = 'flex'; hideTip(); if (name.startsWith('npc_') && !G.S.intro) G.S.intro = 1; };
UI.open = n => UI.openPanel(n);
UI.close = () => { UI.destroyMap?.(); UI.destroyMap = null; UI.cur = null; G.paused = false; modal.style.display = 'none'; hideTip(); G.save(); };
UI.onKey = (k, e) => {
  const map = { i: 'bag', b: 'bag', c: 'bag', t: 'talent', k: 'skill', m: 'map', j: 'quest', o: 'ops', h: 'help' };
  if (k === 'escape') { if (UI.cur) UI.close(); return true; }
  if (map[k]) { UI.toggle(map[k]); return true; }
  if (UI.cur && !['1', '2', '3', '4', ' ', 'q', 'e', 'r', 'w', 'a', 's', 'd'].includes(k)) return false;
  return !!UI.cur && G.paused;
};
function outpostPanel(head, id) {
  const o = OUTPOSTS.find(x => x.id === id); if (!o) return head('前哨營地');
  const c = G.outpostCost(o), S = G.S;
  const row = (icon, name, have, need) => `<div class="opc ${have >= need ? 'ok' : 'no'}"><img src="${IC(icon)}" onerror="this.style.visibility='hidden'"><span>${name}</span><b>${have} / ${need}</b></div>`;
  const rows = [`<div class="opc ${S.gold >= c.gold ? 'ok' : 'no'}"><img src="${IC('GOLD')}" onerror="this.style.visibility='hidden'"><span>龍門幣</span><b>${S.gold} / ${c.gold}</b></div>`, ...Object.entries(c.mats).map(([k, n]) => row(k, MATS[k]?.name || k, S.stack[k] || 0, n))].join('');
  const ok = S.gold >= c.gold && G.has(c.mats);
  return head(o.name, '前哨營地遺址') + `<div class="oppanel"><p>在這裡架設羅德島前哨營地。開設後：</p><ul><li>可從地圖傳送到此處</li><li>營地半徑 ${SAFE_R} 格內敵人不會刷新、無法靠近</li><li>待在營地範圍內不會受到傷害</li></ul><h4>所需物資</h4>${rows}<button class="btn big" data-act="openop" data-id="${o.id}" ${ok ? '' : 'disabled'}>開設營地</button></div>`;
}function rerender() { if (UI.cur) render(); }
UI.rerender = rerender;
let sel = null, shopMode = false;
function render() {
  const n = UI.cur; let h = '';
  const pageKey = [n, UI.bagPage, UI.htab, UI.campTab, UI.brewTab, UI.helpPage].join(':');
  const scrollTop = UI._pageKey === pageKey ? modal.querySelector('.p-body')?.scrollTop || 0 : 0;
  UI._pageKey = pageKey;
  const head = (t, sub = '') => `<header class="p-head"><div><h2 id="panel-title">${t}</h2>${sub ? `<small>${sub}</small>` : ''}</div><button class="x" data-act="close" aria-label="關閉面板">✕</button></header><div class="p-body">`;
  if (n?.startsWith('npc_')) h = campPanel(G, n.slice(4), head, UI.campTab);
  else if (n === 'bag') h = bagPanel(n, head);
  else if (n === 'talent') h = talentPanel(head);
  else if (n === 'skill') h = skillPanel(head, true);
  else if (n === 'ops') h = opsPanel(head);
  else if (n === 'map') h = mapPanel(head);
  else if (n === 'quest') h = questPanel(head, true);
  else if (n === 'help') h = helpPanel(head);
  else if (n === 'stash') h = stashPanel(head);
  else if (n === 'home') h = homePanel(head);
  else if (n.startsWith('outpost_')) h = outpostPanel(head, n.slice(8));
  UI.destroyMap?.(); UI.destroyMap = null;
  h = h.replaceAll('<img ', '<img loading="lazy" decoding="async" ');
  modal.innerHTML = `<section class="panel p-${n}" role="dialog" aria-modal="true" aria-labelledby="panel-title">${h}</div></section>`;
  modal.querySelector('.p-body').scrollTop = scrollTop;
  if (n === 'help') { const pages = ['controls', 'combat', 'world', 'settings']; modal.querySelectorAll('.help > div').forEach((el, i) => el.hidden = pages[i] !== (UI.helpPage || 'controls')); }
  if (n === 'map') drawBigMap();
}
// 背包＋裝備（傑西卡＝商店、年＝鍛造 共用此面板）
// 其他幹員有裝備時，可一鍵把裝備搬到目前幹員的空欄
function copyOps() { const S = G.S, others = Object.entries(S.equips || {}).filter(([op, e]) => op !== S.op && OPS[op] && Object.values(e || {}).some(Boolean)); return others.length ? `<div class="copyeq">從其他幹員搬裝備：${others.map(([op]) => `<button data-act="copyeq" data-from="${op}"><img src="${IC(op)}">${OPS[op].name}</button>`).join('')}</div>` : ''; }
// 裝備分類與排序（背包與倉庫共用）
const eqCat = it => ['head', 'body', 'hands', 'feet'].includes(it.slot) ? 'armor' : String(it.slot).startsWith('token') ? 'token' : it.slot;
const tabRow = (act, cur, list, count) => `<div class="ftabs" aria-label="${act === 'helppage' ? '說明分類' : act === 'bagpage' ? '背包分類' : '物品分類'}">${list.map(([v, nm]) => `<button data-act="${act}" data-v="${v}" class="${cur === v ? 'on' : ''}" aria-pressed="${cur === v}">${nm}${count ? `<i>${count(v)}</i>` : ''}</button>`).join('')}</div>`;
const sortRow = (kind, current, choices) => `<label class="sort-control">排序<select data-sort="${kind}">${choices.map(([v, label]) => `<option value="${v}" ${v === current ? 'selected' : ''}>${label}</option>`).join('')}</select></label>`;
function eqShown(list) {
  const bf = UI.bagF || 'all', bs = UI.bagSort || 'def'; let shown = list.filter(it => bf === 'all' || eqCat(it) === bf);
  const isort = { rar: (a, b) => b.rar - a.rar || b.plus - a.plus, plus: (a, b) => (b.plus || 0) - (a.plus || 0) || b.rar - a.rar, score: (a, b) => G.itemScore(b) - G.itemScore(a), lv: (a, b) => (b.ilvl || 0) - (a.ilvl || 0) }[bs];
  return isort ? [...shown].sort(isort) : shown;
}
const eqTabs = list => tabRow('bagf', UI.bagF || 'all', [['all', '全部'], ['weapon', '武器'], ['offhand', '副手'], ['armor', '防具'], ['mod', '模組'], ['badge', '徽章'], ['token', '信物']], v => v === 'all' ? list.length : list.filter(it => eqCat(it) === v).length)
  + sortRow('bag', UI.bagSort || 'def', [['def', '原順序'], ['rar', '稀有度'], ['plus', '強化'], ['score', '評分'], ['lv', '物品等級']]);
const itemCell = (it, act) => `<div class="cell r${it.rar}" data-act="${act}" data-uid="${it.uid}" data-tip="item:${it.uid}"><img src="${UI.iconOf(G.base(it), it)}">${it.plus ? `<b class="plus">+${it.plus}</b>` : ''}${it.lock ? '<i class="lk">🔒</i>' : ''}</div>`;
function stashPanel(head) {
  const S = G.S, near = G.nearStash(), full = S.stashCap >= G.STASH_MAX, cost = G.stashCost();
  const grid = (list, act, cap) => eqShown(list).map(it => itemCell(it, act)).join('') + ((UI.bagF || 'all') === 'all' ? Array(Math.min(16, Math.max(0, cap - list.length))).fill('<div class="cell empty"></div>').join('') : '') || '<div class="empty-t">這個分類沒有裝備</div>';
  return head('營地倉庫', '只存放裝備。點選搬移；空格為預覽，總容量以標題數字為準') + (near ? `${eqTabs([...S.bag, ...S.stash])}<div class="stashwrap">
    <div><h4>背包 <small>${S.bag.length}/${G.BAG_MAX}</small><button data-act="stallin">全部存入（未鎖定）</button></h4><div class="grid">${grid(S.bag, 'stin', G.BAG_MAX)}</div></div>
    <div><h4>倉庫 <small>${S.stash.length}/${S.stashCap}</small>${full ? '<span class="dim">已達上限</span>' : `<button data-act="stexp" ${S.gold >= cost ? '' : 'disabled'}>擴建 +50 格 · ${fmt(cost)} 幣</button>`}</h4><div class="grid">${grid(S.stash, 'stout', S.stashCap)}</div></div></div>`
    : '<div class="detail hint">倉庫只能在羅德島前進營地或已開設的前哨營地使用。</div>');
}
function bagPanel(n, head) {
  const S = G.S, st = G.st;
  const forge = n === 'npc_nian', shop = n === 'npc_jesica';
  let title = forge ? head('年的鍛造台', '「要打得好用，就得敲得夠狠。」強化、分解與重鑄') : shop ? head('軍需處 · 傑西卡', G.touchMode ? '買賣裝備（長按直接出售）' : '買賣裝備（右鍵直接出售）') : head('背包與裝備', G.touchMode ? '點選查看，再按「裝備」' : '右鍵裝備／左鍵查看');
  const eq = SLOTS.map(([s, nm]) => { const it = S.equip[s]; return `<div class="eq-slot ${it ? 'r' + it.rar : ''}" data-eq="${s}" ${it ? `data-tip="item:${it.uid}"` : ''}>${it ? `<img src="${UI.iconOf(G.base(it), it)}">${it.plus ? `<b class="plus">+${it.plus}</b>` : ''}` : `<span>${nm}</span>`}</div>`; }).join('');
  const stats = [['生命上限', st.maxHp], ['攻擊力', st.atk], ['防禦力', st.def], ['法術抗性', st.res], ['暴擊率', st.crit.toFixed(1) + '%'], ['暴擊傷害', Math.round(st.critDmg) + '%'], ['攻擊間隔', st.interval.toFixed(2) + 's'], ['移動速度', Math.round(st.move)], ['技力回復', st.spRegen.toFixed(1) + '/s'], ['生命竊取', st.leech.toFixed(1) + '%'], ['物理強度', '+' + st.physP.toFixed(1) + '%'], ['法術強度', '+' + st.artsP.toFixed(1) + '%'], ['物理穿透', st.physPen.toFixed(1) + '%'], ['法術穿透', Math.round(st.artsPen)], ['傷害減免', st.dr.toFixed(1) + '%'], ['冷卻縮減', st.cdr.toFixed(1) + '%'], ['受到治療', '+' + Math.round(st.healIn) + '%'], ['稀有掉落', '+' + Math.round(st.mf) + '%'], ['龍門幣掉落', '+' + Math.round(st.gold) + '%']];
  const bf = UI.bagF || 'all', shown = eqShown(S.bag), bagTabs = eqTabs(S.bag);
  const bag = UI.bagPage === 'items' ? '' : shown.map(it => `<div class="cell r${it.rar} ${sel === it.uid ? 'sel' : ''}" data-item="${it.uid}" data-tip="item:${it.uid}"><img src="${UI.iconOf(G.base(it), it)}">${it.plus ? `<b class="plus">+${it.plus}</b>` : ''}${it.lock ? '<i class="lk">🔒</i>' : ''}${!G.eqOf(it) || G.itemScore(it) > G.itemScore(G.eqOf(it)) ? '<i class="up">▲</i>' : ''}</div>`).join('') + (bf === 'all' ? Array(Math.max(0, G.BAG_MAX - S.bag.length)).fill('<div class="cell empty"></div>').join('') : '');
  // 素材與消耗品分類與排序
  const stCat = k => { const c = CONSUM[k]; if (c?.grp) return c.grp; if (c?.food || FOODS[k]) return 'food'; if (c?.xp) return 'xp'; if (c?.cage || k === 'feed') return 'hunt'; if (MATS[k]?.brewing) return 'herb'; if (MATS[k]?.col) return 'col'; if (k.startsWith('seed_') || CROPS[k]) return 'farm'; return 'mat'; };
  const CAT_ORDER = ['heal', 'buff', 'special', 'food', 'hunt', 'farm', 'xp', 'herb', 'mat'];
  const sf = UI.stF || 'all', ss = UI.stSort || 'def', own = Object.entries(S.stack).filter(([k, v]) => v > 0);
  const val = k => CONSUM[k]?.price || (MATS[k]?.r ?? 0) * 100 + 1;
  const nameOf = k => (CONSUM[k] || MATS[k] || CROPS[k] || FOODS[k])?.name || k;
  const ssort = { def: (a, b) => CAT_ORDER.indexOf(stCat(a[0])) - CAT_ORDER.indexOf(stCat(b[0])) || val(a[0]) - val(b[0]), n: (a, b) => b[1] - a[1], val: (a, b) => val(b[0]) - val(a[0]), name: (a, b) => nameOf(a[0]).localeCompare(nameOf(b[0]), 'zh-Hant') }[ss];
  const stTabs = tabRow('stf', sf, [['all', '全部'], ['heal', '回復'], ['buff', '作戰'], ['special', '特殊'], ['food', '料理'], ['hunt', '狩獵'], ['farm', '種植'], ['xp', '經驗'], ['herb', '藥草與製藥'], ['col', '收藏'], ['mat', '素材']], v => v === 'all' ? own.length : own.filter(([k]) => stCat(k) === v).length)
    + sortRow('stack', ss, [['def', '依分類'], ['n', '數量'], ['val', '價值'], ['name', '名稱']]);
  const stacks = UI.bagPage !== 'items' ? '' : own.filter(([k]) => sf === 'all' || stCat(k) === sf).sort(ssort).map(([k, v]) => `<div class="cell st" data-stack="${k}" data-tip="stack:${k}"><img src="${iconId(k)}"><span class="n">${v}</span></div>`).join('');
  let side = '';
  const it = S.bag.find(x => x.uid === sel) || Object.values(S.equip).find(x => x?.uid === sel);
  if (forge) side = forgeSide(it);
  else if (shop) side = shopSide();
  else if (it) side = `<div class="detail">${tipHtml(it)}<div class="btns">${S.bag.includes(it) ? `<button data-act="equip">裝備</button><button data-act="lock">${it.lock ? '解鎖' : '鎖定'}</button><button data-act="salv" class="warn">分解</button>` : `<button data-act="unequip">卸下</button>`}</div></div>`;
  else side = `<div class="stats">${stats.slice(0, 6).map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('')}</div><details class="attributes"><summary>更多屬性</summary><div class="stats">${stats.slice(6).map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('')}</div></details><div class="power">戰力 <b>${st.power}</b></div>`;
  const tools = `<div class="bagtools"><span>${S.bag.length}/${G.BAG_MAX}</span><button data-act="sort">整理</button><button data-act="openstash" ${G.nearStash() ? '' : 'disabled title="只能在營地或前哨營地使用"'}>倉庫</button><button data-act="salvall" class="warn" title="分解所有未鎖定、未比目前更好的普通／精良裝備">分解低階</button>${shop ? '<button data-act="sellall" class="warn">出售低階</button>' : ''}</div>`;
  return title + `<div class="bagwrap"><div class="col-eq"><div class="eqgrid">${eq}</div><div class="opname"><img src="${IC(S.op)}">${OPS[S.op].name}<small>${OPS[S.op].cls} · Lv${S.lv} · 專屬裝備</small></div>${copyOps()}${side}</div>
    <div class="col-bag">${tabRow('bagpage', UI.bagPage || 'gear', [['gear', '裝備背包'], ['items', '素材與消耗品']])}${UI.bagPage === 'items' ? `<div class="section-caption">持有 ${own.length} 種物品 · 消耗品點選後按 1–4 設定腰包</div>${stTabs}<div class="grid sm">${stacks || '<div class="empty-t">這個分類沒有物品</div>'}</div>` : `${tools}${bagTabs}<div class="grid">${bag || '<div class="empty-t">這個分類沒有裝備</div>'}</div>`}</div></div>`;
}
function forgeSide(it) {
  if (!it) return `<div class="detail hint">從背包或裝備欄點選一件裝備。<br><br>・<b>強化</b> +1～+15：+5 起有失敗機率，+10 以上失敗會降一階（像黑色沙漠／天堂的衝裝）。<br>・<b>分解</b>：換取素材，史詩以上可能出模組數據塊。<br>・<b>重鑄</b>：消耗模組數據塊，重骰一條詞條。</div>`;
  const c = G.enhCost(it), rate = G.ENH_RATE[it.plus];
  const matHtml = Object.entries(c.mats).map(([k, v]) => `<span class="mat ${(G.S.stack[k] || 0) >= v ? '' : 'no'}"><img src="${IC(k)}">${MATS[k].name} ${G.S.stack[k] || 0}/${v}</span>`).join('');
  return `<div class="detail">${tipHtml(it, false)}
   <div class="forge">${it.plus >= 15 ? '<b>已達最高強化 +15</b>' : `<div>強化 +${it.plus} → <b>+${it.plus + 1}</b>　成功率 <b style="color:${rate > .7 ? '#6dff8f' : rate > .4 ? '#ffd35a' : '#ff6a55'}">${Math.round(rate * 100)}%</b>${it.plus >= 10 ? '　<span class="warnt">失敗會降階</span>' : ''}</div>
   <div class="cost"><span class="mat ${G.S.gold >= c.gold ? '' : 'no'}"><img src="${IC('GOLD')}">${fmt(c.gold)}</span>${matHtml}</div><button data-act="enh" class="big">強化</button>`}
   <div id="forgeRes"></div>
   ${it.aff.length ? `<div class="reroll"><div>重鑄詞條（模組數據塊 ${G.S.stack.mod_unlock_token || 0}）</div>${it.aff.map(([k, v], i) => `<button data-act="reroll" data-i="${i}">${AFFIX[k].n} ${AFFIX[k].f(v)} ⟳</button>`).join('')}</div>` : ''}
   ${G.S.bag.includes(it) ? '<button data-act="salv" class="warn">分解此裝備</button>' : ''}</div></div>`;
}
function shopSide() {
  const S = G.S;
  if (!UI.shopItems || G.t - (UI.shopT || -999) > 300 || UI.shopLv !== S.lv) { UI.shopT = G.t; UI.shopLv = S.lv; UI.shopItems = Array.from({ length: 6 }, (_, i) => { const it = G.makeItem(Math.max(1, S.lv), i < 3 ? 1 : i < 5 ? 2 : 3); it.price = G.sellPrice(it) * 4; return it; }); }
  return `<div class="detail shop"><h4>今日貨架<small>　每 5 分鐘或升級時更新</small></h4><div class="shopgrid">${UI.shopItems.map(it => `<div class="sitem r${it.rar}" data-buy="${it.uid}" data-tip="item:${it.uid}"><img src="${UI.iconOf(G.base(it), it)}"><span style="color:${RAR[it.rar].c}">${esc(it.name)}</span><b>${fmt(it.price)}</b></div>`).join('')}</div>
   <div class="gacha"><img src="${IC('DIAMOND_SHD')}"><div>高級裝備箱<small>必出史詩以上，5% 傳說</small></div><button data-act="gacha">合成玉 ×10（持有 ${S.stack.DIAMOND_SHD || 0}）</button></div></div>`;
}
// 天賦樹（每位幹員獨立；仿本家深色介面＋菱形節點）
const tStat = (s, r = 1) => Object.entries(s).map(([k, v]) => { const [n, u] = STAT_NAME[k] || [k, '']; return k === 'undying' ? n : `${n} +${Math.round(v * r * 10) / 10}${u}`; }).join('、');
const TX = x => 36 + x * 94, TY = y => 455 - y * 78;
function talentDetail(id) {
  const tr = TREES[G.S.op], n = tr.nodes.find(x => x.id === id);
  if (!n) return `<div class="hint">把滑鼠移到節點上查看效果，點擊節點投入 1 點。從底部「入職」開始，一路往上解鎖分岔；每條分支頂端的<b style="color:var(--y)">核心天賦</b>需在該分支投入 ${KEY_REQ} 點。</div>`;
  const r = G.talentRank(n.id), st = G.talentState(n);
  const why = { lock: '需要先點亮相連的前一個節點', keylock: `核心天賦：需在「${tr.branches[n.br]?.n}」分支投入 ${KEY_REQ} 點（目前 ${G.branchSpent(n.br)}）`, max: '已點滿' }[st] || (G.talentPoints() > 0 ? '點擊投入 1 點' : '天賦點不足（升級或精英化獲得）');
  return `<div class="td-n" style="color:${n.c}">${n.key ? '★ ' : ''}${n.n}<small>${n.br >= 0 ? tr.branches[n.br].n : '基礎'}　等級 ${r}/${n.max}</small></div><div>每級：${tStat(n.s)}</div>${r ? `<div>目前：<b>${tStat(n.s, r)}</b></div>` : ''}<div class="td-w">${why}</div>`;
}
function talentPanel(head) {
  const S = G.S, op = OPS[S.op], tr = TREES[S.op], pts = G.talentPoints();
  const lines = tr.nodes.flatMap(n => n.par.map(p => { const q = tr.nodes.find(x => x.id === p); const lit = G.talentRank(n.id) > 0; return `<line x1="${TX(q.x)}" y1="${TY(q.y)}" x2="${TX(n.x)}" y2="${TY(n.y)}" class="${lit ? 'lit' : G.talentRank(q.id) ? 'open' : ''}" style="--c:${n.c}"/>`; })).join('');
  const nodes = tr.nodes.map(n => { const r = G.talentRank(n.id), st = G.talentState(n); return `<div class="tn2 ${st}${n.key ? ' key' : ''}${n.id === 'root' ? ' root' : ''}" data-tal="${n.id}" style="left:${TX(n.x)}px;top:${TY(n.y)}px;--c:${n.c}"><i>${n.key ? '★' : n.id === 'root' ? '◆' : STAT_GLYPH[Object.keys(n.s)[0]] || '・'}</i><b>${r}/${n.max}</b><span>${n.n}</span></div>`; }).join('');
  const brs = tr.branches.map((b, i) => `<div class="tbr" style="--c:${b.c};left:${TX(1.5 + i * 3)}px"><b>${b.n}</b><small>已投入 ${G.branchSpent(i)}</small></div>`).join('');
  return head('天賦', `${op.name}專屬天賦樹　每升 1 級 +1 點、每次精英化 +3 點；每位幹員各自計算`) +
    `<div class="twrap"><div class="tside"><img src="${IC(S.op)}"><div class="tsn">${op.name}<small>${op.cls}　Lv${S.lv}　精英 ${S.elite}</small></div><div class="tpts"><small>可用天賦點</small><b>${pts}</b><small>共 ${G.talentTotal()} 點</small></div><div id="tdetail">${talentDetail(UI.talHover)}</div><button data-act="talreset" class="warn">重置此幹員天賦（${S.lv * 50} 龍門幣）</button></div>
    <div class="treeviewport" tabindex="0" aria-label="天賦樹，可左右捲動"><div class="ttree"><svg width="880" height="500">${lines}</svg>${brs}${nodes}</div></div></div>`;
}function skillPanel(head, atKalts) {
  const S = G.S, op = OPS[S.op], req = ELITE_REQ[S.elite];
  const elite = req ? `<div class="elitebox"><h3>精英化 ${S.elite} → ${S.elite + 1}</h3><div>需要等級 ${req.lv}（目前 ${S.lv}）</div><div class="cost"><span class="mat ${S.gold >= req.gold ? '' : 'no'}"><img src="${IC('GOLD')}">${fmt(req.gold)}</span>${Object.entries(req.mats).map(([k, v]) => `<span class="mat ${(S.stack[k] || 0) >= v ? '' : 'no'}"><img src="${IC(k)}">${MATS[k].name} ${S.stack[k] || 0}/${v}</span>`).join('')}</div><div class="hint">效果：大幅提升屬性、解鎖第 ${S.elite + 2} 個技能、等級上限提升、獲得 3 天賦點。全幹員共用。</div>${atKalts ? '<button data-act="promote" class="big">進行精英化</button>' : '<div class="hint">請到營地找凱爾希進行精英化。</div>'}</div>` : '<div class="elitebox"><h3>已完成精英化 2</h3></div>';
  return head('技能與精英化', '技能升級需要技巧概要；Lv4 以上需精英化 1') + `<div class="skillwrap"><div class="sklist">${op.skills.map((sk, i) => { const l = G.skillLevel(i), un = G.skillUnlocked(i), c = SKILL_LV(l); return `<div class="skrow ${un ? '' : 'locked'}"><img src="${IC(sk.id)}"><div class="sk-i"><div class="sk-n">${'QER'[i]}　${sk.name}<b>Lv ${l}</b></div><div class="sk-d">${sk.text}　<span>技力 ${G.skillCost(i)}</span></div>${un ? '' : `<div class="warnt">需要精英化 ${i}</div>`}</div>${l < 7 && c ? `<div class="sk-up"><div class="cost">${Object.entries(c).map(([k, v]) => `<span class="mat ${(S.stack[k] || 0) >= v ? '' : 'no'}"><img src="${IC(k)}">${S.stack[k] || 0}/${v}</span>`).join('')}</div><button data-act="skup" data-i="${i}">升級</button></div>` : '<div class="sk-up"><b>已滿級</b></div>'}</div>`; }).join('')}</div>${elite}</div>`;
}
function opsPanel(head) {
  return head('幹員編成', '所有幹員共用等級、裝備與天賦；切換後技能與攻擊方式會改變') + `<div class="opsgrid">${OP_IDS.map(id => { const o = OPS[id]; return `<div class="opcard ${G.S.op === id ? 'cur' : ''}" data-op="${id}"><img src="${IC(id)}"><div><h3>${o.name}<small>${o.cls} · ${o.type === 'arts' ? '法術' : '物理'}</small></h3><p>${o.desc}</p><div class="opsk">${o.skills.map(s => `<img src="${IC(s.id)}" title="${s.name}">`).join('')}</div></div></div>`; }).join('')}</div>`;
}
function mapPanel(head) {
  return head('泰拉地圖', '點擊地圖上的信標圖示傳送') + `<div class="mapwrap"><section class="mapviewport"><div class="maptools"><span>滾輪縮放 · 拖曳移動</span><b data-map-percent>100%</b><button data-map-reset>全圖</button><button data-map-locate>定位玩家</button></div><canvas id="bigmap" aria-label="泰拉地圖，滾輪以游標為中心縮放、拖曳平移"></canvas><div class="tpdialog" data-tp-dialog hidden></div></section><div class="maplist"><div class="maplegend"><span><i class="lg-wp"></i>傳送信標</span><span><i class="lg-op"></i>前哨營地</span><span><i class="lg-off"></i>未啟用</span><span><i class="lg-boss"></i>首領</span></div><div class="hint">點擊地圖上的信標圖示，確認花費後即可傳送。費用依距離與等級計算，回營地半價、附近信標免費。<br>紅圈為首領所在地。<br>⛺ 為自行開設的前哨營地：營地範圍內敵人不會刷新、無法靠近，也不會受到傷害。<br>擊敗首領後 2 分鐘重生，每擊敗一次等級提升。</div></div></div>`;
}
function drawBigMap() { const canvas = document.getElementById('bigmap'); if (canvas) UI.destroyMap = mountMap(G, canvas); }
function questPanel(head, atAngel) {
  const S = G.S;
  return head('委託與主線', '在此領取獎勵與更換委託') +
    `<div class="quests"><div class="qstory"><h3>主線指引</h3>${G.STORY.map((s, i) => `<div class="${i < S.story ? 'done' : i === S.story ? 'cur' : 'fut'}">${i < S.story ? '✔' : i === S.story ? '▶' : '·'} ${esc(s.t)}</div>`).join('')}</div>
    <div class="qlist"><h3>討伐委託</h3>${S.bounties.map((b, i) => `<div class="qb ${b.have >= b.n ? 'done' : ''}"><div><b>${esc(G.bountyText(b))}</b><small>${ZONES[b.z].name}</small></div><div class="prog"><i style="width:${b.have / b.n * 100}%"></i><span>${b.have}/${b.n}</span></div><div class="rw"><img src="${IC('GOLD')}">${b.gold}　經驗 ${b.xp}</div>${atAngel && b.have >= b.n ? `<button data-act="claim" data-i="${i}">領取</button>` : ''}</div>`).join('')}
    ${atAngel ? `<button data-act="newbounty">換一批委託（${50 + S.lv * 10} 龍門幣）</button>` : ''}</div></div>`;
}
function potionPanel(head) {
  const items = ['med1', 'med2', 'regen', 'ap_supply_lt_60', 'rage', 'guard', 'cage', 'cage2', 'feed'];
  return head('調香師 · 醫療站', '「別逞強，傷口可不會自己變好。」') + `<div class="potshop">${items.map(id => { const c = CONSUM[id]; return `<div class="pitem"><img src="${iconId(id)}"><div><b>${c.name}</b><small>${c.desc}　冷卻 ${c.cd}s</small></div><span>持有 ${G.S.stack[id] || 0}</span><button data-buyp="${id}" data-n="1">${c.price}</button><button data-buyp="${id}" data-n="5">×5</button></div>`; }).join('')}</div>
  <h4>腰包設定<small>　點選欄位後再點藥品</small></h4><div class="beltset">${G.S.belt.map((id, i) => `<div class="slot ${UI.beltSel === i ? 'sel' : ''}" data-belt="${i}">${id ? `<img src="${iconId(id)}">` : ''}<em>${i + 1}</em></div>`).join('')}</div>
  <h4>種子<small>　種在家園農田</small></h4><div class="potshop">${Object.entries(CROPS).map(([c, C]) => `<div class="pitem"><img src="${iconId('seed_' + c)}"><div><b>${C.seed}</b><small>約 ${Math.round(C.grow / 60)} 分鐘成熟，收成 ${C.yield[0]}～${C.yield[1]} 份${C.name}</small></div><span>持有 ${G.S.stack['seed_' + c] || 0}</span><button data-seed="${c}" data-n="1">${C.price}</button><button data-seed="${c}" data-n="5">×5</button></div>`).join('')}</div>
  <div class="potfree"><button data-act="fullheal">免費治療（回滿生命與技力）</button></div>`;
}
function helpPanel(head) {
  return head('羅德島：荒原行者', '操作、戰鬥與系統說明') + tabRow('helppage', UI.helpPage || 'controls', [['controls', '操作'], ['combat', '戰鬥'], ['world', '探索與養成'], ['settings', '設定與存檔']]) + `<div class="help"><div><h3>操作</h3>
  ${G.touchMode ? '<p><b>觸控（橫向）</b>：左半邊按住拖曳＝移動搖桿　右下大鍵按住＝攻擊（自動瞄準最近敵人）　周圍三顆＝技能　⟳＝翻滾　下方四格＝藥品　附近有對象時出現「互動」與「捕獲」鍵　雙指捏合＝縮放　腰包藥品可在調香師處設定</p>' : ''}
  <p><kbd>W A S D</kbd> 移動　<kbd>左鍵</kbd>（按住）朝游標攻擊　<kbd>空白鍵</kbd>／<kbd>右鍵</kbd> 翻滾閃避（無敵）</p>
  <p><kbd>Q</kbd><kbd>E</kbd><kbd>R</kbd> 技能（消耗技力，技力會自動回復、攻擊命中也會回復）　<kbd>1–4</kbd> 腰包藥品</p>
  <p><b>固定 43° 斜俯視</b>，角色直立、前後分層。滑鼠游標瞄準，<kbd>滾輪</kbd>以游標為中心縮放，<kbd>Home</kbd>回到玩家；WASD 依畫面方向移動。</p><p><kbd>F</kbd> 對話／開補給箱／家園　<kbd>G</kbd> 捕獵籠（大型狩獵物自動用高級籠）　<kbd>I</kbd> 背包　<kbd>T</kbd> 天賦　<kbd>K</kbd> 技能　<kbd>O</kbd> 幹員　<kbd>M</kbd> 地圖　<kbd>J</kbd> 委託　<kbd>Esc</kbd> 關閉</p></div>
  <div><h3>戰鬥節奏</h3><p>普攻依序為三段連擊，第三段傷害提高、近戰斬擊加寬，遠程可穿透一名敵人。連擊中斷一段時間後重置。翻滾可取消尚未出手的普攻。</p><p>在危險命中前的瞬間翻滾，觸發「精準閃避」：技力 +8，縮短本次翻滾冷卻，3 秒內下一次普攻傷害 +50%。同一次翻滾只獎勵一次。</p><p>紅色扇形與瞄準線會鎖定出手方向；走出範圍、繞到背後，或在敵人出手後的「硬直」反攻。術師與炮手會轟擊鎖定地點。連擊終段、技能與反擊能快速累積敵人血條下的藍色破勢條；破勢會打斷敵人，並使其 2.4 秒內承受傷害 +35%。首領的硬直較短。</p></div>
  <div><h3>玩法</h3><p>採集與釀藥：小地圖的淺綠色點為藥草。靠近後按 F 採集，每處獲得 3 份、6 分鐘再生。七地區各有兩種專屬藥草，可長期堆疊囤放；回營地找調香師，在「草藥釀造」加工半成品、釀製 20 種藥物，或在「製藥輔料」購買藥瓶與淨化水等。配方可批量製作，同類釀製增益互相替換。</p><p>從營地出發，往東穿越三個區域：龍門外環荒野 → 切城廢墟 → 烏薩斯凍原，越往東越強；凍原南方的關口通往維多利亞 → 卡西米爾 → 伊比利亞 → 大炎，越往西越強。各地區有自己的特產素材、敵人與可捕捉生物。擊敗敵人可獲得經驗、龍門幣、素材與裝備（普通／精良／稀有／史詩／傳說）。金色名牌的是精英敵人，掉落更好的東西。</p>
  <p>等級 20、40 需要精英化才能繼續升級，精英化也會解鎖新技能。裝備向傑西卡購買、由年鍛造或重鑄、向米格魯升級，最高 +15。</p>
  <p>傷害分為<b style="color:#fff">物理</b>（受防禦減免）和<b style="color:#c79bff">法術</b>（受法抗百分比減免），和本家一樣。</p></div>
  <div class="p-foot"><label>音量 <input type="range" min="0" max="1" step=".1" value="${G.vol ?? 1}" data-vol></label><button data-act="save">存檔</button><button data-act="reset" class="warn">刪除存檔重來</button></div></div>`;
}

// 家園：農田／炊事台／獸欄
UI.htab = 'farm';
// 家園面板開著時每秒更新倒數（不依賴遊戲主迴圈）
// 倒數只更新文字與進度，成熟／產出狀態改變才重建面板。
function refreshHomeTimers() {
  if (UI.cur !== 'home') return;
  if (UI.htab === 'farm') {
    for (const el of modal.querySelectorAll('.plot[data-i]')) {
      const p = G.S.plots[+el.dataset.i]; if (!p) continue;
      const C = CROPS[p.crop], left = C.grow - (Date.now() - p.t0) / 1000;
      if (el.classList.contains('ready') !== (left <= 0)) { rerender(); return; }
      setHudText(el.querySelector('small'), left <= 0 ? '可收成' : mt(left));
      setHudStyle(el.querySelector('.pbar'), 'width', Math.max(0,Math.min(100,100-left/C.grow*100)).toFixed(1)+'%');
    }
  } else if (UI.htab === 'pen') {
    for (const el of modal.querySelectorAll('[data-pet-time]')) {
      const p = G.S.pets[+el.dataset.petTime]; if (!p) continue;
      const n = G.petReady(p);
      if (+el.dataset.ready !== n) { rerender(); return; }
      setHudText(el, n ? '已累積 '+n+' 次產出' : '下次產出 '+mt((G.PET_PERIOD-(Date.now()-p.t)%G.PET_PERIOD)/1000));
    }
  }
}
UI.refreshHomeTimers = refreshHomeTimers;
setInterval(refreshHomeTimers,1000);
const mt = s => { s = Math.max(0, Math.ceil(s)); return s >= 60 ? `${Math.floor(s / 60)}分${s % 60 ? (s % 60) + '秒' : ''}` : s + '秒'; };
function homePanel(head) {
  const S = G.S, tab = UI.htab;
  const tabs = `<div class="htabs">${[['farm', '農田'], ['cook', '炊事台'], ['pen', `獸欄 ${S.pets.length}/${S.penCap}`]].map(([k, n]) => `<button data-act="htab" data-t="${k}" class="${tab === k ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  let body = '';
  if (tab === 'farm') {
    if (!UI.seedSel || !(S.stack['seed_' + UI.seedSel] > 0)) UI.seedSel = Object.keys(CROPS).find(c => S.stack['seed_' + c] > 0) || null;
    const seeds = Object.keys(CROPS).map(c => `<button data-act="seedsel" data-crop="${c}" class="${UI.seedSel === c ? 'on' : ''}" ${(S.stack['seed_' + c] || 0) ? '' : 'disabled'} title="成熟 ${mt(CROPS[c].grow)}，收成 ${CROPS[c].yield.join('～')} 份"><img src="${iconId('seed_' + c)}">${CROPS[c].seed} ×${S.stack['seed_' + c] || 0}<small>${mt(CROPS[c].grow)}</small></button>`).join('');
    const plots = PLOTS.map((_, i) => { const p = S.plots[i]; if (!p) return `<div class="plot empty" data-act="plantone" data-i="${i}" title="${UI.seedSel ? '點擊種下' + CROPS[UI.seedSel].seed : '沒有種子'}">＋</div>`; const C = CROPS[p.crop], left = C.grow - (Date.now() - p.t0) / 1000; return `<div class="plot ${left <= 0 ? 'ready' : ''}" data-act="harvest" data-i="${i}" title="${C.name}"><img src="${iconId(p.crop)}"><small>${left <= 0 ? '可收成' : mt(left)}</small><i class="pbar" style="width:${Math.min(100, 100 - left / C.grow * 100)}%"></i></div>`; }).join('');
    const ready = PLOTS.filter((_, i) => G.plotReady(i)).length, empty = PLOTS.filter((_, i) => !S.plots[i]).length;
    body = `<div class="hrow"><button data-act="harvestall" class="big" ${ready ? '' : 'disabled'}>全部收成（${ready}）</button><button data-act="plantall" data-crop="${UI.seedSel || ''}" class="big" ${UI.seedSel && empty ? '' : 'disabled'}>種滿空地（${empty}）</button><span class="hint">① 選一種種子 ② 點空地種一株，或按「種滿空地」。作物用現實時間生長，離線也會長；收成時有機會多得種子。種子向營地的<b>清流</b>購買。</span></div><div class="seedbar">${seeds}</div><div class="seedshop"><span>向清流訂購種子（直接送到家園）：</span>${Object.keys(CROPS).map(c => `<button data-act="buyseed" data-crop="${c}" ${S.gold >= CROPS[c].price * 5 ? '' : 'disabled'}><img src="${iconId('seed_' + c)}">×5 · ${CROPS[c].price * 5} 幣</button>`).join('')}</div><div class="plots">${plots}</div>`;
  } else if (tab === 'cook') {
    body = `<div class="hint">吃下料理回復 25% 生命，並在 10 分鐘內獲得效果（同時只能有一種）。做好的料理放在消耗品裡，可以放進腰包。</div><div class="hint">高級料理（部族狂歡晚宴、炎國菜肉酮等）請找營地的<b>古米</b>。</div><div class="foods">${Object.entries(FOODS).filter(([, f]) => !f.chef).map(([id, f]) => { const ok = G.canCook(id); return `<div class="food ${ok ? '' : 'no'}"><img src="${IC(f.icon)}"><div><b>${f.name}</b><small>${f.t}</small><div class="cost">${Object.entries(f.need).map(([k, v]) => `<span class="mat ${(S.stack[k] || 0) >= v ? '' : 'no'}"><img src="${iconId(k)}">${MATS[k]?.name || k} ${S.stack[k] || 0}/${v}</span>`).join('')}</div></div><span>持有 ${S.stack[id] || 0}</span><button data-act="cook" data-f="${id}" data-n="1" ${ok ? '' : 'disabled'}>烹飪</button><button data-act="cook" data-f="${id}" data-n="5" ${ok ? '' : 'disabled'}>×5</button></div>`; }).join('')}</div>`;
  } else {
    const pets = S.pets.map((p, i) => { const A = ANIMALS[p.id], n = G.petReady(p), left = (G.PET_PERIOD - (Date.now() - p.t) % G.PET_PERIOD) / 1000; return `<div class="pet"><img src="${IC(A.icon)}"><div><b>${A.name}</b><small>產出：${A.out.map(([m]) => MATS[m]?.name || m).join('、')}</small><small><span data-pet-time="${i}" data-ready="${n}">${n ? `已累積 ${n} 次產出` : `下次產出 ${mt(left)}`}</span>${p.fed ? '　<b style="color:#6dff8f">已餵食（下一批 +1）</b>' : ''}　親密度 ${p.love || 0}（產出 +${Math.round((p.love || 0) / 2)}%）</small></div><button data-act="feed" data-i="${i}" ${p.fed || !(S.stack.feed > 0) ? 'disabled' : ''}>餵食</button><button data-act="release" data-i="${i}" class="warn">${UI.relConfirm === i ? '確定放生？' : '放生'}</button></div>`; }).join('') || '<div class="hint">獸欄還是空的。在野外把狩獵物打虛弱後按 <kbd>G</kbd> 使用捕獵籠（大型狩獵物會自動用高級捕獵籠）。捕獵籠向營地的<b>流星</b>購買。</div>';
    body = `<div class="hrow"><button data-act="collect" class="big">收集產物</button><span class="hint">每隻每 5 分鐘產出一次（最多累積 6 次）。馴獸口糧 ${S.stack.feed || 0}：餵食後下一批多一份並提升親密度。口糧與擴建找營地的<b>蛇屠箱</b>，捕獵籠找<b>流星</b>。</span></div><div class="pets">${pets}</div>`;
  }
  return head('家園', '營地西南方的小小家園') + tabs + body;
}
modal.addEventListener('mouseover', e => { const t = e.target.closest('[data-tal]'); if (!t || UI.talHover === t.dataset.tal) return; UI.talHover = t.dataset.tal; const d = document.getElementById('tdetail'); if (d) d.innerHTML = talentDetail(UI.talHover); });
// ───────── 面板點擊 ─────────
modal.addEventListener('contextmenu', e => {
  e.preventDefault(); const c = e.target.closest('[data-item]');
  const uid = c ? +c.dataset.item : 0;
  if (!c) { const st = e.target.closest('[data-stack]'); if (st && UI.cur === 'npc_jesica' && MATS[st.dataset.stack] && !['MTL_ASC_DI', 'mod_unlock_token', 'DIAMOND_SHD'].includes(st.dataset.stack)) { const k = st.dataset.stack, n = e.shiftKey ? G.S.stack[k] : 1; G.S.stack[k] -= n; G.S.gold += SELL(k) * n; G.sfx('loot'); rerender(); } return; }
  if (UI.cur === 'npc_jesica') { sell(uid); } else { G.equip(uid); sel = null; } hideTip(); rerender();
});
function sell(uid) { const i = G.S.bag.findIndex(x => x.uid === uid); if (i < 0 || G.S.bag[i].lock) return; G.S.gold += G.sellPrice(G.S.bag[i]); G.S.bag.splice(i, 1); G.sfx('loot'); }
modal.addEventListener('change', e => { const kind = e.target.dataset.sort; if (kind) { if (kind === 'bag') UI.bagSort = e.target.value; else UI.stSort = e.target.value; rerender(); } });
modal.addEventListener('input', e => { if (e.target.dataset.vol !== undefined) G.vol = +e.target.value; });
modal.addEventListener('click', e => {
  const t = e.target.closest('[data-act],[data-item],[data-eq],[data-tal],[data-op],[data-tp],[data-buy],[data-buyp],[data-belt],[data-stack],[data-seed]');
  if (!t) { if (e.target === modal) UI.close(); return; }
  const S = G.S, d = t.dataset;
  if (d.item) { sel = sel === +d.item ? null : +d.item; return rerender(); }
  if (d.eq) { const it = S.equip[d.eq]; if (it) { sel = it.uid; rerender(); } return; }
  if (d.stack) { const c = CONSUM[d.stack]; if (c?.xp) { G.usePotion(d.stack); return rerender(); } if (c) { UI.stackSel = d.stack; G.msg(`按 1–4 把「${c.name}」放進腰包`, '#7fd4ff'); } return; }
  if (d.tal) { UI.talHover = d.tal; const r = G.learnTalent(d.tal); if (r === 'ok') G.sfx('equip'); else if (r === 'pts') G.msg('天賦點不足', '#ff6a55'); return rerender(); }
  if (d.op) { G.switchOp(d.op).then(rerender); return; }
  if (d.tp) { G.teleport(d.tp); return UI.close(); }
  if (d.buy) { const it = UI.shopItems.find(x => x.uid === +d.buy); if (it && S.gold >= it.price && S.bag.length < G.BAG_MAX) { S.gold -= it.price; delete it.price; S.bag.push(it); UI.shopItems = UI.shopItems.filter(x => x !== it); G.sfx('loot'); } else G.msg('龍門幣不足或背包已滿', '#ff6a55'); return rerender(); }
  if (d.buyp) { const c = CONSUM[d.buyp], n = +d.n, cost = c.price * n; if (S.gold >= cost) { S.gold -= cost; G.addStack(d.buyp, n); G.sfx('loot'); } else G.msg('龍門幣不足', '#ff6a55'); return rerender(); }
  if (d.seed) { const C = CROPS[d.seed], n = +d.n; if (S.gold >= C.price * n) { S.gold -= C.price * n; G.addStack('seed_' + d.seed, n); G.sfx('loot'); } else G.msg('龍門幣不足', '#ff6a55'); return rerender(); }
  if (d.belt !== undefined) { UI.beltSel = +d.belt; return rerender(); }
  const it = S.bag.find(x => x.uid === sel) || Object.values(S.equip).find(x => x?.uid === sel);
  switch (d.act) {
    case 'brewtab': UI.brewTab = d.v; break;
    case 'bagpage': UI.bagPage = d.v; break;
    case 'helppage': UI.helpPage = d.v; break;
    case 'camptab': UI.campTab = d.tab; UI.campFeedback = ''; break;
    case 'camp': { if (d.custom) { const v = Math.floor(+t.parentElement.querySelector('input')?.value || 0); d.n = String(Math.max(1, Math.min(999, v || 1))); }
      const message = campAction(G, UI.cur?.slice(4), d); UI.campFeedback = message || '已完成'; G.sfx(message ? 'hurt' : 'loot'); G.save(); break; }
    case 'close': return UI.close();
    case 'openop': { const r = G.openOutpost(d.id); if (r === 'poor') { G.msg('素材或龍門幣不足', '#ff6a55'); break; } return UI.close(); }
    case 'htab': UI.htab = d.t; break;
    case 'seedsel': UI.seedSel = d.crop; break;
    case 'buyseed': { const m = G.campBuy('finlpp', 'seed_' + d.crop, 5); if (m) G.msg(m, '#ff6a55'); else { G.sfx('loot'); UI.seedSel = d.crop; } break; }
    case 'plantone': { if (!UI.seedSel) { G.msg('沒有種子，請向營地的清流購買', '#ff9b3d'); break; } if (G.plantAt(+d.i, UI.seedSel)) G.sfx('equip'); break; }
    case 'plantall': { const n = G.plantAll(d.crop); G.msg(n ? `種下 ${n} 株${CROPS[d.crop].name}` :'沒有空地或種子', n ? '#6dff8f' : '#ff9b3d'); break; }
    case 'harvest': { const n = G.harvest(+d.i); if (n) { G.sfx('loot'); G.msg(`收成 ${n} 份`,'#6dff8f'); } else { const p = S.plots[+d.i]; if (p) G.msg(`${CROPS[p.crop].name}還沒成熟（剩 ${mt(CROPS[p.crop].grow - (Date.now() - p.t0) / 1000)}）`, '#ff9b3d'); } break; }
    case 'harvestall': if (!G.harvestAll()) G.msg('還沒有成熟的作物', '#ff9b3d'); break;
    case 'cook': G.cook(d.f, +d.n); break;
    case 'feed': G.feedPet(+d.i); break;
    case 'release': if (UI.relConfirm === +d.i) { G.releasePet(+d.i); UI.relConfirm = null; } else UI.relConfirm = +d.i; break;
    case 'collect': { const got = G.penCollect(); const t = Object.entries(got).map(([k, v]) => `${MATS[k]?.name || k}×${v}`).join('、'); G.msg(t ? '收集到：' + t : '還沒有產物', t ? '#6dff8f' : '#ff9b3d'); if (t) G.sfx('loot'); break; }
    case 'equip': if (it) { G.equip(it.uid); sel = null; } break;
    case 'unequip': if (it) { G.unequipItem(it); sel = null; } break;
    case 'copyeq': { const n = G.copyEquipFrom(d.from); G.msg(n ? `從${OPS[d.from].name}帶來 ${n} 件裝備（只填空欄）` : '目前幹員的欄位已滿，或對方沒有裝備', n ? '#7fd4ff' : '#ff9b3d'); break; }
    case 'lock': if (it) it.lock = !it.lock; break;
    case 'salv': if (it && S.bag.includes(it)) { if (it.lock) { G.msg('已鎖定的裝備無法分解', '#ff9b3d'); break; } const got = G.salvage(it.uid); sel = null; G.msg('分解獲得：' + Object.entries(got).map(([k, v]) => `${MATS[k].name}×${v}`).join('、'), '#c9d3dc'); } break;
    case 'salvall': { let n = 0; for (const x of [...S.bag]) { const eq = G.eqOf(x); if (!x.lock && x.rar <= 1 && eq && G.itemScore(x) <= G.itemScore(eq)) { G.salvage(x.uid); n++; } } G.msg(`分解了 ${n} 件低階裝備`, '#c9d3dc'); sel = null; break; }
    case 'sellall': { let n = 0, g = 0; for (const x of [...S.bag]) { const eq = G.eqOf(x); if (!x.lock && x.rar <= 1 && eq && G.itemScore(x) <= G.itemScore(eq)) { g += G.sellPrice(x); S.bag.splice(S.bag.indexOf(x), 1); n++; } } S.gold += g; G.msg(`出售 ${n} 件，獲得 ${g} 龍門幣`, '#ffd35a'); sel = null; break; }
    case 'openstash': return UI.openPanel('stash');
    case 'stin': G.toStash(+d.uid); hideTip(); break;
    case 'stout': G.fromStash(+d.uid); hideTip(); break;
    case 'stallin': for (const x of S.bag.filter(x => !x.lock)) if (!G.toStash(x.uid)) break; break;
    case 'stexp': { const r = G.expandStash(); G.msg(r === 'ok' ? `倉庫擴建為 ${S.stashCap} 格` : r, r === 'ok' ? '#6dff8f' : '#ff6a55'); break; }
    case 'bagf': UI.bagF = d.v; break;
    case 'bagsort': UI.bagSort = d.v; break;
    case 'stf': UI.stF = d.v; break;
    case 'stsort': UI.stSort = d.v; break;
    case 'sort':S.bag.sort((a, b) => SLOTS.findIndex(s => s[0] === a.slot) - SLOTS.findIndex(s => s[0] === b.slot) || b.rar - a.rar || G.itemScore(b) - G.itemScore(a)); break;
    case 'enh': if (it) { const r = G.enhance(it); const msg = { ok: ['強化成功！', '#6dff8f'], fail: ['強化失敗……', '#ff9b3d'], down: ['強化失敗，降了一階！', '#ff5a5a'], poor: ['素材或龍門幣不足', '#ff6a55'], max: ['已達上限', '#ccc'] }[r]; G.sfx(r === 'ok' ? 'level' : 'hurt'); rerender(); const fr = $('#forgeRes'); if (fr) { fr.textContent = msg[0]; fr.style.color = msg[1]; fr.className = 'flash'; } return; } break;
    case 'reroll': if (it) { if (!G.reroll(it, +d.i)) G.msg('需要模組數據塊', '#ff6a55'); } break;
    case 'gacha': if ((S.stack.DIAMOND_SHD || 0) >= 10 && S.bag.length < G.BAG_MAX) { S.stack.DIAMOND_SHD -= 10; const x = G.makeItem(S.lv + 2, Math.random() < .05 ? 4 : 3); S.bag.push(x); sel = x.uid; G.msg(`開出 ${RAR[x.rar].name}：${x.name}`, RAR[x.rar].c); G.sfx('level'); } else G.msg('合成玉不足或背包已滿', '#ff6a55'); break;
    case 'talreset': if (S.gold >= S.lv * 50) { S.gold -= S.lv * 50; S.talents[S.op] = {}; G.refreshStats(); } else G.msg('龍門幣不足', '#ff6a55'); break;
    case 'promote': { const r = G.promote(); if (r === 'lv') G.msg('等級不足', '#ff6a55'); else if (r === 'poor') G.msg('素材或龍門幣不足', '#ff6a55'); break; }
    case 'skup': { const r = G.skillUp(+d.i); if (r === 'poor') G.msg('技巧概要不足', '#ff6a55'); else if (r === 'elite') G.msg('技能 Lv4 以上需要精英化 1', '#ff6a55'); else if (r === 'ok') { G.sfx('level'); buildSkillsSoon(); } break; }
    case 'claim': { const b = S.bounties[+d.i]; if (b && b.have >= b.n) { S.gold += b.gold; G.gainXp(b.xp); if (Math.random() < .5) G.addItem(G.makeItem(Math.max(1, S.lv), 2 + (Math.random() < .2 ? 1 : 0))); S.bounties.splice(+d.i, 1); G.sfx('level'); G.msg(`委託獎勵：${b.gold} 龍門幣、${b.xp} 經驗`, '#ffd35a'); if (S.bounties.length < 3) { const old = S.bounties; G.newBounties(); S.bounties = [...old, ...S.bounties].slice(0, 3); } } break; }
    case 'newbounty': if (S.gold >= 50 + S.lv * 10) { S.gold -= 50 + S.lv * 10; G.newBounties(); } break;
    case 'fullheal': G.P.hp = G.st.maxHp; G.P.sp = 100; G.msg('已回滿生命與技力', '#6dff8f'); break;
    case 'save': G.save(); G.msg('已存檔', '#7fd4ff'); break;
    case 'reset': if (confirm('確定要刪除存檔重新開始嗎？此操作無法復原。')) G.reset(); return;
  }
  rerender();
});
function buildSkillsSoon() { lastOp = null; }
// 藥品面板：選腰包欄後點藥品
modal.addEventListener('click', e => { const p = e.target.closest('.pitem img'); if (p && UI.beltSel !== undefined && UI.cur === 'npc_flower') { } });
document.addEventListener('keydown', e => { if (UI.stackSel && '1234'.includes(e.key)) { G.S.belt[+e.key - 1] = UI.stackSel; UI.stackSel = null; G.msg('已設定腰包', '#7fd4ff'); rerender(); } });
modal.addEventListener('click', e => { const p = e.target.closest('.pitem'); if (p && UI.cur === 'npc_flower' && UI.beltSel !== undefined && !e.target.closest('button')) { const id = p.querySelector('[data-buyp]').dataset.buyp; G.S.belt[UI.beltSel] = id; UI.beltSel = undefined; rerender(); } });

buildHud();
