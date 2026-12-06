# 開發交接：羅德島：荒原行者（rhodes-wilds）

明日方舟同人 3D 開放世界動作刷寶（參考 MC Dungeons）。純靜態網頁：Three.js r170＋Spine 3.8 看板角色，沒有建置步驟。
GitHub：HsIaNgZeR0/rhodes-wilds（main），Pages：https://hsiangzer0.github.io/rhodes-wilds/

## 必守規則
- 一律繁體中文（介面、註解、commit）。
- 素材：幹員、敵人、藥品、部分裝備優先用明日方舟本家／終末地官方素材；環境美術要符合原作氛圍（外環＝工業郊區荒原、切城＝城市廢墟、烏薩斯＝雪原），不要做成森林。
- 推送前先 `git pull --rebase`，不要 force push；改 JS 要換 index.html importmap 裡所有 `?v=` 版本標籤；新增 JS 模組要加進 importmap。
- 開工前看 `git log`，**不要和另一邊同時改同一個檔案**。

## 檔案
| 檔案 | 內容 |
|---|---|
| js/data.js | 幹員、技能、敵人、區域、裝備底材、詞條、天賦、作物 CROPS、狩獵物 ANIMALS、料理 FOODS |
| js/world.js | 地圖生成（220×140 格）、區域、家園 HOME／PLOTS／PEN、出怪點／獸群／補給箱 |
| js/render3d.js | Three.js 場景、地形、低多邊形物件、Spine 看板、特效、2D 疊加層（血條、傷害數字） |
| js/game.js | 存檔、屬性、戰鬥、敵人 AI、掉落、主迴圈（`window.RW` 為測試掛鉤） |
| js/ui.js | HUD 與所有面板 |
| js/spine.js | Spine 圖集（離屏 WebGL） |
| js/icons.js | 自繪 SVG 圖示 |

座標：遊戲邏輯用像素（1 格＝64），render3d 轉成世界單位（1 格＝1）。存檔 localStorage `rhodesWilds.save.v1`；新欄位要在 `G.load` 補預設值。
本機測試：`node scripts/serve.js . 8806`，開 http://127.0.0.1:8806/ ；`RW.step(dt)` 可手動推進。

## 最近更新（Claude，2026-12-06）
地圖放大（220×140）、三區環境美術重做、家園（農田、炊事台、獸欄）、野外狩獵物（G 鍵捕獵籠）、補給箱、更多裝備與敵人已推送。js/ 可以改了，動手前先 pull。
