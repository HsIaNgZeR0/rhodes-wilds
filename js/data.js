import { HERBS, REAGENTS, INTERMEDIATES, BREW_POTIONS } from './brewing.js';
// 遊戲資料：幹員、技能、敵人、區域、道具、詞條、天賦
export const TILE = 64;
export const IC = n => `assets/icon/${n}.png`;

// ───────── 幹員（技能名稱與圖示取自官方 skill_table） ─────────
export const OPS = {
  char_002_amiya: { name: '阿米婭', cls: '術師', type: 'arts', range: 340, interval: .85, proj: { speed: 720, color: '#7fd4ff', r: 9 },
    mod: { atk: 1.0, hp: .9, def: .8, res: 15 }, desc: '遠程法術攻擊，造成法術傷害（無視防禦，受法抗減免）。',
    skills: [
      { id: 'sk_skcom_magic_rage', name: '戰術詠唱·γ型', sp: 30, dur: 12, kind: 'buff', aspd: .9, text: '12 秒內攻擊速度大幅提升' },
      { id: 'sk_skchr_amiya_2', name: '精神爆發', sp: 45, dur: 8, kind: 'burst', text: '8 秒內每次攻擊改為 5 連發，隨機射向範圍內敵人' },
      { id: 'sk_skchr_amiya_3', name: '奇美拉', sp: 60, dur: 10, kind: 'chimera', atk: 1.6, text: '10 秒內攻擊力 +160%、攻擊範圍擴大、造成真實傷害' }] },
  char_010_chen: { name: '陳', cls: '近衛', type: 'phys', range: 120, arc: 1.9, interval: .62,
    mod: { atk: 1.05, hp: 1.1, def: 1.1, res: 5 }, desc: '近戰揮砍，可同時攻擊前方多名敵人。',
    skills: [
      { id: 'sk_skchr_chen_1', name: '鞘擊', sp: 8, kind: 'dash', mult: 2.6, stun: 1.6, text: '向前突進，以刀鞘造成 260% 物理傷害並暈眩' },
      { id: 'sk_skchr_chen_2', name: '赤霄·拔刀', sp: 22, kind: 'cone', mult: 3.4, hits: 2, text: '對前方大範圍造成兩段 340% 傷害（物理＋法術）' },
      { id: 'sk_skchr_chen_3', name: '赤霄·絕影', sp: 40, kind: 'flurry', mult: 1.4, hits: 10, text: '對周圍最近的敵人發動 10 次連續斬擊' }] },
  char_102_texas: { name: '德克薩斯', cls: '先鋒', type: 'phys', range: 105, arc: 1.5, interval: .48,
    mod: { atk: .9, hp: 1.0, def: 1.0, res: 0, move: 1.1 }, desc: '出手極快的近戰，擅長聚怪後用劍雨清場。',
    skills: [
      { id: 'sk_skcom_charge_cost', name: '衝鋒號令·γ型', sp: 20, dur: 6, kind: 'charge', text: '立即回復 25 技力，6 秒內移動速度 +40%' },
      { id: 'sk_skchr_texas_2', name: '劍雨', sp: 32, kind: 'rain', mult: 2.2, stun: 2, text: '對周圍所有敵人造成兩次 220% 法術傷害並暈眩' }] },
  char_263_skadi: { name: '斯卡蒂', cls: '近衛', type: 'phys', range: 135, arc: 1.3, interval: 1.15, heavy: true,
    mod: { atk: 1.45, hp: 1.15, def: .9, res: 0 }, desc: '慢而沉重的大劍，單擊傷害極高。',
    skills: [
      { id: 'sk_skcom_quickattack', name: '迅捷打擊·γ型', sp: 25, dur: 15, kind: 'buff', atk: .45, aspd: .45, text: '15 秒內攻擊力 +45%、攻擊速度提升' },
      { id: 'sk_skchr_skadi_2', name: '躍浪擊', sp: 30, dur: 15, kind: 'buff', atk: 1.0, text: '15 秒內攻擊力 +100%' },
      { id: 'sk_skchr_skadi_3', name: '涌潮悲歌', sp: 60, dur: 15, kind: 'tide', atk: .8, text: '15 秒內攻擊力 +80%，每次攻擊掀起浪潮打擊周圍' }] },
};
export const OP_IDS = Object.keys(OPS);
export const ELITE_REQ = [{ lv: 20, gold: 6000, mats: { MTL_ASC_DI: 2, MTL_SL_G2: 8 } }, { lv: 40, gold: 30000, mats: { MTL_ASC_DI: 6, MTL_SL_IRON3: 6, MTL_SL_RMA7012: 4 } }];
export const SKILL_LV = l => [{}, { MTL_SKILL1: 2 }, { MTL_SKILL1: 4 }, { MTL_SKILL2: 3 }, { MTL_SKILL2: 5 }, { MTL_SKILL3: 3 }, { MTL_SKILL3: 6 }][l];

// ───────── 敵人（Spine 與名稱為官方，數值為本作） ─────────
// t: melee/ranged/caster；flip: 模型預設朝向
export const ENEMIES = {
  enemy_1007_slime: { name: '源石蟲', t: 'melee', hp: 1, atk: .7, def: .3, spd: 70, r: 20, fit: 70, xp: .6 },
  enemy_1000_gopro: { name: '獵狗', t: 'melee', hp: .9, atk: .9, def: .3, spd: 150, r: 24, fit: 90, xp: .8 },
  enemy_1002_nsabr: { name: '士兵', t: 'melee', hp: 1.4, atk: 1, def: 1, spd: 85, r: 26, fit: 140, xp: 1 },
  enemy_1003_ncbow: { name: '弩手', t: 'ranged', hp: 1.1, atk: 1.1, def: .6, spd: 80, r: 26, fit: 140, xp: 1.1, range: 330, proj: '#ffb050' },
  enemy_1006_shield: { name: '重裝防禦者', t: 'melee', hp: 3.5, atk: 1.3, def: 3, spd: 55, r: 32, fit: 165, xp: 2.5 },
  enemy_1011_wizard: { name: '術師', t: 'caster', hp: 1, atk: 1.3, def: .4, res: 30, spd: 75, r: 26, fit: 140, xp: 1.3, range: 300, proj: '#c47bff' },
  enemy_1027_mob: { name: '暴徒', t: 'melee', hp: 1.6, atk: 1.2, def: .8, spd: 95, r: 26, fit: 140, xp: 1.1 },
  enemy_1028_mocock: { name: '雞尾酒投擲者', t: 'ranged', hp: 1.1, atk: 1.2, def: .5, spd: 85, r: 26, fit: 140, xp: 1.2, range: 300, proj: '#ff6a2a', aoe: 70 },
  enemy_1014_rogue: { name: '雙持劍士', t: 'melee', hp: 1.5, atk: 1.1, def: .8, spd: 120, r: 26, fit: 145, xp: 1.3, fast: true },
  enemy_1001_bigbo: { name: '大鮑勃', t: 'melee', hp: 6, atk: 1.8, def: 2.5, spd: 60, r: 40, fit: 190, xp: 5 },
  enemy_1064_snsbr: { name: '雪怪小隊', t: 'melee', hp: 1.6, atk: 1.2, def: 1, spd: 90, r: 26, fit: 145, xp: 1.2 },
  enemy_1065_snwolf: { name: '霜牙', t: 'melee', hp: 1.2, atk: 1.1, def: .5, spd: 160, r: 26, fit: 100, xp: 1.1 },
  enemy_1068_snmage: { name: '雪怪術師', t: 'caster', hp: 1.2, atk: 1.4, def: .5, res: 40, spd: 75, r: 26, fit: 145, xp: 1.4, range: 300, proj: '#9be8ff', slow: true },
  enemy_1069_icebrk: { name: '雪怪小隊鑿冰人', t: 'melee', hp: 4, atk: 1.6, def: 2.5, spd: 60, r: 34, fit: 175, xp: 3 },
  enemy_1013_airdrp: { name: '空降兵', t: 'melee', hp: 1.1, atk: 1.1, def: .6, spd: 130, r: 26, fit: 140, xp: 1.1, fast: true },
  enemy_1029_shdsbr: { name: '機動盾兵', t: 'melee', hp: 2.4, atk: 1.1, def: 2, spd: 90, r: 28, fit: 150, xp: 1.6 },
  enemy_1032_katar: { name: '拳刃武士', t: 'melee', hp: 1.5, atk: 1.4, def: 1, spd: 115, r: 26, fit: 145, xp: 1.5, fast: true },
  enemy_1024_mortar: { name: '炮手', t: 'ranged', hp: 1.2, atk: 1.5, def: .7, spd: 65, r: 26, fit: 145, xp: 1.5, range: 380, proj: '#ff8a3a', aoe: 95 },
  enemy_1038_lunmag: { name: '特戰術師', t: 'caster', hp: 1.3, atk: 1.5, def: .6, res: 45, spd: 80, r: 26, fit: 145, xp: 1.6, range: 320, proj: '#7a9bff' },
  enemy_1045_hammer: { name: '粉碎攻堅手', t: 'melee', hp: 4.2, atk: 1.9, def: 2.2, spd: 60, r: 36, fit: 180, xp: 3.2 },
  enemy_1500_skulsr: { name: '碎骨', boss: true, t: 'melee', hp: 16, atk: 2, def: 1.5, spd: 95, r: 42, fit: 200, xp: 30, mech: 'skulsr' },
  enemy_1507_mephi: { name: '梅菲斯特', boss: true, t: 'caster', hp: 20, atk: 2.2, def: 1, res: 40, spd: 70, r: 38, fit: 190, xp: 40, range: 340, proj: '#ff5fa0', mech: 'mephi' },
  enemy_1505_frstar: { name: '霜星', boss: true, t: 'caster', hp: 26, atk: 2.5, def: 1.5, res: 50, spd: 80, r: 40, fit: 200, xp: 60, range: 360, proj: '#aef4ff', mech: 'frstar' },
  // ── 維多利亞（倫蒂尼姆近郊）：薩卡茲軍團 ──
  enemy_1071_dftman: { name: '薩卡茲刀兵', t: 'melee', hp: 1.6, atk: 1.2, def: 1, spd: 95, r: 26, fit: 145, xp: 1.2 },
  enemy_1073_dscout: { name: '薩卡茲哨兵', t: 'melee', hp: 1.2, atk: 1.1, def: .6, spd: 140, r: 26, fit: 140, xp: 1.1, fast: true },
  enemy_1072_dlancer: { name: '薩卡茲穿刺手', t: 'melee', hp: 2, atk: 1.4, def: 1.2, spd: 90, r: 28, fit: 150, xp: 1.6 },
  enemy_1022_dmage: { name: '薩卡茲術師', t: 'caster', hp: 1.3, atk: 1.5, def: .6, res: 45, spd: 75, r: 26, fit: 145, xp: 1.6, range: 320, proj: '#b06aff' },
  enemy_1012_dcross: { name: '薩卡茲狙擊手', t: 'ranged', hp: 1.2, atk: 1.6, def: .7, spd: 75, r: 26, fit: 145, xp: 1.6, range: 400, proj: '#ff7a5a' },
  enemy_1010_demon: { name: '薩卡茲大劍手', t: 'melee', hp: 4.5, atk: 2, def: 2, spd: 70, r: 34, fit: 175, xp: 3.5 },
  enemy_1075_dmgswd: { name: '薩卡茲魔劍士', t: 'melee', hp: 3.6, atk: 2.1, def: 1.6, res: 30, spd: 95, r: 30, fit: 165, xp: 3.2 },
  enemy_1274_stmram: { name: '蒸汽戰車', t: 'melee', hp: 5.5, atk: 1.8, def: 3, spd: 65, r: 40, fit: 190, xp: 4 },
  enemy_1533_stmkgt: { name: '「最後的蒸汽騎士」', boss: true, t: 'melee', hp: 30, atk: 2.7, def: 2.5, res: 20, spd: 105, r: 44, fit: 210, xp: 75, mech: 'skulsr', mmsg: '蒸汽騎士噴出了高壓蒸汽！' },
  // ── 卡西米爾：騎士競技 ──
  enemy_1099_nbkght: { name: '無名獨立騎士', t: 'melee', hp: 1.8, atk: 1.3, def: 1.3, spd: 105, r: 28, fit: 150, xp: 1.4 },
  enemy_1101_plkght: { name: '呼嘯騎士團學徒', t: 'melee', hp: 1.6, atk: 1.4, def: 1, spd: 125, r: 28, fit: 150, xp: 1.4, fast: true },
  enemy_1103_wdkght: { name: '沸血騎士團學徒', t: 'melee', hp: 2.2, atk: 1.6, def: 1.2, spd: 110, r: 28, fit: 155, xp: 1.8 },
  enemy_1104_lfkght: { name: '鋒盔騎士團學徒', t: 'melee', hp: 2.6, atk: 1.4, def: 2, spd: 95, r: 28, fit: 155, xp: 1.8 },
  enemy_1184_cadkgt: { name: '散華騎士團學徒', t: 'caster', hp: 1.6, atk: 1.6, def: .8, res: 40, spd: 90, r: 28, fit: 150, xp: 1.8, range: 300, proj: '#ffd08a' },
  enemy_1413_mmstck: { name: '賞金獵人「騎士」', t: 'ranged', hp: 1.8, atk: 1.7, def: 1, spd: 95, r: 28, fit: 150, xp: 1.9, range: 360, proj: '#ffcc55' },
  enemy_1102_sdkght: { name: '持盾獨立騎士', t: 'melee', hp: 5, atk: 1.6, def: 3.4, spd: 70, r: 34, fit: 170, xp: 3.6 },
  enemy_1181_napkgt: { name: '騎士領遊蕩者', t: 'melee', hp: 4.2, atk: 2.2, def: 2, spd: 100, r: 32, fit: 170, xp: 3.6 },
  enemy_1524_bldkgt: { name: '血騎士狄開俄波利斯', boss: true, t: 'melee', hp: 34, atk: 2.9, def: 2.2, res: 20, spd: 115, r: 42, fit: 205, xp: 85, mech: 'charge', mmsg: '血騎士壓低騎槍，準備衝鋒！' },
  // ── 伊比利亞海岸：海嗣 ──
  enemy_1147_dshond: { name: '殼海狂奔者', t: 'melee', hp: 1.5, atk: 1.4, def: .8, spd: 150, r: 26, fit: 120, xp: 1.4, fast: true },
  enemy_1148_dssbr: { name: '底海滑動者', t: 'melee', hp: 2, atk: 1.5, def: 1, spd: 100, r: 28, fit: 130, xp: 1.6 },
  enemy_1149_dsbow: { name: '脊海噴吐者', t: 'ranged', hp: 1.6, atk: 1.7, def: .8, spd: 80, r: 26, fit: 130, xp: 1.7, range: 360, proj: '#5fd8c8', slow: true },
  enemy_1150_dsjely: { name: '浮海飄航者', t: 'caster', hp: 1.4, atk: 1.6, def: .5, res: 50, spd: 85, r: 26, fit: 130, xp: 1.7, range: 320, proj: '#8a7aff' },
  enemy_2021_syfish: { name: '骨海漂流體', t: 'melee', hp: 1.4, atk: 1.3, def: .7, spd: 130, r: 24, fit: 115, xp: 1.3 },
  enemy_2022_syzeni: { name: '固海鑿石者', t: 'melee', hp: 2.8, atk: 1.6, def: 2, spd: 80, r: 30, fit: 145, xp: 2 },
  enemy_1151_dslntc: { name: '缽海收割者', t: 'melee', hp: 5, atk: 2.3, def: 1.8, spd: 95, r: 34, fit: 170, xp: 3.8 },
  enemy_1153_dsexcu: { name: '始海穿刺者', t: 'melee', hp: 4.4, atk: 2.5, def: 1.6, spd: 110, r: 32, fit: 165, xp: 3.8 },
  enemy_2025_syufo: { name: '掠海漂移體', t: 'caster', hp: 3.6, atk: 2.2, def: 1.2, res: 50, spd: 90, r: 32, fit: 160, xp: 3.6, range: 340, proj: '#4fe0ff' },
  enemy_1521_dslily: { name: '鹽風主教昆圖斯', boss: true, t: 'caster', hp: 38, atk: 3.1, def: 1.8, res: 55, spd: 80, r: 42, fit: 210, xp: 95, range: 380, proj: '#6fe8d8', mech: 'mephi', summon: 'enemy_2021_syfish', mmsg: '昆圖斯呼喚了海嗣！' },
  // ── 大炎山野：山海眾 ──
  enemy_1296_ymknif: { name: '山海眾散兵', t: 'melee', hp: 2, atk: 1.6, def: 1.2, spd: 115, r: 26, fit: 145, xp: 1.8, fast: true },
  enemy_1297_ymflag: { name: '山海眾傳令手', t: 'ranged', hp: 1.8, atk: 1.8, def: 1, spd: 90, r: 26, fit: 145, xp: 1.9, range: 360, proj: '#ff8a4a' },
  enemy_1298_ymmonk: { name: '山海眾冒矢者', t: 'melee', hp: 3, atk: 1.7, def: 2.2, spd: 90, r: 28, fit: 150, xp: 2.1 },
  enemy_1299_ymkilr: { name: '山海眾頭目', t: 'melee', hp: 6, atk: 2.6, def: 2.4, spd: 100, r: 34, fit: 175, xp: 4.5 },
  enemy_1302_ymtro: { name: '「履平沙」', t: 'caster', hp: 5, atk: 2.6, def: 1.6, res: 50, spd: 85, r: 34, fit: 175, xp: 4.5, range: 360, proj: '#e8c070', aoe: 90 },
  enemy_1526_sfsui: { name: '歲相', boss: true, t: 'caster', hp: 44, atk: 3.4, def: 2.4, res: 60, spd: 85, r: 46, fit: 220, xp: 120, range: 380, proj: '#ffd070', mech: 'frstar', mmsg: '歲相的力量正在匯聚……' },};

