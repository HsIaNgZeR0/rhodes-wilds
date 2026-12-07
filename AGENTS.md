# 開發交接：羅德島：荒原行者（rhodes-wilds）

## 終末地圖示與自動入場（2026-12-07，Codex）
- 新增的 20 藥物、14 藥草、4 輔料與 3 半成品共 41 項，全部使用本機 assets/icon/ef_*.png。依透明範圍裁切、等比例縮至 112px、置中於 128×128 透明畫布，未改原色。原圖來源、對應物品、裁切範圍與原始 SHA-256 記在 assets/icon/endfield-sources.json；可用 py -3 scripts/import-endfield-icons.py 重新匯入（需 Pillow）。不要把原圖快取 work/ 提交。
- 名稱、用途與配方仍是本作原創，僅借用終末地圖像作視覺表示；並非把終末地原物品的效果搬進來。採集點、背包、釀造頁與腰包均沿用同一組圖示。
- index.html 的載入頁完成 G.init 後直接移除，不再顯示開始作戰按鈕、也不自動打開說明。說明仍由 H／右上角進入。手機全螢幕／橫向嘗試移到首次觸控，遵守瀏覽器手勢要求。

## 草藥採集與釀藥（2026-12-07，Codex）
- 新增 js/brewing.js：20 種釀製藥物、14 種專屬藥草、4 種輔料、3 種半成品，共 23 配方；資料併入 data.js 的 MATS／CONSUM，背包「藥草與製藥」獨立分類。這批是原創遊戲配方，41 項物品圖示已改用終末地遊戲原圖（華法琳 Wiki 整理）。
- 調香師服務增加「草藥釀造／製藥輔料」，釀造分回復／進攻／防護／探索／素材加工。只允許在調香師附近操作，支援 1、5、最大（至多 99）批；每批藥物產出 2 瓶，所有素材必須充足才扣款與扣料。製藥素材不會出現在回收商清單。
- createHerbPatches(world, zoneIndexAt) 僅在營地可通行的地面生成，每區 20 點、共 140 點。每點按 F 採集 3 份，現實時間 6 分鐘再生，小地圖淺綠點顯示可採狀態。S.harvestedHerbs 的預設值已放進 newSave()，舊存檔自動補上。
- 一般敵人／首領會掉落當地藥草；召喚物不掉。新藥需釀製，不加入一般買藥或隨機成品藥掉落池。同類釀製藥共用冷卻、同類增益互相替換，持續回復沿用單一 hot 欄位。
- 驗證：node scripts/check-brewing.mjs（配方、素材用途、交易、地區採集、存檔預設、20 藥效果、冷卻與增益替換）。另已實測採集→買輔料→釀製→腰包使用→重新載入庫存保留。

## 面板排版整理（2026-12-06，Codex）
- js/ui.js 的 head() 產生固定標題與 p-body 內容捲動區；每個面板的內容都必須留在 p-body 內。重繪同頁時保留內容捲動位置。
- 背包分「裝備背包／素材與消耗品」，物品分類用頁籤、排序用選單；基本屬性先列六項，其餘收進「更多屬性」。說明分操作／戰鬥／探索與養成／設定與存檔。
- 天賦樹只在 treeviewport 內橫向捲動；商店統一單價、數量輸入、購買與最大量，避免每件物品重複排列多個數量按鈕。營地服務分工保持原狀。
- 已檢查桌面、600px、390px 視窗；窄版改為單欄、家園農田四欄，注意不要用固定寬度撐出面板。

## 玩家顯示修正（2026-12-06，Codex）
- js/player-view.js 管理穩定左右朝向與玩家骨架對齊；接近正上／正下（水平分量 <18%）保持原朝向，技能／翻滾／移動同步更新 P.face 與瞄準。
- 僅玩家的戰鬥／基建模型啟用 anchorRoot；以 root 骨架節點對準腳底，以 F_Head 相對高度統一身高，武器長度只影響圖集內縮放、不影響畫面身形。一般 NPC／敵人沿用原配置。
- 驗證：node scripts/check-player-view.mjs，使用四位幹員的實際 Spine 資料檢查腳底、留白與兩種模型的身高一致。

