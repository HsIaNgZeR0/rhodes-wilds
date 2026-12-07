import { REAGENTS, BREW_POTIONS, BREW_RECIPES, BREW_CATEGORIES, maxBrew, brewBatch } from './brewing.js';
// 營地服務：各站分工，右上功能列仍是背包、技能、委託等系統的唯一入口。
import { MATS, CONSUM, CROPS, FOODS, SLOTS, SLOT_NAME, RAR, IC, SELL } from './data.js';
// 裝備部位（信物兩欄合併成一類）
const KINDS = Object.entries(SLOT_NAME);
import { CAMP } from './world.js';

export const CAMP_NPCS = [
  { id: 'kalts', name: '凱爾希', role: '醫療站', ch: 'char_003_kalts', dx: -3, dy: 2, quote: '先處理傷勢，再考慮下一次行動。' },
  { id: 'flower', name: '調香師', role: '藥品與草藥釀造', ch: 'char_181_flower', dx: 5, dy: -2, quote: '隨身帶好藥品，路上才安心。' },
  { id: 'jesica', name: '傑西卡', role: '裝備軍需', ch: 'char_235_jesica', dx: -5, dy: -1, quote: '裝備已經整理好了，請慢慢挑選。' },
  { id: 'nian', name: '年', role: '裝備鍛造與重鑄', ch: 'char_2014_nian', dx: 3, dy: 1, quote: '帶上材料，我給你打件趁手的。' },
  { id: 'angel', name: '安潔莉娜', role: '素材回收', ch: 'char_103_angel', dx: 1, dy: 4, quote: '多餘的物資交給我，替你換成旅費。' },
  { id: 'beagle', name: '米格魯', role: '裝備升級', ch: 'char_122_beagle', dx: 6, dy: 3, quote: '強化前請先確認成功率與材料需求。' },
  { id: 'finlpp', name: '清流', role: '農業種苗', ch: 'char_385_finlpp', dx: -6, dy: 4, quote: '選好種苗，記得留意成熟時間。' },
  { id: 'snakek', name: '蛇屠箱', role: '畜牧用品與擴建', ch: 'char_150_snakek', dx: -3, dy: 7, quote: '吃飽、住得舒服，牠們就會好好長大。' },
  { id: 'shotst', name: '流星', role: '捕獵用品', ch: 'char_126_shotst', dx: -6, dy: -4, quote: '先辨識獵物，再準備合適的捕獵籠。' },
  { id: 'sunbr', name: '古米', role: '營地炊事', ch: 'char_196_sunbr', dx: 2, dy: -5, quote: '把食材交給古米，熱騰騰的料理馬上好！' },
];

const DRUGS = Object.keys(CONSUM).filter(k => CONSUM[k].grp && CONSUM[k].price);
const HUNT = ['cage', 'cage2'];
const foodGroup = food => food.buff.mf || food.buff.gold || food.buff.move ? 'explore' : food.buff.atk || food.buff.crit || food.buff.critDmg ? 'offense' : 'support';
const recycleGroup = id => (MATS[id].r || 0) >= 3 ? 'rare' : id.startsWith('MTL_') ? 'industry' : 'farm';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const count = (G, id) => G.S.stack[id] || 0;
const owned = G => [...G.S.bag, ...Object.values(G.S.equip).filter(Boolean)];
const recoverable = id => MATS[id] && !MATS[id].brewing && !/^(seed_|MTL_ASC_|MTL_SKILL|mod_)/.test(id) && id !== 'DIAMOND_SHD';
const button = (action, label, data = '', enabled = true) => `<button data-act="camp" data-service="${action}" ${data} ${enabled ? '' : 'disabled'}>${label}</button>`;
const card = (image, title, desc, actions, extra = '') => `<article class="camp-card">${image ? `<img class="camp-icon" src="${image}" alt="">` : ''}<div class="camp-copy"><b>${esc(title)}</b><small>${desc}</small>${extra}</div><div class="camp-actions">${actions}</div></article>`;
const costHtml = (G, gold, mats = {}) => `<div class="camp-cost"><span class="${G.S.gold >= gold ? '' : 'no'}">${gold} 龍門幣</span>${Object.entries(mats).map(([id, n]) => `<span class="${count(G, id) >= n ? '' : 'no'}">${esc(MATS[id]?.name || id)} ${count(G, id)}/${n}</span>`).join('')}</div>`;

