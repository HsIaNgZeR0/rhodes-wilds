import fs from 'node:fs';
import assert from 'node:assert/strict';import {HERBS,REAGENTS,INTERMEDIATES,BREW_POTIONS,BREW_RECIPES,maxBrew,brewBatch,createHerbPatches,harvestHerb,HERB_REGROW} from '../js/brewing.js';
import {MATS,CONSUM} from '../js/data.js';import {genWorld,zoneIndexAt} from '../js/world.js';import {iconId} from '../js/icons.js';import {campAction,placeCampNpcs,installCamp,campPanel} from '../js/camp.js';
assert.equal(Object.keys(BREW_POTIONS).length,20);assert.equal(Object.keys(HERBS).length,14);assert.equal(Object.keys(REAGENTS).length,4);assert.equal(Object.keys(INTERMEDIATES).length,3);
for(const id of Object.keys({...HERBS,...REAGENTS,...INTERMEDIATES})){assert(MATS[id]);assert(Object.values(BREW_RECIPES).some(r=>r.need[id]),id+' 必須有用途');assert(iconId(id).startsWith('assets/icon/ef_'));assert(fs.existsSync(new URL('../'+iconId(id),import.meta.url)));}
for(const [id,r]of Object.entries(BREW_RECIPES)){assert(MATS[id]||CONSUM[id]);for(const k of Object.keys(r.need))assert(MATS[k]);assert(!r.need[id]);assert(r.out>0);assert(iconId(id));}
for(const p of Object.values(BREW_POTIONS))assert(p.heal||p.hot||p.sp||p.buff||p.iframe||p.cleanse);
const world=genWorld(),patches=createHerbPatches(world,zoneIndexAt);assert.equal(patches.length,140);assert.deepEqual(patches,createHerbPatches(world,zoneIndexAt));assert.equal(new Set(patches.map(p=>p.key)).size,patches.length);
for(const p of patches){assert.equal(HERBS[p.id].zone,zoneIndexAt(p.x/64,p.y/64));assert.equal(world.block[Math.floor(p.y/64)*world.W+Math.floor(p.x/64)],0);}
for(let z=1;z<=7;z++)assert.equal(patches.filter(p=>p.z===z).length,20);
const G={P:{x:0,y:0,dead:0},S:{gold:100000,stack:{},harvestedHerbs:{},bag:[],equip:{},lv:1,penCap:6,pets:[]},npcs:placeCampNpcs(world),BAG_MAX:48,ui:{iconId,brewTab:'process'},addStack:(id,n)=>G.S.stack[id]=(G.S.stack[id]||0)+n};installCamp(G);
for(const [id,r]of Object.entries(BREW_RECIPES)){G.S.stack={};for(const[k,n]of Object.entries(r.need))G.S.stack[k]=n*5;G.S.gold=r.gold*5;assert.equal(maxBrew(G,id),5);assert.equal(brewBatch(G,id,5),null);assert.equal(G.S.stack[id],r.out*5);assert.equal(G.S.gold,0);for(const k of Object.keys(r.need))assert.equal(G.S.stack[k],0);const before=JSON.stringify(G.S);assert(brewBatch(G,id,1));assert.equal(JSON.stringify(G.S),before);}
for(const n of [-1,0,1.2,100,NaN,Infinity])assert(brewBatch(G,'brew_field',n));assert(brewBatch(G,'__proto__',1));
G.S.gold=1000;G.S.stack={};assert.equal(G.campBuy('flower','brew_water',5),null);assert.equal(G.S.stack.brew_water,5);assert(G.campBuy('jesica','brew_water',1));
const p=patches[0],now=2000000000000;G.P.x=p.x;G.P.y=p.y;assert(harvestHerb(G,p,now));assert.equal(G.S.stack[p.id],3);assert(!harvestHerb(G,p,now+1000));assert(harvestHerb(G,p,now+HERB_REGROW));G.P.x+=200;assert(!harvestHerb(G,p,now+HERB_REGROW*2));G.P.dead=1;assert(!harvestHerb(G,p,now+HERB_REGROW*3));G.P.dead=0;
G.S.stack=Object.fromEntries(Object.keys({...MATS}).map(k=>[k,100]));G.S.gold=10000;const npc=G.npcs.find(n=>n.id==='flower');G.P.x=npc.x;G.P.y=npc.y;assert.equal(campAction(G,'flower',{service:'brew',id:'brew_field',n:1}),null);assert(campAction(G,'nian',{service:'brew',id:'brew_field',n:1}));G.P.x+=500;assert(campAction(G,'flower',{service:'brew',id:'brew_field',n:1}));assert(campPanel(G,'flower',()=>'', 'brew').includes('素材加工'));
console.log('通過：20 藥物、21 素材用途與圖示、23 配方批量交易／不足與無效數量、140 分區採集點、再生與重複採集、輔料購買與 NPC 距離權限');
// 實際用藥：同類共用冷卻、替換增益，不會無限疊加；舊存檔仍有採集預設欄位。
globalThis.window={};globalThis.document={getElementById:()=>({addEventListener(){}})};globalThis.addEventListener=()=>{};globalThis.localStorage={getItem:()=>null};
const {G:game}=await import('../js/game.js');game.S=game.load();assert.deepEqual(game.S.harvestedHerbs,{});game.linkEquip();game.P={hp:100,sp:0,dead:0,potCd:{},skillCd:[0,0,0],dodgeCd:0,iframe:0,x:3840,y:3840};game.st=game.stats();game.sfx=()=>{};
for(const id of Object.keys(BREW_POTIONS)){game.buffs=[];game.P.potCd={};game.S.stack[id]=2;game.usePotion(id);assert.equal(game.S.stack[id],1);assert(game.P.potCd[id]>0);game.usePotion(id);assert.equal(game.S.stack[id],1);}
game.buffs=[];game.P.potCd={};game.S.stack.brew_edge=2;game.S.stack.brew_arcane=2;game.usePotion('brew_edge');game.usePotion('brew_arcane');assert.equal(game.S.stack.brew_arcane,2);game.P.potCd={};game.usePotion('brew_arcane');assert.equal(game.buffs.filter(b=>b.brewGroup==='offense').length,1);assert.equal(game.buffs.find(b=>b.brewGroup==='offense').id,'brew_arcane');
console.log('通過：20 種藥物實際使用、同類冷卻／增益替換、採集存檔預設欄位');

const sources=JSON.parse(fs.readFileSync(new URL('../assets/icon/endfield-sources.json',import.meta.url),'utf8'));assert.equal(sources.assets.length,41);
for(const a of sources.assets){const png=fs.readFileSync(new URL('../assets/icon/'+a.icon+'.png',import.meta.url));assert.equal(png.readUInt32BE(16),128);assert.equal(png.readUInt32BE(20),128);assert.equal(iconId(a.gameId),'assets/icon/'+a.icon+'.png');assert(a.sourceSha256 && a.crop && a.itemUrl && a.imageUrl);}
const html=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8');assert(!html.includes('id="start"'));assert(!html.includes("G.ui.open('help')"));assert(html.includes("getElementById('loading').remove()"));
console.log('通過：41 張終末地本機圖示、128×128 尺寸／來源紀錄、載入完成直接入場');
