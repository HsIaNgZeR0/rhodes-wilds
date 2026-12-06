import assert from 'node:assert/strict';
import { Ground } from '../js/world.js';
import { SpineAtlas, CELL, SIZE } from '../js/spine2d.js';

// 繪製新地形時不做同步詳細建圖，工作去重且每批最多處理兩塊。
const jobs = []; globalThis.requestIdleCallback = fn => jobs.push(fn);
const ground = new Ground({ objs: [] }); let generated = 0;
ground.preview = () => ({});
ground.chunk = function(cx, cy) { generated++; const c = {}; this.cache.set(`${cx},${cy}`, c); return c; };
const context = { drawImage() {} }, cam = { x: 2000, y: 2000 };
ground.draw(context, cam, 1024, 1024);
assert.equal(generated, 0); const pending = ground.pending.size;
ground.draw(context, cam, 1024, 1024); assert.equal(ground.pending.size, pending);
const ready = ground.ready(); jobs.shift()(); assert(generated > 0 && generated <= 2);
while (jobs.length) jobs.shift()(); await ready;
assert.equal(ground.pending.size, 0); assert.equal(generated, pending);
delete globalThis.requestIdleCallback;

// 快照延遲完成時，動畫時間仍前進，且不會開始第二次同步讀回。
let captures = 0, resolveBitmap, closed = 0, animationTicks = 0;
globalThis.createImageBitmap = () => { captures++; return new Promise(resolve => resolveBitmap = resolve); };
const rectangleCalls = [];
const gl = { bindFramebuffer(){}, disable(){}, depthMask(){}, viewport(){}, clearColor(){}, clear(){}, enable(){}, scissor(...r){ rectangleCalls.push(r); }, flush(){} };
const slot = idx => ({ idx, visible:true, cull:false, face:1, scale:1, cx:0, bottom:0, st:{update(){animationTicks++;},apply(){}}, sk:{color:{set(){}},updateWorldTransform(){}} });
const first = slot(0), last = slot(127);
const atlas = Object.create(SpineAtlas.prototype);
Object.assign(atlas, { slots:[first,last], next:128, canvas:{width:SIZE,height:1}, sheet:{height:CELL,close(){closed++;}}, rectangles:new Map(), gl, renderer:{camera:{position:{},update(){}},begin(){},drawSkeleton(){},end(){}} });
atlas.update(1/30); assert.equal(captures,1); assert.equal(atlas.canvas.height,CELL);
assert.deepEqual(rectangleCalls.map(r=>r.slice(0,2)),[[0,0],[CELL,0]]);
const replacement=slot(127); atlas.slots[1]=replacement;
atlas.update(1/30); assert.equal(captures,1); assert.equal(animationTicks,4);
resolveBitmap({width:SIZE,height:CELL,close(){closed++;}}); await atlas.ready();
assert.equal(closed,1); assert(atlas.rectangles.has(last)); assert(!atlas.rectangles.has(replacement));
atlas.update(1/30); assert.equal(captures,2);
resolveBitmap({width:SIZE,height:CELL,close(){closed++;}}); await atlas.ready();
assert(!atlas.rectangles.has(last)); assert(atlas.rectangles.has(replacement)); assert.equal(closed,2);

// 不支援 ImageBitmap 時只切換一次相容模式，仍保留同一組座標。
let fallbackCopies=0;
globalThis.document={createElement:()=>({getContext:()=>({drawImage(){fallbackCopies++;}})})};
globalThis.createImageBitmap=()=>Promise.reject(new Error('模擬不支援'));
atlas.update(1/30); await atlas.ready();
assert.equal(atlas.bitmapUnavailable,true); assert.equal(fallbackCopies,1); assert(atlas.rectangles.has(replacement));
console.log('通過：地形非同步佇列、工作去重與批次上限、可見角色圖集壓縮、單一待處理快照、格子回收期間座標一致性、舊快照釋放與相容模式');
