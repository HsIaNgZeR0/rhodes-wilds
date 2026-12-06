import fs from 'node:fs';
import assert from 'node:assert/strict';
import { pathToFileURL, fileURLToPath } from 'node:url';
const root=fileURLToPath(new URL('../', import.meta.url));
const { installCamp, placeCampNpcs, CAMP_NPCS, campAction, campPanel, penCost } = await import(pathToFileURL(root+'/js/camp.js'));
const { genWorld } = await import(pathToFileURL(root+'/js/world.js'));
const { MATS, CONSUM } = await import(pathToFileURL(root+'/js/data.js'));
const { mapPoint, zoomMapAt } = await import(pathToFileURL(root+'/js/mapview.js'));
const npcs=placeCampNpcs(genWorld());assert.equal(npcs.length,10);assert.equal(new Set(npcs.map(x=>x.id)).size,10);
for(const n of npcs)for(const ext of ['png','atlas','skel'])assert(fs.existsSync(`${root}/assets/op/${n.ch}/build_${n.ch}.${ext}`));
let uid=1;const G={S:{gold:100000,lv:1,penCap:6,pets:[],stack:{},bag:[],equip:{}},P:{x:0,y:0,hp:1,sp:0,dead:0},st:{maxHp:520},npcs,BAG_MAX:48,t:0,ui:{iconId:()=>'',iconOf:()=>''},has:m=>Object.entries(m).every(([k,n])=>(G.S.stack[k]||0)>=n),pay:m=>{for(const [k,n]of Object.entries(m))G.S.stack[k]-=n;},addStack:(k,n)=>G.S.stack[k]=(G.S.stack[k]||0)+n,makeItem:(lv,rar,slot)=>({uid:uid++,ilvl:lv,rar,slot,plus:0,aff:[],name:'測試裝備'}),sellPrice:()=>100,itemScore:()=>10,base:()=>({}),enhCost:()=>({gold:100,mats:{}}),ENH_RATE:[1],enhance:()=> 'ok',reroll:()=>false};
installCamp(G);
const initial=G.S.gold;assert.equal(G.campBuy('flower','med1',5),null);assert.equal(G.S.stack.med1,5);assert.equal(G.S.gold,initial-CONSUM.med1.price*5);
for(const qty of [-1,0,NaN,1.5,1000])assert(G.campBuy('flower','med1',qty));
assert(G.campBuy('flower','cage',1));assert(G.campBuy('finlpp','med1',1));assert.equal(G.S.stack.cage,undefined);
G.S.gold=0;const before=G.S.stack.med1;assert(G.campBuy('flower','med1',1));assert.equal(G.S.stack.med1,before);
G.S.gold=100000;for(const k of Object.keys(MATS))G.S.stack[k]=1000;
assert.equal(G.campForge('weapon'),null);assert.equal(G.S.bag.length,1);assert(G.campForge('invalid'));
G.S.bag=Array(48).fill({});const fullGold=G.S.gold;assert(G.campForge('body'));assert.equal(G.S.gold,fullGold);G.S.bag=[];
assert.equal(G.campExpand(),null);assert.equal(G.S.penCap,8);G.campExpand();G.campExpand();assert.equal(G.S.penCap,12);const maxGold=G.S.gold;assert(G.campExpand());assert.equal(G.S.gold,maxGold);
G.P.x=npcs[0].x;G.P.y=npcs[0].y;assert.equal(campAction(G,'kalts',{service:'heal'}),null);assert.equal(G.P.hp,520);assert.equal(G.P.sp,100);
assert(campAction(G,'flower',{service:'expand'}));G.P.x=0;G.P.y=0;assert(campAction(G,'kalts',{service:'heal'}));
for(const npc of CAMP_NPCS){const html=campPanel(G,npc.id,(t,s)=>`<h2>${t}</h2>`);assert(html.includes(npc.role));assert(!/data-open=/.test(html));}
for(const anchor of [[0,0],[250,140],[800,400]])for(const factor of [.3,1.5,2,100]){
 const v={x:-123,y:47,scale:4,fit:2};const before=mapPoint(v,...anchor);zoomMapAt(v,...anchor,factor);const after=mapPoint(v,...anchor);assert(Math.abs(before.x-after.x)<1e-9);assert(Math.abs(before.y-after.y)<1e-9);assert(v.scale>=2&&v.scale<=16);
}
const source=fs.readFileSync(root+'/js/game.js','utf8');assert(source.includes("from './render2d.js'"));assert(!source.includes("from './render3d.js'"));
const { SpineAtlas }=await import(pathToFileURL(root+'/js/spine2d.js'));
globalThis.spine={Skeleton:class {},AnimationStateData:class {},AnimationState:class {constructor(){this.data={};}setAnimation(){return {};}}};
const atlas=Object.create(SpineAtlas.prototype);Object.assign(atlas,{free:[],next:0,slots:[],sheet:{height:2048},load:async()=>({data:{animations:[{name:'Idle'}],findAnimation:()=>({duration:1})},w:100,h:200,cx:0,bottom:0})});
for(let i=0;i<128;i++)await atlas.create('','');assert.equal(new Set(atlas.slots.map(x=>x.idx)).size,128);
await assert.rejects(atlas.create('',''),/圖集已滿/);assert.equal(atlas.next,128);
const first=atlas.slots[0];first.dispose();first.dispose();assert.equal(atlas.free.length,1);const reused=await atlas.create('','');assert.equal(reused.idx,0);assert.equal(new Set(atlas.slots.map(x=>x.idx)).size,128);
console.log('通過：十位 NPC 模型與站位、服務分工、購買數量／餘額、鍛造背包上限、獸欄上限、距離限制、滑鼠縮放錨點及上下限、平面渲染入口');
console.log('通過：128 格角色圖集、容量上限、重複回收與格子唯一性');