export function forgeCost(G, slot) {
  if (!SLOTS.some(([s]) => s === slot) && !SLOT_NAME[slot]) return null;
  if (slot === 'token1' || slot === 'token2') slot = 'token';
  const key = { weapon: 'MTL_SL_IRON1', offhand: 'MTL_SL_IRON1', head: 'MTL_SL_G1', body: 'MTL_SL_STRG1', hands: 'MTL_SL_STRG1', feet: 'MTL_SL_KETONE1', mod: 'MTL_SL_BOSS1', badge: 'MTL_SL_BOSS1', token: 'MTL_SL_KETONE1' }[slot] || 'MTL_SL_STRG1';
  return { gold: 180 + G.S.lv * 25, mats: { [key]: 5, MTL_SL_G2: 2 } };
}
export const penCost = G => ({ gold: 1500 * (G.S.penCap - 5), mats: { flax: 5 * (G.S.penCap - 5), fur: 3 * (G.S.penCap - 5) } });

export function installCamp(G) {
  // 使用既有 penCap 欄位，舊存檔不需增加欄位。
  G.campBuy = (npc, id, n) => {
    if (!Number.isInteger(n) || n < 1 || n > 999) return '購買數量無效';
    let price;
    if (npc === 'flower' && DRUGS.includes(id)) price = CONSUM[id].price;
    if (npc === 'flower' && REAGENTS[id]) price = REAGENTS[id].price;
    if (npc === 'shotst' && HUNT.includes(id)) price = CONSUM[id].price;
    if (npc === 'snakek' && id === 'feed') price = CONSUM.feed.price;
    if (npc === 'finlpp' && id.startsWith('seed_') && CROPS[id.slice(5)]) price = CROPS[id.slice(5)].price;
    if (!Number.isFinite(price) || price <= 0) return '這個服務站沒有供應此物品';
    if (G.S.gold < price * n) return '龍門幣不足';
    G.S.gold -= price * n; G.addStack(id, n); return null;
  };
  G.campForge = slot => {
    const cost = forgeCost(G, slot); if (!cost) return '裝備部位無效';
    if (G.S.bag.length >= G.BAG_MAX) return '背包已滿';
    if (G.S.gold < cost.gold || !G.has(cost.mats)) return '龍門幣或鍛造材料不足';
    const item = G.makeItem(G.S.lv, 2, slot); G.S.gold -= cost.gold; G.pay(cost.mats); G.S.bag.push(item);
    return null;
  };
  G.campExpand = () => {
    if (G.S.penCap >= 12) return '獸欄已達上限 12 格';
    const cost = penCost(G); if (G.S.gold < cost.gold || !G.has(cost.mats)) return '龍門幣或擴建材料不足';
    G.S.gold -= cost.gold; G.pay(cost.mats); G.S.penCap = Math.min(12, G.S.penCap + 2); return null;
  };
}

export function placeCampNpcs(world) {
  const placed = [];
  for (const npc of CAMP_NPCS) {
    const candidates = [];
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) candidates.push({ x: CAMP.x + npc.dx + dx, y: CAMP.y + npc.dy + dy, d: dx * dx + dy * dy });
    const pos = candidates.sort((a, b) => a.d - b.d).find(p => p.x > 1 && p.y > 1 && p.x < world.W - 2 && p.y < world.H - 2 && [-1, 0, 1].every(dy => [-1, 0, 1].every(dx => !world.block[(p.y + dy) * world.W + p.x + dx])) && placed.every(n => Math.hypot(n.x / 64 - .5 - p.x, n.y / 64 - .5 - p.y) >= 2.3));
    if (!pos) throw new Error(`找不到 ${npc.name} 的安全服務位置`);
    placed.push({ ...npc, x: (pos.x + .5) * 64, y: (pos.y + .5) * 64 });
  }
  return placed;
}

