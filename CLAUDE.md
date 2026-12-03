# 小小送貨日 — 給 Claude Code 的專案說明

## 溝通
- 一律用繁體中文回答與寫註解。
- 使用者是非工程背景的行政助理，說明要白話、少術語；改動前先用一兩句說要做什麼。

## 專案是什麼
療癒系送咖啡網頁遊戲原型。玩家是小幽靈，在黏土風格的浮島小鎮沖咖啡、加配料、送給 3 位幽靈客人。
沒有計時：每天 8 張訂單，送完打烊看小結。還有穿牆（靈力）、愛心小店、收集物與裝飾、咖啡簿（客人故事與喜好）。

## 檔案
- `index.html`：遊戲的畫面結構與主程式（一個 ES module）。Three.js r170 透過 importmap 從 cdn.jsdelivr.net 載入，沒有建置步驟。
- `data.js`：文字與設定資料（飲料、配料、客人最愛、故事 `STORIES`、生日、台詞 `LINES`、季節與節日 `SEASONS`、天氣、收集物名稱、新居民入住與信件）。只放純資料，不依賴程式；index.html 用 `import {…} from './data.js'` 取用。改台詞、故事優先改這裡。
- `style.css`：畫面樣式（按鈕、面板、小地圖、桌機與手機版面）。
- `movable.js`：建築模型上會動的部分（門窗、吊牌、風向標）與擺放點盆栽。
- `compress-models.bat`／`tools/compress-models.mjs`：壓縮 models/ 的 GLB（meshopt＋量化，約縮成 1/5）。從 Blender 匯出新檔後雙擊 bat 即可，已壓縮的會跳過。它也會把 COLOR_1 的真正顏色搬回 COLOR_0、角色只留自己的動作、保留空的擺放點節點，並讓門窗等會轉動零件的轉軸留在原處（量化位移放到 `<名稱>_mesh` 子節點）。遊戲用 `gltfLoader()` 讀取（含 MeshoptDecoder），未壓縮的檔案也能讀。
- `models/`：Blender 匯出的 GLB，啟動時用 fetch 自動載入（見 `CHAR_INFO`、`loadGLB`、`attachGLB`）。
- `blender/`：四個角色的 Blender 建模腳本（建模＋綁骨＋動作＋匯出 GLB），直接在 Blender Scripting 分頁執行。

## 執行
需要本機伺服器（Live Server、`npx serve .` 或 `python -m http.server`）。用 file:// 開會讀不到 models/。

## 角色與模型約定
| 角色 | 遊戲 id | GLB | 動作名稱 | 頭中心高度 / 頭半徑 |
| --- | --- | --- | --- | --- |
| 主角 | player | char_player.glb | Idle, Float, Happy, Wave | 1.18 / 0.62 |
| Mori（噴泉邊的爺爺，戴帽子） | mori | char_mori.glb | Mori_Idle, Mori_Happy, Mori_Wave, Mori_Nod | 1.16 / 0.62 |
| Pip（麵包店學徒） | pip | char_pip.glb | Pip_Idle, Pip_Happy, Pip_Wave, Pip_Knead | 1.16 / 0.60 |
| Vega（高台上的觀星幽靈，原名 Null） | vega | char_vega.glb | Vega_Idle, Vega_Happy, Vega_Wave, Vega_Look | 1.10 / 0.63 |
| Juno（畫家） | juno | char_juno.glb | Juno_Idle, Juno_Happy, Juno_Wave, Juno_Paint | 1.16 / 0.61 |
| Lulu（怕生的小幽靈） | lulu | char_lulu.glb | Lulu_Idle, Lulu_Happy, Lulu_Wave, Lulu_Peek | 1.04 / 0.56 |
| Pom（郵差） | pom | char_pom.glb | Pom_Idle, Pom_Happy, Pom_Wave, Pom_Hurry | 1.14 / 0.60 |

- 單位公尺；Blender 正面 −Y，匯出後遊戲正面 +Z；原點在裙擺最低點中央；遊戲裡把模型抬高 0.32 m 讓它飄著。
- 骨頭：root、body、head、skirt、arm.L、arm.R。
- 模型臉部是空白的：表情（開心、眨眼、臉紅）由遊戲畫在一片貼圖上，掛在 head 骨頭前方。若改了 Blender 腳本的頭高或頭半徑，要同步改 `CHAR_INFO`。
- 顏色與烘焙陰影存在頂點顏色（COLOR_0）。若匯出時多了一層空白顏色屬性（COLOR_0 全白、顏色跑到 COLOR_1），遊戲的 `fixVertexColors` 會自動改用 COLOR_1；根本解法是在 Blender 刪掉多的那層 Color Attribute 再匯出，Vega 帽尖星星有發光材質。
- 每個角色要在各自的 .blend 檔匯出，否則 glTF 匯出器可能把別的角色的動作一起帶進去。
- 頭中心高度＝模型 head 骨頭高度＋0.12（七個角色都一樣）。Juno、Lulu、Pom 沒有 Blender 腳本，數值是從 GLB 量出來的。
- Blender 匯出的角色 GLB 常夾帶別的角色的動作；壓縮工具會只留自己的動作。

