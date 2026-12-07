import { HERBS, BREW_POTIONS, HERB_REGROW, createHerbPatches, harvestHerb } from './brewing.js';
import { playerFacing } from './player-view.js';
// 核心：存檔、屬性、戰鬥、敵人 AI、掉落、主迴圈
import { TILE, OPS, OP_IDS, ENEMIES, ZONES, RAR, MATS, CONSUM, BASES, AFFIX, LEGEND, TREES, KEY_REQ, xpNeed, MAX_LV, ELITE_REQ, SKILL_LV, CROPS, ANIMALS, FOODS, SLOTS, randCollect } from './data.js';
import { genWorld, solid, CAMP, BOSSES, WAYPOINTS, W, H, zoneIndexAt, PLOTS, KITCHEN, PEN, HOME, OUTPOSTS, SAFE_R, inSafe } from './world.js';
import { inArc, attackBeat, enemyStyle, applyPressure, perfectEvade, drainActions } from './combat.js';
import { R } from './render2d.js';

import { placeCampNpcs, installCamp } from './camp.js';

const SAVE_KEY = 'rhodesWilds.save.v1';
export const G = { t: 0, enemies: [], projs: [], fx: [], drops: [], texts: [], tele: [], buffs: [], msgs: [] };
window.RW = G;
const rnd = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const pick = a => a[Math.floor(rnd() * a.length)];

// ───────── 存檔 ─────────
function newSave() {
  return { v: 1, op: 'char_002_amiya', lv: 1, xp: 0, elite: 0, gold: 300, bag: [], stash: [], stashCap: 100, equip: {}, stack: { med1: 5, ap_supply_lt_60: 1, cage: 3, seed_rice: 6, seed_licorice: 4, outpost_beacon: 2 }, beaconGift: 1, belt: ['med1', 'ap_supply_lt_60', 'regen', 'rage'],
    harvestedHerbs: {}, talents: {}, skillLv: {}, wp: { camp: 1 }, plots: [], pets: [], chests: {}, penCap: 6, bounties: [], story: 0, bossKills: {}, kills: 0, pos: { x: (CAMP.x + .5) * TILE, y: (CAMP.y + 2.5) * TILE }, uid: 1, shop: null, shopT: 0, intro: 0 };
}
G.load = () => { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s && s.v === 1) { if (!s.beaconGift) { s.beaconGift = 1; s.stack.outpost_beacon = (s.stack.outpost_beacon || 0) + 2; } return Object.assign(newSave(), s); } } catch (e) { } return newSave(); };
G.save = () => { if (!G.S) return; G.S.pos = { x: G.P.x, y: G.P.y }; localStorage.setItem(SAVE_KEY, JSON.stringify(G.S)); };
G.reset = () => { localStorage.removeItem(SAVE_KEY); location.reload(); };

// ───────── 屬性 ─────────
// 天賦：每位幹員各自一棵樹，S.talents[幹員id] = { 節點id: 等級 }
G.tal = (op = G.S.op) => { if (!G.S.talents || typeof Object.values(G.S.talents)[0] === 'number') G.S.talents = {}; return G.S.talents[op] ||= {}; };
G.talentRank = (id, op) => G.tal(op)[id] || 0;
G.talentTotal = () => G.S.lv - 1 + G.S.elite * 3;
G.talentPoints = (op) => G.talentTotal() - Object.values(G.tal(op)).reduce((a, b) => a + b, 0);
G.branchSpent = (b, op = G.S.op) => TREES[op].nodes.filter(n => n.br === b).reduce((a, n) => a + G.talentRank(n.id, op), 0);
G.talentState = (n, op = G.S.op) => { const r = G.talentRank(n.id, op); if (r >= n.max) return 'max'; const open = !n.par.length || n.par.some(p => G.talentRank(p, op) > 0); if (!open) return 'lock'; if (n.key && G.branchSpent(n.br, op) < KEY_REQ) return 'keylock'; return r ? 'on' : 'open'; };
G.learnTalent = id => { const n = TREES[G.S.op].nodes.find(x => x.id === id); if (!n) return 'none'; const st = G.talentState(n); if (st === 'max' || st === 'lock' || st === 'keylock') return st; if (G.talentPoints() <= 0) return 'pts'; G.tal()[id] = G.talentRank(id) + 1; G.refreshStats(); return 'ok'; };
G.stats = () => {
  const S = G.S, op = OPS[S.op], m = op.mod, lv = S.lv, e = S.elite;
  const a = { atk: 0, atkp: 0, hp: 0, hpp: 0, def: 0, defp: 0, res: 0, crit: 0, critDmg: 0, aspd: 0, move: 0, sp: 0, leech: 0, elite: 0, gold: 0, mf: 0, regen: 0, regenp: 0, exec: 0, skill: 0, undying: 0, dodge: 0, potion: 0, physP: 0, artsP: 0, physPen: 0, artsPen: 0, dr: 0, cdr: 0, healIn: 0 };
  const leg = new Set();
  for (const [slot, it] of Object.entries(S.equip)) {
    if (!it) continue;
    const mult = 1 + it.plus * .08;
    for (const [k, v] of Object.entries(it.main)) a[k] = (a[k] || 0) + v * mult;
    for (const [k, v] of it.aff) a[k] = (a[k] || 0) + v;
    if (it.leg) leg.add(it.leg);
  }
  for (const n of TREES[S.op].nodes) { const r = G.talentRank(n.id); if (r) for (const [k, v] of Object.entries(n.s)) a[k] = (a[k] || 0) + v * r; }
  let atkB = 0, aspdB = 0, defB = 0, resB = 0, moveB = 0;
  for (const b of G.buffs) { atkB += b.atk || 0; aspdB += b.aspd || 0; defB += b.def || 0; resB += b.res || 0; moveB += b.move || 0; for (const k of ['hpp', 'crit', 'critDmg', 'mf', 'gold', 'sp', 'regen', 'physP', 'artsP', 'physPen', 'artsPen', 'dr', 'cdr', 'healIn', 'leech']) a[k] += b[k] || 0; }
  if (leg.has('echo') && G.P?.echoUntil > G.t) aspdB += .5;
  const st = {
    maxHp: Math.round(((520 + lv * 58 + e * 450) * m.hp + a.hp) * (1 + a.hpp / 100)),
    atk: Math.round(((58 + lv * 8.5 + e * 70) * m.atk + a.atk) * (1 + a.atkp / 100 + atkB)),
    def: Math.round(((14 + lv * 3 + e * 30) * m.def + a.def) * (1 + a.defp / 100 + defB)),
    res: Math.min(85, Math.round(m.res + a.res + resB)),
    crit: Math.min(75, 5 + a.crit), critDmg: 150 + a.critDmg,
    aspd: 100 + a.aspd + aspdB * 100, move: 250 * (m.move || 1) * (1 + a.move / 100 + moveB),
    spRegen: 2.2 * (1 + a.sp / 100), leech: a.leech, eliteDmg: a.elite, gold: a.gold, mf: a.mf, regen: a.regen + a.regenp / 100 * 0, regenp: a.regenp,
    exec: a.exec, skill: a.skill, undying: a.undying, dodge: a.dodge, potion: a.potion, leg,
    physP: a.physP, artsP: a.artsP, physPen: Math.min(70, a.physPen), artsPen: a.artsPen, dr: Math.min(60, a.dr), cdr: Math.min(40, a.cdr), healIn: a.healIn,
  };
  st.interval = op.interval * 100 / st.aspd;
  st.power = Math.round((st.atk * 1.6 + st.maxHp * .12 + st.def * 1.2 + st.res * 8 + st.crit * 12) * (1 + (Math.max(st.physP, st.artsP) + st.physPen * .6 + st.dr + st.cdr * .5) / 100));
  return st;
};