// 服務僅能由對應 NPC 面板操作；前端按鈕和交易邏輯均檢查資源與目標。
export function campAction(G, npc, d) {
  const n = G.npcs.find(x => x.id === npc);
  if (!n || Math.hypot(n.x - G.P.x, n.y - G.P.y) > 180) return '請靠近對應的營地服務站';
  if (npc === 'flower' && d.service === 'brew') return brewBatch(G, d.id, Number(d.n));
  if (d.service === 'buy') return G.campBuy(npc, d.id, Number(d.n));
  if (npc === 'kalts' && d.service === 'heal') {
    if (G.P.dead) return '請先等待重新部署';
    G.P.hp = G.st.maxHp; G.P.sp = 100; return null;
  }
  if (npc === 'nian' && d.service === 'forge') return G.campForge(d.slot);
  if (npc === 'snakek' && d.service === 'expand') return G.campExpand();
  if (npc === 'sunbr' && d.service === 'cook') {
    if (!FOODS[d.id] || ![1, 5].includes(Number(d.n))) return '料理或數量無效';
    if (!G.has(Object.fromEntries(Object.entries(FOODS[d.id].need).map(([k, v]) => [k, v * Number(d.n)])))) return '食材不足';
    G.cook(d.id, Number(d.n)); return null;
  }
  if (npc === 'angel' && d.service === 'recycle') {
    const qty = Number(d.n); if (!recoverable(d.id) || ![1, 10].includes(qty) || count(G, d.id) < qty) return '可回收素材不足';
    G.S.stack[d.id] -= qty; G.S.gold += SELL(d.id) * qty; return null;
  }
  if (npc === 'jesica' && d.service === 'purchase') {
    const item = G.campStock?.find(x => x.uid === Number(d.uid));
    if (!item) return '這件裝備已售出';
    if (G.S.gold < item.price || G.S.bag.length >= G.BAG_MAX) return '龍門幣不足或背包已滿';
    G.S.gold -= item.price; delete item.price; G.S.bag.push(item); G.campStock = G.campStock.filter(x => x !== item); return null;
  }
  const item = owned(G).find(x => x.uid === Number(d.uid));
  if (!item) return '找不到這件裝備';
  if (npc === 'jesica' && d.service === 'sell') {
    if (item.lock || !G.S.bag.includes(item)) return '已裝備或已鎖定，無法出售';
    G.S.gold += G.sellPrice(item); G.S.bag.splice(G.S.bag.indexOf(item), 1); return null;
  }
  if (npc === 'beagle' && d.service === 'enhance') {
    const result = G.enhance(item);
    return { ok: null, fail: '強化失敗，裝備維持原階', down: '強化失敗，裝備降低一階', poor: '龍門幣或材料不足', max: '已達最高強化' }[result];
  }
  if (npc === 'nian' && d.service === 'reroll') {
    const i = Number(d.i); if (!Number.isInteger(i) || !item.aff[i]) return '詞條無效';
    if (!G.reroll(item, i)) return '需要模組數據塊'; return null;
  }
  return '此服務站不提供這項功能';
}

