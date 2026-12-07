import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';
import { playerFacing, spriteLayout } from '../js/player-view.js';
// 最新等角視角：左右取決於世界 x−y；畫面垂直方向為 x=y。
assert.equal(playerFacing(-1,1,1),-1);assert.equal(playerFacing(1,-1,-1),1);assert.equal(playerFacing(-1,0,-1),1);assert.equal(playerFacing(1,-1,0),-1);assert.equal(playerFacing(-1,1+1e-12,1),-1);
const context={console};vm.createContext(context);vm.runInContext(fs.readFileSync(new URL('../vendor/spine-webgl-3.8.js',import.meta.url),'utf8'),context);const sp=context.spine;
for(const id of ['char_002_amiya','char_010_chen','char_102_texas','char_263_skadi']){
 const heights=[];
 for(const file of [id,'build_'+id]){
  const base=new URL(`../assets/op/${id}/`,import.meta.url);
  const atlas=new sp.TextureAtlas(fs.readFileSync(new URL(file+'.atlas',base),'utf8'),()=>({setFilters(){},setWraps(){},getImage(){return {width:2048,height:2048};}}));
  const data=new sp.SkeletonBinary(new sp.AtlasAttachmentLoader(atlas)).readSkeletonData(new Uint8Array(fs.readFileSync(new URL(file+'.skel',base))));
  const sk=new sp.Skeleton(data);sk.setToSetupPose();sk.updateWorldTransform();const off=new sp.Vector2(),size=new sp.Vector2();sk.getBounds(off,size,[]);
  const root=sk.findBone('root'),head=sk.findBone('F_Head');const info={w:size.x,h:size.y,cx:off.x+size.x/2,bottom:off.y,rootX:root.worldX,rootY:root.worldY,bodyHeight:(head.worldY-root.worldY)*1.85};
  const layout=spriteLayout(info,138*.8,true);
  assert.equal(layout.cx,root.worldX);assert.equal(layout.bottom,root.worldY);
  assert(layout.foot>=10&&layout.foot<128);
  const bottom=layout.foot+(info.bottom-root.worldY)*layout.scale,top=layout.foot+(info.bottom+info.h-root.worldY)*layout.scale;
  assert(bottom>=9.99&&top<=118.01,`${file} 必須完整落在圖集格子內`);
  heights.push(info.bodyHeight*layout.scale*layout.pixelToWorld);
 }
 assert(Math.abs(heights[0]-heights[1])<1e-6,`${id} 走路與戰鬥保持一致身高`);
}
console.log('通過：垂直方向穩定朝向、斜向翻面，以及四位幹員實際骨架的腳底對齊／武器留白／走路戰鬥身高一致');