// ───────── 區域 ─────────
export const ZONES = [
  { id: 'camp', name: '羅德島前進營地', lv: [1, 1], safe: true, ground: ['#647544', '#6f7f4a', '#5c6b40'] },
  { id: 'z1', name: '龍門外環荒野', lv: [1, 12], ground: ['#a08a62', '#b09a70', '#8f7c58', '#9c8f6c'], decor: 'wild',
    pool: ['enemy_1007_slime', 'enemy_1000_gopro', 'enemy_1002_nsabr', 'enemy_1003_ncbow', 'enemy_1013_airdrp'], elite: ['enemy_1006_shield'],
    animals: ['an_hopper', 'an_hopper', 'an_moss', 'an_bird', 'an_fluff', 'an_peck', 'an_herb'], bigAnimals: ['an_hopper2', 'an_moss2'], boss: 'enemy_1500_skulsr', mat: ['MTL_SL_G1', 'MTL_SL_STRG1', 'MTL_SL_RUSH1', 'MTL_SL_ALCOHOL1', 'MTL_ASC_PIO1', 'MTL_ASC_MED1'], bossMat: ['MTL_SL_G2', 'MTL_SL_RUSH2'] },
  { id: 'z2', name: '切城廢墟', lv: [12, 26], ground: ['#6e6b67', '#625f5b', '#7a756d', '#5a5652'], decor: 'ruin',
    pool: ['enemy_1027_mob', 'enemy_1028_mocock', 'enemy_1014_rogue', 'enemy_1011_wizard', 'enemy_1007_slime', 'enemy_1029_shdsbr', 'enemy_1032_katar', 'enemy_1024_mortar'], elite: ['enemy_1001_bigbo', 'enemy_1006_shield'],
    animals: ['an_crab', 'an_crab', 'an_crab2', 'an_sand', 'an_flower', 'an_bird'], bigAnimals: ['an_crab3'], boss: 'enemy_1507_mephi', mat: ['MTL_SL_G2', 'MTL_SL_IRON1', 'MTL_SL_IRON2', 'MTL_SL_KETONE1', 'MTL_SL_KETONE2', 'MTL_SL_BOSS1', 'MTL_SL_PG1', 'MTL_ASC_GRD1', 'MTL_ASC_SNP1'], bossMat: ['MTL_SL_BOSS2', 'MTL_SL_STRG2'] },
  { id: 'z3', name: '烏薩斯凍原', lv: [26, 45], ground: ['#d7e1ea', '#c6d3df', '#e6edf3'], decor: 'snow',
    pool: ['enemy_1064_snsbr', 'enemy_1065_snwolf', 'enemy_1068_snmage', 'enemy_1038_lunmag'], elite: ['enemy_1069_icebrk', 'enemy_1045_hammer'],
    animals: ['an_fluff', 'an_spirit', 'an_hopper', 'an_moss'], bigAnimals: ['an_spirit', 'an_hopper2', 'an_moss2'], boss: 'enemy_1505_frstar', mat: ['MTL_SL_G3', 'MTL_SL_IRON3', 'MTL_SL_MANGANESE1', 'MTL_SL_RMA7012', 'MTL_SL_OC3', 'MTL_ASC_CST1', 'MTL_ASC_SPC1'], bossMat: ['MTL_SL_BOSS3', 'MTL_SL_RMA7012'] },
  { id: 'z4', name: '維多利亞·倫蒂尼姆近郊', lv: [44, 50], ground: ['#5e6458', '#535a4f', '#686c60', '#4d4f48'], decor: 'steam',
    pool: ['enemy_1071_dftman', 'enemy_1073_dscout', 'enemy_1072_dlancer', 'enemy_1022_dmage', 'enemy_1012_dcross'], elite: ['enemy_1010_demon', 'enemy_1075_dmgswd', 'enemy_1274_stmram'],
    animals: ['an_mouse', 'an_mouse', 'an_scale'], bigAnimals: ['an_scale2'], boss: 'enemy_1533_stmkgt', mat: ['MTL_SL_BOSS3', 'MTL_SL_CCF', 'MTL_SL_PLCF', 'MTL_SL_DJ', 'MTL_SL_IAM3', 'MTL_SL_RUSH3', 'MTL_ASC_CST2', 'MTL_ASC_SNP2'], bossMat: ['MTL_SL_BOSS4', 'MTL_SL_DJ4'] },
  { id: 'z5', name: '卡西米爾·騎士平原', lv: [48, 54], ground: ['#8a9a5a', '#95a462', '#7c8c50', '#a0a86a'], decor: 'knight',
    pool: ['enemy_1099_nbkght', 'enemy_1101_plkght', 'enemy_1103_wdkght', 'enemy_1104_lfkght', 'enemy_1184_cadkgt', 'enemy_1413_mmstck'], elite: ['enemy_1102_sdkght', 'enemy_1181_napkgt'],
    animals: ['an_hop', 'an_hop', 'an_egg'], bigAnimals: ['an_pack'], boss: 'enemy_1524_bldkgt', mat: ['MTL_SL_IRON4', 'MTL_SL_MANGANESE2', 'MTL_SL_PG2', 'MTL_SL_XW', 'MTL_SL_ALCOHOL2', 'MTL_SL_STRG3', 'MTL_ASC_GRD2', 'MTL_ASC_TNK2'], bossMat: ['MTL_SL_RUSH4', 'MTL_SL_XWB'] },
  { id: 'z6', name: '伊比利亞·鹽風海岸', lv: [52, 58], ground: ['#4a5258', '#3f474d', '#565e62', '#5d6460'], decor: 'coast',
    pool: ['enemy_1147_dshond', 'enemy_1148_dssbr', 'enemy_1149_dsbow', 'enemy_1150_dsjely', 'enemy_2021_syfish', 'enemy_2022_syzeni'], elite: ['enemy_1151_dslntc', 'enemy_1153_dsexcu', 'enemy_2025_syufo'],
    animals: ['an_hermit', 'an_hermit', 'an_swampcrab'], bigAnimals: ['an_spiky'], boss: 'enemy_1521_dslily', mat: ['MTL_SL_ZY', 'MTL_SL_SS', 'MTL_SL_PGEL3', 'MTL_SL_KETONE3', 'MTL_SL_JH', 'MTL_SL_YHT', 'MTL_ASC_SPC2', 'MTL_ASC_MED2'], bossMat: ['MTL_SL_ZYK', 'MTL_SL_RS', 'MTL_SL_YHT4'] },
  { id: 'z7', name: '大炎·山海之間', lv: [56, 60], ground: ['#7d7a5e', '#8a8564', '#6e6c54', '#968e6a'], decor: 'yan',
    pool: ['enemy_1296_ymknif', 'enemy_1297_ymflag', 'enemy_1298_ymmonk'], elite: ['enemy_1299_ymkilr', 'enemy_1302_ymtro'],
    animals: ['an_twig', 'an_twig', 'an_bird'], bigAnimals: ['an_bell', 'an_icewing'], boss: 'enemy_1526_sfsui', mat: ['MTL_SL_HT', 'MTL_SL_G4', 'MTL_SL_STRG4', 'MTL_SL_RMA7024', 'MTL_SL_OC4', 'MTL_SL_PGEL4', 'MTL_ASC_PIO2', 'MTL_ASC_SUP2'], bossMat: ['MTL_SL_KETONE4', 'MTL_SL_HTT', 'MTL_SL_QGT', 'MTL_SL_PP', 'MTL_SL_BN', 'MTL_SL_DS', 'MTL_SL_OEU', 'MTL_SL_SHJ', 'MTL_SL_DYT'] },];