// ───────── 物品 ─────────
G.makeItem = (ilvl, rar, slot) => {
  if (slot === 'token1' || slot === 'token2') slot = 'token';
  const pool = BASES.filter(b => (!slot || b.slot === slot) && (b.minLv || 1) <= ilvl + 2);
  const base = pick(pool), bi = BASES.indexOf(base);
  const sc = 1 + ilvl * .11 + rar * .12;
  const main = {}; for (const [k, v] of Object.entries(base.main)) main[k] = k === 'move' ? v : Math.round(v * (['crit', 'aspd', 'sp', 'critDmg', 'physP', 'artsP', 'physPen', 'artsPen', 'dr', 'cdr', 'healIn'].includes(k) ? (1 + ilvl * .02 + rar * .1) : sc) * 10) / 10;
  const keys = Object.keys(AFFIX).filter(k => !(base.slot === 'weapon' && ['def', 'res'].includes(k)) && (!AFFIX[k].slots || AFFIX[k].slots.includes(base.slot)));
  const aff = [];
  for (let i = 0; i < RAR[rar].aff; i++) { let k; do k = pick(keys); while (aff.some(x => x[0] === k)); const v = AFFIX[k].v(ilvl) * (.7 + rnd() * .5); aff.push([k, Math.round(v * 10) / 10]); }
  const it = { uid: G.S.uid++, b: bi, slot: base.slot, name: base.name, rar, ilvl, main, aff, plus: 0 };
  if (rar === 4) it.leg = pick(LEGEND).id;
  return it;
};
G.base = it => BASES[it.b] || BASES[0];
// 舊物品遷移：依名稱重新對應底材（底材清單有新增），並補上底材新增的主屬性
const NEWK = ['physP', 'artsP', 'physPen', 'artsPen', 'dr', 'cdr', 'healIn'];
G.migrateItems = () => {
  const S = G.S, all = [...S.bag, ...Object.values(S.equips || {}).flatMap(e => Object.values(e || {}))].filter(Boolean);
  for (const it of all) {
    const bi = BASES.findIndex(b => b.name === it.name && b.slot === it.slot); if (bi < 0) continue; it.b = bi;
    for (const [k, v] of Object.entries(BASES[bi].main)) if (NEWK.includes(k) && it.main[k] === undefined) it.main[k] = Math.round(v * (1 + it.ilvl * .02 + it.rar * .1) * 10) / 10;
  }
};
G.itemScore = it => { let s = 0; for (const [k, v] of Object.entries(it.main)) s += v * ({ atk: 3, hp: .3, def: 1.4, res: 2, crit: 6, aspd: 3, sp: 2, move: 2, critDmg: 1.5, physP: 4, artsP: 4, physPen: 5, artsPen: 3, dr: 7, cdr: 5, healIn: 1.5 }[k] || 1) * (1 + it.plus * .08); for (const [k, v] of it.aff) s += v * ({ atk: 3, atkp: 4, hp: .3, hpp: 4, def: 1.4, res: 2, crit: 6, critDmg: 1.5, aspd: 3, move: 2, sp: 2, leech: 6, elite: 1.5, gold: .5, mf: .6, regen: 2, physP: 4, artsP: 4, physPen: 5, artsPen: 3, dr: 7, cdr: 5, healIn: 1.5 }[k] || 1); return Math.round(s + (it.leg ? 60 : 0)); };
G.sellPrice = it => Math.round((20 + it.ilvl * 6) * (1 + it.rar * .8) * (1 + it.plus * .3));
G.addStack = (id, n = 1) => { G.S.stack[id] = (G.S.stack[id] || 0) + n; };
G.has = (mats) => Object.entries(mats).every(([k, v]) => (G.S.stack[k] || 0) >= v);
G.pay = (mats) => { for (const [k, v] of Object.entries(mats)) G.S.stack[k] -= v; };
G.BAG_MAX = 48;
// 營地倉庫：只放裝備；在營地或已開設的前哨營地才能存取
G.STASH_MAX = 300;
G.nearStash = () => { const P = G.P; return Math.hypot(P.x / TILE - CAMP.x - .5, P.y / TILE - CAMP.y - .5) < 22 || !!inSafe(G, P.x, P.y); };
G.stashCost = () => 3000 + Math.max(0, (G.S.stashCap || 100) - 100) / 50 * 4000;
G.toStash = uid => { const S = G.S, i = S.bag.findIndex(x => x.uid === uid); if (i < 0) return false; if (S.stash.length >= S.stashCap) { G.msg('倉庫已滿', '#ff6a55'); return false; } S.stash.push(S.bag.splice(i, 1)[0]); return true; };
G.fromStash = uid => { const S = G.S, i = S.stash.findIndex(x => x.uid === uid); if (i < 0) return false; if (S.bag.length >= G.BAG_MAX) { G.msg('背包已滿！', '#ff6a55'); return false; } S.bag.push(S.stash.splice(i, 1)[0]); return true; };
G.expandStash = () => { const S = G.S, c = G.stashCost(); if (S.stashCap >= G.STASH_MAX) return '倉庫已達上限'; if (S.gold < c) return '龍門幣不足'; S.gold -= c; S.stashCap += 50; return 'ok'; };
G.addItem = it => { if (G.S.bag.length >= G.BAG_MAX) { G.msg('背包已滿！', '#ff6a55'); return false; } G.S.bag.push(it); return true; };
G.equip = uid => {
  const i = G.S.bag.findIndex(x => x.uid === uid); if (i < 0) return;
  const it = G.S.bag[i], key = G.slotKey(it), old = G.S.equip[key];
  G.S.bag.splice(i, 1); if (old) G.S.bag.push(old);
  G.S.equip[key] = it; G.refreshStats(); G.sfx('equip');
};
// 物品對應的裝備欄：信物優先放空欄，都滿則換掉較弱的那一個
G.slotKey = it => { if (it.slot !== 'token') return it.slot; const E = G.S.equip; if (!E.token1) return 'token1'; if (!E.token2) return 'token2'; return G.itemScore(E.token1) <= G.itemScore(E.token2) ? 'token1' : 'token2'; };
G.eqOf = it => G.S.equip[G.slotKey(it)];
G.unequipItem = it => { const k = Object.keys(G.S.equip).find(k => G.S.equip[k] === it); if (k) G.unequip(k); };
// 每位幹員各自一套裝備：S.equips[op]，S.equip 指向目前幹員那一套
G.linkEquip = () => { const S = G.S; S.equips ||= {}; if (!S.equips[S.op]) S.equips[S.op] = S.equipMigrated ? {} : (S.equip || {}); S.equipMigrated = 1; S.equip = S.equips[S.op]; };
G.copyEquipFrom = from => { const S = G.S, src = S.equips[from]; if (!src || from === S.op) return 0; let n = 0; for (const [k, it] of Object.entries(src)) { if (!it || S.equip[k]) continue; S.equip[k] = it; delete src[k]; n++; } G.refreshStats(); return n; };
G.unequip = slot => { const it = G.S.equip[slot]; if (!it || G.S.bag.length >= G.BAG_MAX) return; G.S.bag.push(it); delete G.S.equip[slot]; G.refreshStats(); };
G.salvage = uid => {
  const i = G.S.bag.findIndex(x => x.uid === uid); if (i < 0) return; const it = G.S.bag[i]; if (it.lock) return;
  G.S.bag.splice(i, 1);
  const z = G.zoneForLv(it.ilvl), mats = ZONES[z].mat;
  const got = {}; const n = 1 + it.rar + Math.floor(it.plus / 3);
  for (let k = 0; k < n; k++) { const m = pick(mats); got[m] = (got[m] || 0) + 1; }
  got[z === 1 ? 'MTL_SL_G1' : 'MTL_SL_G2'] = (got[z === 1 ? 'MTL_SL_G1' : 'MTL_SL_G2'] || 0) + 1 + it.rar;
  if (it.rar >= 3 && rnd() < .5) got.mod_unlock_token = 1;
  for (const [k, v] of Object.entries(got)) G.addStack(k, v);
  return got;
};
// 強化（黑色沙漠／天堂式：高強化有失敗與降階風險）
G.ENH_RATE = [1, 1, 1, 1, .95, .9, .8, .7, .6, .5, .42, .34, .26, .19, .13];
G.enhCost = it => ({ gold: Math.round(80 * (1 + it.ilvl * .25) * (it.plus + 1) * (1 + it.rar * .3)), mats: { ['MTL_SL_G' + G.matTier(it.ilvl)]: 1 + Math.floor(it.plus / 2), ...(it.plus >= 8 ? { ['MTL_SL_IRON' + G.matTier(it.ilvl)]: it.plus - 6 } : {}) } });
// 裝備等級→素材階級（1 源岩／2 固源岩…）與對應地區
G.matTier = l => l < 20 ? 1 : l < 40 ? 2 : l < 52 ? 3 : 4;
G.zoneForLv = l => { for (let z = ZONES.length - 1; z >= 1; z--) if (l >= ZONES[z].lv[0]) return z; return 1; };
G.enhance = it => {
  if (it.plus >= 15) return 'max';
  const c = G.enhCost(it); if (G.S.gold < c.gold || !G.has(c.mats)) return 'poor';
  G.S.gold -= c.gold; G.pay(c.mats);
  if (rnd() < G.ENH_RATE[it.plus]) { it.plus++; G.refreshStats(); return 'ok'; }
  if (it.plus >= 10) { it.plus--; G.refreshStats(); return 'down'; }
  return 'fail';
};
G.reroll = (it, ai) => { if (!G.has({ mod_unlock_token: 1 })) return false; G.pay({ mod_unlock_token: 1 }); const keys = Object.keys(AFFIX).filter(k => !it.aff.some(x => x[0] === k) && (!AFFIX[k].slots || AFFIX[k].slots.includes(it.slot))); const k = pick(keys); it.aff[ai] = [k, Math.round(AFFIX[k].v(it.ilvl) * (.7 + rnd() * .5) * 10) / 10]; G.refreshStats(); return true; };

// ───────── 訊息與音效 ─────────
G.msg = (text, c = '#e8eef4') => { G.msgs.push({ text, c, t: G.t }); if (G.msgs.length > 6) G.msgs.shift(); };
let AC;
G.sfx = (k) => {
  try {
    AC ||= new AudioContext(); const t = AC.currentTime, o = AC.createOscillator(), g = AC.createGain(); o.connect(g); g.connect(AC.destination);
    const P = { hit: [180, 60, .08, 'square', .05], crit: [420, 90, .12, 'sawtooth', .06], shoot: [900, 300, .08, 'triangle', .04], skill: [260, 880, .3, 'sawtooth', .06], hurt: [120, 50, .15, 'square', .06], loot: [880, 1320, .12, 'sine', .05], level: [440, 1760, .6, 'triangle', .08], equip: [300, 600, .1, 'triangle', .05], dodge: [600, 200, .12, 'sine', .04], die: [200, 40, .5, 'sawtooth', .06] }[k];
    if (!P) return; o.type = P[3]; o.frequency.setValueAtTime(P[0], t); o.frequency.exponentialRampToValueAtTime(P[1], t + P[2]);
    g.gain.setValueAtTime(P[4] * (G.vol ?? 1), t); g.gain.exponentialRampToValueAtTime(.0001, t + P[2]); o.start(t); o.stop(t + P[2] + .02);
  } catch (e) { }
};

// ───────── 初始化 ─────────
const canvas = document.getElementById('game');

G.init = async () => {
  G.S = G.load(); G.linkEquip(); G.migrateItems();
  G.world = genWorld(); G.herbPatches = createHerbPatches(G.world,zoneIndexAt);
  R.init(G); G.R = R;
  G.P = { x: G.S.pos.x, y: G.S.pos.y, r: 22, hp: 1, sp: 30, face: 1, atkCd: 0, dodgeCd: 0, dodgeT: 0, iframe: 0, stun: 0, dead: 0, undyingCd: 0, skillCd: [0, 0, 0], potCd: {}, hot: null, aimX: 1, aimY: 0, act: 0 };
  if (solid(G.world, G.P.x, G.P.y)) { G.P.x = (CAMP.x + .5) * TILE; G.P.y = (CAMP.y + 2.5) * TILE; }
  G.packState = G.world.packs.map(() => ({ alive: false, cd: 0 }));
  G.bossState = BOSSES.map(() => ({ alive: false, cd: 0 }));
  G.herdState = G.world.herds.map(() => ({ alive: false, cd: rnd() * 20 }));
  G.refreshStats(); G.P.hp = G.st.maxHp;
  await G.loadOp(G.S.op);
  G.npcs = placeCampNpcs(G.world); installCamp(G);
  for (const n of G.npcs) { G.atlas.create(`assets/op/${n.ch}/`, 'build_' + n.ch, { fit: opFit(n.ch), anim: ['Relax', 'Idle'], anchorRoot: true }).then(s => n.sk = s).catch(e => console.warn(`${n.name}模型載入失敗`, e)); }
  G.syncPets();
  G.buildMinimap();
  if (!G.S.bounties.length) G.newBounties();
  setInterval(G.save, 15000); addEventListener('beforeunload', G.save);
  await R.prepare?.(); G.zone = zoneIndexAt(G.P.x / TILE, G.P.y / TILE); G.ui?.tick(1 / 30); G.atlas.update(1 / 30); await G.atlas.ready(); R.render();
  requestAnimationFrame(loop);
};
G.refreshStats = () => { const old = G.st; G.st = G.stats(); if (G.P && old) G.P.hp = Math.min(G.P.hp, G.st.maxHp); };
G.loadOp = async (id) => {
  const P = G.P; P.battle?.dispose(); P.walk?.dispose(); P.battle = P.walk = null;
  const [b, w] = await Promise.all([
    G.atlas.create(`assets/op/${id}/`, id, { fit: opFit(id), anim: 'Idle', anchorRoot: true }),
    G.atlas.create(`assets/op/${id}/`, 'build_' + id, { fit: opFit(id), anim: 'Move', anchorRoot: true })]);
  P.battle = b; P.walk = w; w.visible = false;
};
G.switchOp = async id => { if (G.S.op === id) return; G.clearActions(); G.S.op = id; G.linkEquip(); G.buffs = []; G.refreshStats(); await G.loadOp(id); G.msg(`切換幹員：${OPS[id].name}`, '#7fd4ff'); };

// ───────── 角色比例 ─────────
// 依 PRTS 幹員檔案身高（公分）換算畫面高度，所有幹員與營地 NPC 共用同一比例；人形敵人以成人身高（約 170 公分）為準。
const CM = .9, HEIGHT_CM = { char_002_amiya: 142, char_010_chen: 168, char_102_texas: 161, char_263_skadi: 166, char_003_kalts: 169, char_181_flower: 158, char_235_jesica: 147, char_2014_nian: 165, char_103_angel: 162, char_122_beagle: 154, char_385_finlpp: 155, char_150_snakek: 148, char_126_shotst: 164, char_196_sunbr: 155 };
const opFit = id => Math.round((HEIGHT_CM[id] || 160) * CM), HUMAN_ENEMY = 1.1;
// 生息演算動物：本家動物與幹員骨架同一尺度，直接用阿米婭戰鬥模型的「骨架單位→畫面」換算（約 0.244）乘上骨架原生高度
const SPINE_UNIT = .244, animalFit = (base, file, k = 1) => G.atlas.load(base, file).then(info => Math.max(42, Math.min(260, info.h * SPINE_UNIT * k)) / .8);

// ───────── 輸入 ─────────
const keys = {}; const mouse = { x: 0, y: 0, down: false };
G.keys = keys; G.mouse = mouse; G.joy = { x: 0, y: 0 };
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase(); keys[k] = true;
  if (G.ui?.onKey(k, e)) return;
  if (G.paused) return;
  if (k === ' ') { G.dodge(); e.preventDefault(); }
  if (k === 'q') G.cast(0); if (k === 'e') G.cast(1); if (k === 'r') G.cast(2);
  if ('1234'.includes(k)) G.usePotion(G.S.belt[+k - 1]);
  if (k === 'f') G.interact();
  if (k === 'g') G.capture(0);
});
addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
canvas.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
canvas.addEventListener('mousedown', e => { mouse.x = e.clientX; mouse.y = e.clientY; if (e.button === 0) mouse.down = true; if (e.button === 2) G.dodge(); });
addEventListener('mouseup', e => { if (e.button === 0) mouse.down = false; });
canvas.addEventListener('contextmenu', e => e.preventDefault());
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.down = false; });

// ───────── 鏡頭 ─────────
const cam = { x: 0, y: 0, shake: 0 };
G.cam = cam;
const toScreen = (x, y) => [x - cam.x, y - cam.y];
G.shake = v => R.cam.shake = Math.max(R.cam.shake, v);

// ───────── 移動與碰撞 ─────────
function moveEnt(e, dx, dy) {
  const r = e.r * .6;
  const ok = (x, y) => !solid(G.world, x - r, y) && !solid(G.world, x + r, y) && !solid(G.world, x, y - r * .6) && !solid(G.world, x, y + r * .6);
  if (ok(e.x + dx, e.y)) e.x += dx; if (ok(e.x, e.y + dy)) e.y += dy;
}

