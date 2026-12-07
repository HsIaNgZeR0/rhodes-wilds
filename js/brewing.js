// 原創野外藥草與營地釀藥；所有材料都可堆疊，不占裝備背包。
export const HERBS = Object.fromEntries([
 ['yarrow','荒原蓍草',1,'#a9c86d'],['sandroot','赤砂根',1,'#cf8960'],
 ['moss','裂縫苔',2,'#6ab890'],['bluecap','藍脈菌',2,'#779fea'],
 ['frostbell','霜鈴花',3,'#bce8ff'],['snowlichen','雪脂苔',3,'#d7eee2'],
 ['sootmint','煤煙薄荷',4,'#80aca0'],['copperbud','銅鐘蕾',4,'#d7aa75'],
 ['goldbloom','金穗花',5,'#f3d575'],['thistle','騎士薊',5,'#b699d6'],
 ['saltkelp','鹽風藻',6,'#70b9ad'],['mooncoral','月汐珊粉',6,'#e9bdcc'],
 ['reishi','丹霞靈芝',7,'#dc836d'],['cloudtea','雲露茶芽',7,'#b8dba2'],
].map(([id,name,zone,c])=>['herb_'+id,{name,zone,c,r:zone<3?0:zone<6?1:2,svg:'herb',brewing:true,desc:'地區專屬藥草；帶回營地交給調香師加工與釀製。'}]));
export const REAGENTS = {
 brew_water:{name:'淨化水',price:4,c:'#a6d9ec',svg:'flask'},
 brew_vial:{name:'密封藥瓶',price:6,c:'#d6e6e9',svg:'flask'},
 brew_yeast:{name:'培養酵母',price:10,c:'#dbcfa1',svg:'pill'},
 brew_filter:{name:'無菌濾布',price:8,c:'#c1d5db',svg:'med'},
};
export const INTERMEDIATES = {
 brew_dry:{name:'乾燥草藥包',c:'#a4bb72',svg:'herb'},
 brew_extract:{name:'澄清浸膏',c:'#75b7b1',svg:'flask'},
 brew_tincture:{name:'發酵原液',c:'#b794c8',svg:'flask'},
};
export const BREW_CATEGORIES = [['heal','回復'],['offense','進攻'],['support','防護'],['explore','探索'],['process','素材加工']];
const potion=(name,category,desc,effect,need,cd=30,dur=90)=>({name,category,desc,need,cd,dur,...effect,grp:category==='heal'?'heal':category==='support'?'special':'buff',brewGroup:category,svg:'flask',c:{heal:'#96d78d',offense:'#dc8d87',support:'#90bbde',explore:'#e0c27c'}[category]});
export const BREW_POTIONS = {
 brew_field: potion('蓍草野戰湯','heal','回復 18% 生命，12 秒再回復 24%。',{heal:.18,hot:.24,hotDur:12},{herb_yarrow:3,brew_water:1}),
 brew_sand: potion('赤砂凝血膏','heal','回復 38% 生命並解除控制。',{heal:.38,cleanse:1},{herb_sandroot:3,brew_dry:1}),
 brew_mind: potion('藍脈清醒露','heal','回復 28 點技力，30 秒內技力回復 +35%。',{sp:28,buff:{sp:35}},{herb_bluecap:3,brew_extract:1}),
 brew_snow: potion('霜鈴溫養液','heal','8 秒內回復 65% 生命，解除控制。',{hot:.65,hotDur:8,cleanse:1},{herb_frostbell:3,herb_snowlichen:2,brew_water:1},40),
 brew_dual: potion('金穗雙生酊','heal','回復 35% 生命與 35 點技力。',{heal:.35,sp:35},{herb_goldbloom:3,brew_tincture:2},40),
 brew_rebirth: potion('靈芝回春露','heal','回復 50% 生命，20 秒再回復 80%。',{heal:.5,hot:.8,hotDur:20},{herb_reishi:4,herb_cloudtea:2,brew_extract:2},65),
 brew_edge: potion('赤根淬刃酊','offense','90 秒內物理強度 +18%、物理穿透 +10%。',{buff:{physP:18,physPen:10}},{herb_sandroot:3,brew_tincture:1}),
 brew_arcane: potion('藍菌共鳴液','offense','90 秒內法術強度 +18%、法術穿透 +8。',{buff:{artsP:18,artsPen:8}},{herb_bluecap:3,brew_extract:1}),
 brew_fervor: potion('銅鐘奮戰劑','offense','60 秒內攻速 +18%、暴擊率 +8%。',{buff:{aspd:.18,crit:8}},{herb_copperbud:3,herb_sootmint:2,brew_tincture:1},35,60),
 brew_hunter: potion('騎士薊獵血酊','offense','60 秒內吸血 +7%、物理強度 +12%。',{buff:{leech:7,physP:12}},{herb_thistle:3,brew_tincture:2},40,60),
 brew_tide: potion('月汐術式露','offense','60 秒內法術強度 +25%、冷卻縮減 +8%。',{buff:{artsP:25,cdr:8}},{herb_mooncoral:3,herb_saltkelp:2,brew_extract:2},45,60),
 brew_crimson: potion('丹霞破陣酊','offense','45 秒內攻擊力 +25%、暴擊傷害 +30%。',{buff:{atk:.25,critDmg:30}},{herb_reishi:3,herb_thistle:2,brew_tincture:2},50,45),
 brew_bark: potion('裂苔護體膏','support','120 秒內防禦 +20%、受到治療 +12%。',{buff:{def:.2,healIn:12}},{herb_moss:3,brew_dry:1},35,120),
 brew_winter: potion('雪脂抗寒酊','support','解除控制，90 秒內法抗 +15、減傷 +5%。',{cleanse:1,buff:{res:15,dr:5}},{herb_snowlichen:3,herb_frostbell:1,brew_tincture:1},40),
 brew_shelter: potion('鹽藻避險露','support','1 秒無敵，60 秒內最大生命 +15%、減傷 +6%。',{iframe:1,buff:{hpp:15,dr:6}},{herb_saltkelp:3,herb_mooncoral:2,brew_extract:1},55,60),
 brew_cloud: potion('雲露守心丹','support','解除控制，120 秒內受到治療 +25%、法抗 +12。',{cleanse:1,buff:{healIn:25,res:12}},{herb_cloudtea:4,herb_reishi:1,brew_dry:2},45,120),
 brew_trail: potion('荒原行腳茶','explore','180 秒內移速 +12%、龍門幣掉落 +15%。',{buff:{move:.12,gold:15}},{herb_yarrow:2,herb_sandroot:1,brew_dry:1},40,180),
 brew_lantern: potion('薄荷夜巡飲','explore','180 秒內移速 +10%、稀有掉落 +20%。',{buff:{move:.1,mf:20}},{herb_sootmint:3,brew_extract:1},40,180),
 brew_prospector: potion('金穗探寶酒','explore','180 秒內稀有掉落 +35%、龍門幣掉落 +25%。',{buff:{mf:35,gold:25}},{herb_goldbloom:3,herb_thistle:1,brew_tincture:1},50,180),
 brew_pilgrim: potion('雲海遠行露','explore','240 秒內移速 +18%、稀有掉落 +25%、技力回復 +20%。',{buff:{move:.18,mf:25,sp:20}},{herb_cloudtea:3,herb_saltkelp:2,brew_extract:2},60,240),
};
export const BREW_RECIPES = Object.fromEntries(Object.entries(BREW_POTIONS).map(([id,p],i)=>[id,{name:p.name,category:p.category,need:{...p.need,brew_vial:1},gold:12+Math.floor(i/3)*8,out:2}]));
Object.assign(BREW_RECIPES,{
 brew_dry:{name:'乾燥草藥包',category:'process',need:{herb_yarrow:2,herb_sandroot:1,brew_filter:1},gold:4,out:3},
 brew_extract:{name:'澄清浸膏',category:'process',need:{herb_moss:2,herb_bluecap:1,brew_water:2,brew_filter:1},gold:6,out:2},
 brew_tincture:{name:'發酵原液',category:'process',need:{herb_yarrow:1,herb_bluecap:1,brew_yeast:1,brew_water:1},gold:6,out:2},
});
export const HERB_REGROW = 6*60*1000;
export function maxBrew(G,id){const r=Object.hasOwn(BREW_RECIPES,id)?BREW_RECIPES[id]:null;if(!r)return 0;return Math.max(0,Math.min(99,Math.floor(G.S.gold/r.gold),...Object.entries(r.need).map(([k,n])=>Math.floor((G.S.stack[k]||0)/n))));}
export function brewBatch(G,id,n){if(G.P?.dead)return '請先等待重新部署';const r=Object.hasOwn(BREW_RECIPES,id)?BREW_RECIPES[id]:null;if(!r||!Number.isInteger(n)||n<1||n>99)return '配方或批次數量無效';if(maxBrew(G,id)<n)return '龍門幣或釀藥材料不足';G.S.gold-=r.gold*n;for(const[k,v]of Object.entries(r.need))G.S.stack[k]-=v*n;G.addStack(id,r.out*n);return null;}
// 從營地可通行的地面才會生成採集點，且每個地區都有自己的兩種藥草。
export function createHerbPatches(w,zoneAt=(x,y)=>w.zone[Math.floor(y)*w.W+Math.floor(x)]){
 const seen=new Uint8Array(w.W*w.H),queue=[];const start=66*w.W+16;seen[start]=1;queue.push(start);
 for(let p=0;p<queue.length;p++){const i=queue[p],x=i%w.W,y=Math.floor(i/w.W);for(const[dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy,j=Y*w.W+X;if(X<1||Y<1||X>=w.W-1||Y>=w.H-1||seen[j]||w.block[j])continue;seen[j]=1;queue.push(j);}}
 const patches=[],counts=Array(8).fill(0), candidates=[];
 for(let y=4;y<w.H-4;y+=5)for(let x=4;x<w.W-4;x+=5){const i=y*w.W+x,z=zoneAt(x+.5,y+.5);if(!z||!seen[i]||Math.hypot(x-16,y-66)<18)continue;const pool=Object.keys(HERBS).filter(k=>HERBS[k].zone===z);if(!pool.length)continue;candidates.push({x,y,z,score:((x*73856093)^(y*19349663))>>>0});}
 candidates.sort((a,b)=>a.score-b.score);
 for(const {x,y,z} of candidates){if(counts[z]>=20)continue;const pool=Object.keys(HERBS).filter(k=>HERBS[k].zone===z),id=pool[counts[z]%2];patches.push({key:x+','+y,x:(x+.5)*64,y:(y+.5)*64,id,z});counts[z]++;}
 return patches;
}
export function harvestHerb(G,patch,now=Date.now()){
 if(!patch||!Object.hasOwn(HERBS,patch.id)||G.P.dead||Math.hypot(patch.x-G.P.x,patch.y-G.P.y)>105)return false;
 G.S.harvestedHerbs ||= {};
 const last=G.S.harvestedHerbs[patch.key]||0;if(last&&now-last<HERB_REGROW)return false;
 G.S.harvestedHerbs[patch.key]=now;G.addStack(patch.id,3);return true;
}

// 終末地原圖已下載至 assets/icon；來源、原檔雜湊與裁切資訊見 endfield-sources.json。
const BREW_ICONS = {
  "herb_yarrow": "ef_item_plant_grass_1",
  "herb_sandroot": "ef_item_plant_sp_3",
  "herb_moss": "ef_item_drop_babyents_1",
  "herb_bluecap": "ef_item_plant_mushroom_2_2",
  "herb_frostbell": "ef_item_plant_crylplant_1_1",
  "herb_snowlichen": "ef_item_plant_moss_3",
  "herb_sootmint": "ef_item_plant_grass_2",
  "herb_copperbud": "ef_item_plant_moss_1",
  "herb_goldbloom": "ef_item_plant_sp_4",
  "herb_thistle": "ef_item_plant_grass_spc_2",
  "herb_saltkelp": "ef_item_plant_crylplant_2_1",
  "herb_mooncoral": "ef_item_plant_crylplant_2_2",
  "herb_reishi": "ef_item_plant_mushroom_2_1",
  "herb_cloudtea": "ef_item_plant_crylplant_1_3",
  "brew_water": "ef_item_liquid_water",
  "brew_vial": "ef_item_glass_bottle",
  "brew_yeast": "ef_item_plant_mushroom_seed_1_1",
  "brew_filter": "ef_item_quartz_glass",
  "brew_dry": "ef_item_plant_grass_spc_powder_1",
  "brew_extract": "ef_item_plant_moss_spc_powder_1",
  "brew_tincture": "ef_item_liquid_plant_grass_1",
  "brew_field": "ef_item_bottled_flower1spc_1",
  "brew_sand": "ef_item_bottled_rec_hp_1",
  "brew_mind": "ef_item_bottled_flower2spc_1",
  "brew_snow": "ef_item_bottled_grass2spc_1",
  "brew_dual": "ef_item_bottled_flower1spc_2",
  "brew_rebirth": "ef_item_bottled_flower1spc_3",
  "brew_edge": "ef_item_bottled_insec1_1",
  "brew_arcane": "ef_item_bottled_insec1_2",
  "brew_fervor": "ef_item_bottled_rec_hp_4",
  "brew_hunter": "ef_item_bottled_moss_1_2_1",
  "brew_tide": "ef_item_bottled_flower2spc_2",
  "brew_crimson": "ef_item_bottled_rec_hp_5",
  "brew_bark": "ef_item_bottled_rec_hp_2",
  "brew_winter": "ef_item_bottled_grass2spc_2",
  "brew_shelter": "ef_item_bottled_rec_hp_3",
  "brew_cloud": "ef_item_bottled_flower2spc_3",
  "brew_trail": "ef_item_bottled_grass1spc_1",
  "brew_lantern": "ef_item_bottled_food_4",
  "brew_prospector": "ef_item_bottled_grass1spc_2",
  "brew_pilgrim": "ef_item_bottled_food_5"
};
for (const collection of [HERBS, REAGENTS, INTERMEDIATES, BREW_POTIONS]) for (const [id,item] of Object.entries(collection)) item.icon = BREW_ICONS[id];