## 戰鬥節奏更新（2026-12-06，Codex）
- 新增 js/combat.js：三段普攻（0.9／1／1.65 倍）、第三段近戰加寬／遠程穿透、精準閃避（翻滾前 0.12 秒內實際躲到命中才觸發，技力 +8、一次反擊 ×1.5）、破勢（2.4 秒受傷 ×1.35，首領短硬直）。皆為暫態欄位，不改存檔格式。
- 敵人預警與實際命中共用鎖定方向／位置；近戰扇形可繞背，重甲正面減傷、硬直與背面可突破，快速敵人包抄、遠程側移、術師／炮手定點轟擊。新增功能不得重新引入 Canvas filter／shadowBlur。
- 普攻與技能延遲由遊戲時間佇列處理，暫停不結算，死亡／傳送／切換幹員清除；翻滾／技能取消尚未出手的普攻，高攻速的下一次普攻不得取消上一發。
- 檢查：node scripts/check-combat.mjs，另需執行效能與營地地圖檢查。新增模組已登錄 importmap。

## 最新畫面與營地分工（2026-12-06，Codex）
- 使用者要求降低開發負擔，預設畫面改為 **Canvas 2D 固定 43° 斜俯視**。入口為 `js/render2d.js` 與 `js/spine2d.js`；不再載入 Three.js 場景。下文舊 3D 架構說明僅供歷史參考。
- 角色使用專用 Spine 圖集，每秒 30 次動畫更新，主畫面維持逐幀繪製。圖集按已分配格數增加高度，每次動畫更新只複製一次 2D 快照，不要讓每個角色分別複製 WebGL 畫布。
- 遊玩畫面與 M 地圖均以滑鼠所在位置為縮放中心。遊玩時 Home 重置跟隨；地圖可拖曳，另有全圖與定位玩家按鈕（`js/mapview.js`）。
- `js/camp.js` 管理 10 位營地 NPC、分類服務與交易檢查。背包／天賦／技能／幹員／地圖／委託／說明只從右上列或其快捷鍵進入，NPC 不得重複開啟這些面板。
- 營地服務：凱爾希＝醫療；調香師＝藥品；傑西卡＝裝備買賣；年＝鍛造與重鑄；米格魯＝裝備升級；安潔莉娜＝素材回收；清流＝種苗；蛇屠箱＝飼料與獸欄擴建；流星＝捕獵用品；古米＝料理。
- 驗證：`node scripts/check-camp-map.mjs`。新增的五位 NPC 基建模型來自 `isHarryh/Ark-Models`，放在 `assets/op/`。
- 效能：`spine2d.js` 將模型解析／實例建立分批排程，只把可見角色壓入非同步 ImageBitmap 快照；快照與格子座標必須一起發布，舊快照必須釋放。沒有 ImageBitmap 的瀏覽器保留 Canvas 相容模式。
- 地形與布景在載入時預熱、遊玩時用短時間背景工作預載；`GROUND_DECOR` 的草叢、碎石等直接畫進地形快取，不得再用大型透明布景逐幀畫。HUD 最多 30 Hz 且僅更新變動內容，冷卻條不要重建整個腰包。
- 遊戲畫布約限制 207 萬像素，HUD 保留原生文字；暫停面板的背景只在需要時重畫。新增回歸檢查：`node scripts/check-performance.mjs`。

明日方舟同人 3D 開放世界動作刷寶（參考 MC Dungeons，加上黑色沙漠式衝裝）。純靜態網頁：Three.js r170＋Spine 3.8 看板角色，**沒有建置步驟**，改完存檔重新整理即可。

- 本機資料夾：`C:\Users\a0966\Documents\Codex\2026-10-29\b\outputs\CLAUDE\rhodes-wilds`
- GitHub：https://github.com/HsIaNgZeR0/rhodes-wilds （main 分支，公開）
- 線上版：https://hsiangzer0.github.io/rhodes-wilds/ （推上 main 後 1～2 分鐘自動部署）