// ───────── 傷害 ─────────
G.dealToEnemy = (en, raw, type, o = {}) => {
  if (en.dead) return 0;
  const st = G.st; let dmg = raw;
  const broken = (en.brokenUntil || 0) > G.t;
  if (broken) dmg *= 1.35;
  // 盾牌正面減傷；出手／硬直時與繞背皆可突破。
  if (en.style?.heavy && !broken && en.state === 'idle' && inArc(en, G.P, en.ang || 0, Infinity, Math.PI * .85)) dmg *= .7;
  if (applyPressure(en, o.impact ?? (o.skill ? 28 : 10), G.t)) {
    G.texts.push({ x: en.x, y: en.y, h: 110, v: '破勢！', c: '#7feaff', label: true, t: 0 });
    G.fx.push({ k: 'ring', x: en.x, y: en.y, R: 85, t: 0, d: .3, c: '#7feaff' });
  }
  const crit = !o.noCrit && rnd() * 100 < st.crit; if (crit) dmg *= st.critDmg / 100;
  if (en.elite || en.boss) dmg *= 1 + st.eliteDmg / 100;
  if (en.hp / en.maxHp < .3) dmg *= 1 + st.exec / 100;
  if (o.skill) dmg *= 1 + st.skill / 100;
  if (type === 'phys') { dmg *= 1 + st.physP / 100; dmg = Math.max(dmg - en.def * (1 - st.physPen / 100), dmg * .05); }
  else if (type === 'arts') { dmg *= 1 + st.artsP / 100; dmg = dmg * (1 - Math.max(0, (en.res || 0) - st.artsPen) / 100); }
  dmg = Math.max(1, Math.round(dmg));
  en.hp -= dmg; en.flash = .12; en.aggro = true;
  if (o.stun) en.stun = Math.max(en.stun, o.stun * (en.boss ? .3 : 1));
  if (o.freeze) en.stun = Math.max(en.stun, o.freeze * (en.boss ? .3 : 1));
  if (!o.noKb && !en.boss) { const a = Math.atan2(en.y - G.P.y, en.x - G.P.x); en.kx = Math.cos(a) * (o.kb || 120); en.ky = Math.sin(a) * (o.kb || 120); }
  G.texts.push({ x: en.x + (rnd() - .5) * 20, y: en.y, h: 70, v: dmg, c: type === 'arts' ? '#c79bff' : type === 'true' ? '#ffffff' : crit ? '#ffcf3a' : '#ffffff', big: crit, t: 0 });
  if (st.leech) G.heal(dmg * st.leech / 100, true);
  if (crit && st.leg.has('vamp')) G.heal(st.maxHp * .02, true);
  G.P.sp = Math.min(100, G.P.sp + (o.skill ? 0 : .8));
  G.sfx(crit ? 'crit' : 'hit');
  if (!o.noChain && st.leg.has('chain') && rnd() < .2) G.chain(en, raw * .5);
  if (en.hp <= 0) G.killEnemy(en);
  return dmg;
};
G.chain = (from, dmg) => {
  let cur = from; const hit = new Set([from]);
  for (let i = 0; i < 3; i++) {
    const nx = G.enemies.filter(e => !e.dead && !hit.has(e) && dist(e, cur) < 260).sort((a, b) => dist(a, cur) - dist(b, cur))[0]; if (!nx) break;
    G.fx.push({ k: 'bolt', x1: cur.x, y1: cur.y - 40, x2: nx.x, y2: nx.y - 40, t: 0, d: .25, c: '#ffb050' });
    hit.add(nx); G.dealToEnemy(nx, dmg, 'arts', { noChain: true }); cur = nx;
  }
};
G.heal = (v, quiet) => { const P = G.P; if (P.dead) return; v *= 1 + (G.st.healIn || 0) / 100; const h = Math.min(G.st.maxHp - P.hp, v); if (h <= 0) return; P.hp += h; if (!quiet || h > 30) G.texts.push({ x: P.x, y: P.y, h: 90, v: '+' + Math.round(h), c: '#6dff8f', t: 0 }); };
G.hurtPlayer = (raw, type, src) => {
  const P = G.P, st = G.st; if (P.dead || inSafe(G, P.x, P.y)) return false;
  if (P.iframe > 0) {
    if (perfectEvade(P, G.t)) { G.texts.push({ x: P.x, y: P.y, h: 110, v: '精準閃避 · 反擊就緒', c: '#7feaff', label: true, t: 0 }); G.fx.push({ k: 'ring', x: P.x, y: P.y, R: 90, t: 0, d: .35, c: '#7feaff' }); }
    return false;
  }
  let d = type === 'phys' ? raw * raw / (raw + st.def) : type === 'arts' ? raw * (1 - st.res / 100) : raw;
  d = Math.round(d * (1 - (st.dr || 0) / 100)); P.hp -= d; P.hurtT = .25; G.shake(4);
  G.texts.push({ x: P.x, y: P.y, h: 100, v: d, c: '#ff5a5a', t: 0 });
  G.sfx('hurt');
  if (st.leg.has('thorn') && src && !src.dead) G.dealToEnemy(src, st.def * .6, 'true', { noCrit: true, noKb: true, noChain: true });
  if (P.hp <= 0) {
    if (st.undying && P.undyingCd <= 0) { P.hp = 1; P.iframe = 2; P.undyingCd = 90; G.msg('「不屈」觸發！', '#5aa8ff'); return; }
    G.die();
  }
  return true;
};
G.die = () => {
  const P = G.P; G.clearActions(); P.dead = 3; P.hp = 0; G.sfx('die');
  P.battle?.play('Die', false); const lose = Math.floor(G.S.gold * .1); G.S.gold -= lose;
  G.msg(`你倒下了……損失 ${lose} 龍門幣`, '#ff6a55');
};
G.respawn = () => {
  const P = G.P; P.dead = 0; P.hp = G.st.maxHp; P.sp = 30; P.x = (CAMP.x + .5) * TILE; P.y = (CAMP.y + 2.5) * TILE; P.iframe = 2; G.buffs = [];
  P.battle?.play('Idle');
};

G.actions = [];
G.defer = (run, ms, attack = false) => G.actions.push({ run, at: G.t + ms / 1000, op: G.S.op, epoch: G.actionEpoch || 0, serial: attack ? G.P.attackSerial : null });
G.clearActions = () => { G.actions = []; G.actionEpoch = (G.actionEpoch || 0) + 1; G.P.combo = 0; G.P.comboUntil = G.P.counterUntil = 0; };