export function campPanel(G, id, head, tab = '') {
  const npc = CAMP_NPCS.find(x => x.id === id); if (!npc) return head('服務站不存在');
  let categories = [];
  if (id === 'flower') categories = [['heal', '回復藥品'], ['buff', '作戰藥劑'], ['special', '特殊藥劑'], ['brew', '草藥釀造'], ['reagents', '製藥輔料']];
  if (['jesica', 'nian', 'beagle'].includes(id)) categories = KINDS;
  if (id === 'jesica') categories = [['buy', '購買裝備'], ['sell', '出售裝備']];
  if (id === 'nian') categories = [['forge', '鍛造'], ['reroll', '重鑄']];
  if (id === 'snakek') categories = [['supplies', '飼養用品'], ['expand', '獸欄擴建']];
  
  if (id === 'angel') categories = [['industry', '工業素材'], ['farm', '農牧產物'], ['rare', '稀有素材']];
  const active = categories.some(([key]) => key === tab) ? tab : categories[0]?.[0];
  const nav = categories.length ? `<nav class="camp-tabs" aria-label="服務分類">${categories.map(([key, label]) => `<button data-act="camptab" data-tab="${key}" class="${key === active ? 'on' : ''}">${label}</button>`).join('')}</nav>` : '';
  const img = k => G.ui.iconId(k);
  const supply = ids => ids.map(key => { const c = CONSUM[key] || MATS[key], crop = key.startsWith('seed_') ? CROPS[key.slice(5)] : null, price = crop?.price || c.price;
    return card(img(key), c.name, `單價 ${price} 龍門幣 · 持有 ${count(G, key)}<br>${esc(c.desc || '')}`, `<span class="camp-qty"><label>數量 <input type="number" min="1" max="999" value="1" aria-label="${esc(c.name)}購買數量"></label>${button('buy', '購買', `data-id="${key}" data-custom="1"`, G.S.gold >= price)}</span>` + button('buy', `最大 ×${Math.min(999, Math.floor(G.S.gold / price))}`, `data-id="${key}" data-n="${Math.max(1, Math.min(999, Math.floor(G.S.gold / price)))}"`, G.S.gold >= price));
  }).join('');
  let body = '';
  if (id === 'kalts') body = card(img('med1'), '免費營地治療', `生命 ${Math.ceil(G.P.hp)} / ${G.st.maxHp}　技力 ${Math.floor(G.P.sp)} / 100`, button('heal', '恢復生命與技力', '', !G.P.dead && (G.P.hp < G.st.maxHp || G.P.sp < 100))) + '<p class="camp-note">技能升級與精英化請使用右上角「技能」。</p>';
  if (id === 'flower') body = supply(DRUGS.filter(k => CONSUM[k].grp === active).sort((a, b) => CONSUM[a].price - CONSUM[b].price));
  if (id === 'flower' && active === 'reagents') body = supply(Object.keys(REAGENTS));
  if (id === 'flower' && active === 'brew') {
    const category = BREW_CATEGORIES.some(([k]) => k === G.ui.brewTab) ? G.ui.brewTab : 'heal';
    body = '<p class="camp-note">在野外靠近藥草按 F 採集（小地圖淺綠點）（6 分鐘再生）。每次採集 3 份，地區藥草各自分布；不占裝備背包，可長期囤放。釀藥每批產出 2 瓶，加工產量另列。同類釀製增益互相替換；可與一般藥劑共存。</p>' +
      '<nav class="camp-tabs brew-tabs" aria-label="釀造分類">' + BREW_CATEGORIES.map(([k, name]) => `<button data-act="brewtab" data-v="${k}" class="${category === k ? 'on' : ''}">${name}</button>`).join('') + '</nav>' +
      Object.entries(BREW_RECIPES).filter(([,r]) => r.category === category).map(([key,r]) => {
        const max = maxBrew(G, key), desc = BREW_POTIONS[key]?.desc || '供進階藥物配方使用的半成品。';
        return card(img(key), r.name, esc(desc) + `<br>每批產出 ${r.out} ${r.category === 'process' ? '份' : '瓶'} · 持有 ${count(G,key)}`,
          [1,5].map(n => button('brew', `${r.category === 'process' ? '加工' : '釀製'} ×${n} 批`, `data-id="${key}" data-n="${n}"`, max >= n)).join('') + button('brew', `最大 ${max} 批`, `data-id="${key}" data-n="${max}"`, max > 0),
          costHtml(G,r.gold,r.need) + '<div class="camp-cost">' + Object.keys(r.need).filter(k => MATS[k]?.zone).map(k => esc(MATS[k].desc.split('採集地：')[1] || '')).filter((v,i,a) => a.indexOf(v) === i).join(' · ') + '</div>');
      }).join('');
  }
  if (id === 'shotst') body = supply(HUNT) + '<p class="camp-note">按 G 捕捉附近狩獵物。大型生物需要高級捕獵籠，生命越低越容易成功。</p>';
  if (id === 'finlpp') body = supply(Object.keys(CROPS).map(k => 'seed_' + k));
  if (id === 'snakek') {
    const tip = '<p class="camp-note">口糧在家園「獸欄」餵食，餵過的動物下一批產出多一份，並提升親密度（產出機率最多 +50%）。</p>';
    const cost = penCost(G);
    body = active === 'expand' ? card('', `獸欄 ${G.S.pets.length} / ${G.S.penCap} 格`, '每次增加 2 格，上限 12 格。', button('expand', G.S.penCap >= 12 ? '已達上限' : '擴建 2 格', '', G.S.penCap < 12 && G.S.gold >= cost.gold && G.has(cost.mats)), G.S.penCap >= 12 ? '' : costHtml(G, cost.gold, cost.mats)) : tip + supply(['feed']);
  }
  if (id === 'sunbr') body = '<p class="camp-note">古米的拿手菜：家園炊事台做不出來的高級料理，效果更強。一般料理請到家園炊事台自己做。</p>' + Object.entries(FOODS).filter(([, food]) => food.chef).map(([key, food]) => card(IC(food.icon), food.name, esc(food.t) + `　持有 ${count(G, key)}`, [1, 5].map(n => button('cook', `烹飪 ×${n}`, `data-id="${key}" data-n="${n}"`, G.has(Object.fromEntries(Object.entries(food.need).map(([k, v]) => [k, v * n]))))).join(''), costHtml(G, 0, food.need))).join('');
  if (id === 'angel') body = Object.keys(G.S.stack).filter(k => count(G, k) > 0 && recoverable(k) && recycleGroup(k) === active).sort((a, b) => (MATS[a].r || 0) - (MATS[b].r || 0) || a.localeCompare(b)).map(k => card(img(k), MATS[k].name, `持有 ${count(G, k)}　單價 ${SELL(k)} 龍門幣`, [1, 10].map(n => button('recycle', `回收 ×${n}`, `data-id="${k}" data-n="${n}"`, count(G, k) >= n)).join(''))).join('') || '<p class="camp-empty">此分類沒有可回收素材。藥草與製藥素材、芯片、技巧概要、模組材料與合成玉不列入回收。</p>';
  if (id === 'nian' && active !== 'reroll') body = KINDS.map(([slot, name]) => { const c = forgeCost(G, slot); return card('', name, `打造 Lv ${G.S.lv} 稀有裝備；底材與詞條隨機。`, button('forge', '鍛造', `data-slot="${slot}"`, G.S.gold >= c.gold && G.has(c.mats) && G.S.bag.length < G.BAG_MAX), costHtml(G, c.gold, c.mats)); }).join('');
  if (id === 'jesica' && active !== 'sell') {
    if (!G.campStock || G.campStockLv !== G.S.lv || G.t - G.campStockT >= 300) {
      G.campStockLv = G.S.lv; G.campStockT = G.t;
      G.campStock = Array.from({ length: 6 }, (_, i) => { const it = G.makeItem(G.S.lv, i < 4 ? 1 : 2); it.price = G.sellPrice(it) * 4; return it; });
    }
    body = G.campStock.map(it => card(G.ui.iconOf(G.base(it), it), it.name, `${RAR[it.rar].name} · Lv ${it.ilvl} · 評分 ${G.itemScore(it)}`, button('purchase', `購買 · ${it.price} 幣`, `data-uid="${it.uid}"`, G.S.gold >= it.price && G.S.bag.length < G.BAG_MAX))).join('') || '<p class="camp-empty">本批裝備已售完，五分鐘或升級後補貨。</p>';
  }
  if (id === 'beagle' || id === 'jesica' && active === 'sell' || id === 'nian' && active === 'reroll') {
    const items = id === 'jesica' ? G.S.bag : owned(G);
    body = items.filter(it => id !== 'beagle' || it.slot === active).sort((a, b) => (G.S.bag.includes(a) ? 1 : 0) - (G.S.bag.includes(b) ? 1 : 0) || b.rar - a.rar).map(it => {
      const equipped = !G.S.bag.includes(it), title = `${it.name}${it.plus ? ' +' + it.plus : ''}${equipped ? '（已裝備）' : ''}`;
      let actions, detail = '';
      if (id === 'beagle') { const c = G.enhCost(it); detail = it.plus >= 15 ? '' : costHtml(G, c.gold, c.mats); actions = button('enhance', it.plus >= 15 ? '已滿級' : `強化 · ${Math.round(G.ENH_RATE[it.plus] * 100)}%`, `data-uid="${it.uid}"`, it.plus < 15 && G.S.gold >= c.gold && G.has(c.mats)); }
      else if (id === 'jesica') actions = button('sell', it.lock ? '已鎖定' : `出售 · ${G.sellPrice(it)} 幣`, `data-uid="${it.uid}"`, !it.lock);
      else actions = it.aff.map(([k, v], i) => button('reroll', `重鑄詞條 ${i + 1}`, `data-uid="${it.uid}" data-i="${i}"`, count(G, 'mod_unlock_token') > 0)).join('') || '<span>沒有可重鑄詞條</span>';
      return card(G.ui.iconOf(G.base(it), it), title, `${RAR[it.rar].name} · Lv ${it.ilvl} · 評分 ${G.itemScore(it)}`, actions, detail);
    }).join('') || '<p class="camp-empty">此分類沒有裝備。</p>';
    if (id === 'beagle') body = '<p class="camp-note">+5 起有失敗風險；+10 以上失敗會降一階。升級前請確認材料與成功率。</p>' + body;
    if (id === 'nian') body = `<p class="camp-note">每條消耗模組數據塊 ×1，持有 ${count(G, 'mod_unlock_token')}。</p>` + body;
  }
  return head(`${npc.name} · ${npc.role}`, npc.quote) + `<section class="camp-service"><div class="camp-wallet">龍門幣 <b>${Math.floor(G.S.gold)}</b><span>背包 ${G.S.bag.length}/${G.BAG_MAX}</span></div>${nav}<div role="status" class="camp-feedback">${esc(G.ui.campFeedback || '')}</div><div class="camp-list">${body}</div></section>`;
}