## 程式結構重點（index.html 的 module 內）
- 場景建置 → 角色（`ghostRig`、`makeNPC`、`NPCS`）→ 托盤／小店（`SHOP`、`UP`）→ 一天（`DAY`、`newDay`、`showDaySummary`）→ 互動（`brew`、`deliver`、配料台、點心）→ 導航（目標箭頭、地面箭頭、小地圖）→ GLB 載入 → 主迴圈 `step()`。
- 文字泡泡、標籤、愛心等 Sprite 放在 `overlay` 場景，在主場景（含 GTAO）畫完後才疊上，避免黑框。
- 建築與道具模型（「建築與道具模型」區塊，`swapBuilding`）：啟動時從 models/ 載入 `bld_*.glb` 與道具 GLB，載到就把程式畫的建築（`BLD`、`cafeShell`、`CRATES`、`BENCH`、`LAMP_G`）拿掉換成模型；缺檔就保留原樣。門窗、吊牌、風向標、觀星塔圓頂交給 `movable.js`（`Parts`），擺放點的盆栽依季節換 `_ss`（春夏）／`_aw`（秋冬）。
- 咖啡店模型放在 (0,0,−3)：一樓只換外殼，櫃台、咖啡機等店內擺設仍是程式畫的；後牆擺設（`cafeWallL/R`）往中間挪，避開模型後牆的窗。玩家進店時二樓整個淡出（`min:0`），一樓正面牆用 `splitFront` 切出來淡到 0.12。淡出設定在 `FADERS` 每項的 `zone`（額外觸發範圍）與 `min`（最低透明度）。
- 地圖放大（`MS=1.2`，「地形與碰撞」區塊）：程式裡的座標都還是放大前的數字，擺放時經過 `M(x,z)`／`MP(list)` 換算；咖啡店整組不動。房子、高台＋樓梯、池塘、果園、花田、風車、觀景台用 `rigid(錨點x,錨點z,()=>{…})` 整塊移到「錨點 × MS」（塊內相對位置不變，碰撞、炊煙、淡出範圍一起移），其範圍列在 `RIGID`。樹、路燈、客人位置與路線、收集點、事件點、小地圖都經過 `M`；路面整片放大，`onPath` 用放大前的座標判斷。新增擺放東西時照放大前的座標寫，再套 `M` 或 `rigid`。
- 每日委託（`genReqs`）：每天從當天可能出現的委託抽 2～3 個，用 `rand01(天數…)` 決定，同一天重開結果一樣。說法、數量、要的東西會依季節（`CLOCK.season`）與天氣（`CLOCK.weather`）變化；撿拾點在 `FETCH_SPOTS`（樹下的橡實／紅葉／松果由 `TREES` 算出），外觀在 `specialMesh`。
- 委託小故事、特別委託、客人閒聊：完成某位客人的委託會累計 `n.reqN`（存檔欄位 `r`），到 `REQ_STORY_AT` 次數就在咖啡簿解鎖 `REQ_STORIES` 的一頁（`reqCredit`）。每季第 4 天加一個 ★ 特別委託（`SPECIALS`，type `multi`，要兩種東西，獎勵 15）。兩位客人在路上相距 2.6 m 內、玩家不在旁邊時會停下來聊兩句（`npcChat`，台詞 `PAIR_TALK`，key 是兩個 id 依字母排序用 `+` 連接）。
- 天色（`ENVK`、`updateEnv`）：`envT` 跟著送貨進度（送了幾杯／今天總杯數）從 0 清晨走到 1 黃昏，夜間營業是 2。太陽位置在主迴圈依 `envT` 由東移到西；黃昏（`dusk`）時路燈與窗戶先亮一點；晴天清晨有薄霧。沒有真實時間的計時。
- 存檔：localStorage `dl-save`（愛心、升級、收集物、天數、客人進度）；IndexedDB `dl-models`（手動載入過的 GLB）。

## 已知尚未驗證
- 建築與道具 GLB 合計約 190 萬個三角形；壓縮後檔案約 20 MB，下載快了，但畫面負擔（三角形數）沒變，手機或內顯可能會卡；必要時把 Blender 腳本的 `DETAIL` 調低重新匯出。
- Blender 腳本只做過語法與網格封閉檢查，尚未在 Blender 實際執行過全部角色。
- GLB 載入後表情貼片與托盤位置是依參數推算，可能需要微調。

## 後續可能的工作
- 其餘 3D 場景物件（樹、咖啡機、櫃台等）改用 GLB；提示詞文件裡有每個物件的檔名與尺寸。建築已接上。
- 夜晚、天氣、更多客人與區域。