// ───────── 道具 ─────────
export const RAR = [
  { name: '普通', c: '#c9ced6', aff: 0 }, { name: '精良', c: '#6fdc6a', aff: 1 }, { name: '稀有', c: '#4fa7ff', aff: 2 },
  { name: '史詩', c: '#c070ff', aff: 3 }, { name: '傳說', c: '#ffb52e', aff: 4 }];
export const MATS = {
  DIAMOND_SHD: { name: '合成玉', r: 3, desc: '稀有貨幣，可在軍需處購買高階裝備箱。' },
  MTL_ASC_DI: { name: '芯片助劑', r: 3, desc: '精英化所需的關鍵材料。由首領與精英敵人掉落。' },
  MTL_SKILL1: { name: '技巧概要·卷1', r: 1, desc: '提升技能等級。' }, MTL_SKILL2: { name: '技巧概要·卷2', r: 2, desc: '提升技能等級。' }, MTL_SKILL3: { name: '技巧概要·卷3', r: 3, desc: '提升技能等級。' },
  mod_unlock_token: { name: '模組數據塊', r: 4, desc: '重鑄裝備的一條詞條。' },
  outpost_beacon: { name: '前哨信標', r: 2, sell: 60, desc: '在各地區的前哨營地遺址按 F 開設營地時使用。精英、首領與補給箱會掉落，也可向傑西卡購買。' },
  mod_update_token_1: { name: '數據增補條', r: 3, sell: 300 }, mod_update_token_2: { name: '數據增補儀', r: 4, sell: 800 },
};
// 本家養成素材：各地區特產（區域 mat 清單決定掉落地），強化裝備時依裝備等級使用不同階的源岩／異鐵
const MAT_DEF = [
  ['MTL_SL_G1', '源岩', 0], ['MTL_SL_G2', '固源岩', 1], ['MTL_SL_G3', '固源岩組', 2], ['MTL_SL_G4', '提純源岩', 3],
  ['MTL_SL_STRG1', '代糖', 0], ['MTL_SL_STRG2', '糖', 1], ['MTL_SL_STRG3', '糖組', 2], ['MTL_SL_STRG4', '糖聚塊', 3],
  ['MTL_SL_RUSH1', '酯原料', 0], ['MTL_SL_RUSH2', '聚酸酯', 1], ['MTL_SL_RUSH3', '聚酸酯組', 2], ['MTL_SL_RUSH4', '聚酸酯塊', 3],
  ['MTL_SL_IRON1', '異鐵碎片', 0], ['MTL_SL_IRON2', '異鐵', 1], ['MTL_SL_IRON3', '異鐵組', 2], ['MTL_SL_IRON4', '異鐵塊', 3],
  ['MTL_SL_KETONE1', '雙酮', 0], ['MTL_SL_KETONE2', '酮凝集', 1], ['MTL_SL_KETONE3', '酮凝集組', 2], ['MTL_SL_KETONE4', '酮陣列', 3],
  ['MTL_SL_BOSS1', '破損裝置', 0], ['MTL_SL_BOSS2', '裝置', 1], ['MTL_SL_BOSS3', '全新裝置', 2], ['MTL_SL_BOSS4', '改量裝置', 3],
  ['MTL_SL_ALCOHOL1', '扭轉醇', 2], ['MTL_SL_ALCOHOL2', '白馬醇', 3], ['MTL_SL_MANGANESE1', '輕錳礦', 2], ['MTL_SL_MANGANESE2', '三水錳礦', 3],
  ['MTL_SL_PG1', '研磨石', 2], ['MTL_SL_PG2', '五水研磨石', 3], ['MTL_SL_RMA7012', 'RMA70-12', 2], ['MTL_SL_RMA7024', 'RMA70-24', 3],
  ['MTL_SL_PGEL3', '凝膠', 2], ['MTL_SL_PGEL4', '聚合凝膠', 3], ['MTL_SL_IAM3', '熾合金', 2], ['MTL_SL_IAM4', '熾合金塊', 3],
  ['MTL_SL_OC3', '晶體元件', 2], ['MTL_SL_OC4', '晶體電路', 3], ['MTL_SL_SS', '半自然溶劑', 2], ['MTL_SL_RS', '精煉溶劑', 3],
  ['MTL_SL_CCF', '化合切削液', 2], ['MTL_SL_PLCF', '切削原液', 3], ['MTL_SL_ZY', '轉質鹽組', 2], ['MTL_SL_ZYK', '轉質鹽聚塊', 3],
  ['MTL_SL_XW', '褐素纖維', 2], ['MTL_SL_XWB', '固化纖維板', 3], ['MTL_SL_HT', '環烴聚質', 2], ['MTL_SL_HTT', '環烴預製體', 3],
  ['MTL_SL_JH', '類凝結核', 2], ['MTL_SL_QGT', '手性屈光體', 3], ['MTL_SL_YHT', '液化高能氣體', 2], ['MTL_SL_YHT4', '液化醚吸聚體', 3],
  ['MTL_SL_DJ', '電極單元', 2], ['MTL_SL_DJ4', '聚能動力單元', 3],
  ['MTL_SL_PP', '聚合劑', 4], ['MTL_SL_BN', '雙極納米片', 4], ['MTL_SL_DS', 'D32鋼', 4], ['MTL_SL_OEU', '晶體電子單元', 4], ['MTL_SL_SHJ', '燒結核凝晶', 4], ['MTL_SL_DYT', '重相位對映體', 4],
  ['MTL_ASC_PIO1', '先鋒芯片', 2], ['MTL_ASC_PIO2', '先鋒芯片組', 3], ['MTL_ASC_GRD1', '近衛芯片', 2], ['MTL_ASC_GRD2', '近衛芯片組', 3],
  ['MTL_ASC_TNK1', '重裝芯片', 2], ['MTL_ASC_TNK2', '重裝芯片組', 3], ['MTL_ASC_SNP1', '狙擊芯片', 2], ['MTL_ASC_SNP2', '狙擊芯片組', 3],
  ['MTL_ASC_CST1', '術師芯片', 2], ['MTL_ASC_CST2', '術師芯片組', 3], ['MTL_ASC_MED1', '醫療芯片', 2], ['MTL_ASC_MED2', '醫療芯片組', 3],
  ['MTL_ASC_SUP1', '輔助芯片', 2], ['MTL_ASC_SUP2', '輔助芯片組', 3], ['MTL_ASC_SPC1', '特種芯片', 2], ['MTL_ASC_SPC2', '特種芯片組', 3],
];
const SELL_BY_R = [6, 18, 45, 120, 400];
for (const [id, name, r] of MAT_DEF) MATS[id] = { name, r, sell: SELL_BY_R[r], desc: id.startsWith('MTL_SL_') && /G\d|IRON\d/.test(id) ? '本家養成素材。強化裝備時使用（裝備等級越高需要越高階的素材）。' : '本家養成素材。各地區的特產，可賣給傑西卡換龍門幣。' };
// 收藏品：本家基建／人事／尋訪道具與生息演算資源，圖示皆為官方（ArknightsGameResource）。主要用途是囤積與賣給傑西卡。
// [id, 名稱, 稀有度, 售價, 說明]
export const COLLECT = [
  ['sandbox_1_wood', '木材', 0, 8, '生息演算的建材。荒野裡隨手可得，堆多了也很有成就感。'],
  ['sandbox_1_stone', '石料', 0, 8, '生息演算的建材。結實、樸素、很佔位置。'],
  ['sandbox_1_water', '淨水', 0, 6, '過濾過的清水。荒野裡最實在的財產。'],
  ['sandbox_1_iron', '鐵礦石', 1, 15, '生息演算的礦物資源。'],
  ['sandbox_1_diamond', '原石晶簇', 2, 55, '野外礦脈旁偶爾能撿到的晶簇，收藏家願意出好價錢。'],
  ['COIN_FURN', '家具零件', 1, 20, '桌腿、扶手、坐墊，稍加組合就能變成家具。'],
  ['EXGG_SHD', '採購憑證', 1, 30, '羅德島採購中心的通用憑證。'],
  ['MTL_BASE_SL1', '碳', 1, 25, '工業原料。基建裡永遠不嫌多。'],
  ['MTL_BASE_SL2', '碳素', 2, 60, '高純度的碳素材料。'],
  ['MTL_BASE_SL3', '碳素組', 3, 160, '大量的碳素資源，飽含工業之魂。'],
  ['AP_BASE', '無人機', 2, 50, '後勤部的建造用無人機，從殘骸裡回收而來。'],
  ['MTL_DIAMOND_SHD', '源石碎片', 2, 70, '受污染地區回收的源石碎塊，小心收好。'],
  ['LGG_SHD', '資質憑證', 2, 80, '人事部用來兌換人才的憑證。'],
  ['REP_COIN', '情報憑證', 2, 90, '複盤過往事件所得的情報獎勵。'],
  ['TKT_RECRUIT', '招聘許可', 2, 100, '公開招募用的許可文件。'],
  ['MTL_GOLD3', '赤金', 3, 150, '貴重的金條，貿易站的最愛。'],
  ['TKT_INST_FIN', '加急許可', 3, 180, '收到的人請立即到人事部報到！'],
  ['TKT_TRY', '演習券', 3, 200, '模擬作戰用的演習許可。'],
  ['HGG_SHD', '高級憑證', 3, 220, '稀有的人事憑證。'],
  ['classic_gacha', '中堅尋訪憑證', 3, 400, '中堅尋訪用的許可書。'],
  ['MTL_ASC_PIO3', '先鋒雙芯片', 4, 500, '資深先鋒的特訓素材。'], ['MTL_ASC_GRD3', '近衛雙芯片', 4, 500, '資深近衛的特訓素材。'],
  ['MTL_ASC_TNK3', '重裝雙芯片', 4, 500, '資深重裝的特訓素材。'], ['MTL_ASC_SNP3', '狙擊雙芯片', 4, 500, '資深狙擊的特訓素材。'],
  ['MTL_ASC_CST3', '術師雙芯片', 4, 500, '資深術師的特訓素材。'], ['MTL_ASC_MED3', '醫療雙芯片', 4, 500, '資深醫療的特訓素材。'],
  ['MTL_ASC_SUP3', '輔助雙芯片', 4, 500, '資深輔助的特訓素材。'], ['MTL_ASC_SPC3', '特種雙芯片', 4, 500, '資深特種的特訓素材。'],
  ['TKT_GACHA', '尋訪憑證', 4, 600, '獵頭公司的尋訪許可。'],
  ['DIAMOND', '至純源石', 4, 1200, '世界的主要能源精加工產物，極為珍貴。'],
  ['TKT_GACHA_10', '十連尋訪憑證', 4, 4500, '一次十張的尋訪許可書。能撿到算你運氣好。'],
];
for (const [id, name, r, sell, desc] of COLLECT) MATS[id] = { name, r, sell, desc, col: true };
// 依等級與稀有度加權抽一件收藏品；野生動物只掉生息演算資源
export const randCollect = (lv, bonus = 0, wild = false) => {
  const top = Math.min(4, 1 + Math.floor(lv / 12) + bonus), pool = COLLECT.filter(c => c[2] <= top && (!wild || c[0].startsWith('sandbox_')));
  const w = pool.map(c => [40, 24, 11, 4, 1][c[2]] * (c[0] === 'TKT_GACHA_10' ? .15 : 1)); let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pool.length; i++) if ((r -= w[i]) <= 0) return pool[i][0]; return pool[0][0];
};
// 消耗品（作戰記錄圖示為官方；急救類為本作自繪）
export const CONSUM = {
  med1: { name: '急救噴劑', heal: .35, cd: 8, svg: 'med', c: '#ff6b6b', price: 60, grp: 'heal', desc: '立即回復 35% 生命。' },
  med2: { name: '強效急救包', heal: .7, cd: 8, svg: 'med2', c: '#ff3d6e', price: 260, grp: 'heal', desc: '立即回復 70% 生命。' },
  regen: { name: '再生合劑', hot: .6, hotDur: 10, cd: 20, svg: 'flask', c: '#5fe08a', price: 180, grp: 'heal', desc: '10 秒內持續回復 60% 生命。' },
  ap_supply_lt_60: { name: '應急理智合劑', sp: 40, cd: 15, icon: 'ap_supply_lt_60', price: 220, grp: 'heal', desc: '立即回復 40 點技力。' },
  rage: { name: '源石技藝增幅劑', buff: { atk: .3 }, dur: 30, cd: 45, svg: 'flask', c: '#ff9b3d', price: 400, grp: 'buff', desc: '30 秒內攻擊力 +30%。' },
  guard: { name: '防護凝膠', buff: { def: .5, res: 15 }, dur: 30, cd: 45, svg: 'flask', c: '#57b6ff', price: 400, grp: 'buff', desc: '30 秒內防禦 +50%、法抗 +15。' },
  // ── 回復類 ──
  med0: { name: '簡易止血噴劑', heal: .2, cd: 5, svg: 'spray', c: '#ff9a9a', price: 25, grp: 'heal', desc: '立即回復 20% 生命，冷卻很短。' },
  med3: { name: '戰地急救箱', heal: 1, cd: 25, svg: 'med2', c: '#ff2a4a', price: 900, grp: 'heal', desc: '立即回復全部生命。' },
  regen2: { name: '高效再生合劑', hot: 1.2, hotDur: 12, cd: 30, svg: 'flask', c: '#2fd06a', price: 600, grp: 'heal', desc: '12 秒內持續回復 120% 生命。' },
  mix: { name: '雙效合劑', heal: .3, sp: 30, cd: 15, svg: 'flask', c: '#e0a0ff', price: 380, grp: 'heal', desc: '立即回復 30% 生命與 30 點技力。' },
  ap_supply_lt_10: { name: '理智小樣', sp: 15, cd: 6, icon: 'ap_supply_lt_10', price: 70, grp: 'heal', desc: '立即回復 15 點技力，冷卻很短。' },
  ap_supply_lt_100: { name: '理智合劑', sp: 70, cd: 25, icon: 'ap_supply_lt_100', price: 520, grp: 'heal', desc: '立即回復 70 點技力。' },
  ap_supply_lt_120: { name: '特級理智合劑', sp: 100, cd: 40, icon: 'ap_supply_lt_120', price: 900, grp: 'heal', desc: '技力立即回滿。' },
  // ── 作戰藥劑（增益） ──
  haste: { name: '神經加速劑', buff: { aspd: .35 }, dur: 25, cd: 45, svg: 'syringe', c: '#ffe14a', price: 420, grp: 'buff', desc: '25 秒內攻擊速度 +35。' },
  swift: { name: '輕盈噴霧', buff: { move: .3 }, dur: 30, cd: 40, svg: 'spray', c: '#9af0ff', price: 250, grp: 'buff', desc: '30 秒內移動速度 +30%。' },
  focus_cap: { name: '專注膠囊', buff: { crit: 15, critDmg: 30 }, dur: 30, cd: 50, svg: 'pill', c: '#ffcf3a', price: 520, grp: 'buff', desc: '30 秒內暴擊率 +15%、暴擊傷害 +30%。' },
  phys_up: { name: '肌力強化劑', buff: { physP: 30, physPen: 15 }, dur: 30, cd: 50, svg: 'syringe', c: '#ff7a3a', price: 520, grp: 'buff', desc: '30 秒內物理強度 +30%、物理穿透 +15%。' },
  arts_up: { name: '源石共鳴劑', buff: { artsP: 30, artsPen: 10 }, dur: 30, cd: 50, svg: 'syringe', c: '#c07aff', price: 520, grp: 'buff', desc: '30 秒內法術強度 +30%、法術穿透 +10。' },
  ironwall: { name: '鐵壁藥劑', buff: { dr: 25 }, dur: 15, cd: 60, svg: 'flask', c: '#8aa0b8', price: 600, grp: 'buff', desc: '15 秒內傷害減免 +25%。' },
  calm: { name: '冷靜劑', buff: { cdr: 25, sp: 50 }, dur: 30, cd: 60, svg: 'pill', c: '#7fd4ff', price: 600, grp: 'buff', desc: '30 秒內冷卻縮減 +25%、技力回復 +50%。' },
  bloodlust: { name: '嗜血藥劑', buff: { leech: 8 }, dur: 20, cd: 60, svg: 'syringe', c: '#d0203a', price: 650, grp: 'buff', desc: '20 秒內生命竊取 +8%。' },
  carer: { name: '活性促進劑', buff: { healIn: 60, regen: 10 }, dur: 30, cd: 50, svg: 'pill', c: '#6dff8f', price: 450, grp: 'buff', desc: '30 秒內受到治療 +60%、每秒回復 10 生命。' },
  lucky: { name: '幸運香氛', buff: { mf: 50, gold: 50 }, dur: 120, cd: 120, svg: 'spray', c: '#ffd35a', price: 800, grp: 'buff', desc: '2 分鐘內稀有掉落 +50%、龍門幣掉落 +50%。' },
  // ── 特殊藥劑 ──
  antidote: { name: '萬用解劑', cleanse: 1, iframe: 1, cd: 20, svg: 'pill', c: '#ffffff', price: 300, grp: 'special', desc: '立即解除減速與暈眩，並獲得 1 秒無敵。' },
  phase: { name: '相位穿梭劑', iframe: 3, cd: 60, svg: 'syringe', c: '#5ae0ff', price: 900, grp: 'special', desc: '3 秒內無敵。' },
  overclock: { name: '源石超頻劑', resetCd: 1, sp: 30, cd: 90, svg: 'syringe', c: '#ff5a2a', price: 1200, grp: 'special', desc: '重置所有技能與翻滾冷卻，並回復 30 點技力。' },
  grenade: { name: '高爆源石手雷', nova: { mult: 4, R: 220, type: 'phys' }, cd: 12, svg: 'grenade', c: '#ff8a3a', price: 200, grp: 'special', desc: '在身邊引爆，對範圍內敵人造成 400% 攻擊力的物理傷害。' },
  frostnade: { name: '凍結手雷', nova: { mult: 2, R: 240, type: 'arts', freeze: 2 }, cd: 18, svg: 'grenade', c: '#8ae0ff', price: 350, grp: 'special', desc: '在身邊引爆，造成 200% 攻擊力的法術傷害並凍結敵人 2 秒。' },
  flashbang: { name: '震撼彈', nova: { mult: .5, R: 300, type: 'phys', stun: 2.5 }, cd: 25, svg: 'grenade', c: '#f0f0f0', price: 300, grp: 'special', desc: '在身邊引爆，暈眩範圍內敵人 2.5 秒。' },
  // ── 第二批：回復 ──
  bandage: { name: '應急繃帶包', heal: .1, cd: 3, svg: 'med', c: '#f0d8d0', price: 12, grp: 'heal', desc: '立即回復 10% 生命，幾乎沒有冷卻。' },
  herbtea: { name: '溫和草本茶', hot: .3, hotDur: 15, cd: 10, svg: 'flask', c: '#a8d870', price: 80, grp: 'heal', desc: '15 秒內持續回復 30% 生命。' },
  suture: { name: '野戰縫合包', heal: .5, hot: .3, hotDur: 6, cd: 15, svg: 'med2', c: '#ff7a6a', price: 450, grp: 'heal', desc: '立即回復 50% 生命，之後 6 秒再回復 30%。' },
  mindcalm: { name: '精神穩定劑', heal: .15, sp: 50, cd: 20, svg: 'pill', c: '#a0b8ff', price: 480, grp: 'heal', desc: '回復 15% 生命與 50 點技力。' },
  regen3: { name: '細胞再生血清', hot: 2, hotDur: 20, cd: 60, svg: 'syringe', c: '#30ff80', price: 1500, grp: 'heal', desc: '20 秒內持續回復 200% 生命。' },
  ultimed: { name: '終極急救注射', heal: 1, sp: 100, cleanse: 1, iframe: 1, cd: 120, svg: 'syringe', c: '#ff3a6a', price: 3000, grp: 'heal', desc: '生命與技力全滿、解除控制，並無敵 1 秒。' },
  // ── 第二批：作戰藥劑 ──
  vital: { name: '生命強化劑', buff: { hpp: 25 }, dur: 60, cd: 60, svg: 'flask', c: '#ff5a7a', price: 500, grp: 'buff', desc: '60 秒內最大生命 +25%。' },
  warcry: { name: '戰意激素', buff: { atk: .2, aspd: .2 }, dur: 20, cd: 50, svg: 'syringe', c: '#ff8a5a', price: 700, grp: 'buff', desc: '20 秒內攻擊力與攻擊速度各 +20%。' },
  berserk: { name: '狂戰合劑', buff: { atk: .6, def: -.3 }, dur: 15, cd: 70, svg: 'flask', c: '#c01a1a', price: 900, grp: 'buff', desc: '15 秒內攻擊力 +60%，但防禦 -30%。' },
  eagle: { name: '鷹眼滴劑', buff: { crit: 30 }, dur: 20, cd: 60, svg: 'spray', c: '#ffe07a', price: 650, grp: 'buff', desc: '20 秒內暴擊率 +30%。' },
  execute: { name: '處決藥劑', buff: { critDmg: 80 }, dur: 20, cd: 60, svg: 'syringe', c: '#8a1a3a', price: 750, grp: 'buff', desc: '20 秒內暴擊傷害 +80%。' },
  shatter: { name: '破甲藥劑', buff: { physPen: 30, artsPen: 20 }, dur: 25, cd: 60, svg: 'pill', c: '#b0b0b0', price: 800, grp: 'buff', desc: '25 秒內物理穿透 +30%、法術穿透 +20。' },
  antiori: { name: '抗源石合劑', buff: { res: 30, dr: 10 }, dur: 30, cd: 50, svg: 'flask', c: '#5ab0ff', price: 550, grp: 'buff', desc: '30 秒內法抗 +30、傷害減免 +10%。' },
  fortress: { name: '堡壘合劑', buff: { def: 1, dr: 15, move: -.2 }, dur: 20, cd: 80, svg: 'flask', c: '#6a7a8a', price: 1000, grp: 'buff', desc: '20 秒內防禦 +100%、減傷 +15%，但移速 -20%。' },
  marathon: { name: '長跑補給', buff: { move: .2 }, dur: 180, cd: 120, svg: 'pill', c: '#8af0c0', price: 300, grp: 'buff', desc: '3 分鐘內移動速度 +20%，趕路專用。' },
  spcycle: { name: '技力循環劑', buff: { sp: 120 }, dur: 30, cd: 60, svg: 'syringe', c: '#5ad0ff', price: 700, grp: 'buff', desc: '30 秒內技力回復 +120%。' },
  artsboost: { name: '源石技藝增幅劑', buff: { artsP: 50, cdr: 15 }, dur: 20, cd: 80, svg: 'syringe', c: '#9a5aff', price: 1200, grp: 'buff', desc: '20 秒內法術強度 +50%、冷卻縮減 +15%。' },
  allround: { name: '全能合劑', buff: { atk: .15, def: .15, aspd: .15, move: .1 }, dur: 60, cd: 90, svg: 'flask', c: '#ffd0f0', price: 1500, grp: 'buff', desc: '60 秒內攻擊、防禦、攻速 +15%，移速 +10%。' },
  treasure: { name: '尋寶者香囊', buff: { mf: 100 }, dur: 300, cd: 300, svg: 'spray', c: '#c9a24a', price: 2000, grp: 'buff', desc: '5 分鐘內稀有掉落 +100%。' },
  merchant: { name: '商賈薰香', buff: { gold: 100 }, dur: 300, cd: 300, svg: 'spray', c: '#ffcf3a', price: 1500, grp: 'buff', desc: '5 分鐘內龍門幣掉落 +100%。' },
  // ── 第二批：特殊藥劑 ──
  smoke: { name: '煙霧彈', iframe: 1.5, cleanse: 1, cd: 30, svg: 'grenade', c: '#9a9a9a', price: 400, grp: 'special', desc: '解除控制並無敵 1.5 秒。' },
  molotov: { name: '燃燒瓶', nova: { mult: 5, R: 180, type: 'phys' }, cd: 15, svg: 'flask', c: '#ff5a1a', price: 450, grp: 'special', desc: '在身邊引爆，造成 500% 攻擊力的物理傷害。' },
  emp: { name: '源石脈衝彈', nova: { mult: 3, R: 260, type: 'arts', stun: 1 }, cd: 20, svg: 'grenade', c: '#9a5aff', price: 600, grp: 'special', desc: '造成 300% 攻擊力的法術傷害並暈眩 1 秒。' },
  cryo: { name: '液氮罐', nova: { mult: 1, R: 340, type: 'arts', freeze: 4 }, cd: 45, svg: 'spray', c: '#bff4ff', price: 1200, grp: 'special', desc: '大範圍凍結敵人 4 秒。' },
  adrenaline: { name: '腎上腺素', resetCd: 1, heal: .2, cd: 120, svg: 'syringe', c: '#ff3a3a', price: 1800, grp: 'special', desc: '重置所有冷卻並回復 20% 生命。' },
  bigbomb: { name: '攻城炸藥', nova: { mult: 10, R: 320, type: 'phys', stun: 1.5 }, cd: 60, svg: 'grenade', c: '#a0501a', price: 2000, grp: 'special', desc: '在身邊引爆，造成 1000% 攻擊力的物理傷害並暈眩。' },
  tacreset: { name: '戰術重置注射', resetCd: 1, sp: 100, iframe: 1, cd: 180, svg: 'syringe', c: '#3affd0', price: 3500, grp: 'special', desc: '重置冷卻、技力回滿並無敵 1 秒。' },
  sprite_exp_card_t1: { name: '基礎作戰記錄', xp: 200, icon: 'sprite_exp_card_t1', desc: '使用後獲得 200 經驗。' },
  sprite_exp_card_t2: { name: '初級作戰記錄', xp: 600, icon: 'sprite_exp_card_t2', desc: '使用後獲得 600 經驗。' },
  sprite_exp_card_t3: { name: '中級作戰記錄', xp: 2000, icon: 'sprite_exp_card_t3', desc: '使用後獲得 2000 經驗。' },
  sprite_exp_card_t4: { name: '高級作戰記錄', xp: 6000, icon: 'sprite_exp_card_t4', desc: '使用後獲得 6000 經驗。' },
};