## 必守規則
- 一律繁體中文（介面、註解、commit 訊息）。
- 素材：幹員、敵人、藥品、部分裝備優先用明日方舟本家／終末地官方素材（PRTS、isHarryh/Ark-Models）；環境美術符合原作氛圍：外環＝工業郊區荒原、切城＝城市廢墟、烏薩斯＝雪原。**除了家園之外不要做成森林**。
- 推送前先 `git pull --rebase`，不要 force push。
- 改任何 JS／CSS 都要把 `index.html` 裡**所有** `?v=` 版本標籤一起換新（例如 `20261206-3` → `20261207-1`），否則玩家會讀到舊快取；新增 JS 模組要加進 importmap。
- **不要和 Claude 同時改同一個檔案**：開工前看 `git log` 與本檔「目前狀態」，並告訴使用者你要改哪些檔。
- 新存檔欄位一定要在 `newSave()` 給預設值（`G.load` 會把舊存檔與預設合併）。

## 如果你的環境不能直接寫入這個資料夾／不能推送
1. 先 `git clone https://github.com/HsIaNgZeR0/rhodes-wilds.git` 拿最新版（不要用舊的複本）。
2. 在你的複本改好、測過後，產出 `git diff` 修補檔（或完整的修改後檔案），交給使用者。
3. 使用者會轉給 Claude 套用並推送。修補檔請註明根據哪一個 commit（`git log -1 --oneline`）。

## 本機執行與測試
```
node scripts/serve.js . 8806
```
開 http://127.0.0.1:8806/ ，按「開始作戰」。（必須用伺服器開，直接雙擊 index.html 會因 ES module 載入失敗。）
- 主控台測試掛鉤：`window.RW`（就是 `G`）。例：`RW.step(1/60)` 手動推進一幀、`RW.S` 存檔物件、`RW.P` 玩家、`RW.enemies`、`RW.P.x = 60*64` 瞬移。
- 存檔在 localStorage `rhodesWilds.save.v1`；`RW.reset()` 刪檔重來。
- 效能量測：`const t=performance.now(); RW.step(1/60); RW.R.render(); performance.now()-t`。

## 檔案
| 檔案 | 內容 |
|---|---|
| index.html | 畫布 `#gl`（3D）＋`#game`（2D 疊加）、HUD、importmap（`?v=` 版本） |
| css/style.css | 方舟風深色介面：HUD、面板、提示框、家園 |
| js/data.js | 所有數值資料：幹員 OPS（技能）、敵人 ENEMIES、區域 ZONES、稀有度 RAR、素材 MATS、消耗品 CONSUM、裝備欄 SLOTS、底材 BASES、詞條 AFFIX、傳說效果 LEGEND、天賦 TALENTS、作物 CROPS、狩獵物 ANIMALS、料理 FOODS、售價 SELL |
| js/world.js | 地圖生成 `genWorld()`（220×140 格）：區塊 block（0 可走／1 障礙／2 水）、區域、物件、出怪點 packs、獸群 herds、補給箱 chests、道路；常數 CAMP、HOME、PLOTS、KITCHEN、PEN、GATES、BOSSES、WAYPOINTS |
| js/render3d.js | Three.js 場景：地形（頂點色＋高度 `heightAt`，僅視覺）、水、低多邊形物件（InstancedMesh）、Spine 看板、特效、作物／寵物／補給箱動態、2D 疊加層（血條、傷害數字、名牌）、相機（Z/X/中鍵旋轉、滾輪縮放） |
| js/game.js | 核心：存檔、屬性計算、裝備／強化／分解／重鑄、輸入、移動碰撞、戰鬥與傷害、技能、藥品、經驗與精英化、NPC 互動、委託與主線、敵人 AI 與首領機制、掉落、出怪管理、家園（種田／料理／獸欄）、捕獲、補給箱、主迴圈 |
| js/ui.js | HUD 與所有面板：背包（傑西卡商店、年的鍛造共用）、天賦、技能（凱爾希）、幹員、地圖、委託（安潔莉娜）、藥品（調香師）、家園、說明 |
| js/spine.js | `SpineAtlas`：所有角色畫進同一張 2048 渲染目標（格子 256，共 64 格），直接共用 Three.js 的 GL 環境 |
| js/icons.js | 自繪 SVG 圖示（找不到官方圖的武器、防具、藥品） |
| vendor/ | three.module.min.js（r170）、spine-webgl-3.8.js |
| scripts/serve.js | 無快取靜態伺服器 |
| assets/op/ | 幹員 Spine：戰鬥模型 `<id>.skel/.atlas/.png`＋基建小人 `build_<id>.*`（走路用） |
| assets/enemy/、assets/animal/ | 敵人與生息演算動物 Spine |
| assets/icon/ | 官方圖示（頭像、技能、素材、料理、模組等），用 `IC(name)` 取路徑 |