// ───────── 玩家行動 ─────────
G.aimTarget = (range) => {
  const P = G.P; const { x: mx, y: my } = R.mouseWorld(mouse.x, mouse.y);
  // 優先瞄準游標附近的敵人
  let best = null, bd = 1e9;
  for (const e of G.enemies) { if (e.dead || !e.ready) continue; const d1 = dist(e, P); if (d1 > range + e.r) continue; const d2 = Math.hypot(e.x - mx, e.y - my); const s = d2 + d1 * .5; if (s < bd) { bd = s; best = e; } }
  return best;
};
G.attack = () => {
  const P = G.P, op = OPS[G.S.op], st = G.st;
  if (G.paused || G.ui?.blocking || P.atkCd > 0 || P.dead || P.stun > 0 || P.dodgeT > 0 || P.act > 0) return;
  const beat = attackBeat(P, G.t, st.interval, op.heavy); P.attackSerial ||= 0;
  const chim = G.buffs.some(b => b.chimera), burst = G.buffs.some(b => b.burst), tide = G.buffs.some(b => b.tide);
  const range = op.range * (chim ? 1.45 : 1);
  const { x: mx, y: my } = R.mouseWorld(mouse.x, mouse.y);
  let ang = Math.atan2(my - P.y, mx - P.x);
  const tgt = G.aimTarget(range + (op.proj ? 0 : 40));
  if (tgt) ang = Math.atan2(tgt.y - P.y, tgt.x - P.x);
  P.ang = ang; P.aimX = Math.cos(ang); P.aimY = Math.sin(ang); P.face = playerFacing(P.face, P.aimX, P.aimY);
  P.atkCd = st.interval; P.act = Math.min(.35, st.interval * .6);
  const d = P.battle?.dur('Attack') || .5;
  P.battle?.play('Attack', false, Math.max(1, d / (st.interval * .95)), 'Idle');
  if (op.proj) {
    const type = chim ? 'true' : op.type;
    const shots = burst ? 5 : 1;
    for (let i = 0; i < shots; i++) {
      let a = ang;
      if (burst) { const near = G.enemies.filter(e => !e.dead && dist(e, P) < range + 60); const t = near.length ? pick(near) : null; a = t ? Math.atan2(t.y - P.y, t.x - P.x) : ang + (rnd() - .5) * .5; }
      G.defer(() => G.projs.push({ own: 'p', x: P.x + Math.cos(a) * 30, y: P.y - 60 + Math.sin(a) * 30, vx: Math.cos(a) * op.proj.speed, vy: Math.sin(a) * op.proj.speed, life: range / op.proj.speed + .1, dmg: st.atk * beat.mult * (burst ? .75 : 1), impact: beat.impact / shots, type, r: chim ? 18 : op.proj.r, c: beat.counter ? '#7feaff' : beat.step === 3 ? '#ffd35a' : chim ? '#ff4a5a' : op.proj.color, pierce: chim ? 4 : beat.pierce, hit: new Set() }), i * 60 + 120, true);
    }
    G.sfx('shoot');
  } else {
    G.defer(() => {
      if (P.dead) return;
      const arc = op.arc * (beat.step === 3 ? 1.2 : 1), R = range + (beat.step === 3 ? 55 : 30);
      G.fx.push({ k: 'slash', x: P.x, y: P.y, h: 40, a: ang, arc, R, t: 0, d: .22, c: beat.counter ? '#7feaff' : beat.step === 3 ? '#ffd35a' : op.heavy ? '#9fe6ff' : '#ffffff' });
      for (const e of G.enemies) {
        if (e.dead || !e.ready) continue; const dd = dist(e, P); if (dd > R + e.r) continue;
        let da = Math.abs(((Math.atan2(e.y - P.y, e.x - P.x) - ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (da > arc / 2 && dd > e.r + 30) continue;
        G.dealToEnemy(e, st.atk * beat.mult, op.type, { kb: beat.step === 3 ? 300 : op.heavy ? 260 : 120, impact: beat.impact });
        if (tide) { G.fx.push({ k: 'ring', x: e.x, y: e.y, R: 160, t: 0, d: .35, c: '#4fd1ff' }); for (const o of G.enemies) if (!o.dead && o !== e && dist(o, e) < 160) G.dealToEnemy(o, st.atk * .6, 'phys', { skill: true, noChain: true }); }
      }
      if (op.heavy) G.shake(3);
    }, 90, true);
  }
};
G.dodge = () => {
  const P = G.P; if (G.paused || G.ui?.blocking || P.dodgeCd > 0 || P.dead || P.stun > 0) return;
  const ix = (keys.d ? 1 : 0) - (keys.a ? 1 : 0) + G.joy.x, iy = (keys.w ? 1 : 0) - (keys.s ? 1 : 0) - G.joy.y, ax = R.camAxes();
  let dx = ax.rx * ix + ax.fx * iy, dy = ax.ry * ix + ax.fy * iy;
  if (!dx && !dy) { dx = P.aimX; dy = P.aimY; }
  const l = Math.hypot(dx, dy) || 1; P.dvx = dx / l * 820; P.dvy = dy / l * 820; P.ang = Math.atan2(dy, dx); P.face = playerFacing(P.face, dx, dy);
  P.attackSerial = (P.attackSerial || 0) + 1; P.act = 0; P.evadeAwarded = false;
  P.dodgeT = .22; P.iframe = Math.max(P.iframe, .35); P.dodgeCd = 1.1 * (1 - G.st.dodge / 100); G.sfx('dodge');
};
G.skillUnlocked = i => i < [1, 2, 3][G.S.elite] && i < OPS[G.S.op].skills.length;
G.skillLevel = i => (G.S.skillLv[G.S.op] || [1, 1, 1])[i];
G.skillCost = i => { const s = OPS[G.S.op].skills[i]; return Math.round(s.sp * (1 - (G.skillLevel(i) - 1) * .05) * (1 - (G.st?.cdr || 0) / 100)); };
G.cast = i => {
  const P = G.P, op = OPS[G.S.op], sk = op.skills[i], st = G.st;
  if (G.paused || G.ui?.blocking || !sk || P.dead || P.stun > 0 || P.dodgeT > 0) return;
  if (!G.skillUnlocked(i)) { G.msg(`需要精英化 ${i} 才能使用「${sk.name}」`, '#ffb050'); return; }
  const cost = G.skillCost(i);
  if (P.sp < cost || P.skillCd[i] > 0) return;
  P.attackSerial = (P.attackSerial || 0) + 1;
  P.sp -= cost; P.skillCd[i] = 1.5 * (1 - st.cdr / 100);
  const lvM = 1 + (G.skillLevel(i) - 1) * .1;
  const { x: mx, y: my } = R.mouseWorld(mouse.x, mouse.y), ang = Math.atan2(my - P.y, mx - P.x);
  P.ang = ang; P.aimX = Math.cos(ang); P.aimY = Math.sin(ang); P.face = playerFacing(P.face, P.aimX, P.aimY);
  P.battle?.play(i === 1 && P.battle.find('Skill_2') && sk.kind !== 'buff' ? 'Skill_2' : 'Skill', false, 1.4, 'Idle'); P.act = .3;
  G.sfx('skill'); G.fx.push({ k: 'ring', x: P.x, y: P.y, R: 120, t: 0, d: .4, c: '#ffd35a' });
  G.texts.push({ x: P.x, y: P.y, h: 150, v: sk.name, c: '#ffd35a', t: 0, big: true, label: true });
  if (st.leg.has('echo')) P.echoUntil = G.t + 4;
  const dur = (sk.dur || 0) * lvM;
  const A = st.atk * lvM;
  switch (sk.kind) {
    case 'buff': G.buffs.push({ id: sk.id, name: sk.name, until: G.t + dur, atk: sk.atk || 0, aspd: sk.aspd || 0 }); break;
    case 'burst': G.buffs.push({ id: sk.id, name: sk.name, until: G.t + dur, burst: 1 }); break;
    case 'chimera': G.buffs.push({ id: sk.id, name: sk.name, until: G.t + dur, chimera: 1, atk: sk.atk }); P.hp = Math.min(st.maxHp, P.hp + st.maxHp * .3); break;
    case 'tide': G.buffs.push({ id: sk.id, name: sk.name, until: G.t + dur, tide: 1, atk: sk.atk }); break;
    case 'charge': P.sp = Math.min(100, P.sp + 25); G.buffs.push({ id: sk.id, name: sk.name, until: G.t + dur, move: .4 }); break;
    case 'dash': {
      const steps = 12, dx = Math.cos(ang) * 230 / steps, dy = Math.sin(ang) * 230 / steps, hit = new Set(); P.iframe = .4;
      for (let s = 0; s < steps; s++) G.defer(() => { moveEnt(P, dx, dy); for (const e of G.enemies) if (!e.dead && !hit.has(e) && dist(e, P) < 80 + e.r) { hit.add(e); G.dealToEnemy(e, A * sk.mult, 'phys', { stun: sk.stun, skill: true, kb: 200 }); } G.fx.push({ k: 'after', x: P.x, y: P.y, t: 0, d: .25 }); }, s * 14);
      break;
    }
    case 'cone': for (let h = 0; h < 2; h++) G.defer(() => { G.fx.push({ k: 'slash', x: P.x, y: P.y, h: 40, a: ang, arc: 2.5, R: 270, t: 0, d: .3, c: h ? '#c79bff' : '#ff5a4a', w: 2 }); G.shake(8); for (const e of G.enemies) { if (e.dead) continue; const da = Math.abs(((Math.atan2(e.y - P.y, e.x - P.x) - ang + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (dist(e, P) < 270 + e.r && da < 1.3) G.dealToEnemy(e, A * sk.mult, h ? 'arts' : 'phys', { skill: true, kb: 220 }); } }, 60 + h * 260); break;
    case 'flurry': P.iframe = 1.3; for (let h = 0; h < sk.hits; h++) G.defer(() => { const near = G.enemies.filter(e => !e.dead && e.ready && dist(e, P) < 300).sort((a, b) => dist(a, P) - dist(b, P)); const e = near[h % Math.max(1, Math.min(3, near.length))]; if (!e) return; G.fx.push({ k: 'cut', x: e.x, y: e.y, h: 50, a: rnd() * 6.28, t: 0, d: .2 }); G.dealToEnemy(e, A * sk.mult, 'phys', { skill: true, noKb: true }); G.shake(2); }, h * 100); break;
    case 'rain': for (let h = 0; h < 2; h++) G.defer(() => { for (let s = 0; s < 14; s++) G.fx.push({ k: 'sword', x: P.x + (rnd() - .5) * 480, y: P.y + (rnd() - .5) * 320, t: -rnd() * .2, d: .45 }); G.shake(6); for (const e of G.enemies) if (!e.dead && dist(e, P) < 270 + e.r) G.dealToEnemy(e, A * sk.mult, 'arts', { stun: sk.stun, skill: true, noKb: true }); }, 150 + h * 350); break;
  }
  G.refreshStats();
};
// 藥劑掉落：價格越高越稀有，tier 越高（精英／首領／補給箱）越容易出高級藥
G.randDrug = (tier = 0) => { const ks = Object.keys(CONSUM).filter(k => CONSUM[k].grp && CONSUM[k].price); const w = ks.map(k => Math.pow(60 / CONSUM[k].price, 1 - tier * .3)); let r = rnd() * w.reduce((x, y) => x + y, 0); for (let i = 0; i < ks.length; i++) if ((r -= w[i]) <= 0) return ks[i]; return ks[0]; };
G.usePotion = id => {
  if (!id) return; const c = CONSUM[id], P = G.P; if (!c || P.dead) return;
  if (!(G.S.stack[id] > 0)) { G.msg(`${c.name} 已用完`, '#ff9b3d'); return; }
  if ((P.potCd[id] || 0) > 0) return;
  if (c.cage) { G.capture(c.cage); return; }
  G.S.stack[id]--; const pm = 1 + G.st.potion / 100;
  P.potCd[id] = (c.cd || 1) * (1 - G.st.potion / 100 * .75);
  if (c.brewGroup) for (const [key,potion] of Object.entries(BREW_POTIONS)) if (potion.brewGroup === c.brewGroup) P.potCd[key] = Math.max(P.potCd[key] || 0, P.potCd[id]);
  if (c.heal) G.heal(G.st.maxHp * c.heal * pm);
  if (c.hot) P.hot = { per: G.st.maxHp * c.hot * pm / c.hotDur, until: G.t + c.hotDur };
  if (c.sp) P.sp = Math.min(100, P.sp + c.sp);
  if (c.buff) { if (c.brewGroup) G.buffs = G.buffs.filter(b => b.brewGroup !== c.brewGroup); G.buffs.push({ id, name: c.name, until: G.t + c.dur, brewGroup: c.brewGroup, ...c.buff }); G.refreshStats(); }
  if (c.xp) G.gainXp(c.xp);
  if (c.iframe) P.iframe = Math.max(P.iframe, c.iframe);
  if (c.cleanse) { P.slowT = 0; P.stun = 0; }
  if (c.resetCd) { P.skillCd = P.skillCd.map(() => 0); P.dodgeCd = 0; }
  if (c.nova) { const n = c.nova; G.fx.push({ k: 'ring', x: P.x, y: P.y, R: n.R, t: 0, d: .4, c: c.c || '#ff8a3a' }); G.shake(6); for (const e of G.enemies) if (!e.dead && !e.E?.animal && dist(e, P) < n.R + e.r) G.dealToEnemy(e, G.st.atk * n.mult, n.type, { stun: n.stun, freeze: n.freeze, kb: 260 }); }
  if (c.food) G.eatFood(id);
  G.fx.push({ k: 'ring', x: P.x, y: P.y, R: 70, t: 0, d: .35, c: c.c || '#6dff8f' });
};
G.gainXp = v => {
  const S = G.S; if (S.lv >= MAX_LV) return;
  S.xp += Math.round(v);
  const cap = [20, 40, MAX_LV][S.elite];
  while (S.lv < cap && S.xp >= xpNeed(S.lv)) {
    S.xp -= xpNeed(S.lv); S.lv++; G.refreshStats(); G.P.hp = G.st.maxHp;
    G.sfx('level'); G.msg(`升級！等級 ${S.lv}　獲得 1 天賦點`, '#ffd35a');
    G.fx.push({ k: 'levelup', x: G.P.x, y: G.P.y, t: 0, d: 1.4 });
  }
  if (S.lv >= cap && S.lv < MAX_LV) { S.xp = Math.min(S.xp, xpNeed(S.lv)); if (!G._capWarn) { G._capWarn = 1; G.msg(`已達等級上限，請使用右上角技能進行精英化`, '#ffb050'); } }
};
G.promote = () => {
  const S = G.S, req = ELITE_REQ[S.elite]; if (!req) return 'max';
  if (S.lv < req.lv) return 'lv'; if (S.gold < req.gold || !G.has(req.mats)) return 'poor';
  S.gold -= req.gold; G.pay(req.mats); S.elite++; G._capWarn = 0; G.refreshStats(); G.P.hp = G.st.maxHp;
  G.sfx('level'); G.fx.push({ k: 'levelup', x: G.P.x, y: G.P.y, t: 0, d: 1.6 });
  G.msg(`精英化 ${S.elite} 完成！解鎖新技能，獲得 3 天賦點`, '#ffd35a'); G.gainXp(0); return 'ok';
};
G.skillUp = i => { const S = G.S; const arr = S.skillLv[S.op] ||= [1, 1, 1]; const l = arr[i]; if (l >= 7) return 'max'; const cost = SKILL_LV(l); if (!G.has(cost)) return 'poor'; if (l >= 4 && S.elite < 1) return 'elite'; G.pay(cost); arr[i]++; return 'ok'; };

// ───────── 互動 ─────────
G.nearNpc = () => { let nearest = null, best = 110; for (const n of G.npcs || []) { const d = dist(n, G.P); if (d < best) { nearest = n; best = d; } } return nearest; };
G.nearHerb = () => { let nearest = null, best = 105; const now = Date.now(); for (const h of G.herbPatches || []) { const last = G.S.harvestedHerbs?.[h.key] || 0; if (last && now - last < HERB_REGROW) continue; const d = dist(h,G.P); if (d < best) { nearest = h; best = d; } } return nearest; };
G.interact = () => {
  const n = G.nearNpc(); if (n) { G.ui.open('npc_' + n.id); return; }
  const herb = G.nearHerb(); if (herb && harvestHerb(G,herb)) { G.msg('採集 ' + HERBS[herb.id].name + ' ×3', '#94dcb2'); G.sfx('loot'); G.save(); return; }
  const ci = G.world.chests.findIndex(c => near(c.x, c.y, 110) && !G.chestOpen(G.world.chests.indexOf(c))); if (ci >= 0) { G.openChest(ci); return; }
  if (G.homeSpot()) { G.ui.open('home'); return; }
  const op = OUTPOSTS.find(o => !G.S.wp[o.id] && Math.hypot((o.x + .5) * TILE - G.P.x, (o.y + .5) * TILE - G.P.y) < 200); if (op) { G.ui.open('outpost_' + op.id); return; }
  const wp = WAYPOINTS.find(w => Math.hypot((w.x + .5) * TILE - G.P.x, (w.y + .5) * TILE - G.P.y) < (w.outpost ? 200 : 110)); if (wp) G.ui.open('map');
};
G.outpostCost = o => { const Z = ZONES[o.zone], n = o.zone; return { gold: 300 + n * 500, mats: { outpost_beacon: 1 + (n > 3 ? 1 : 0), [Z.mat[0]]: 3 + n } }; };
G.openOutpost = id => { const o = OUTPOSTS.find(x => x.id === id), S = G.S; if (!o || S.wp[id]) return 'done'; const c = G.outpostCost(o); if (S.gold < c.gold || !G.has(c.mats)) return 'poor'; S.gold -= c.gold; G.pay(c.mats); S.wp[id] = 1; G.enemies.forEach(e => { if (!e.boss && Math.hypot(e.x / TILE - o.x, e.y / TILE - o.y) < SAFE_R + 2) { e.gone = true; e.sk?.dispose(); } }); G.sfx('level'); G.fx.push({ k: 'levelup', x: (o.x + .5) * TILE, y: (o.y + .5) * TILE, t: 0, d: 1.4 }); G.msg(`營地開設完成：${o.name}（可傳送，範圍內敵人不會靠近）`, '#7fd4ff'); return 'ok'; };
// 傳送費用：依距離與等級計算，回營地（第一個信標）半價
G.tpCost = id => { const w = WAYPOINTS.find(x => x.id === id); if (!w) return 0; const d = Math.hypot((w.x + .5) * TILE - G.P.x, (w.y + .5) * TILE - G.P.y) / TILE; if (d < 6) return 0; return Math.round((40 + d * 1.2) * (1 + G.S.lv * .04) * (w === WAYPOINTS[0] ? .5 : 1) / 5) * 5; };
G.teleport = (id, pay = false) => { const w = WAYPOINTS.find(x => x.id === id); if (!w || !G.S.wp[id]) return false; if (pay) { const c = G.tpCost(id); if (G.S.gold < c) { G.msg('龍門幣不足，無法傳送', '#ff6a55'); return false; } G.S.gold -= c; if (c) G.msg(`傳送至${w.name}，花費 ${c} 龍門幣`, '#7fd4ff'); } G.clearActions(); R.resetCamera(); G.P.x = (w.x + .5) * TILE; G.P.y = (w.y + 1.6) * TILE; G.fx.push({ k: 'levelup', x: G.P.x, y: G.P.y, t: 0, d: .8 }); };

// ───────── 委託與主線 ─────────
G.newBounties = () => {
  const S = G.S, list = [], zMax = G.zoneForLv(S.lv);
  for (let i = 0; i < 3; i++) {
    const z = Math.max(1, zMax - (i === 2 ? 1 : 0)), Z = ZONES[z], r = rnd();
    if (r < .6) { const en = pick(Z.pool); list.push({ type: 'kill', en, n: 8 + Math.floor(rnd() * 8), have: 0, z }); }
    else if (r < .85) list.push({ type: 'elite', n: 2 + Math.floor(rnd() * 2), have: 0, z });
    else list.push({ type: 'boss', en: Z.boss, n: 1, have: 0, z });
  }
  list.forEach(b => { const lv = ZONES[b.z].lv[1]; b.gold = Math.round((60 + lv * 25) * (b.type === 'boss' ? 4 : b.type === 'elite' ? 2 : 1) * (b.n / 6 + .5)); b.xp = Math.round(xpNeed(Math.max(1, lv - 4)) * (b.type === 'boss' ? .8 : .35)); });
  S.bounties = list;
};
G.bountyText = b => b.type === 'kill' ? `討伐 ${ENEMIES[b.en].name}` : b.type === 'elite' ? `擊敗 ${ZONES[b.z].name}的精英敵人` : `擊敗首領「${ENEMIES[b.en].name}」`;
G.STORY = [
  { t: '到營地找凱爾希等幹員看看（按 F 對話）', ok: () => G.S.intro },
  { t: '前往龍門外環荒野，升到 5 級', ok: () => G.S.lv >= 5 },
  { t: '擊敗荒野北方的首領「碎骨」', ok: () => G.S.bossKills.enemy_1500_skulsr },
  { t: '升到 20 級並完成精英化 1', ok: () => G.S.elite >= 1 },
  { t: '穿過東邊岩壁缺口，前往切城廢墟', ok: () => G.S.wp.w2 },
  { t: '擊敗切城南方的首領「梅菲斯特」', ok: () => G.S.bossKills.enemy_1507_mephi },
  { t: '升到 40 級並完成精英化 2', ok: () => G.S.elite >= 2 },
  { t: '深入烏薩斯凍原，擊敗首領「霜星」', ok: () => G.S.bossKills.enemy_1505_frstar },
  { t: '從凍原南方的冰谷南下，抵達維多利亞·倫蒂尼姆近郊', ok: () => G.S.wp.w4 },
  { t: '擊敗「最後的蒸汽騎士」', ok: () => G.S.bossKills.enemy_1533_stmkgt },
  { t: '向西穿過城牆，進入卡西米爾·騎士平原', ok: () => G.S.wp.w5 },
  { t: '擊敗血騎士狄開俄波利斯', ok: () => G.S.bossKills.enemy_1524_bldkgt },
  { t: '繼續向西，抵達伊比利亞·鹽風海岸', ok: () => G.S.wp.w6 },
  { t: '擊敗鹽風主教昆圖斯', ok: () => G.S.bossKills.enemy_1521_dslily },
  { t: '最後一段旅程：大炎·山海之間', ok: () => G.S.wp.w7 },
  { t: '擊敗歲相', ok: () => G.S.bossKills.enemy_1526_sfsui },
  { t: '主線完成！繼續刷裝、衝強化，挑戰更高等級的首領', ok: () => false },
];
G.storyRewards = [[200, { med1: 3 }], [400, { med1: 3, sprite_exp_card_t1: 3 }], [800, { MTL_ASC_DI: 1, med2: 2 }], [1500, { regen: 3 }], [2000, { sprite_exp_card_t3: 2 }], [4000, { MTL_ASC_DI: 2, MTL_SKILL2: 3 }], [6000, { med2: 5 }], [10000, { mod_unlock_token: 3, DIAMOND_SHD: 20 }], [12000, { sprite_exp_card_t4: 3 }], [15000, { MTL_SL_BOSS4: 2, mod_update_token_1: 1 }], [15000, { sprite_exp_card_t4: 4 }], [20000, { MTL_SL_RUSH4: 2, DIAMOND_SHD: 30 }], [20000, { sprite_exp_card_t4: 5 }], [25000, { MTL_SL_ZYK: 2, mod_update_token_2: 1 }], [25000, { MTL_SL_PP: 1 }], [50000, { MTL_SL_BN: 1, MTL_SL_DS: 1, DIAMOND_SHD: 60 }]];
function checkStory() {
  const S = G.S; const st = G.STORY[S.story];
  if (st && st.ok()) { const [g, it] = G.storyRewards[S.story] || [0, {}]; S.gold += g; for (const [k, v] of Object.entries(it)) G.addStack(k, v); S.story++; G.msg(`主線達成：${st.t}（獎勵 ${g} 龍門幣）`, '#7fd4ff'); G.sfx('level'); }
}

// ───────── 敵人 ─────────
function enemyStats(id, lv, elite, boss) {
  const E = ENEMIES[id], m = elite ? 2.6 : 1;
  return { hp: Math.round((60 + lv * 28 + lv * lv * .9) * E.hp * m), atk: Math.round((20 + lv * 7 + lv * lv * .15) * E.atk * (elite ? 1.3 : 1)), def: Math.round((3 + lv * 2.6) * E.def), res: E.res || 0 };
}
G.spawnEnemy = (id, x, y, lv, o = {}) => {
  const E = ENEMIES[id], s = enemyStats(id, lv, o.elite, E.boss);
  const en = { id, E, x, y, hx: x, hy: y, lv, r: E.r * (o.elite ? 1.2 : 1), maxHp: s.hp, hp: s.hp, atk: s.atk, def: s.def, res: s.res, elite: !!o.elite, boss: !!E.boss, pack: o.pack, herd: o.herd, bossIdx: o.bossIdx, summon: !!o.summon,
    state: 'idle', cd: rnd() * 1.5, stun: 0, flash: 0, kx: 0, ky: 0, wander: 0, ready: false, dead: false, face: 1, mcd: 4, slowT: 0 };
  en.style = enemyStyle(E); en.poise = E.boss ? 210 : o.elite ? 140 : en.style.heavy ? 100 : 65;
  if (o.elite) en.affix = pick(['迅捷', '堅韌', '狂暴', '冰霜', '吸血']);
  if (en.affix === '堅韌') { en.maxHp *= 1.6; en.hp = en.maxHp; } if (en.affix === '狂暴') en.atk *= 1.4;
  G.enemies.push(en);
  const base = E.dir ? `assets/${E.dir}/${E.spine}/` : `assets/enemy/${id}/`, file = E.dir ? E.spine : id;
  (E.animal ? animalFit(base, file, o.elite ? 1.18 : 1) : Promise.resolve(E.fit * HUMAN_ENEMY * (o.elite ? 1.18 : 1))).then(fit => { en.fitPx = fit * .8; return G.atlas.create(base, file, { fit, anim: ['Idle', 'Default'] }); }).then(sk => { if (en.gone) { sk.dispose(); return; } en.sk = sk; en.ready = true; }).catch(() => { en.ready = true; });
  return en;
};
G.killEnemy = en => {
  en.dead = true; en.deadT = 0; en.sk?.play('Die', false);
  const S = G.S, st = G.st;
  if (en.E.animal) { const A = ANIMALS[en.id]; G.gainXp(Math.round((6 + en.lv * 3) * en.E.xp)); for (const [m, a, b, p = 1] of A.drop) if (rnd() < p * (1 + st.mf / 200)) G.drop(en.x + (rnd() - .5) * 50, en.y + (rnd() - .5) * 40, { stack: m, n: a + Math.floor(rnd() * (b - a + 1)) }); if (rnd() < .3) G.drop(en.x + (rnd() - .5) * 60, en.y + 20, { stack: randCollect(en.lv, 0, true), n: 1 + Math.floor(rnd() * 3) }); G.drop(en.x, en.y, { gold: Math.round((3 + en.lv) * (1 + st.gold / 100)) }); return; }
  S.kills++;
  const xp = Math.round((14 + en.lv * 6) * en.E.xp * (en.elite ? 3 : 1) * (S.lv > en.lv + 6 ? .3 : 1));
  G.gainXp(xp);
  // 委託
  for (const b of S.bounties) { if (b.have >= b.n) continue; if (b.type === 'kill' && b.en === en.id) b.have++; else if (b.type === 'elite' && en.elite && zoneIndexAt(en.x / TILE, en.y / TILE) === b.z) b.have++; else if (b.type === 'boss' && b.en === en.id) b.have++; if (b.have === b.n) G.msg(`委託完成：${G.bountyText(b)}，請在右上角委託領獎`, '#5fe08a'); }
  if (en.boss) { S.bossKills[en.id] = (S.bossKills[en.id] || 0) + 1; G.bossState[en.bossIdx].alive = false; G.bossState[en.bossIdx].cd = 120; G.msg(`首領「${en.E.name}」已被擊敗！`, '#ffb52e'); G.shake(14); }
  if (st.leg.has('nova')) { G.fx.push({ k: 'ring', x: en.x, y: en.y, R: 180, t: 0, d: .4, c: '#aef4ff' }); for (const o of G.enemies) if (!o.dead && dist(o, en) < 180) o.stun = Math.max(o.stun, o.boss ? .3 : 1.5); }
  // 掉落
  const gold = Math.round((5 + en.lv * 2.2) * (en.elite ? 4 : en.boss ? 25 : 1) * (1 + st.gold / 100) * (.7 + rnd() * .6));
  G.drop(en.x, en.y, { gold });
  const mf = 1 + st.mf / 100, gearCh = en.boss ? 3 : en.elite ? 1.2 : .13 * mf;
  for (let n = gearCh; n > 0; n--) if (rnd() < n) {
    let r = rnd() / mf, rar = r < .012 ? 4 : r < .07 ? 3 : r < .22 ? 2 : r < .5 ? 1 : 0;
    if (en.boss) rar = Math.max(rar, 2 + (rnd() < .3 * mf ? 1 : 0) + (rnd() < .06 * mf ? 1 : 0));
    if (en.elite) rar = Math.max(rar, 1 + (rnd() < .3 ? 1 : 0));
    G.drop(en.x + (rnd() - .5) * 70, en.y + (rnd() - .5) * 50, { item: G.makeItem(en.lv + (en.boss ? 2 : 0), Math.min(4, rar)) });
  }
  const z = Math.max(1, zoneIndexAt(en.x / TILE, en.y / TILE)), Z = ZONES[z];
  if (!en.summon && (en.boss || rnd() < .22)) G.drop(en.x + 15, en.y, { stack: pick(Object.keys(HERBS).filter(k => HERBS[k].zone === z)), n: en.boss ? 8 : en.elite ? 3 : 1 });
  if (rnd() < (en.elite || en.boss ? 1 : .22)) G.drop(en.x + (rnd() - .5) * 60, en.y + (rnd() - .5) * 40, { stack: pick(Z.mat), n: 1 + (en.boss ? 3 : 0) });
  if (rnd() < (en.boss ? 1 : en.elite ? .25 : .02)) G.drop(en.x, en.y + 20, { stack: 'MTL_ASC_DI', n: en.boss ? 1 + (rnd() < .4 ? 1 : 0) : 1 });
  if (rnd() < (en.boss ? .8 : en.elite ? .3 : .025)) G.drop(en.x, en.y - 10, { stack: en.lv < 15 ? 'MTL_SKILL1' : en.lv < 30 ? 'MTL_SKILL2' : 'MTL_SKILL3', n: 1 });
  if (rnd() < .07 + (en.elite ? .3 : 0) + (en.boss ? 1 : 0)) G.drop(en.x - 20, en.y, { stack: G.randDrug(en.boss ? 2 : en.elite ? 1 : 0), n: en.boss ? 3 : 1 });
  if (rnd() < (en.boss ? 1 : en.elite ? .2 : .03)) G.drop(en.x + 20, en.y, { stack: en.lv < 15 ? 'sprite_exp_card_t1' : en.lv < 30 ? 'sprite_exp_card_t2' : 'sprite_exp_card_t3', n: en.boss ? 3 : 1 });
  if (en.boss && rnd() < .5) G.drop(en.x, en.y + 30, { stack: 'mod_unlock_token', n: 1 });
  // 收藏品：本家基建、人事與尋訪道具（等級越高越容易出高階）
  const cn = en.boss ? 3 : en.elite ? (rnd() < .5 ? 1 : 0) : rnd() < .07 * (1 + st.mf / 200) ? 1 : 0;
  for (let k = 0; k < cn; k++) G.drop(en.x + (rnd() - .5) * 90, en.y + 10 + rnd() * 40, { stack: randCollect(en.lv, en.boss ? 2 : en.elite ? 1 : 0), n: 1 });
  // 地區首領特產（高階素材）
  if (en.boss && Z.bossMat) for (let k = 0; k < 2; k++) G.drop(en.x + (rnd() - .5) * 90, en.y + 20 + rnd() * 30, { stack: pick(Z.bossMat), n: 1 });
  if (en.elite && Z.bossMat && rnd() < .12) G.drop(en.x, en.y + 20, { stack: pick(Z.bossMat), n: 1 });
  if (!en.summon && rnd() < (en.boss ? 1 : en.elite ? .2 : .006)) G.drop(en.x - 30, en.y + 10, { stack: 'outpost_beacon', n: en.boss ? 2 : 1 });
};
G.drop = (x, y, d) => G.drops.push({ x, y, ...d, t: 0, vz: -260 - rnd() * 140, z: 0 });

function updateEnemy(en, dt) {
  const P = G.P, E = en.E;
  if (en.dead) { en.deadT += dt; if (en.deadT > 1.6) { en.gone = true; en.sk?.dispose(); } return; }
  en.flash -= dt; en.slowT -= dt;
  if (en.pressure > 0 && G.t - en.pressureAt > 3) en.pressure = Math.max(0, en.pressure - dt * 18);
  if (en.stun > 0 && en.state === 'wind') { en.state = 'recover'; en.recoverT = .45; }
  if (en.state === 'recover') { en.recoverT -= dt; if (en.recoverT <= 0) en.state = 'idle'; }
  if (en.kx || en.ky) { moveEnt(en, en.kx * dt, en.ky * dt); en.kx *= .82; en.ky *= .82; if (Math.abs(en.kx) + Math.abs(en.ky) < 5) en.kx = en.ky = 0; }
  if (en.stun > 0) { en.stun -= dt; en.sk?.play('Idle'); return; }
  if (!en.ready) return;
  if (en.dashW > 0) { en.dashW -= dt; if (en.dashW <= 0) en.dashT = .38; en.sk?.play('Idle'); return; }
  if (en.dashT > 0) { en.dashT -= dt; moveEnt(en, Math.cos(en.dashA) * 2100 * dt, Math.sin(en.dashA) * 2100 * dt); if (!en.dashHit && dist(en, P) < en.r + P.r + 30) { en.dashHit = 1; if (G.hurtPlayer(en.atk * 1.8, 'phys', en)) P.slowT = 1.2; } en.sk?.play(['Move_Loop', 'Move', 'Run_Loop', 'Run'], true); return; }
  const sz = inSafe(G, en.x, en.y); if (sz) { const a = Math.atan2(en.y - (sz.y + .5) * TILE, en.x - (sz.x + .5) * TILE); moveEnt(en, Math.cos(a) * 300 * dt, Math.sin(a) * 300 * dt); en.aggro = false; en.hx = (sz.x + .5) * TILE + Math.cos(a) * (SAFE_R + 3) * TILE; en.hy = (sz.y + .5) * TILE + Math.sin(a) * (SAFE_R + 3) * TILE; return; }
  const pSafe = inSafe(G, P.x, P.y);
  const d = dist(en, P), aggroR = en.boss ? 650 : 420;
  if (E.animal) { if (P.dead || d > 1000) en.aggro = false; }
  else if (!P.dead && !pSafe && (d < aggroR || (en.aggro && d < 900))) en.aggro = true; else if (P.dead || pSafe || d > 1100) en.aggro = false;
  if (E.flee && en.aggro) { en.cd = 9; const a = Math.atan2(en.y - P.y, en.x - P.x) + Math.sin(G.t * 2 + en.hx) * .5; moveEnt(en, Math.cos(a) * E.spd * dt, Math.sin(a) * E.spd * dt); en.ang = a; en.sk?.play(['Move_Loop', 'Move', 'Run_Loop', 'Run'], true); return; }
  const leash = Math.hypot(en.x - en.hx, en.y - en.hy);
  if (leash > (en.boss ? 650 : 900)) { en.aggro = false; en.hp = Math.min(en.maxHp, en.hp + en.maxHp * dt * .3); }
  en.cd -= dt; en.mcd -= dt;
  const spd = E.spd * (en.affix === '迅捷' ? 1.5 : 1) * (en.slowT > 0 ? .5 : 1);
  let mvx = 0, mvy = 0;
  if (en.aggro) {
    if (en.boss && en.mcd <= 0 && en.state === 'idle') { bossMech(en); en.mcd = en.E.mech === 'frstar' ? 5 : en.E.mech === 'charge' ? 4.5 : 6; if (en.dashW > 0) return; }
    const reach = E.range || (en.r + P.r + 26);
    if (d > reach * .98) en.chase = true; else if (d < reach * .82) en.chase = false;
    if (E.range) { if (d < reach * .45) en.back = true; else if (d > reach * .62) en.back = false; }
    if (en.chase) { mvx = (P.x - en.x) / Math.max(1, d); mvy = (P.y - en.y) / Math.max(1, d); }
    else if (E.range && en.back) { mvx = -(P.x - en.x) / Math.max(1, d); mvy = -(P.y - en.y) / Math.max(1, d); }
    if (en.style.flank && en.cd > .2 && d > reach && d < 260) { const side = Math.sin(en.hx) >= 0 ? 1 : -1, dx = mvx, dy = mvy; mvx += -dy * .7 * side; mvy += dx * .7 * side; }
    if (E.range && d > reach * .45 && d < reach && en.cd > .2) { const a = Math.atan2(P.y - en.y, P.x - en.x) + Math.PI / 2, side = Math.sin(en.hx) >= 0 ? 1 : -1; mvx = Math.cos(a) * .55 * side; mvy = Math.sin(a) * .55 * side; }
    if (d <= reach && en.cd <= 0 && en.state === 'idle') {
      en.state = 'wind'; en.windT = en.windMax = en.style.wind; en.ang = Math.atan2(P.y - en.y, P.x - en.x);
      en.targetX = P.x; en.targetY = P.y; en.sk?.play('Attack', false, 1, ['Idle', 'Default']);
    }
  } else if (leash > 30 && en.wander <= 0) { mvx = (en.hx - en.x) / leash; mvy = (en.hy - en.y) / leash; }
  else { en.wander -= dt; if (en.wander < -2.5) { en.wander = 1 + rnd() * 1.2; en.wa = rnd() * 6.28; } if (en.wander > 0) { mvx = Math.cos(en.wa) * .4; mvy = Math.sin(en.wa) * .4; } }
  if (en.state === 'wind') {
    en.windT -= dt;
    if (en.windT <= 0) {
      en.state = 'recover'; en.recoverT = en.style.recovery; en.cd = en.recoverT + (E.fast ? .55 : .9) + rnd() * .3;
      if (!en.aggro || P.dead || pSafe) return;
      if (en.style.caster || E.aoe) {
        G.tele.push({ x: en.targetX, y: en.targetY, R: E.aoe || 82, t: 0, d: .6, dmg: en.atk, type: en.style.caster ? 'arts' : 'phys', c: en.style.caster ? '180,100,255' : '255,150,60', src: en, slow: E.slow });
      } else if (E.range) {
        const sp = 500, shots = en.elite ? 3 : 1;
        for (let i = 0; i < shots; i++) { const a = en.ang + (i - (shots - 1) / 2) * .2;
          G.projs.push({ own: 'e', src: en, x: en.x, y: en.y - 50, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: E.range / sp + .4, dmg: en.atk, type: 'phys', r: 9, c: E.proj, slow: E.slow || en.affix === '冰霜' });
        }
      } else if (inArc(en, P, en.ang, en.r + P.r + 46, en.style.arc)) {
        const hit = G.hurtPlayer(en.atk * (en.style.heavy ? 1.2 : 1), 'phys', en);
        if (hit && en.affix === '吸血') en.hp = Math.min(en.maxHp, en.hp + en.atk);
        if (hit && en.affix === '冰霜') P.slowT = 1.5;
      }
    }
  } else if (en.state === 'recover') { en.sk?.play(['Idle', 'Default']);
  } else if (mvx || mvy) {
    // 敵人互相推開
    for (const o of G.enemies) { if (o === en || o.dead) continue; const dd = dist(o, en); if (dd < en.r + o.r && dd > 0) { mvx += (en.x - o.x) / dd * .6; mvy += (en.y - o.y) / dd * .6; } }
    moveEnt(en, mvx * spd * dt, mvy * spd * dt); en.idleT = 0;
    // 朝向平滑轉動，避免推擠時角度亂跳
    const want = Math.atan2(mvy, mvx), diff = ((want - (en.ang || 0) + Math.PI * 3) % (Math.PI * 2)) - Math.PI; en.ang = (en.ang || 0) + diff * Math.min(1, dt * 10);
    en.sk?.play(['Move_Loop', 'Move', 'Run_Loop', 'Run'], true);
  } else if (en.sk && !en.sk.cur.endsWith('#') && (en.idleT = (en.idleT || 0) + dt) > .18) en.sk.play(['Idle', 'Default']);
}
function bossMech(en) {
  const P = G.P, m = en.E.mech;
  if (m === 'skulsr') { // 碎骨：投擲燃燒瓶（三處延遲爆炸）
    for (let i = 0; i < 4; i++) { const x = P.x + (rnd() - .5) * 260, y = P.y + (rnd() - .5) * 200; G.tele.push({ x, y, R: 95, t: 0, d: 1.2, dmg: en.atk * 1.3, type: 'phys', c: '255,110,40', src: en, burn: true }); }
    G.msg(en.E.mmsg || '碎骨投出了燃燒瓶！', '#ff9b3d');
  } else if (m === 'mephi') { // 梅菲斯特：召喚源石蟲並治療周圍
    for (let i = 0; i < 4; i++) G.spawnEnemy(en.E.summon || 'enemy_1007_slime', en.x + (rnd() - .5) * 200, en.y + (rnd() - .5) * 200, en.lv - 2, { summon: 1 }).aggro = true;
    G.tele.push({ x: en.x, y: en.y, R: 220, t: 0, d: 1.4, dmg: en.atk * 1.1, type: 'arts', c: '255,80,160', src: en });
    G.msg(en.E.mmsg || '梅菲斯特召喚了源石蟲！', '#ff5fa0');
  } else if (m === 'charge') { // 血騎士：預告直線後高速衝鋒，撞到會被擊飛；接著留下血色斬痕
    const a = Math.atan2(P.y - en.y, P.x - en.x), L = 820; en.dashA = a; en.dashW = .85; en.dashHit = 0; en.state = 'idle';
    for (let i = 1; i <= 8; i++) G.tele.push({ x: en.x + Math.cos(a) * L * i / 8, y: en.y + Math.sin(a) * L * i / 8, R: 62, t: 0, d: .85, dmg: 0, type: 'phys', c: '220,40,50', src: en });
    G.tele.push({ x: en.x + Math.cos(a) * L, y: en.y + Math.sin(a) * L, R: 170, t: 0, d: 1.5, dmg: en.atk * 1.3, type: 'phys', c: '200,30,40', src: en });
    G.msg(en.E.mmsg || '騎士準備衝鋒！', '#ff5a5a');
  } else if (m === 'frstar') { // 霜星：冰環與冰柱
    const ring = rnd() < .5;
    if (ring) G.tele.push({ x: en.x, y: en.y, R: 300, t: 0, d: 1.5, dmg: en.atk * 1.5, type: 'arts', c: '150,230,255', src: en, slow: true });
    else for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28; G.tele.push({ x: P.x + Math.cos(a) * 130, y: P.y + Math.sin(a) * 100, R: 80, t: 0, d: 1.1 + i * .08, dmg: en.atk * 1.2, type: 'arts', c: '150,230,255', src: en, slow: true }); }
    G.msg(en.E.mmsg || '霜星正在凝聚寒氣……', '#aef4ff');
  }
}

// 出怪管理
function managePacks(dt) {
  const P = G.P, W_ = G.world;
  W_.packs.forEach((pk, i) => {
    const s = G.packState[i]; const px = (pk.x + .5) * TILE, py = (pk.y + .5) * TILE; const d = Math.hypot(px - P.x, py - P.y);
    if (s.alive) {
      const mine = G.enemies.filter(e => e.pack === i);
      if (!mine.some(e => !e.dead)) { s.alive = false; s.cd = 90 + rnd() * 40; }
      else if (d > 2300 && !mine.some(e => e.aggro)) { mine.forEach(e => { e.gone = true; e.sk?.dispose(); }); s.alive = false; s.cd = 0; }
    } else {
      s.cd -= dt;
      if (s.cd <= 0 && d < 1500 && d > 700 && G.enemies.length < 36) {
        s.alive = true; const Z = ZONES[pk.z];
        const n = pk.elite ? 2 : 2 + Math.floor(rnd() * 3);
        if (pk.elite) G.spawnEnemy(pick(Z.elite), px, py, pk.lv + 1, { elite: true, pack: i });
        for (let k = 0; k < n; k++) G.spawnEnemy(pick(Z.pool), px + (rnd() - .5) * 180, py + (rnd() - .5) * 140, pk.lv + (rnd() < .3 ? 1 : 0), { pack: i });
      }
    }
  });
  BOSSES.forEach((b, i) => {
    const s = G.bossState[i]; const px = (b.x + .5) * TILE, py = (b.y + .5) * TILE; const d = Math.hypot(px - P.x, py - P.y);
    if (!s.alive) { s.cd -= dt; if (s.cd <= 0 && d < 1300) { s.alive = true; const Z = ZONES[b.zone]; const kills = G.S.bossKills[Z.boss] || 0; G.spawnEnemy(Z.boss, px, py, Z.lv[1] + 2 + Math.min(15, kills * 2), { bossIdx: i }); } }
    else { const en = G.enemies.find(e => e.bossIdx === i && !e.dead); if (en && d > 2600) { en.gone = true; en.sk?.dispose(); s.alive = false; s.cd = 0; } }
  });
  // 野外狩獵物
  W_.herds.forEach((hd, i) => {
    const s = G.herdState[i]; const px = (hd.x + .5) * TILE, py = (hd.y + .5) * TILE; const d = Math.hypot(px - P.x, py - P.y);
    if (s.alive) {
      const mine = G.enemies.filter(e => e.herd === i);
      if (!mine.some(e => !e.dead)) { s.alive = false; s.cd = 70 + rnd() * 50; }
      else if (d > 2300) { mine.forEach(e => { e.gone = true; e.sk?.dispose(); }); s.alive = false; s.cd = 0; }
    } else {
      s.cd -= dt;
      if (s.cd <= 0 && d < 1500 && d > 650 && G.enemies.length < 60 && !inSafe(G, px, py)) {
        s.alive = true; const Z = ZONES[hd.z];
        if (hd.big) G.spawnEnemy(pick(Z.bigAnimals), px, py, hd.lv + 2, { herd: i });
        const n = 2 + Math.floor(rnd() * 3), kind = pick(Z.animals);
        for (let k = 0; k < n; k++) G.spawnEnemy(rnd() < .75 ? kind : pick(Z.animals), px + (rnd() - .5) * 200, py + (rnd() - .5) * 160, hd.lv, { herd: i });
      }
    }
  });
  G.enemies = G.enemies.filter(e => !e.gone);
}

// ───────── 家園：農田、料理、獸欄；補給箱；捕獲 ─────────
const near = (tx, ty, r = 100) => Math.hypot((tx + .5) * TILE - G.P.x, (ty + .5) * TILE - G.P.y) < r;
G.homeSpot = () => PLOTS.some(p => near(p.x, p.y, 120)) || near(KITCHEN.x, KITCHEN.y, 130) || (G.P.x > PEN.x0 * TILE - 60 && G.P.x < (PEN.x1 + 1) * TILE + 60 && G.P.y > PEN.y0 * TILE - 60 && G.P.y < (PEN.y1 + 1) * TILE + 60);
G.plotReady = i => { const p = G.S.plots[i]; return p && (Date.now() - p.t0) / 1000 >= CROPS[p.crop].grow; };
G.plant = (i, crop) => { const S = G.S; if (S.plots[i] || !(S.stack['seed_' + crop] > 0)) return false; S.stack['seed_' + crop]--; S.plots[i] = { crop, t0: Date.now() }; return true; };
G.harvest = i => { const S = G.S, p = S.plots[i]; if (!p || !G.plotReady(i)) return 0; const [a, b] = CROPS[p.crop].yield; const n = a + Math.floor(rnd() * (b - a + 1)); G.addStack(p.crop, n); if (rnd() < .25) G.addStack('seed_' + p.crop, 1); S.plots[i] = null; return n; };
G.harvestAll = () => { let n = 0; PLOTS.forEach((_, i) => n += G.harvest(i)); if (n) { G.msg(`收成 ${n} 份作物`, '#6dff8f'); G.sfx('loot'); } return n; };
G.plantAt = (i, crop) => G.plant(i, crop);
G.plantAll = crop => { let n = 0; PLOTS.forEach((_, i) => { if (G.plant(i, crop)) n++; }); return n; };
G.canCook = id => G.has(FOODS[id].need);
G.cook = (id, n = 1) => { let k = 0; while (k < n && G.canCook(id)) { G.pay(FOODS[id].need); G.addStack(id, 1); k++; } if (k) { G.sfx('level'); G.msg(`做好了 ${FOODS[id].name} ×${k}`, '#ffd35a'); } return k; };
G.eatFood = id => { const f = FOODS[id]; G.buffs = G.buffs.filter(b => !b.food); G.buffs.push({ id, name: f.name, until: G.t + 600, food: 1, ...f.buff }); G.refreshStats(); };
// 獸欄：每 5 分鐘（現實時間）產出一次，最多累積 6 次
G.PET_PERIOD = 300000;
G.petReady = p => Math.min(6, Math.floor((Date.now() - p.t) / G.PET_PERIOD));
G.penCollect = () => {
  const got = {}; for (const p of G.S.pets) { const n = G.petReady(p); if (!n) continue; const A = ANIMALS[p.id]; const lv = 1 + (p.love || 0) / 200; for (let k = 0; k < n + (p.fed ? 1 : 0); k++) for (const [m, c, pr = .85] of A.out) if (rnd() < Math.min(1, pr * lv)) got[m] = (got[m] || 0) + c; p.t += n * G.PET_PERIOD; p.fed = 0; }
  for (const [k, v] of Object.entries(got)) G.addStack(k, v); return got;
};
G.feedPet = i => { const p = G.S.pets[i]; if (!p || p.fed || !(G.S.stack.feed > 0)) return false; G.S.stack.feed--; p.fed = 1; p.love = Math.min(100, (p.love || 0) + 10); return true; };
G.releasePet = i => { G.S.pets.splice(i, 1); G.syncPets(); };
G.syncPets = () => {
  G.petEnts ||= [];
  while (G.petEnts.length > G.S.pets.length) { const e = G.petEnts.pop(); e.sk?.dispose(); }
  G.S.pets.forEach((p, i) => {
    let e = G.petEnts[i];
    if (e && e.id === p.id) return;
    if (e) e.sk?.dispose();
    const A = ANIMALS[p.id];
    e = G.petEnts[i] = { id: p.id, x: (PEN.x0 + 1 + rnd() * (PEN.x1 - PEN.x0 - 2)) * TILE, y: (PEN.y0 + 1 + rnd() * (PEN.y1 - PEN.y0 - 2)) * TILE, ang: 0, wt: 0 };
    animalFit(`assets/animal/${A.spine}/`, A.spine).then(fit => G.atlas.create(`assets/animal/${A.spine}/`, A.spine, { fit, anim: ['Idle', 'Default'] })).then(sk => { if (G.petEnts[i] === e) e.sk = sk; else sk.dispose(); }).catch(() => { });
  });
};
function updatePets(dt) {
  for (const e of G.petEnts || []) {
    e.wt -= dt;
    if (e.wt <= 0) { e.wt = 2 + rnd() * 4; e.move = rnd() < .55; e.ang = rnd() * 6.28; }
    if (e.move) { const nx = e.x + Math.cos(e.ang) * 50 * dt, ny = e.y + Math.sin(e.ang) * 50 * dt; if (nx > (PEN.x0 + .6) * TILE && nx < (PEN.x1 + .4) * TILE && ny > (PEN.y0 + .6) * TILE && ny < (PEN.y1 + .4) * TILE) { e.x = nx; e.y = ny; } else e.ang += Math.PI; e.sk?.play(['Move_Loop', 'Move', 'Run_Loop'], true, .8); }
    else e.sk?.play(['Idle', 'Default'], true);
  }
}
G.capture = level => {
  const P = G.P;
  const t = G.enemies.filter(e => e.E.animal && !e.dead && e.ready && dist(e, P) < 260).sort((a, b) => dist(a, P) - dist(b, P))[0];
  if (!t) { G.msg('附近沒有可以捕獲的狩獵物', '#ff9b3d'); return; }
  // G 鍵（level 0）：大型狩獵物或沒有普通籠時自動用高級捕獵籠
  if (!level) level = ANIMALS[t.id].big || !(G.S.stack.cage > 0) ? 2 : 1;
  const cid = level === 2 ? 'cage2' : 'cage';
  if (!(G.S.stack[cid] > 0)) { G.msg(`沒有${CONSUM[cid].name}了`, '#ff9b3d'); return; }
  if (G.S.pets.length >= G.S.penCap) { G.msg(`獸欄已滿（${G.S.penCap} 隻），先回家園放生或擴建`, '#ff9b3d'); return; }
  const A = ANIMALS[t.id];
  if (A.big && level < 2) { G.msg('大型狩獵物需要高級捕獵籠', '#ff9b3d'); return; }
  G.S.stack[cid]--;
  const ch = Math.min(.95, (1 - t.hp / t.maxHp) * .85 + (level === 2 ? .35 : .12)) * A.cap;
  G.fx.push({ k: 'ring', x: t.x, y: t.y, R: 120, t: 0, d: .5, c: '#7fd4ff' });
  if (rnd() < ch) { t.dead = true; t.deadT = 1.2; t.gone = true; t.sk?.dispose(); G.S.pets.push({ id: t.id, t: Date.now(), fed: 0, love: 0 }); G.syncPets(); G.sfx('level'); G.msg(`捕獲成功！${A.name}已送往家園獸欄`, '#6dff8f'); G.fx.push({ k: 'levelup', x: t.x, y: t.y, t: 0, d: 1 }); }
  else { t.aggro = true; G.sfx('hurt'); G.msg(`捕獲失敗（成功率 ${Math.round(ch * 100)}%）——先把牠打虛弱一點`, '#ff9b3d'); }
};
// 補給箱：開啟後 10 分鐘重新補充
G.chestOpen = i => { const t = G.S.chests[i]; return t && Date.now() - t < 600000; };
G.openChest = i => {
  const c = G.world.chests[i]; if (!c || G.chestOpen(i)) return;
  G.S.chests[i] = Date.now(); const x = (c.x + .5) * TILE, y = (c.y + .5) * TILE, Z = ZONES[c.z];
  G.drop(x, y + 30, { gold: Math.round((20 + c.lv * 8) * (c.rare ? 3 : 1) * (1 + G.st.gold / 100)) });
  for (let k = 0; k < (c.rare ? 4 : 2); k++) G.drop(x + (rnd() - .5) * 80, y + 40 + rnd() * 30, { stack: pick(Z.mat), n: 1 + Math.floor(rnd() * 2) });
  G.drop(x - 40, y + 40, { stack: rnd() < .5 ? G.randDrug(1) : pick(['cage', 'cage', 'feed', 'seed_rice', 'seed_pepper', 'seed_mushroom', 'seed_flax']), n: 1 + Math.floor(rnd() * 2) });
  if (rnd() < (c.rare ? 1 : .45)) G.drop(x + 40, y + 40, { item: G.makeItem(c.lv + 1, c.rare ? 2 + (rnd() < .25 ? 1 : 0) + (rnd() < .04 ? 1 : 0) : (rnd() < .4 ? 2 : 1)) });
  if (c.rare && rnd() < .5) G.drop(x, y + 60, { stack: pick(['MTL_ASC_DI', 'mod_unlock_token', 'DIAMOND_SHD', 'shard', 'cage2']), n: 1 });
  for (let k = 0; k < (c.rare ? 3 : 1); k++) G.drop(x + (rnd() - .5) * 100, y + 50 + rnd() * 30, { stack: randCollect(c.lv, c.rare ? 1 : 0), n: 1 + (rnd() < .3 ? 1 : 0) });
  G.sfx('loot'); G.msg(c.rare ? '打開了稀有補給箱！' : '打開了補給箱', c.rare ? '#ffb52e' : '#7fd4ff');
};

// ───────── 主迴圈 ─────────
let last = performance.now();
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  G.step(dt);
  // 暫停面板的背景只在進入、縮放尺寸或角色快照完成時重畫。
  if (!document.hidden && (!G.paused || !G._renderPaused || R.dirty)) G.render();
  G._renderPaused = G.paused;
  requestAnimationFrame(loop);
}
G.step = dt => {
  if (G.paused || document.hidden) return;
  G.t += dt; const P = G.P, st = G.st;
  // 增益到期
  const nb = G.buffs.filter(b => b.until > G.t); if (nb.length !== G.buffs.length) { G.buffs = nb; G.refreshStats(); }
  if (P.dead) { P.dead -= dt; if (P.dead <= 0) G.respawn(); }
  else {
    P.atkCd -= dt; P.dodgeCd -= dt; P.iframe -= dt; P.act -= dt; P.undyingCd -= dt; P.slowT = (P.slowT || 0) - dt; P.hurtT = (P.hurtT || 0) - dt;
    for (let i = 0; i < 3; i++) P.skillCd[i] -= dt;
    for (const k in P.potCd) P.potCd[k] -= dt;
    P.sp = Math.min(100, P.sp + st.spRegen * dt);
    P.hp = Math.min(st.maxHp, P.hp + (st.regen + st.maxHp * st.regenp / 100) * dt);
    if (P.hot && P.hot.until > G.t) P.hp = Math.min(st.maxHp, P.hp + P.hot.per * dt);
    const ix = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0) + G.joy.x, iy = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0) - G.joy.y, ax = R.camAxes();
    const mx = ax.rx * ix + ax.fx * iy, my = ax.ry * ix + ax.fy * iy;
    if (P.dodgeT > 0) { P.dodgeT -= dt; moveEnt(P, P.dvx * dt, P.dvy * dt); G.fx.push({ k: 'after', x: P.x, y: P.y, t: 0, d: .2 }); }
    else if (mx || my) {
      const l = Math.hypot(mx, my); const sp = st.move * (P.slowT > 0 ? .55 : 1) * (P.act > 0 ? .45 : mouse.down ? .8 : 1);
      moveEnt(P, mx / l * sp * dt, my / l * sp * dt); if (P.act <= 0 && !mouse.down) { P.ang = Math.atan2(my, mx); P.aimX = mx / l; P.aimY = my / l; P.face = playerFacing(P.face, mx, my); } P.moving = true;
    } else P.moving = false;
    if (mouse.down && !G.ui?.blocking) G.attack();
  }
  const actions = G.actions; G.actions = [];
  const pending = drainActions(actions, G.t, a => !P.dead && a.op === G.S.op && a.epoch === (G.actionEpoch || 0) && (a.serial === null || a.serial === P.attackSerial));
  G.actions.push(...pending);
  // 精靈切換：移動時用基建小人（有走路動畫），戰鬥時用戰鬥模型
  if (P.battle && P.walk) {
    const walk = P.moving && P.act <= 0 && !P.dead && !mouse.down;
    P.walk.visible = walk; P.battle.visible = !walk;
    if (!walk && !P.dead && P.battle.cur === (P.battle.find('Die') || '')) P.battle.play('Idle');
  }
  // 敵人
  for (const en of G.enemies) updateEnemy(en, dt);
  G._packElapsed = (G._packElapsed || 0) + dt; if (G._packElapsed >= .2) { managePacks(G._packElapsed); G._packElapsed = 0; }
  // 投射物
  for (const p of G.projs) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
    if (solid(G.world, p.x, p.y + 50) && p.own === 'e') p.life = 0;
    if (p.own === 'p') { for (const e of G.enemies) { if (e.dead || !e.ready || p.hit.has(e)) continue; if (Math.hypot(e.x - p.x, e.y - 50 - p.y) < e.r + p.r + 10) { p.hit.add(e); G.dealToEnemy(e, p.dmg, p.type, { kb: 80, impact: p.impact }); G.fx.push({ k: 'pop', x: p.x, y: p.y, t: 0, d: .25, c: p.c }); if (p.pierce-- <= 0) { p.life = 0; break; } } } }
    else if (!P.dead && Math.hypot(P.x - p.x, P.y - 50 - p.y) < P.r + p.r + 6) {
      p.life = 0; if (p.aoe) G.tele.push({ x: P.x, y: P.y, R: p.aoe, t: .55, d: .6, dmg: p.dmg * .8, type: 'arts', c: '255,110,40', src: p.src });
      else { const hit = G.hurtPlayer(p.dmg, p.type, p.src); if (hit && p.slow) P.slowT = 1.5; }
      G.fx.push({ k: 'pop', x: p.x, y: p.y, t: 0, d: .25, c: p.c });
    }
  }
  G.projs = G.projs.filter(p => p.life > 0);
  // 地面預警
  for (const t of G.tele) { t.t += dt; if (t.t >= t.d && !t.done) { t.done = true; G.fx.push({ k: 'ring', x: t.x, y: t.y, R: t.R, t: 0, d: .35, c: `rgb(${t.c})` }); if (t.dmg > 0 && dist(t, P) < t.R + P.r * .5) { const hit = G.hurtPlayer(t.dmg, t.type, t.src); if (hit && t.slow) P.slowT = 2; } } }
  G.tele = G.tele.filter(t => t.t < t.d + .05);
  // 掉落物
  for (const d of G.drops) {
    d.t += dt; if (d.z < 0 || d.vz < 0) { d.vz += 900 * dt; d.z += d.vz * dt; if (d.z > 0) { d.z = 0; d.vz = 0; } }
    const dd = dist(d, P);
    if (d.t > .5 && dd < (d.gold ? 160 : 90) && !P.dead) {
      if (d.gold) { d.x += (P.x - d.x) * dt * 10; d.y += (P.y - d.y) * dt * 10; if (dd < 30) { G.S.gold += d.gold; d.taken = 1; G.sfx('loot'); } }
      else if (d.stack) { G.addStack(d.stack, d.n); d.taken = 1; G.sfx('loot'); G.msg(`獲得 ${(MATS[d.stack] || CONSUM[d.stack]).name} ×${d.n}`, RAR[(MATS[d.stack]?.r) || 0].c); }
      else if (d.item && dd < 70) { if (G.addItem(d.item)) { d.taken = 1; G.sfx('loot'); G.msg(`拾取 ${RAR[d.item.rar].name}裝備：${d.item.name}`, RAR[d.item.rar].c); } else d.t = -2; }
    }
  }
  G.drops = G.drops.filter(d => !d.taken && d.t < 240);
  // 傳送點解鎖
  for (const w of WAYPOINTS) if (!w.outpost && !G.S.wp[w.id] && Math.hypot((w.x + .5) * TILE - P.x, (w.y + .5) * TILE - P.y) < 160) { G.S.wp[w.id] = 1; G.msg(`啟用傳送信標：${w.name}`, '#7fd4ff'); G.sfx('level'); }
  // 雜項
  for (const f of G.fx) f.t += dt; G.fx = G.fx.filter(f => f.t < f.d);
  for (const t of G.texts) t.t += dt; G.texts = G.texts.filter(t => t.t < (t.label ? 1.4 : .9));
  if (G.npcs && !G.S.intro && G.nearNpc()) { }
  checkStory();
  updatePets(dt);
  G.atlas.update(dt);
  G.zone = zoneIndexAt(P.x / TILE, P.y / TILE);
  if (G.zone !== G._lastZone) { G._lastZone = G.zone; G.zoneBanner = { name: ZONES[G.zone].name, lv: ZONES[G.zone].lv, t: G.t }; }
  G.ui?.tick(dt);
};

G.render = () => { R.render(); const now = performance.now(); if (!G._minimapAt || now - G._minimapAt >= 100) { G.drawMinimap(); G._minimapAt = now; } };
G.img = src => { const i = new Image(); i.src = src; return i; };

// ───────── 小地圖 ─────────
G.buildMinimap = () => {
  const c = document.createElement('canvas'); c.width = W * 2; c.height = H * 2; const g = c.getContext('2d'); const w = G.world;
  const hx = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)], zc = ZONES.map(z => hx(z.ground[0])), rgb = (a, k) => `rgb(${a[0] * k | 0},${a[1] * k | 0},${a[2] * k | 0})`;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const b = w.block[y * W + x]; const z = w.zone[y * W + x]; g.fillStyle = b === 2 ? (z === 3 ? '#9fc6de' : z === 6 ? '#24414c' : z === 7 ? '#4a8a7a' : '#2f5d74') : rgb(zc[z] || zc[0], b ? .5 : .9); g.fillRect(x * 2, y * 2, 2, 2); }
  g.fillStyle = 'rgba(200,170,110,.6)'; for (const p of w.roadPts) g.fillRect(p.x * 2, p.y * 2, 2, 2);
  G.minimap = c;
};
G.drawMinimap = () => {
  const mm = document.getElementById('minimap'); if (!mm) return; const g = mm.getContext('2d'), S = 180, P = G.P;
  g.clearRect(0, 0, S, S); g.save(); g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 2, 0, 7); g.clip();
  g.fillStyle = '#0d0f12'; g.fillRect(0, 0, S, S);
  const sc = 1.6, px = P.x / TILE * 2, py = P.y / TILE * 2, C2 = Math.SQRT1_2;
  // 等角方向：與主畫面相同，世界 x 往右下、y 往左下
  g.save(); g.translate(S / 2, S / 2); g.transform(sc * C2 * 1.25, sc * C2 * .62, -sc * C2 * 1.25, sc * C2 * .62, 0, 0); g.drawImage(G.minimap, -px, -py);
  g.fillStyle='#8dd6a7'; const herbNow=Date.now(); for(const h of G.herbPatches || []) { const last=G.S.harvestedHerbs?.[h.key]||0; if(last&&herbNow-last<HERB_REGROW)continue; if(Math.hypot(h.x-P.x,h.y-P.y)<3400) g.fillRect((h.x-P.x)/TILE*2-1,(h.y-P.y)/TILE*2-1,2,2); }
  for (const e of G.enemies) { if (e.dead) continue; g.fillStyle = e.boss ? '#ff3a2a' : e.elite ? '#ffb030' : '#e85a4a'; g.fillRect((e.x - P.x) / TILE * 2 - 1, (e.y - P.y) / TILE * 2 - 1, e.boss ? 4 : 2, e.boss ? 4 : 2); }
  for (const o of OUTPOSTS) { if (WAYPOINTS.some(w => w.id === o.id)) continue; g.fillStyle = G.S.wp[o.id] ? '#6dff8f' : '#777'; g.beginPath(); g.moveTo(o.x * 2 - px, o.y * 2 - py - 4); g.lineTo(o.x * 2 - px + 4, o.y * 2 - py + 3); g.lineTo(o.x * 2 - px - 4, o.y * 2 - py + 3); g.fill(); }
  for (const w of WAYPOINTS) { g.fillStyle = G.S.wp[w.id] ? '#7fd4ff' : '#888'; g.fillRect(w.x * 2 - px - 2, w.y * 2 - py - 2, 4, 4); }
  BOSSES.forEach(b => { g.strokeStyle = '#ff5a4a'; g.lineWidth = 1; g.beginPath(); g.arc(b.x * 2 - px, b.y * 2 - py, 4, 0, 7); g.stroke(); });
  for (const n of G.npcs || []) { g.fillStyle = '#ffd35a'; g.fillRect((n.x - P.x) / TILE * 2 - 1, (n.y - P.y) / TILE * 2 - 1, 2, 2); }
  g.restore();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(S / 2, S / 2, 3.5, 0, 7); g.fill();
  g.restore();
};