// 裝備底材：slot weapon/head/body/feet/mod
// 裝備欄（10 欄）：信物有兩欄，物品本身的 slot 為 'token'
export const SLOTS = [['weapon', '武器'], ['offhand', '副手'], ['head', '頭部'], ['body', '護甲'], ['hands', '護手'], ['feet', '護靴'], ['mod', '模組'], ['badge', '徽章'], ['token1', '信物'], ['token2', '信物']];
export const SLOT_NAME = { weapon: '武器', offhand: '副手', head: '頭部', body: '護甲', hands: '護手', feet: '護靴', mod: '模組', badge: '陣營徽章', token: '信物' };
export const slotOf = s => s === 'token1' || s === 'token2' ? 'token' : s;
export const BASES = [
  { slot: 'weapon', name: '制式長刀', svg: 'blade', main: { atk: 14, physP: 3 } },
  { slot: 'weapon', name: '源石法杖', svg: 'staff', main: { atk: 13, sp: 3, artsP: 5 } },
  { slot: 'weapon', name: '雙刃短劍', svg: 'dagger', main: { atk: 11, aspd: 6, physPen: 4 } },
  { slot: 'weapon', name: '深海大劍', svg: 'great', main: { atk: 18, physP: 6 }, minLv: 15 },
  { slot: 'weapon', name: '赤霄型戰刃', svg: 'blade', main: { atk: 20, crit: 3, physPen: 6 }, minLv: 28 },
  { slot: 'weapon', name: '萊塔尼亞法術書', svg: 'tome', main: { atk: 17, artsP: 8, artsPen: 4 }, minLv: 22 },
  { slot: 'weapon', name: '拉特蘭制式銃', svg: 'crossbow', main: { atk: 16, crit: 4, physPen: 5 }, minLv: 18 },
  { slot: 'weapon', name: '重裝戰錘', svg: 'hammer', main: { atk: 19, def: 6, physP: 4 }, minLv: 10 },
  { slot: 'head', name: '戰術頭盔', svg: 'helm', main: { hp: 60, def: 4, dr: 1 } },
  { slot: 'head', name: '防護面罩', svg: 'mask', main: { hp: 40, res: 4, healIn: 5 } },
  { slot: 'head', name: '指揮通訊頭戴', svg: 'hat', main: { hp: 45, cdr: 3 }, minLv: 12 },
  { slot: 'body', name: '輕型護甲', svg: 'armor', main: { hp: 90, def: 6, healIn: 4 } },
  { slot: 'body', name: '重型防爆甲', svg: 'armor2', main: { hp: 140, def: 9, move: -3, dr: 3 }, minLv: 12 },
  { slot: 'body', name: '源石塗層外套', svg: 'coat', main: { hp: 80, res: 6, dr: 1.5 } },
  // 副手：依職業風格分成盾、法術媒介、匕首、醫療信標
  { slot: 'offhand', name: '制式塔盾', svg: 'shield', main: { def: 6, hp: 50, dr: 3 } },
  { slot: 'offhand', name: '源石法術媒介', svg: 'medium', main: { artsP: 6, artsPen: 3 } },
  { slot: 'offhand', name: '戰術匕首', svg: 'katar', main: { crit: 3, physPen: 3 } },
  { slot: 'offhand', name: '醫療信標', svg: 'med2', main: { hp: 40, healIn: 10 }, minLv: 8 },
  // 護手：攻速、強度、穿透、冷卻
  { slot: 'hands', name: '戰術手套', svg: 'glove', main: { aspd: 4, physP: 3 } },
  { slot: 'hands', name: '源石導能護腕', svg: 'glove', main: { artsP: 4, cdr: 2 } },
  { slot: 'hands', name: '重型護手', svg: 'glove', main: { def: 4, physPen: 3 }, minLv: 14 },
  { slot: 'feet', name: '行軍靴', svg: 'boots', main: { hp: 40, move: 5, cdr: 2 } },
  { slot: 'feet', name: '鋼頭戰靴', svg: 'boots', main: { hp: 60, def: 4, dr: 2 } },
  // 陣營徽章：各地區風格，等級越高的地區越晚出現
  { slot: 'badge', name: '龍門近衛局徽章', svg: 'badge', main: { def: 5, dr: 2 } },
  { slot: 'badge', name: '整合運動臂章', svg: 'badge', main: { physP: 4, physPen: 2 }, minLv: 15 },
  { slot: 'badge', name: '烏薩斯軍徽', svg: 'badge', main: { hp: 70, healIn: 6 }, minLv: 30 },
  { slot: 'badge', name: '維多利亞紋章', svg: 'badge', main: { artsP: 5, artsPen: 3 }, minLv: 42 },
  { slot: 'badge', name: '卡西米爾騎士徽', svg: 'badge', main: { physP: 5, crit: 2 }, minLv: 46 },
  { slot: 'badge', name: '伊比利亞審判庭徽', svg: 'badge', main: { artsPen: 5, res: 4 }, minLv: 50 },
  { slot: 'badge', name: '大炎司歲台印', svg: 'badge', main: { cdr: 4, sp: 4 }, minLv: 54 },
  // 信物：兩欄，小型特殊加成
  { slot: 'token', name: '羅德島識別牌', svg: 'token', main: { hp: 35, healIn: 4 } },
  { slot: 'token', name: '源石護符', svg: 'token', main: { artsP: 3, res: 2 } },
  { slot: 'token', name: '傭兵契約', svg: 'token', main: { physP: 3, crit: 1.5 } },
  { slot: 'token', name: '沙漏墜飾', svg: 'token', main: { cdr: 3 }, minLv: 10 },
  { slot: 'token', name: '堅守之誓', svg: 'token', main: { dr: 2, def: 3 }, minLv: 18 },
  // 模組：圖示為官方模組圖
  ...[['uniequip_002_amiya', '近衛模組 · 阿米婭'], ['uniequip_002_chen', '近衛模組 · 陳'], ['uniequip_002_nights', '術師模組'], ['uniequip_002_siege', '先鋒模組'],
    ['uniequip_002_nearl', '重裝模組'], ['uniequip_002_red', '特種模組'], ['uniequip_002_rope', '特種模組 · 鉤索'], ['uniequip_002_otter', '輔助模組'],
    ['uniequip_002_kalts', '醫療模組'], ['uniequip_002_mostma', '術師模組 · 高階'], ['uniequip_003_ash', '狙擊模組 · 進階'], ['uniequip_002_glacus', '輔助模組 · 減速']]
    .map(([icon, name], i) => ({ slot: 'mod', name, icon, main: [{ atk: 6, physP: 3 }, { crit: 3, physPen: 3 }, { sp: 4, artsP: 4 }, { aspd: 5, cdr: 2 }, { def: 5, dr: 2 }, { critDmg: 12, artsPen: 3 }][i % 6], minLv: [1, 1, 1, 1, 8, 8, 14, 14, 22, 30, 30, 22][i] })),
];
// 裝備圖示：終末地裝備圖（ef_*）與本家幹員模組圖（uniequip_*）；沒有合適官方圖的保留自繪
export const BASE_ICON = { '制式長刀': 'ef_68d0a5b6b17f', '源石法杖': 'ef_168ae282253c', '雙刃短劍': 'ef_7d53f633216c', '深海大劍': 'ef_e75efc5f5944', '赤霄型戰刃': 'ef_011b44c09c90', '萊塔尼亞法術書': 'ef_f14e0dd971e6', '拉特蘭制式銃': 'ef_8526ced93c2b', '重裝戰錘': 'ef_9b0413953363', '源石術典': 'ef_537cf4fee109', '戰術頭盔': 'ef_fead80694a27', '防護面罩': 'ef_6ce4fb941a15', '指揮官戰盔': 'ef_ad778a9d29b1', '輕型護甲': 'ef_e88bba5d93df', '重型防爆甲': 'ef_85ca1a2c753e', '源石塗層外套': 'ef_f8ed2b424a14', '雪原斗篷': 'ef_a70034df2ecf', '近衛制式戰甲': 'ef_d3641929a917', '戰術手套': 'ef_e59a6e59654d', '源石導能護腕': 'ef_82a5a007d435', '重型護手': 'ef_ec9cd1d6fc8e', '源石法術媒介': 'ef_0dba4ea2efb9', '龍門近衛局徽章': 'ef_347dcd18b944', '整合運動臂章': 'ef_476155572f0c', '烏薩斯軍徽': 'ef_118a852258dd', '羅德島識別牌': 'ef_f71dad55a9c6', '源石護符': 'ef_9ac2f27299c4', '輕型弩': 'uniequip_002_shwaz', '拳刃': 'uniequip_002_peacok', '薩卡茲巨劍': 'uniequip_002_lava2', '指揮通訊頭戴': 'uniequip_002_aprl', '行軍靴': 'uniequip_002_moeshd', '制式塔盾': 'uniequip_002_nearl', '戰術匕首': 'uniequip_002_strong', '醫療信標': 'uniequip_002_whispr', '維多利亞紋章': 'uniequip_003_pasngr', '卡西米爾騎士徽': 'uniequip_003_nearl2', '伊比利亞審判庭徽': 'uniequip_003_mizuki', '大炎司歲台印': 'uniequip_003_nian', '傭兵契約': 'uniequip_002_cqbw', '沙漏墜飾': 'uniequip_002_halo', '堅守之誓': 'uniequip_002_gnosis' };
for (const b of BASES) if (!b.icon && BASE_ICON[b.name]) b.icon = BASE_ICON[b.name];
// 詞條：v(ilvl) 回傳數值
export const AFFIX = {
  atk: { n: '攻擊力', v: l => 3 + l * .9, f: x => `+${x | 0}` },
  atkp: { n: '攻擊力', v: l => 3 + l * .12, f: x => `+${x.toFixed(1)}%`, p: 1 },
  hp: { n: '生命上限', v: l => 25 + l * 9, f: x => `+${x | 0}` },
  hpp: { n: '生命上限', v: l => 3 + l * .12, f: x => `+${x.toFixed(1)}%`, p: 1 },
  def: { n: '防禦力', v: l => 3 + l * 1.1, f: x => `+${x | 0}` },
  res: { n: '法術抗性', v: l => 2 + l * .2, f: x => `+${x | 0}` },
  crit: { n: '暴擊率', v: l => 2 + l * .08, f: x => `+${x.toFixed(1)}%` },
  critDmg: { n: '暴擊傷害', v: l => 8 + l * .5, f: x => `+${x | 0}%` },
  aspd: { n: '攻擊速度', v: l => 4 + l * .12, f: x => `+${x | 0}` },
  move: { n: '移動速度', v: l => 3 + l * .08, f: x => `+${x.toFixed(1)}%` },
  sp: { n: '技力回復', v: l => 4 + l * .2, f: x => `+${x | 0}%` },
  leech: { n: '生命竊取', v: l => .8 + l * .03, f: x => `+${x.toFixed(1)}%` },
  elite: { n: '對精英／首領傷害', v: l => 6 + l * .3, f: x => `+${x | 0}%` },
  gold: { n: '龍門幣掉落', v: l => 8 + l * .4, f: x => `+${x | 0}%` },
  mf: { n: '稀有掉落率', v: l => 6 + l * .3, f: x => `+${x | 0}%` },
  regen: { n: '每秒回復生命', v: l => 1 + l * .5, f: x => `+${x.toFixed(1)}` },
  physP: { n: '物理強度', v: l => 3 + l * .12, f: x => `+${x.toFixed(1)}%`, slots: ['weapon', 'offhand', 'hands', 'mod', 'badge', 'token'] },
  artsP: { n: '法術強度', v: l => 3 + l * .12, f: x => `+${x.toFixed(1)}%`, slots: ['weapon', 'offhand', 'hands', 'mod', 'badge', 'token'] },
  physPen: { n: '物理穿透', v: l => 2 + l * .08, f: x => `+${x.toFixed(1)}%`, slots: ['weapon', 'offhand', 'hands', 'mod', 'token'] },
  artsPen: { n: '法術穿透', v: l => 2 + l * .12, f: x => `+${x | 0}`, slots: ['weapon', 'offhand', 'hands', 'mod', 'token'] },
  dr: { n: '傷害減免', v: l => 1 + l * .05, f: x => `+${x.toFixed(1)}%`, slots: ['offhand', 'head', 'body', 'feet', 'badge', 'token'] },
  cdr: { n: '冷卻縮減', v: l => 2 + l * .06, f: x => `+${x.toFixed(1)}%`, slots: ['head', 'hands', 'feet', 'mod', 'badge', 'token'] },
  healIn: { n: '受到治療', v: l => 4 + l * .2, f: x => `+${x | 0}%`, slots: ['offhand', 'head', 'body', 'badge', 'token'] },
};
// 傳說特效
export const LEGEND = [
  { id: 'chain', t: '攻擊有 20% 機率引發源石電弧，彈跳 3 名敵人' },
  { id: 'nova', t: '擊殺敵人時爆發冰霜新星，凍結周圍敵人 1.5 秒' },
  { id: 'vamp', t: '暴擊時回復 2% 生命上限' },
  { id: 'echo', t: '施放技能後 4 秒內攻擊速度 +50%' },
  { id: 'thorn', t: '受擊時反彈 60% 防禦力的真實傷害' },
];

