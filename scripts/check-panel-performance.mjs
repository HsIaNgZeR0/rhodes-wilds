import assert from 'node:assert/strict';
import {mountMap} from '../js/mapview.js';
const frames=new Map();let next=0,draws=0;
globalThis.requestAnimationFrame=fn=>{const id=++next;frames.set(id,fn);return id;};globalThis.cancelAnimationFrame=id=>frames.delete(id);globalThis.devicePixelRatio=1;
globalThis.ResizeObserver=class{observe(){}disconnect(){}};
const handlers={};const context=new Proxy({drawImage(){draws++;},measureText:()=>({width:40})},{get:(o,k)=>o[k]||(()=>{})});
const elements={};const host={querySelector:sel=>elements[sel]||=( {addEventListener(){},textContent:'',hidden:true})};
const canvas={parentElement:host,getContext:()=>context,getBoundingClientRect:()=>({width:800,height:600,left:0,top:0}),addEventListener:(n,fn)=>handlers[n]=fn,dataset:{},classList:{add(){},remove(){}},setPointerCapture(){},hasPointerCapture:()=>false};
const G={P:{x:1000,y:4000},S:{wp:{camp:1},gold:500},minimap:{}};
const dispose=mountMap(G,canvas);assert.equal(frames.size,1);
for(let n=0;n<100;n++)handlers.wheel({clientX:400,clientY:300,deltaY:-1,preventDefault(){},stopPropagation(){}});
assert.equal(frames.size,1);assert.equal(draws,0);
function flush(){const all=[...frames.values()];frames.clear();for(const fn of all)fn();}
flush();assert.equal(draws,1);
// 空白處移動沒有標記變化，不必每次重繪。
for(let n=0;n<100;n++)handlers.pointermove({clientX:1,clientY:1});flush();const idleDraws=draws;
for(let n=0;n<100;n++)handlers.pointermove({clientX:1+n*.01,clientY:1});assert.equal(frames.size,0);assert.equal(draws,idleDraws);
handlers.wheel({clientX:400,clientY:300,deltaY:1,preventDefault(){},stopPropagation(){}});assert.equal(frames.size,1);dispose();assert.equal(frames.size,0);flush();assert.equal(draws,idleDraws);
globalThis.window={};globalThis.document={getElementById:()=>({addEventListener(){}}),hidden:false};globalThis.addEventListener=()=>{};
const {G:game}=await import('../js/game.js');let atlasTicks=0;game.atlas={update(){atlasTicks++;}};game.paused=true;game.step(1);assert.equal(game.t,0);assert.equal(atlasTicks,0);game.paused=false;document.hidden=true;game.step(1);assert.equal(game.t,0);assert.equal(atlasTicks,0);
console.log('通過：地圖百次縮放合併為一次繪製、空白游標移動不重畫、關閉取消待繪圖、暫停／背景頁不更新世界與角色圖集');
// 使用實際家園倒數函式，驗證只在成熟／產出狀態改變時重建。
const {default:fs}=await import('node:fs');const {default:vm}=await import('node:vm');
const source=fs.readFileSync(new URL('../js/ui.js',import.meta.url),'utf8');const start=source.indexOf('function refreshHomeTimers()'),end=source.indexOf('\nUI.refreshHomeTimers =',start);
let now=100000,rebuilds=0;const small={textContent:''},bar={style:{}},petClock={dataset:{petTime:'0',ready:'0'},textContent:''};const plot={dataset:{i:'0'},classList:{contains:()=>false},querySelector:s=>s==='small'?small:bar};
const ui={cur:'home',htab:'farm'},state={S:{plots:[{crop:'rice',t0:90000}],pets:[{t:90000}]},PET_PERIOD:300000,petReady:()=>0};
const refresh=vm.runInNewContext(source.slice(start,end)+';refreshHomeTimers',{UI:ui,G:state,CROPS:{rice:{grow:30}},Date:{now:()=>now},modal:{querySelectorAll:s=>s.includes('plot')?[plot]:[petClock]},rerender:()=>rebuilds++,mt:s=>Math.ceil(s)+'秒',setHudText:(el,t)=>el.textContent=t,setHudStyle:(el,k,v)=>el.style[k]=v});
refresh();assert.equal(rebuilds,0);assert.equal(small.textContent,'20秒');now+=1000;refresh();assert.equal(small.textContent,'19秒');assert.equal(rebuilds,0);now=130000;refresh();assert.equal(rebuilds,1);
ui.htab='pen';refresh();assert.equal(rebuilds,1);assert(petClock.textContent.startsWith('下次產出'));state.petReady=()=>1;refresh();assert.equal(rebuilds,2);
console.log('通過：家園倒數保留節點、成熟與獸欄產出時正確重建');