## 架構重點
- **座標**：遊戲邏輯用像素（1 格＝`TILE`＝64）；render3d 轉成世界單位（1 格＝1）。碰撞是 2D 格子，地形高度只影響畫面。
- **主迴圈**（game.js `loop`）：`G.step(dt)` 更新邏輯 → `G.atlas.update(dt)` 畫 Spine → `G.render()`（`R.render()`＋小地圖）→ UI tick。面板開啟時 `G.paused`（NPC、背包、家園面板除外）。
- **角色顯示**：每個角色向圖集要一格（`G.atlas.create(base, file, {fit, anim})` 回傳 slot，有 `play/dispose/face/tint/visible`）。3D 中是面向相機的平面，UV 對到該格。幹員走路時切換成基建小人模型（戰鬥模型沒有 Move 動畫）。用完一定要 `slot.dispose()`，否則圖集 64 格會滿。
- **傷害**：物理＝攻擊減防禦（敵人用方舟式固定減免；玩家受傷用 raw²/(raw+def)）；法術＝法抗百分比；真實傷害無視防禦。
- **敵人數值**：`enemyStats()`，HP `(60+lv*28+lv²*.9)*E.hp`、攻擊 `(20+lv*7+lv²*.15)*E.atk`、防禦 `(3+lv*2.6)*E.def`。精英 ×2.6 血並有詞綴。
- **出怪**：`managePacks()` 依玩家距離生成／回收 packs、herds、首領；死光後冷卻重生。
- **裝備**：稀有度 0～4（普通～傳說），詞條隨稀有度增加，傳說有特殊效果；強化 +0～+15，+5 起會失敗、+10 以上失敗降階。
- **家園**：`S.plots[i]={crop,t0}`（現實時間生長）、`S.pets=[{id,t,fed,love}]`（每 5 分鐘產出）、`S.chests[i]`＝開啟時間（10 分鐘重生）。F 鍵在農田／炊事台／獸欄旁開家園面板；G 鍵捕獵籠。
- **按鍵**：WASD 移動、左鍵攻擊、空白／右鍵翻滾、QER 技能、1～4 腰包、F 互動、G 捕獲、I 背包、T 天賦、K 技能、O 幹員、M 地圖、J 委託、H 說明、Esc 關閉、Z/X 旋轉鏡頭。

## 目前狀態（2026-12-06，Claude）
- 2026-12-07：地圖擴為 220×252、七個地區（南方新增維多利亞／卡西米爾／伊比利亞／大炎，各有專屬敵人、首領、生物、美術物件與特產素材，見 data.js ZONES 的 mat／bossMat）。HWALL 為南北分隔崖，GATES 為關口。work/ 是 GPT 暫存，不要提交。
- 已完成並推送：3D 世界、四名幹員（阿米婭／陳／德克薩斯／斯卡蒂）、三區＋三首領（碎骨／梅菲斯特／霜星）、背包裝備強化、天賦、技能、藥品、委託主線、傳送點、家園、狩獵捕獲、補給箱。
- 最新修正：卡頓。Spine 圖集原本是獨立畫布，每幀複製 16MB 到 3D，現已改成直接畫進 Three.js 渲染目標；陰影 1536、像素比上限 1.5。
- 沒有人正在改任何檔案。要動手前告訴使用者要改哪些檔，避免與 Claude 衝突。
- 可以接手的方向（建議）：更多幹員、更多首領與地城、裝備套裝、獸欄擴建（`S.penCap`）、音效與背景音樂、手把支援、效能（遠處敵人隱藏 Spine slot、降低 `managePacks` 每幀掃描）。