// ───────── 天賦樹（每位幹員獨立） ─────────
// 點數：每升 1 級 +1、每次精英化 +3（Lv60 精二共 65 點）；整棵樹共 70 點，無法全點滿，需要取捨。
// 版型：底部根節點 →三條分支，每支 7 節點：b1 → 分岔 b2／b3 → b4／b5 → 匯合 b6 → 頂端核心天賦 b7（該分支投入 12 點才能點）
const TMAX = [3, 5, 5, 3, 3, 3, 1];
const TPOS = [[0, 1, []], [-1, 2, [0]], [1, 2, [0]], [-1, 3, [1]], [1, 3, [2]], [0, 4, [3, 4]], [0, 4.75, [5]]];
const TDEF = {
  char_002_amiya: [
    ['源石技藝', '#c47bff', [['源石共鳴', { atkp: 3 }], ['精神集中', { sp: 6 }], ['術式增幅', { critDmg: 8 }], ['黑冠', { skill: 6 }], ['情緒感知', { crit: 2 }], ['法術洪流', { atkp: 3, skill: 4 }], ['奇美拉之心', { skill: 20, atkp: 10 }]]],
    ['羅德島領袖', '#7fd4ff', [['指揮', { sp: 5 }], ['戰地醫療', { potion: 10 }], ['尋寶', { mf: 6 }], ['號召', { gold: 10 }], ['速攻', { aspd: 4 }], ['戰略眼光', { mf: 5, gold: 8 }], ['我們的未來', { sp: 25, potion: 25 }]]],
    ['心之壁', '#5fe08a', [['堅韌', { hpp: 4 }], ['法術屏障', { res: 3 }], ['靈巧', { dodge: 6 }], ['再生', { regenp: .3 }], ['迅捷', { move: 3 }], ['守護意志', { hpp: 4, res: 2 }], ['不屈', { undying: 1, hpp: 10 }]]],
  ],
  char_010_chen: [
    ['赤霄劍術', '#ff6a55', [['劍勢', { atkp: 3 }], ['斬擊', { critDmg: 10 }], ['疾風', { aspd: 4 }], ['斬首', { exec: 8 }], ['連斬', { crit: 2 }], ['劍意', { atkp: 3, crit: 1 }], ['赤霄·絕影', { skill: 25, critDmg: 30 }]]],
    ['近衛局', '#5aa8ff', [['警官體魄', { hpp: 4 }], ['防暴', { defp: 5 }], ['鐵律', { res: 3 }], ['戰意', { leech: 1 }], ['恢復', { regenp: .3 }], ['近衛局之盾', { defp: 4, hpp: 3 }], ['不屈', { undying: 1, defp: 10 }]]],
    ['拔刀', '#ffd35a', [['拔刀術', { aspd: 4 }], ['身法', { move: 3 }], ['鞘疾', { dodge: 6 }], ['技力循環', { sp: 6 }], ['精英剋星', { elite: 6 }], ['戰術步法', { move: 2, dodge: 5 }], ['龍門之劍', { elite: 25, sp: 15 }]]],
  ],
  char_102_texas: [
    ['劍雨', '#ff6a55', [['雙刃', { atkp: 3 }], ['劍雨', { skill: 6 }], ['迅刃', { aspd: 5 }], ['致命', { critDmg: 8 }], ['精準', { crit: 2 }], ['劍舞', { aspd: 3, atkp: 2 }], ['天狼', { skill: 20, aspd: 15 }]]],
    ['企鵝物流', '#ffd35a', [['送貨上門', { gold: 10 }], ['尋寶', { mf: 6 }], ['快遞', { move: 3 }], ['備用藥品', { potion: 10 }], ['回收', { sp: 5 }], ['老主顧', { gold: 8, mf: 5 }], ['物流王牌', { mf: 30, gold: 30 }]]],
    ['狼之魂', '#5aa8ff', [['野性', { hpp: 4 }], ['閃身', { dodge: 6 }], ['皮毛', { res: 3 }], ['狼血', { leech: 1 }], ['護甲', { defp: 5 }], ['孤狼', { hpp: 3, dodge: 4 }], ['不屈', { undying: 1, move: 8 }]]],
  ],
  char_263_skadi: [
    ['深海獵人', '#ff6a55', [['巨劍', { atkp: 3 }], ['重擊', { critDmg: 10 }], ['處刑', { exec: 8 }], ['獵殺', { elite: 6 }], ['蠻力', { atkp: 2, crit: 1 }], ['狂潮', { skill: 6 }], ['浪濤之下', { atkp: 12, critDmg: 30 }]]],
    ['潮汐', '#4fd1ff', [['潮音', { sp: 6 }], ['迴響', { skill: 5 }], ['歌聲', { crit: 2 }], ['漩渦', { aspd: 4 }], ['漲潮', { sp: 4, skill: 3 }], ['深淵', { res: 3 }], ['潮汐湧動', { skill: 25, sp: 20 }]]],
    ['阿戈爾之血', '#5fe08a', [['獵人體魄', { hpp: 5 }], ['自癒', { regenp: .3 }], ['汲取', { leech: 1 }], ['硬殼', { defp: 5 }], ['深海適應', { res: 3 }], ['不死性', { hpp: 4, regenp: .2 }], ['不屈', { undying: 1, hpp: 12 }]]],
  ],
};
export const KEY_REQ = 12;
export const TREES = {};
for (const [op, brs] of Object.entries(TDEF)) {
  const nodes = [{ id: 'root', n: '入職', s: { hpp: 3, atkp: 3 }, max: 1, x: 4.5, y: 0, par: [], br: -1, c: '#e8eef4' }];
  brs.forEach(([bn, c, list], b) => list.forEach(([n, s], i) => { const [dx, y, par] = TPOS[i]; nodes.push({ id: `b${b}_${i}`, n, s, max: TMAX[i], x: 1.5 + b * 3 + dx, y, par: i ? par.map(p => `b${b}_${p}`) : ['root'], br: b, c, key: i === 6 }); }));
  TREES[op] = { branches: brs.map(([n, c]) => ({ n, c })), nodes };
}
export const STAT_NAME = { atkp: ['攻擊力', '%'], crit: ['暴擊率', '%'], critDmg: ['暴擊傷害', '%'], aspd: ['攻擊速度', ''], skill: ['技能傷害', '%'], sp: ['技力回復', '%'], exec: ['對殘血敵人傷害', '%'], elite: ['對精英／首領傷害', '%'], hpp: ['生命上限', '%'], defp: ['防禦力', '%'], res: ['法術抗性', ''], regenp: ['每秒回復生命', '%'], leech: ['生命竊取', '%'], move: ['移動速度', '%'], dodge: ['閃避冷卻縮短', '%'], potion: ['藥品效果', '%'], mf: ['稀有掉落', '%'], gold: ['龍門幣掉落', '%'], undying: ['致命傷時保留 1 生命並無敵 2 秒（90 秒冷卻）', ''] };
export const STAT_GLYPH = { atkp: '攻', crit: '暴', critDmg: '爆', aspd: '速', skill: '技', sp: '充', exec: '斬', elite: '獵', hpp: '命', defp: '防', res: '抗', regenp: '癒', leech: '吸', move: '移', dodge: '閃', potion: '藥', mf: '寶', gold: '幣', undying: '魂' };
export const xpNeed = lv => Math.floor(80 * Math.pow(lv, 1.55) + 40);
export const MAX_LV = 60;

// ───────── 家園：作物、狩獵物、料理（圖示皆為生息演算官方道具圖） ─────────
// 生產物與食材
Object.assign(MATS, {
  rice: { name: '稻穀', r: 0, icon: 'sandbox_1_wheat', sell: 12, desc: '常見的食材，幾乎每道料理都用得到。' },
  licorice: { name: '魔甘草', r: 0, icon: 'sandbox_1_sugar', sell: 12, desc: '帶著甜味的食材。' },
  mushroom: { name: '木屑菌', r: 1, icon: 'sandbox_1_mushroom', sell: 18, desc: '長在潮濕木頭上的菌菇。' },
  pepper: { name: '野紅角', r: 1, icon: 'sandbox_1_peper', sell: 20, desc: '辣得很。年很喜歡。' },
  flax: { name: '乾亞麻', r: 1, icon: 'sandbox_2_flax', sell: 16, desc: '可以紡成布料。' },
  dragon: { name: '香草莖葉', r: 1, icon: 'sandbox_1_dragon', sell: 22, desc: '香草翼獸背上長出的莖葉。' },
  flower: { name: '擬南捲', r: 1, icon: 'sandbox_1_flower', sell: 22, desc: '擬南獸身上開的花。' },
  egg: { name: '羽獸蛋', r: 0, icon: 'sandbox_1_egg', sell: 15, desc: '熒羽獸、啄奔羽獸會下的蛋。' },
  venison: { name: '圓圓肉片', r: 0, icon: 'sandbox_1_venison', sell: 22, desc: '跳獸的肉。' },
  beef: { name: '帶骨腿肉', r: 1, icon: 'sandbox_1_beef', sell: 30, desc: '苔生獸的肉。' },
  poultry: { name: '羽獸翅肉', r: 0, icon: 'sandbox_1_poultry', sell: 25, desc: '羽獸的翅膀肉。' },
  crab: { name: '蟹鉗', r: 1, icon: 'sandbox_1_crab', sell: 28, desc: '岩殼蟹的鉗子。' },
  snake: { name: '遊砂尾', r: 1, icon: 'sandbox_1_snake', sell: 30, desc: '遊砂獸的尾巴。' },
  supermeat: { name: '晶肝茸髓', r: 4, icon: 'sandbox_1_supermeat', sell: 400, desc: '大型狩獵物偶爾才會產出的夢幻食材。' },
  horn: { name: '乳香腺', r: 3, icon: 'sandbox_1_horn', sell: 200, desc: '狩獵珍稀野獸時有機會獲得的夢幻食材。' },
  fur: { name: '皮毛', r: 2, icon: 'sandbox_2_fur', sell: 60, desc: '絨絨獸的皮毛，可用來強化護甲。' },
  wool: { name: '毛線', r: 1, icon: 'sandbox_2_wool', sell: 25, desc: '絨絨獸身上的毛。' },
  wings: { name: '鮮羽末', r: 1, icon: 'sandbox_1_wings', sell: 25, desc: '羽獸掉下的羽毛。' },
  shell: { name: '遊砂獸角質', r: 2, icon: 'sandbox_1_shell', sell: 60, desc: '堅硬的角質。' },
  shard: { name: '晶瑩碎片', r: 3, icon: 'sandbox_1_dimensioncoin', sell: 150, desc: '少量產出的材料，可交給年重鑄裝備（代替模組數據塊）。' },
  gold_ore: { name: '粗製赤金', r: 2, icon: 'sandbox_1_gold', sell: 120, desc: '尚未加工的赤金，可以賣個好價錢。' },
});
// 種子（在調香師處購買）：grow 為成熟所需秒數（現實時間，離線也會長）
export const CROPS = {
  rice: { name: '稻穀', seed: '稻穀種苗', grow: 180, yield: [2, 4], price: 20, c: 0xd8c060 },
  licorice: { name: '魔甘草', seed: '魔甘草根', grow: 150, yield: [2, 3], price: 25, c: 0x9a5a8a },
  mushroom: { name: '木屑菌', seed: '木屑菌菌種', grow: 300, yield: [2, 3], price: 45, c: 0xc8a080 },
  pepper: { name: '野紅角', seed: '野紅角幼苗', grow: 420, yield: [2, 4], price: 60, c: 0xd83a2a },
  flax: { name: '乾亞麻', seed: '亞麻種子', grow: 240, yield: [2, 3], price: 35, c: 0x7a9ad0 },
};
for (const [id, c] of Object.entries(CROPS)) MATS['seed_' + id] = { name: c.seed, r: 0, icon: MATS[id]?.icon, sell: Math.round(c.price / 4), seed: id, desc: `種在家園農田，約 ${Math.round(c.grow / 60)} 分鐘成熟（離線也會生長），收成 ${c.yield[0]}～${c.yield[1]} 份${c.name}。` };
// 狩獵物：flee＝被打會逃跑；其餘會反擊。out＝畜養產物
export const ANIMALS = {
  an_hopper: { name: '小角跳獸', spine: 'enemy_7036_xbdeerb', icon: 'sandbox_1_animal_1', hp: 1, atk: .5, fit: 95, flee: 1, drop: [['venison', 1, 2]], out: [['venison', 1]], cap: 1 },
  an_hopper2: { name: '大角跳獸', spine: 'enemy_7036_xbdeerb_2', icon: 'sandbox_1_animal_2', hp: 2.6, atk: 1, fit: 130, flee: 1, big: 1, drop: [['venison', 2, 4], ['horn', 1, 1, .15]], out: [['venison', 2]], cap: .6 },
  an_moss: { name: '苔生獸', spine: 'enemy_7037_xbbullb', icon: 'sandbox_1_animal_3', hp: 1.8, atk: .9, fit: 110, drop: [['beef', 1, 2]], out: [['beef', 1]], cap: 1 },
  an_moss2: { name: '茂密苔生獸', spine: 'enemy_7037_xbbullb_2', icon: 'sandbox_1_animal_4', hp: 4, atk: 1.4, fit: 150, big: 1, drop: [['beef', 2, 4], ['supermeat', 1, 1, .12]], out: [['beef', 2], ['supermeat', 1, .04]], cap: .5 },
  an_crab: { name: '岩殼蟹', spine: 'enemy_7038_xbcrabb', icon: 'sandbox_1_animal_5', hp: 1.6, atk: .9, fit: 90, drop: [['crab', 1, 2]], out: [['crab', 1]], cap: 1 },
  an_crab2: { name: '結晶岩殼蟹', spine: 'enemy_7038_xbcrabb_2', icon: 'sandbox_1_animal_6', hp: 2.2, atk: 1.1, fit: 100, drop: [['crab', 1, 2], ['shard', 1, 1, .2]], out: [['crab', 1], ['shard', 1, .12]], cap: .8 },
  an_crab3: { name: '「鉗鉗生風」', spine: 'enemy_7040_xbcrab2b', icon: 'sandbox_1_animal_7', hp: 5, atk: 1.6, fit: 160, big: 1, drop: [['crab', 3, 5], ['gold_ore', 1, 2]], out: [['crab', 3]], cap: .45 },
  an_bird: { name: '熒羽獸', spine: 'enemy_7042_xbmothb', icon: 'sandbox_1_animal_8', hp: .8, atk: .4, fit: 95, flee: 1, drop: [['poultry', 1, 2], ['egg', 1, 1, .5]], out: [['egg', 1], ['poultry', 1, .4]], cap: 1 },
  an_fluff: { name: '絨絨獸', spine: 'enemy_7063_xbchpy', icon: 'sandbox_2_animal_10', hp: 1, atk: .4, fit: 90, flee: 1, drop: [['wool', 1, 2], ['fur', 1, 1, .25]], out: [['wool', 1], ['fur', 1, .2]], cap: 1 },
  an_spirit: { name: '靈絨獸', spine: 'enemy_7071_xbfiry', icon: 'sandbox_2_animal_12', hp: 3.5, atk: 1.2, fit: 140, big: 1, drop: [['wool', 2, 3], ['fur', 1, 2], ['shard', 1, 1, .1]], out: [['wool', 2], ['fur', 1]], cap: .5 },
  an_peck: { name: '啄奔羽獸', spine: 'enemy_7064_xbostrch', icon: 'sandbox_2_animal_9', hp: 1.2, atk: .8, fit: 120, flee: 1, drop: [['poultry', 1, 2], ['wings', 1, 2]], out: [['egg', 1], ['wings', 1, .5]], cap: .9 },
  an_herb: { name: '香草翼獸', spine: 'enemy_7054_xbsmi', icon: 'sandbox_1_animal_21', hp: 1.2, atk: .6, fit: 110, flee: 1, drop: [['dragon', 1, 2]], out: [['dragon', 1]], cap: .9 },
  an_sand: { name: '遊砂獸', spine: 'enemy_7057_xbrok', icon: 'sandbox_1_animal_22', hp: 2, atk: 1.1, fit: 110, drop: [['snake', 1, 2], ['shell', 1, 1, .25]], out: [['snake', 1], ['shell', 1, .15]], cap: .8 },
  an_flower: { name: '擬南獸', spine: 'enemy_7051_xbcas', icon: 'sandbox_1_animal_24', hp: 1.4, atk: .6, fit: 110, flee: 1, drop: [['flower', 1, 2]], out: [['flower', 1]], cap: .9 },
  // 新地區狩獵物（圖示為本家敵人頭像）
  an_mouse: { name: '荒地鼷獸', spine: 'enemy_7016_shushu', icon: 'enemy_7016_shushu', hp: 1.2, atk: .6, fit: 85, flee: 1, drop: [['venison', 1, 2], ['MTL_SL_BOSS3', 1, 1, .15]], out: [['venison', 1], ['MTL_SL_CCF', 1, .15]], cap: 1 },
  an_scale: { name: '噪鱗', spine: 'enemy_7066_xbpffr', icon: 'enemy_7066_xbpffr', hp: 2.2, atk: 1.2, fit: 110, drop: [['snake', 1, 2], ['shell', 1, 1, .3]], out: [['snake', 1], ['MTL_SL_DJ', 1, .12]], cap: .85 },
  an_scale2: { name: '狂噪鱗', spine: 'enemy_7072_xbfrog', icon: 'enemy_7072_xbfrog', hp: 5.5, atk: 1.8, fit: 170, big: 1, drop: [['snake', 2, 4], ['MTL_SL_IAM3', 1, 2]], out: [['snake', 2], ['MTL_SL_IAM3', 1, .2]], cap: .45 },
  an_hop: { name: '蹦躂羽獸', spine: 'enemy_10186_ppparc', icon: 'enemy_10186_ppparc', hp: 1, atk: .5, fit: 95, flee: 1, drop: [['poultry', 1, 2], ['wings', 1, 2]], out: [['wings', 1], ['egg', 1, .5]], cap: 1 },
  an_egg: { name: '抱蛋羽獸', spine: 'enemy_10141_xdpeng', icon: 'enemy_10141_xdpeng', hp: 1.3, atk: .5, fit: 100, flee: 1, drop: [['egg', 1, 3]], out: [['egg', 2]], cap: .95 },
  an_pack: { name: '放歸馱獸', spine: 'enemy_7049_xbnum', icon: 'enemy_7049_xbnum', hp: 6, atk: 1.6, fit: 175, big: 1, drop: [['beef', 3, 5], ['MTL_SL_XW', 1, 2]], out: [['beef', 2], ['MTL_SL_XW', 1, .2]], cap: .45 },
  an_hermit: { name: '寶箱寄居磐蟹', spine: 'enemy_7068_xbchst', icon: 'enemy_7068_xbchst', hp: 2, atk: 1, fit: 105, drop: [['crab', 1, 2], ['gold_ore', 1, 1, .35]], out: [['crab', 1], ['gold_ore', 1, .2]], cap: .9 },
  an_swampcrab: { name: '沼澤鉗獸', spine: 'enemy_1287_ducrb', icon: 'enemy_1287_ducrb', hp: 2.4, atk: 1.3, fit: 115, drop: [['crab', 1, 3], ['MTL_SL_ZY', 1, 1, .15]], out: [['crab', 1], ['MTL_SL_SS', 1, .15]], cap: .8 },
  an_spiky: { name: '刺稜殼獸', spine: 'enemy_7020_xbtor', icon: 'enemy_7020_xbtor', hp: 6.5, atk: 1.9, fit: 175, big: 1, drop: [['shell', 2, 3], ['MTL_SL_JH', 1, 2]], out: [['shell', 1], ['MTL_SL_JH', 1, .2]], cap: .4 },
  an_twig: { name: '擬樹蟲', spine: 'enemy_7065_xbpnst', icon: 'enemy_7065_xbpnst', hp: 1.6, atk: .8, fit: 105, flee: 1, drop: [['dragon', 1, 2], ['MTL_SL_HT', 1, 1, .15]], out: [['dragon', 1], ['MTL_SL_HT', 1, .12]], cap: .95 },
  an_bell: { name: '晶玲獸', spine: 'enemy_7027_xbbtl', icon: 'enemy_7027_xbbtl', hp: 7, atk: 2, fit: 180, big: 1, drop: [['shard', 1, 3], ['MTL_SL_OC4', 1, 2]], out: [['shard', 1], ['MTL_SL_OC4', 1, .15]], cap: .35 },
  an_icewing: { name: '冰翼獸', spine: 'enemy_7077_xbicdg', icon: 'enemy_7077_xbicdg', hp: 7.5, atk: 2.2, fit: 185, big: 1, drop: [['wings', 2, 4], ['MTL_SL_RMA7024', 1, 2]], out: [['wings', 2], ['MTL_SL_RMA7024', 1, .15]], cap: .35 },
};
for (const [id, a] of Object.entries(ANIMALS)) ENEMIES[id] = { name: a.name, animal: 1, dir: 'animal', spine: a.spine, t: 'melee', hp: a.hp, atk: a.atk, def: .5, spd: a.flee ? 150 : 90, r: a.big ? 36 : 26, fit: a.fit, xp: .5 * a.hp, flee: a.flee };
// 料理（炊事台）：吃下回復生命並獲得 10 分鐘料理效果，同時只能有一種
export const FOODS = {
  f_ration: { name: '調味乾糧', icon: 'sandbox_1_food_2', need: { rice: 2, licorice: 1 }, buff: { regen: 6 }, t: '每秒回復 6 生命' },
  f_crabrice: { name: '蟹肉碎拌飯', icon: 'sandbox_1_food_1', need: { rice: 1, crab: 1 }, buff: { def: .15 }, t: '防禦力 +15%' },
  f_smoked: { name: '松枝燻肉', icon: 'sandbox_1_food_3', need: { beef: 1, pepper: 1 }, buff: { atk: .1 }, t: '攻擊力 +10%' },
  f_sashimi: { name: '鮮切蟹生', icon: 'sandbox_1_food_4', need: { crab: 2 }, buff: { crit: 6 }, t: '暴擊率 +6%' },
  f_wrap: { name: '炭烤獸肉捲餅', icon: 'sandbox_1_food_6', need: { poultry: 1, rice: 1 }, buff: { move: .1 }, t: '移動速度 +10%' },
  f_egg: { name: '固態源溏心蛋補劑', icon: 'sandbox_1_food_36', need: { egg: 2 }, buff: { sp: 25 }, t: '技力回復 +25%' },
  f_hunter: { name: '獵人飯包', icon: 'sandbox_1_food_7', need: { venison: 1, rice: 1, mushroom: 1 }, buff: { atk: .08, hpp: 10 }, t: '攻擊力 +8%、生命 +10%' },
  f_pie: { name: '超級厚餡餅', icon: 'sandbox_1_food_8', need: { beef: 1, egg: 1, rice: 1 }, buff: { hpp: 20 }, t: '生命上限 +20%' },
  f_mixrice: { name: '香煎雜肉飯', icon: 'sandbox_1_food_10', need: { venison: 1, beef: 1, rice: 1 }, buff: { atk: .14 }, t: '攻擊力 +14%' },
  f_jerky: { name: '脫水增味肉乾', icon: 'sandbox_1_food_11', need: { venison: 2, pepper: 1 }, buff: { critDmg: 25 }, t: '暴擊傷害 +25%' },
  f_crabsteam: { name: '蟹殼蒸飯', icon: 'sandbox_1_food_13', need: { crab: 1, rice: 2, snake: 1 }, buff: { def: .2, res: 10 }, t: '防禦 +20%、法抗 +10' },
  f_yan: { name: '炎國荒地菜肉酮', icon: 'sandbox_1_food_38', need: { pepper: 2, beef: 1, mushroom: 1 }, buff: { atk: .15, crit: 5 }, t: '攻擊力 +15%、暴擊率 +5%', chef: 1 },
  f_eastern: { name: '東國納米割烹', icon: 'sandbox_1_food_28', need: { crab: 1, mushroom: 1, flower: 1 }, buff: { mf: 30, gold: 30 }, t: '稀有掉落 +30%、龍門幣 +30%', chef: 1 },
  f_laterano: { name: '拉特蘭聖音湯醇', icon: 'sandbox_1_food_33', need: { dragon: 1, egg: 1, licorice: 1 }, buff: { regen: 12, res: 15 }, t: '每秒回復 12 生命、法抗 +15', chef: 1 },
  f_feast: { name: '部族狂歡晚宴', icon: 'sandbox_1_food_42', need: { supermeat: 1, horn: 1, rice: 2, pepper: 1 }, buff: { atk: .2, hpp: 20, mf: 40 }, t: '攻擊 +20%、生命 +20%、稀有掉落 +40%', chef: 1 },
  f_gumi: { name: '古米特製大鍋燉', icon: 'sandbox_1_food_0', need: { beef: 2, pepper: 1, mushroom: 1, shell: 1 }, buff: { physP: 12, artsP: 12, dr: 6 }, t: '物理／法術強度 +12%、傷害減免 +6%', chef: 1 },
};
for (const [id, f] of Object.entries(FOODS)) CONSUM[id] = { name: f.name, icon: f.icon, food: 1, heal: .25, cd: 5, desc: `料理：回復 25% 生命，10 分鐘內${f.t}（料理效果同時只能有一種）。` };
CONSUM.cage = { name: '捕獵籠', icon: 'sandbox_1_tactical_20', price: 80, cage: 1, cd: 1, desc: '對附近生命較低的狩獵物使用（按 G 或放進腰包），有機率捕獲帶回家園獸欄。生命越低越容易成功。' };
CONSUM.cage2 = { name: '高級捕獵籠', icon: 'sandbox_1_tactical_27', price: 400, cage: 2, cd: 1, desc: '捕獲率大幅提升，大型狩獵物也抓得住。' };
CONSUM.feed = { name: '馴獸口糧', icon: 'sandbox_1_tactical_41', price: 40, desc: '在獸欄餵食，讓狩獵物下一次產出量加倍。' };
// 更多裝備底材
BASES.push(
  { slot: 'weapon', name: '長柄戰錘', svg: 'hammer', main: { atk: 17, critDmg: 10 }, minLv: 10 },
  { slot: 'weapon', name: '輕型弩', svg: 'crossbow', main: { atk: 12, crit: 4 } },
  { slot: 'weapon', name: '源石術典', svg: 'tome', main: { atk: 12, sp: 6 }, minLv: 6 },
  { slot: 'weapon', name: '拳刃', svg: 'katar', main: { atk: 10, aspd: 10 }, minLv: 18 },
  { slot: 'weapon', name: '薩卡茲巨劍', svg: 'great', main: { atk: 24, critDmg: 15 }, minLv: 36 },
  { slot: 'head', name: '烏薩斯毛帽', svg: 'hat', main: { hp: 50, res: 6 }, minLv: 22 },
  { slot: 'head', name: '指揮官戰盔', svg: 'helm', main: { hp: 80, def: 6, crit: 2 }, minLv: 30 },
  { slot: 'body', name: '雪原斗篷', svg: 'coat', main: { hp: 100, res: 8, move: 3 }, minLv: 24 },
  { slot: 'body', name: '近衛制式戰甲', svg: 'armor2', main: { hp: 170, def: 12 }, minLv: 32 },
  { slot: 'feet', name: '雪地靴', svg: 'boots', main: { hp: 50, res: 4, move: 3 }, minLv: 22 },
  { slot: 'feet', name: '突擊者護脛', svg: 'boots', main: { hp: 70, def: 5, move: 6 }, minLv: 30 },
);
export const SELL = id => MATS[id]?.sell ?? ({ 0: 8, 1: 20, 2: 45, 3: 120, 4: 300 }[MATS[id]?.r ?? 0]);

// 釀藥物品是原創遊戲配方，沿用背包堆疊與藥品使用系統。
for (const [id, h] of Object.entries(HERBS)) MATS[id] = { ...h, sell: 0, desc: h.desc + ' 採集地：' + ZONES[h.zone].name };
for (const [id, h] of Object.entries({...REAGENTS, ...INTERMEDIATES})) MATS[id] = { ...h, r: 0, sell: 0, brewing: true, desc: REAGENTS[id] ? '製藥輔料；向調香師購買，供多種釀藥配方使用。' : '調香師加工的製藥半成品；可囤放，供進階配方使用。' };
for (const [id, p] of Object.entries(BREW_POTIONS)) CONSUM[id] = { ...p, desc: p.desc + ' 每次釀製產出 2 瓶。同類釀製藥共用冷卻，增益互相替換；持續回復會覆蓋原效果。' };
