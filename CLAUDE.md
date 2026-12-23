# 小小送貨日 — 給 Claude Code 的專案說明

## 溝通
- 一律用繁體中文回答與寫註解。
- 使用者是非工程背景的行政助理，說明要白話、少術語；改動前先用一兩句說要做什麼。

## 專案是什麼
療癒系送咖啡網頁遊戲原型。玩家是小幽靈，在黏土風格的浮島小鎮沖咖啡、加配料、送給 3 位幽靈客人。
沒有計時：每天 8 張訂單，送完打烊看小結。還有穿牆（靈力）、愛心小店、收集物與裝飾、咖啡簿（客人故事與喜好）。

## 檔案
- `index.html`：遊戲的畫面結構與主程式（一個 ES module）。Three.js r170 透過 importmap 從 cdn.jsdelivr.net 載入，沒有建置步驟。
- `data.js`：文字與設定資料（飲料、配料、客人最愛、故事 `STORIES`、生日、台詞 `LINES`、季節與節日 `SEASONS`、天氣、收集物名稱、新居民入住與信件、居民聊裝飾 `DECO_TALK`／`DECO_PAIR`、去居民家作客 `VISITS`、舊信 `LETTER`、平常的台詞 `MORE`、第一天教學 `GUIDE`、小泡的房間 `HOME`、燈塔篇 `LIGHT`、燈塔島 `ISLE`、烤爐島 `OVEN`、三色島 `HUE`、試玩入口 `TRIAL`）。只放純資料，不依賴程式；index.html 用 `import {…} from './data.js'` 取用。改台詞、故事優先改這裡。
- `decor.js`：小店買得到的小鎮裝飾（花圃、彩旗、露天座位、鞦韆、熱氣球；流星屑換的月亮燈、星星小路、螢火蟲、許願樹；另有 Juno 送的畫架 `easel`，不是買的）的長相、位置與動態。名稱與價格在 index.html 的 `SHOP`（`deco(...)`，`sec` 決定分區標題），等級存在 `UP`。買了才蓋（`set`）；位置 `AT` 是**放大後的實際座標**，不用再套 `M`。靜態零件由 `bake` 依材質合併，會動的群組標 `userData.move`；材質名稱 `Glow_` 開頭晚上變亮、`Season_` 開頭隨季節換色。新增裝飾：`UP` 加 id、`SHOP` 加一行、`decor.js` 的 `AT`／`where`／`BUILD` 各加一項，並確認不擋客人路線與撿拾點。
- `plan.js`：「安排這趟」分配杯子的規則，純計算（`reserved` 留給別人委託的杯子、`pickCup` 替一位客人挑杯子、`assign` 照順序分給整份名單）。
- `rooms.js`：居民家裡的房間（打烊後作客用；六位居民都有）。每間是獨立的小場景（自己的燈光、牆、地板），第一次進門才蓋（`get(id)`）。`shell` 做空房間（`floor`＝木地板顏色，或 `tile`＝格子地磚兩色；`trim` 牆上木條、`base` 底座、`light` 主燈顏色可另外指定），`door` 放門和踏墊（每家同一位置），`spot` 登記可以查看的東西，`dress` 在每次進門時依進度布置（Mori：窗台石頭、回信、相框、花、燈塔來的信、會不會走的大鐘 `R.clock`；Pip：食譜、檸檬塔、最佳助手的紙、會亮的鈴鐺；Vega：星圖上的「你」、舊名牌；Juno：大畫裡的人、跑腿粉、小泡的畫像（滿 12 杯後換成新畫布）；Lulu：小夜燈數量、第二個枕頭、牆上的星星、練習表；Pom：小幽靈線、副郵差帽、鐵盒；窗外天氣）。畫、地圖、星圖這類平面圖在 `PICS`（`drawXxx(q,w,h,s)`，320×220 的座標），房間裡（`pic`）和查看視窗用同一張，`s` 是 `visitState` 給的進度。注意：`R.back`、`R.front`、`R.w` 是房間尺寸，不要拿來放東西。座標是房間自己的，和小鎮無關、不用套 `M`。**屋裡（和燈塔島上）的人物都縮成 `PS`（0.72）倍**，空間才不會太擠；家具照原本尺寸做，跟人搭在一起用的東西（Pip 的揉麵桌）要自己乘 `PS`。擺家具時要留得下縮小後的人走過去（人離家具 `INR` 0.6 公尺、離主人約 1.4～1.6 公尺），每樣可以查看的東西都要走得到。
- `home.js`：小泡自己的房間（咖啡店樓上）的家具長相。`SLOTS` 是八個位置（床、地毯、書桌、層架、窗簾、燈、牆、角落），每個位置三種風格（1 暖木、2 雲朵、3 星夜）；`KEEP` 是居民和島上朋友送的紀念品（層板現在排了 9 樣，小雲飄在上面，再多要換擺法；Faro 的小燈塔 `faro` 晚上照燈塔的節奏閃）。空房間由 `rooms.js` 的 `BUILD.home` 蓋，用到這裡的 `build`。名稱與價格在 data.js 的 `HOME`。
- `isle.js`：燈塔島（走過雲橋去的小島，Faro 的家）的長相，也是獨立小場景。島就是 `landmark_lighthouse` 放大 `K` 倍，載入時把三角形分成草地、塔身、大燈、屋頂、小屋幾塊（`partOf`、`posts`），擋住鏡頭的那塊會收起來（`see`）；模型的窄走道不畫，瞭望台另外做一圈大平台（半徑 `DR`）。還有小雲 `cloud`、大燈 `lamp`、對面的迷你小鎮（`windows` 一扇扇亮、`townFlash`）、雲橋、走得到的範圍 `clamp`、地面高度 `floor`、望遠鏡裡的圖 `drawFar`。缺模型時用程式畫的島。
- `skyland.js`：雲橋小島共用的零件。`open(T,H,{seed})` 開一個空的天上場景（天空、光、雲海、`spot` 登記可以查看的東西、`bridge` 雲橋、`env` 天色、`sky` 讓天空往另一組顏色靠、`quality` 陰影），`bake` 把不動的小零件依材質合成幾塊（會動的群組標 `userData.move`），`fader` 讓擋住鏡頭的大東西變淡（材質標 `userData.keep` 的不變淡、直接收起來）。`farTown` 是從島上看回去的迷你小鎮；`gate` 是小鎮這一側的雲橋入口（路牌、會打開的圍欄、雲橋、遠方的島，每座島給角度 `a`、距離 `far`、路牌的字和畫遠方島的 `island`）。新的島用它開頭，再各自蓋自己的東西。
- `oven.js`：烤爐島（Pip 的師傅 Rye 的家）的長相：麵包島、大磚窯和有臉的小火 `fire`、大木桌與麵團 `dough`、可頌 `bread`、紙袋 `bag`、長椅、吐司屋、成品架、老麵 `jar`，每個人站的位置在回傳的 `at`。`gate` 是麵包店後面的雲橋入口（共用 skyland.js 的 `gate`）（`GATE.i`＝圍欄第幾段會打開、`GATE.a`＝角度）；`dressRye`、`beard` 把麻糬版 Pip 換色、加鬍子變成 Rye；`drawFire` 是查看磚窯時的圖。
- `hue.js`：三色島（Juno 的老朋友 Nib 的家）的長相：一塊浮在雲上的大調色盤，像還沒塗完的畫，只有紅黃藍有顏色。零件用 `P(顏色, 第幾層, 粗糙度)` 取材質，最後由 `ink` 合成一塊並加上墨線（同一塊往外推一點、只畫背面）；「第幾層」是 0 一直有顏色、1 橘、2 綠、3 紫、4 跑腿粉，那一層調出來以前畫成白紙，`paint(k)` 之後顏色從調色碗（跑腿粉從大樹）一圈一圈漫開（著色程式 `soak`、`uR`）。不要墨線的零件標 `userData.bare`；有貼圖或會發光的零件不要用 `P`。另有調色碗 `dish`（`pour`／`stir`／`empty`）、顏料桶 `tubs`、灑顏料 `scoop`／`splash`、旗子 `flag`、顏料盒 `kit`、線稿 `sheet`。每個人站的位置在回傳的 `at`。`GATE`（圍欄第幾段、角度）與 `gate` 是花田旁邊的雲橋入口；`dressNib`、`inkBody` 把麻糬版 Juno 變成線稿的 Nib，`hat(k)` 幫帽子塗色；`MIX` 是六種調法的色碼；`drawOld`、`drawTwo` 是第一張畫和給 Juno 的線稿。
- `lighthouse.js`：燈塔篇用到的長相與節奏：閃光節奏 `flash(t)`（小鎮的燈塔、Mori 和 Vega 家的窗、小燈塔紀念品都用這一個，`setAnswered` 之後從三下停兩下變成三下停三下）、觀景台上的大燈（四個零件 `part`）、光束、雲橋、Faro 的船長帽與白鬍子（`dressFaro` 換圍巾顏色）。
- `model-config.js`：模型設定，純資料。角色（`CHARACTERS`：檔案順序、頭高、動作名稱、托盤掛點名稱、表情微調 `face`）、道具清單 `PROPS`、發光道具 `GLOW_PROPS`、物品對照（`TOP_MODELS`／`ITEM_MODELS`／`SPECIAL_MODELS`）、托盤與杯子（`TRAY`）、建築清單 `BUILDINGS`（`at`＝取代 `BLD` 哪一棟，或 `pos`；`smoke`＝煙囪位置）、咖啡店擺設 `CAFE_INSIDE`、裝飾 `DECO`、外圈地標 `LANDMARKS`。index.html 以 `import * as MC` 取用；角度一律寫「度」，程式乘 `DEG`。新增或換模型、微調位置先改這裡；各棟建築額外要做的事（切正面牆、招牌、拿掉舊木箱）留在 index.html 的 `BLD_HOOKS`。
- `tools/check-models.mjs`：只讀不改的模型檢查（`node tools/check-models.mjs`，compress-models.bat 壓縮完也會自動跑）。對照 model-config.js 列出：缺檔、models/ 裡沒用到的檔（多半是新模型待接）、未壓縮、角色優先版本缺的動作／head 骨頭／主角托盤掛點、建築擺放點要的道具不在 `PROPS`、三角形最多的檔案。只讀 GLB 的 JSON 部分，不需解壓。
- `style.css`：畫面樣式（按鈕、面板、小地圖、桌機與手機版面）。
- `movable.js`：建築模型上會動的部分（門窗、吊牌、風向標）與擺放點盆栽。
- `compress-models.bat`／`tools/compress-models.mjs`：壓縮 models/ 的 GLB（meshopt＋量化，約縮成 1/5）。面數太多又看不出細節的模型會先減面（`SIMPLIFY`：花田 `field_patch_` 與燈塔保留 2 成三角形），減過的會記在檔案裡不再重複。從 Blender 匯出新檔後雙擊 bat 即可，已壓縮的會跳過。它也會把 COLOR_1 的真正顏色搬回 COLOR_0、角色只留自己的動作（檔名後綴如 `_mochi`、`_v6` 會去掉再判斷角色；主角留沒有前綴的動作）、保留空的擺放點節點，並讓門窗等會轉動零件的轉軸留在原處（量化位移放到 `<名稱>_mesh` 子節點）。遊戲用 `gltfLoader()` 讀取（含 MeshoptDecoder），未壓縮的檔案也能讀。bat 壓縮完會接著跑 `check-models.mjs`。
- `models/`：Blender 匯出的 GLB，啟動時用 fetch 自動載入（清單在 `model-config.js`；見 `CHAR_INFO`（＝`MC.CHARACTERS`）、`loadGLB`、`attachGLB`）。
- `blender/`：四個角色的 Blender 建模腳本（建模＋綁骨＋動作＋匯出 GLB），直接在 Blender Scripting 分頁執行。

## 執行
需要本機伺服器（Live Server、`npx serve .` 或 `python -m http.server`）。用 file:// 開會讀不到 models/。

## 角色與模型約定
| 角色 | 遊戲 id | GLB | 動作名稱 | 頭中心高度 / 頭半徑 |
| --- | --- | --- | --- | --- |
| 主角 | player | char_player_v7.glb（預設）→ char_player_v6.glb → char_player_mochi.glb → char_player.glb（備援） | Idle, Float, Happy, Wave（v6／v7 另有 Deliver；v7 另有 Carry、Pickup） | 1.18 / 0.62（新版不用，表情位置自動量） |
| Mori（噴泉邊的爺爺，戴眼鏡） | mori | char_mori_v3.glb（預設）→ char_mori_mochi.glb → char_mori.glb | Mori_Idle, Mori_Happy, Mori_Wave, Mori_Nod（v3 另有 Tea, Read, Doze, Walk, Chat） | 1.16 / 0.62 |
| Pip（麵包店學徒） | pip | char_pip_v6.glb（預設）→ char_pip_mochi.glb → char_pip.glb | Pip_Idle, Pip_Happy, Pip_Wave, Pip_Knead（v6 另有 Wipe, CarryBread, Walk, Chat） | 1.16 / 0.60 |
| Vega（高台上的觀星幽靈，原名 Null） | vega | char_vega.glb | Vega_Idle, Vega_Happy, Vega_Wave, Vega_Look | 1.10 / 0.63 |
| Juno（畫家） | juno | char_juno.glb | Juno_Idle, Juno_Happy, Juno_Wave, Juno_Paint | 1.16 / 0.61 |
| Lulu（怕生的小幽靈） | lulu | char_lulu.glb | Lulu_Idle, Lulu_Happy, Lulu_Wave, Lulu_Peek | 1.04 / 0.56 |
| Pom（郵差） | pom | char_pom.glb | Pom_Idle, Pom_Happy, Pom_Wave, Pom_Hurry | 1.14 / 0.60 |

- 新版麻糬角色：主角 v6（`char_player_v6.glb`，托盤掛點 `socket_tray`，在 `serve` 底下，送達時播 `Deliver`）、麻糬版主角（`char_player_mochi.glb`，掛點 `tray_anchor`）、六位居民 `char_<id>_mochi.glb`（腳本 `blender/mochi_residents.py`，動作名稱同舊版）。模型的臉是空白的，表情由遊戲畫：載入時 `mochiFace` 在模型自己的座標裡從正前方射一排水平線，找出圍巾／披肩上緣到帽子下緣之間露出的身體（材質名稱含 Mochi 或 Ivory），把表情貼在那段的下半部，貼片做成順著頭彎的弧面並照表面斜度傾斜，掛在 head 骨頭上；量不到就退回舊的平面貼法。個別微調寫在 model-config.js `CHARACTERS` 的 `face`（`dy` 上下移、`scale` 放大；Lulu 的手擋在臉前，`dy:0.15`）。模型裡有名稱含 mochi 的物件就算新版。`CHAR_INFO` 的 `files` 依序試新版、舊版（居民預設 `<key>_mochi`→`<key>`），都讀不到才用瀏覽器記住的檔案（IndexedDB 鍵不變）。主角有掛點就是新版托盤模式（`P.anchor`）。
- 角色手上的道具（Mori v3：茶杯 `prop_mori_teacup`、茶托 `prop_mori_saucer`、書 `prop_mori_book`，加上放在家旁邊地上的小桌 `prop_mori_table`）：設定在 model-config.js 該角色的 `props`（檔名＋掛在哪個節點）、`propStates`（每個動作名稱對應每件道具 `hand` 拿在手上／`table` 放到小桌上／`hide` 藏起來；沒寫的用 `default`）、`table`（`at`＝相對家的位置，放大前座標）、`steam`（播哪個動作時哪件道具冒蒸氣）。`setupCharProps` 在角色模型與道具都載好後把道具複製掛上、擺小桌（桌面高度讀模型的 `tabletop_height`，有碰撞）；`charPropState` 只在動作換掉時切換狀態，`table` 要角色在桌子 `near` 公尺內才放桌上（否則藏起來），放桌上時整組量最低點貼齊桌面（茶托原點在上表面）；`propSteam` 冒蒸氣。注意：v3 模型裡的 `socket_tea`／`socket_book` 匯出時位移被抵銷到腳底，所以道具改掛在上層骨頭 `tea_prop`／`book_prop`（動作也是動這兩根骨頭）。道具模型缺檔時動作照常播。`check-models.mjs` 會檢查道具要掛的節點在不在模型裡。
- Pip v6（規格在 `blender/Pip_V6_BowAlignmentFix.py` 開頭，和 v4 相同，只修蝴蝶結與背帶）：動作都是空手，道具照上面的 `props`／`propStates` 掛：Idle 拿長棍（`socket_baguette`）、CarryBread 端麵包籃（`socket_basket`）、Wipe 拿布（`socket_towel`），其他動作手上不拿。`station`（`setupStation`）把揉麵桌固定擺在 Pip 家門口地上（`face` 方向、前方 `ahead` 公尺，有碰撞），桌上放麵糰、桌邊放麵粉碗；Pip 在家（`near` 內）且主角不在 2.8 m 內時面向桌子揉麵（`atStation`），別處停留改成站著（家門口停留改成 12 秒）。麵糰依兩手高低自動壓扁（`stationTick`，`squash`）。`pause`（`npcPause`）：揉麵每 10～18 秒播一次 `clips.pause`（Pip_Wipe，一次性）再回去揉。走路動作有多個時（Pip 空手／端籃），只在每段路開始時換，不會走到一半換。
- 動作的播放時機（`clips` 的 key，名稱都在 model-config.js；陣列＝輪流播，每 8～14 秒換；模型沒有的自動跳過）：主角 `carry`（托盤有飲料且站著）、`pickup`（撿東西，一次）；居民由 `npcClip` 決定：`walk` 走路 → `chat` 閒聊（`faceT`）→ 有訂單 `idle` → `letter`（有送信委託）→ `night`（夜間營業、送完、`envT>0.8`）→ `busy`。一次性的：`greet`（今天第一次靠近，取代 wave，`metToday`）、`thanks`（`npcThanks`：完成委託、還失物；沒有就 happy）、`stop`（走到有停留時間的路點）。已預先設好但模型還沒有的動作：Juno_Admire/Think；Lulu_Shy/Glow；Pom_Search/Stop（Pom_Hurry 改成走路時播）；Vega_Telescope/Point；各居民 `_Walk`、`_Chat`。`check-models.mjs` 會列出這份待做清單。
- 單位公尺；Blender 正面 −Y，匯出後遊戲正面 +Z；原點在裙擺最低點中央；遊戲裡把模型抬高 0.32 m 讓它飄著。
- 骨頭：root、body、head、skirt、arm.L、arm.R。
- 模型臉部是空白的：表情（開心、眨眼、臉紅）由遊戲畫在一片貼圖上，掛在 head 骨頭前方。若改了 Blender 腳本的頭高或頭半徑，要同步改 model-config.js 的 `CHARACTERS`。
- 顏色與烘焙陰影存在頂點顏色（COLOR_0）。若匯出時多了一層空白顏色屬性（COLOR_0 全白、顏色跑到 COLOR_1），遊戲的 `fixVertexColors` 會自動改用 COLOR_1；根本解法是在 Blender 刪掉多的那層 Color Attribute 再匯出，Vega 帽尖星星有發光材質。
- 每個角色要在各自的 .blend 檔匯出，否則 glTF 匯出器可能把別的角色的動作一起帶進去。
- 頭中心高度＝模型 head 骨頭高度＋0.12（七個角色都一樣）。Juno、Lulu、Pom 沒有 Blender 腳本，數值是從 GLB 量出來的。
- Blender 匯出的角色 GLB 常夾帶別的角色的動作；壓縮工具會只留自己的動作。

## 程式結構重點（index.html 的 module 內）
- 場景建置 → 角色（`ghostRig`、`makeNPC`、`NPCS`）→ 托盤／小店（`SHOP`、`UP`）→ 一天（`DAY`、`newDay`、`showDaySummary`）→ 互動（`brew`、`deliver`、配料台、點心）→ 導航（目標箭頭、地面箭頭、小地圖）→ GLB 載入 → 主迴圈 `step()`。
- 文字泡泡、標籤、愛心等 Sprite 放在 `overlay` 場景，在主場景（含 GTAO）畫完後才疊上，避免黑框。
- 建築與道具模型（「建築與道具模型」區塊，`swapBuilding`）：啟動時從 models/ 載入 `bld_*.glb` 與道具 GLB，載到就把程式畫的建築（`BLD`、`cafeShell`、`CRATES`、`BENCH`、`LAMP_G`）拿掉換成模型；缺檔就保留原樣。門窗、吊牌、風向標、觀星台的齒輪與望遠鏡（望遠鏡和舊版的圓頂只在晚上轉）交給 `movable.js`（`Parts`），擺放點的盆栽依季節換 `_ss`（春夏）／`_aw`（秋冬）。
- 咖啡店擺設（`swapCafeInside`）：`cafe_*.glb`（櫃台、咖啡機、磨豆機、配料台、甜點櫃、桌椅、層架、黑板、壁燈、門口立牌、開店牌）載到就把 `CI` 裡對應的程式畫版本藏起來；地板高 0.15、櫃台檯面高約 1.31。咖啡機模型掛在 `machine` 群組下（點擊照舊），提示燈 `beacon` 移到機器頂上。開店牌模型的板子改掛在自己做的轉軸（`OPEN_SIGN.board`）上，照舊繞 y 軸轉半圈，正反面貼「準備中／營業中」。
- 托盤：新版小泡時第一盤 `P.tray` 掛在 `P.g` 底下，每幀照 `tray_anchor` 的位置擺、保持水平（`followTrays`）；每盤放兩樣，分法由 `trayPlan` 決定：要送的信（`letterOnTray`，平放）和點心（`snackOnTray`，可頌放大 0.75 倍）各配一杯飲料同一盤，信先配；撿到的事件失物（`eventOnTray`，最長縮到約 0.8 m、可稍微超出盤子、底部貼盤面）自己佔最後一盤，用金邊盤，其餘飲料兩杯一盤（例：3 杯＋1 點心 → 杯＋點心／杯＋杯）；只放一樣的盤子由 `trayLook` 換成單杯小木盤 `prop_tray_mochi_single`，東西置中。後面最多四盤 `P.extra`（5 杯＋2 點心＋信＋失物要 5 盤）在身後依序跟著飄，有東西才出現；盤下薄荷綠光環、盤間小光點（`TRAY_DOTS`）。托盤外觀由 `dressTrays` 依模型換：新版用 `prop_tray_mochi`（承杯面在原點）＋外帶杯 `cup_mochi_takeaway`（高 0.346，兩杯在 x ±0.174），舊版用 `prop_tray`＋各飲料杯子。杯子由 `cupGroup` 做（杯底在 y=0）。`CARRY_G` 只在第一盤上方。
- 小東西模型（`swapSmall`，道具載完後執行）：托盤外觀交給 `dressTrays`（程式畫的托盤記在 `P.trayBase`）、杯子 `cup_<飲料id>`（月光牛奶沒有模型，照舊畫）、配料 `TOP_GLB`（季節配料照舊畫一顆）；收集物 `ITEM_GLB`、委託物與事件失物 `SPECIAL_GLB` 由 `itemMesh`／`specialMesh` 先找模型（`glbItem`），模型載好前已放在地上的用 `reskinItems` 換掉；裝飾：燈串 `deco_string_lights` 依 `LIGHT_RUNS` 每段拉長轉向、星光石燈 `deco_star_lamp`、落葉花環 `deco_leaf_wreath`（改掛在門左邊 x=−1.6 的柱子上，原位置被藤蔓擋住）、羽毛風鈴 `deco_feather_chime`（整串搖）。事件失物、信、點心在新版放在盤子上（失物或信的狀態變了由 `updateCarry` 重畫托盤），只有舊版主角才浮在托盤上方（`snack_croissant`，最多畫 2 個）（`CARRY_G`、`updateCarry`）。
- 外圈地標（`swapLandmarks`）：觀景台（`deck_boardwalk`＋`deck_lantern`、`deck_telescope`、長椅，放進 `DECK.g`，沿 +x 伸出）、燈塔（`landmark_lighthouse`，放進 `LH.g`，群組放大 1.35 倍，雲海和光暈留用程式畫的）、風車（`landmark_windmill`，葉片由 movable.js 轉）、池塘（`landmark_pond`，水面在 0，抬高 0.05 m 避免被地面蓋住）、花田（`field_patch_*` 每排 4 塊，共 6 排，見 `FIELD.rows`）、果園的 `crate_lemon` 與路牌 `sign_post`（字由 `signPost` 貼在板子正反面）、果園旁的小市集（`market_stall`＋木桶、麻袋）。程式畫的版本分組放在 `DECK.base/lamps/scope`、`LH.body`、`FIELD.g`、`POND.g`、`ORCH.crate/sign`，載到模型才拿掉。
- 咖啡店模型放在 (0,0,−3)：一樓只換外殼，櫃台、咖啡機等店內擺設仍是程式畫的；後牆擺設（`cafeWallL/R`）往中間挪，避開模型後牆的窗。玩家進店時二樓整個淡出（`min:0`），一樓正面牆用 `splitFront` 切出來淡到 0.12。淡出設定在 `FADERS` 每項的 `zone`（額外觸發範圍）與 `min`（最低透明度）。
- 地圖放大（`MS=1.2`，「地形與碰撞」區塊）：程式裡的座標都還是放大前的數字，擺放時經過 `M(x,z)`／`MP(list)` 換算；咖啡店整組不動。房子、高台＋樓梯、池塘、果園、花田、風車、觀景台用 `rigid(錨點x,錨點z,()=>{…})` 整塊移到「錨點 × MS」（塊內相對位置不變，碰撞、炊煙、淡出範圍一起移），其範圍列在 `RIGID`。樹、路燈、客人位置與路線、收集點、事件點、小地圖都經過 `M`；路面整片放大，`onPath` 用放大前的座標判斷。新增擺放東西時照放大前的座標寫，再套 `M` 或 `rigid`。
- 每日委託（`genReqs`）：每天從當天可能出現的委託抽 2～3 個，用 `rand01(天數…)` 決定，同一天重開結果一樣。說法、數量、要的東西會依季節（`CLOCK.season`）與天氣（`CLOCK.weather`）變化；撿拾點在 `FETCH_SPOTS`（樹下的橡實／紅葉／松果由 `TREES` 算出），外觀在 `specialMesh`。
- 委託小故事、特別委託、客人閒聊：完成某位客人的委託會累計 `n.reqN`（存檔欄位 `r`），到 `REQ_STORY_AT` 次數就在咖啡簿解鎖 `REQ_STORIES` 的一頁（`reqCredit`）。每季第 4 天加一個 ★ 特別委託（`SPECIALS`，type `multi`，要兩種東西，獎勵 15）。兩位客人在路上靠近（`gapOf` ＋0.7 m 內）、玩家不在旁邊時會停下來聊兩句（`npcChat`，台詞 `PAIR_TALK`，key 是兩個 id 依字母排序用 `+` 連接）。
- 居民聊裝飾（`DECO_TALK`、`DECO_PAIR` 在 data.js；`decoNews`、`decoLine` 在 index.html）：買了裝飾才會說。買後兩天內每位居民第一次遇到主角會說 `new`（紀錄在 `NEWS`，存檔欄位 `news`；生日台詞優先）；之後閒聊約三分之一機會說 `say`／`dusk`（傍晚）／`night`（夜間營業）。兩位居民路上聊天時約一半機會聊裝飾。會發光的（月亮燈、星星小路、螢火蟲）只寫 `dusk`／`night`。新增裝飾時在 `DECO_TALK` 加一項，一句最多約 24 字（泡泡三行）。
- 避讓（`gapOf`、`npcSteer`、`npcSeparate`、`playerVsNPC`、`squeezeStep`）：小鎮上每個人照自己的身體寬度保持距離，不會疊在一起。`BODY`（寫在 `makeNPC` 前面）是縮小成 `PS` 倍後的身體半徑，小鎮上是原本大小，`gapOf(a,b)`＝兩人半徑相加 ÷ `PS`（約 1.9～2.3 m）。客人走路時提早 1.4 m 往旁邊偏（迎面時都往自己右手邊閃），碰到時走路的讓、站著的不動；`npcFree` 擋住會掉下高台、走出島外、進到房子裡的移動。目的地被人站著時，被擋超過 1.2 秒就算到了（`blockT`）。來鎮上的 Faro 也算在內（`crowd()`，他不會被推）。主角碰到客人會停在身體外面、正面撞上時順著旁邊繞過去；路太窄繞不過去（店門口、樓梯、觀景台）時，按住方向約 0.3 秒就能慢慢擠過去（`SQ.k` 0→1，最近 `PLAYER_MIN` 1.05 m），走過後再分開；不會把主角推下高台。穿牆時可以直接穿過。客人的互動點 `ip` 在身體外緣，離客人中心 3.25 m 內就能互動。Faro 來的日子 Mori 不去觀景台（不會擋住雲橋入口）。點燈之夜的站位 `EVE_AT`、`EVE_ME` 也要彼此隔 `gapOf` 以上。
- 天色（`ENVK`、`updateEnv`）：`envT` 跟著送貨進度（送了幾杯／今天總杯數）從 0 清晨走到 1 黃昏，夜間營業是 2。太陽位置在主迴圈依 `envT` 由東移到西；黃昏（`dusk`）時路燈與窗戶先亮一點；晴天清晨有薄霧。沒有真實時間的計時。
- 存檔：localStorage `dl-save`（v5：愛心、升級、收集物、天數、客人進度，加上 `cur`＝今天進行到一半的狀態：訂單、托盤、委託進度、地上的東西、夜間營業、是否已打烊，由 `snapDay`／`restoreDay` 處理；每 5 秒與關頁時自動存。舊存檔沒有 `cur` 就重新開始那一天）；IndexedDB `dl-models`（手動載入過的 GLB）。
- 進行中的隨機事件也存在 `cur.evt`（`snapEvent`／`restoreEvent`：種類、要還給誰、在手上或地上的位置），重新整理後接得回來。玩家選過的音效與畫質記在 localStorage `dl-set`（`SET`、`saveSet`），和遊戲進度分開。
- 畫質：高＝環境光遮蔽＋像素比上限 1.5＋陰影圖 4096（手機 2048）；低＝像素比上限 1.25＋陰影圖 1024、每兩格重畫一次陰影（`resize`、`shadowQuality`）。手機預設低。
- 泡泡換行（`bubbleLines`）：先試一行或在標點後面換行（字從 38 縮到 29），沒有適合的標點才用 `wrapText`（瀏覽器有 `Intl.Segmenter` 就以詞為單位）。寫台詞時一段約 9 個字內放一個標點，斷行最好看。
- 客人說話：平常的招呼用 `say`；重要的話（委託謝詞、收到飲料、喜好線索）用 `sayKeep`，會排隊一句一句說完，期間 `say` 不會打斷；清空用 `hush`。提示文字裡的按鍵用 `PRESS`（手機顯示「點綠色按鈕」）。
- 安排這趟（`PLAN`、`openPlan`、`renderPlan`、`planState`）：咖啡機旁或已有安排時出現按鈕（電腦按 R），選客人與先後順序。`PLAN` 只存 `{id, no}`，`no`＝訂單編號 `n.ono`（今天第幾張），用來分辨同一位客人的新舊訂單；杯子配對每次由 `plan.js` 重算，不另外存。名單存在 `cur.plan`／`cur.ono`，換日與夜間營業清空。`objective` 先照名單走（人在店裡且委託配料還沒加時先指配料台）；`PLAN` 空的就是原本的自動帶路。送餐也用 `pickCup`：避開留給別人的杯子，只剩那杯時仍可送並提醒。
- 托盤滿了又沒有一杯有人要時（`trayStuck`），在咖啡機互動會先喝掉一杯（`sipOne`）再沖。
- 沒人要的飲料（`drinkLeftovers`）：送完當天（或夜間營業）最後一杯約 1.3 秒後，托盤上剩下的飲料由小泡自己喝掉（播 Happy、冒蒸氣），杯數記在 `DAY.drank`，打烊小結多一行；讀回已送完的存檔時也會喝掉。
- 咖啡簿（`renderBook`、`BOOK`）：翻頁式，每位居民一頁，上方名字書籤（顏色在 `BOOK_COL`）點了直接翻過去。電腦版（`bookSpread`：非觸控且寬度 ≥701）攤開兩面：左面資料＋小故事、右面委託的小故事；手機一次一面（`BOOK.half`），用「上一頁／下一頁」或左右滑動翻。樣式在 style.css 的 `.booktabs`、`.bookpages`、`.booknav`。
- 作客（index.html「作客」區塊、`VISIT`、`V`）：送某位居民滿 `VISITS[id].need` 杯（目前都是 5 杯）會收到邀請（後搬來的要先搬來；Lulu 只在晚上點單，所以她在晚上邀請），打烊小結的 `#visitRow` 出現按鈕：一家時一顆大按鈕，兩家以上並排、五家以上三欄（夜間營業後的小結也可以去，窗外換成夜景 `visitState.night`；同一晚可以去好幾家）。按下後 `VISIT.id`＝他，他先回家（`npcOut` 回傳 false）、箭頭帶到門口（`DOORS`，高度照 `heightAt`，Vega 家在高台上），互動就 `enterRoom`；`leaveRoom` 回到門口並重新跳出小結。在屋裡（`VISIT.room` 有值）時主角、主人、泡泡搬進房間的場景，`step` 只跑 `roomStep`，小鎮整個暫停不畫。聊天 `TALK`：第 1～3 次各有一段，之後隨機；一天只算一次。看小物用 `#look` 視窗（`img`＝`PICS` 的名稱，`alt` 也可以有自己的圖），條件由 `lookOf`／`lookOk` 判斷（`alt` 還沒到、`more` 多一段、`next` 到了整個換掉、`only` 到了才出現；條件可用 `served`、`req`、`letter`）；看過的在咖啡簿「作客小記」各記一句（`memoOf`）。房間有 `work` 時，主人平常面向 `work.face` 忙自己的（播 `busy`，或 `work.act` 指定的動作，例如 Pom 用 `walk`），主角靠近 2.3 m 內或聊天時才轉過來；Pip 的 `work` 另有揉麵桌 `dough`；在屋裡期間 `n.station`／`n.ctable` 換成屋裡那組，出門換回鎮上的。紀錄存在存檔欄位 `visit`（`n` 次數、`last` 上次是第幾天、`inv` 邀過沒、`seen` 看過的東西）。人在屋裡時重新整理會回到打烊小結。新增一間：`rooms.js` 的 `BUILD` 加一個函式、`data.js` 的 `VISITS` 加一項（含 `ta` 他／她、`go` 出發提示）、index.html 的 `DOOR_AT` 加門口位置，其餘共用。
- 舊信（`LETTER` 在 data.js；`MAIL`、`mailReady`、`mailHere`、`mailStep`、`mailDone` 在 index.html）：Pom 收到第 12 杯時把信交給小泡；之後打烊去 Mori 家（第一次去要先聊過天），互動變成「把舊信交給 Mori」，對話照 `LETTER.scene` 走，`do` 是同時發生的事（`give` 信飄過去、`read` 打開信、`clock` 大鐘重新走並給 20 ♥）。`MAIL.day`＝送到那天（存檔欄位 `letter`，0＝還沒）；送到後 `mailDone` 直接把還在等信的台詞換掉，隔天週報與每位居民各提一次（`NEWS` 裡 id 為 `letter`）。燈塔閃光的意思由燈塔篇揭曉（見下）。
- 平常的台詞（`MORE`、`CLOSE_AT` 在 data.js；`lineOf(n,k)` 在 index.html）：依時段、季節、天氣與熟悉程度（送過 `CLOSE_AT` 杯）挑一句，優先挑沒說過的，都說過就挑最久沒說的。新增台詞直接加在 `MORE`。
- 第一天邊玩邊教（`GUIDE` 在 data.js；`TUT`、`TUT_STEPS`、`tutStep` 在 index.html；小卡 `#tip`）：走到哪教到哪，做到了就打勾收起，提到的按鈕會閃一圈（`.tipglow`，按鈕藏在選單裡時改閃選單鈕）。說明視窗不會自己打開。存檔欄位 `tut`：陣列＝教過哪些，1＝不用教；沒有這個欄位的舊存檔當作不用教。
- 小泡的房間（`HOME` 在 data.js；`HS`、`FURN`、`openStore`、`furnPut`、`homeGuest`、`homeSleep` 在 index.html）：第一天打烊起，打烊小結就有按鈕（`#homeGo`），從咖啡店左牆的小梯子（`DOORS.home`）上樓。房間裡的「布置」面板 `#furn` 用愛心買家具，買過的隨時免費換。擺好某個位置後，打烊後上樓時對應的居民可能會來坐坐（`HOME.guests` 的 `slot`，送過他 `HOME.need` 杯以上；一天一位，Lulu 只在晚上），第一次來會送紀念品。存檔欄位 `home`（`own` 買過、`use` 正在用、`gifts` 紀念品、`g` 今天的訪客）。共用作客的流程（`VISIT.id==='home'`）。
- 燈塔篇（`LIGHT` 在 data.js；`LGT`、`SCN`、`FARO`、`lightTalk`、`faroSync`、`faroStep` 在 index.html「燈塔篇」區塊）：閃光一下代表一個字：三下「我還在」、兩下「你呢」、大家回三下「我也在」、燈塔最後回四下「我去找你」。舊信送到 `LIGHT.wait` 天後開始。`LGT.s`：0 找 Vega → 1 問 Mori → 2 向 Pom、Pip、Juno、Vega 收集大燈零件 → 3 打烊小結的 `#lightGo` 去觀景台（`LGT.eve`，不存檔；中途離開或重新整理可以再去）→ 4 燈塔回答了，隔天雲橋和 Faro 出現 → 5 Faro 跟著小泡走（重新整理會回到 4）→ 6 和 Mori 見到面；之後每季第 5 天白天 Faro 再來。存檔欄位 `light`。有話要說的居民頭上顯示「有話想說」，委託面板第一行也會提示。
- 屋裡和島上的人物大小與間隔：`roomSize` 進出時把小泡和主人縮小、還原（倍率 `PS` 在 rooms.js）；`keepApart` 照每個人的身體半徑 `BODY`（縮小後的公尺數，量模型得來的）保持距離，換新角色模型時要重量。小鎮上仍是原本大小，距離用 `gapOf`（見「避讓」）。
- 燈塔島（index.html「燈塔島」區塊：`ISL`、`isleOpen`、`isleEnter`、`isleZone`、`isleStep`；文字在 data.js 的 `ISLE`）：燈塔篇結束後（`LGT.s===6`），有雲橋的日子（每季第 5 天白天，`faroDay`）可以從觀景台盡頭（`DOORS.isle`）或打烊小結的 `#isleGo` 過去，共用作客的進出（`VISIT.id==='isle'`）。第一次的階段 `ISL.stage`：greet 迎接 → door 走到門口 → up 上瞭望台 → wake 叫醒小雲、按三下、小鎮回答 → down 下樓 → half Faro 說小雲的來歷 → free 自由逛。小泡的身世**只說一半**（小雲從奶泡雲飄來、小泡身上有一樣的味道，剩下的要問小雲），之後的島再接著講。之後每次上島：聊天、請 Faro 喝一杯沒人要的咖啡（一天一次，`isleCup`）、再點一次燈、看四樣小物。存檔欄位 `visit.isle`（`n`、`last`、`inv` 迎接過、`lit` 哪天點過燈、`told` 聽過來歷、`cup` 哪天請過、`seen`）。
- 雲橋小島共用的流程（index.html「雲橋小島共用」區塊，`LAND`、`landItems`、`landMove`、`landFolk`、`landNear`、`landUI`…）：走路、島上的人照 `n.path` 走去下一個位置（小泡站在路上會自己繞開）、找最近的東西、按鈕提示、請喝一杯（`landCup`）、鏡頭 `landCam`（演的時候轉到 `S.cam` 的角度）、說話的泡泡不超出畫面 `landBubble`、小泡手上的位置 `landHand`。島上的人用 `landNew`、`landModel` 做（不在 `NPCS`）；打烊後一起來的居民用 `landMateIn`／`landMateOut` 搬進搬出（`S.mate`，條件 `mateAlong`）；帶回小鎮交給居民的東西用 `landFly`。每座島在 `LAND` 登記 `get`／`items`／`enter`／`leave`／`step`／`act`（對話裡的 `@…`）／`cast`（試玩入口要等誰的模型）／`S`（那座島的狀態）。新增一座島：寫長相檔（用 skyland.js）、data.js 加文字、`LAND` 加一項、小鎮這一側 `X.gate(…)` 加 `landDoor`、圍欄 `GATE_I`、按鈕 `#島名Go`（html 與 style.css）、`V`／`placeOf`／`hostOf`／`who`／`lookOk`／`BODY`／讀檔欄位認得新的 id。
- 烤爐島（index.html「烤爐島」區塊：`OVS`、`ovenReady`、`ovenOpen`、`ovenPip`、`ovenEnter`、`ovenDo`、`ovenStep`；文字在 data.js 的 `OVEN`）：點過燈塔島的大燈 `OVEN.wait` 天後，Pip 頭上「有話想說」（師傅來信）。`V.oven.s`：0 還沒 → 1 拿著 Pip 的紙袋（雲橋每個白天都在）→ 2 烤好了，要回鎮上拿給 Pip → 3 交給她了；之後每季第 2 天白天雲橋再來。入口在麵包店後面的島邊（`DOORS.oven`，那段圍欄 `FGATE` 會打開）或打烊小結的 `#ovenGo`。第一次在島上的階段 `OVS.stage`：greet 交紙袋 → knead 揉三下、捲三圈 → load 端進窯 → bench 坐著等、出爐（中途離開下次從揉麵重來）→ free 自由逛。之後每次上島：聊天、請 Rye 喝一杯（一天一次，最愛熱可可）、再烤一個（一天一次）、看五樣小物；`s` 到 3 以後打烊再去，Pip 會一起在島上（`OVS.mate`，第一次有重逢 `met`）。演的時候鏡頭位置在 `OVEN_CAM`。小泡的來歷在這裡**只多透露一點**（小泡站在旁邊麵團就長高，和奶泡雲飄過時一樣）。存檔欄位 `visit.oven`（`s`、`d` 第一次烤好是哪天、`bake`、`cup`、`met`，加上共用的 `n`、`last`、`inv`、`seen`）。隔天的居民台詞 `NEWS` id 是 `oven`。
- 三色島（index.html「三色島」區塊：`HUES`、`hueReady`、`hueOpen`、`hueJuno`、`hueEnter`、`hueScoop`、`hueDo`、`hueStep`；文字在 data.js 的 `HUE`）：烤爐島第一次烤好 `HUE.wait` 天後、而且可頌已交給 Pip，Juno 頭上「有話想說」（收到一張白紙）。`V.hue.s`：0 還沒 → 1 拿著 Juno 的顏料盒（雲橋每個白天都在）→ 2 島上有顏色了，要把線稿帶給 Juno → 3 交給她了；之後每季第 3 天白天雲橋再來。入口在花田旁邊的島邊（`DOORS.hue`、圍欄 `HGATE`）或打烊小結的 `#hueGo`。第一次的階段 `HUES.stage`（由 `hueStage` 依存檔算出來）：greet 交顏料盒 → mix 自己選兩桶調色，橘綠紫順序不拘，兩勺一樣或調過的也有回應、不算錯 → tree 打開跑腿粉，大樹開花 → old 看第一張畫、拿到線稿 → free 自由逛。調過的顏色存在 `V.hue.col`，中途離開下次接著調。之後每次上島：聊天、請 Nib 喝一杯（一天一次，最愛拿鐵）、調今天的顏色染一面旗子（一天一次，六種調法 `Hue.MIX`，記在 `flag`，最多 8 面）、看五樣小物；`s` 到 3 以後打烊再去，Juno 會一起在島上，第一次會幫 Nib 的帽子塗色（`met`）。鏡頭位置在 `HUE_CAM`。Nib 說話的習慣：不小心說了真心話就「……擦掉。我是說，橋很直。」。小泡的來歷在這裡也**只多透露一點**（奶泡雲飄過那天，雲邊坐著一個會揮手的小白點）。存檔欄位 `visit.hue`（`s`、`d`、`mix`、`cup`、`met`、`col`、`flag`，加上共用的）。隔天的居民台詞 `NEWS` id 是 `hue`。
- 試玩入口（`TRIAL` 在 data.js；`TRY`、`loadSave`、`tryPanel`、`tryStart` 在 index.html；面板 `#trial`、右上角按鈕 `#tryBtn`）：網址加 `?try=oven`（烤爐島）或 `?try=hue`（三色島）就用 `TRIAL` 裡現成的進度開始，走平常的讀檔流程，可以選「第一次上島」或「打烊後，和居民一起去」（`&at=first`；烤爐島 `&at=pip`、三色島 `&at=juno` 直接上島）。**試玩時不讀也不寫玩家的存檔與設定**（`save`、`saveSet` 看到 `TRY` 就不寫；新增存檔的地方也要照做）。同一頁只開始一次，換一段就重新載入。沒有 `?try=` 或名字打錯就是平常的遊戲。新增一座島：`TRIAL` 加一項（key＝`LAND` 的島名）。開始前會等 `LAND[島名].cast()` 裡的人物模型下載好。
- Rye、Nib 不是客人：和 Faro 一樣不在 `NPCS`，設定在 model-config.js 的 `RYE`、`NIB`，第一次有雲橋時才下載模型。紀念品 `oven`（手掌大的磚窯）在 home.js 的 `KEEP`。
- 對話播放器 `SCN`（`scnStart(台詞, 要停下來的居民, 結束後)`）：一行一行演，時間到或按互動鍵換下一句；`['@…']` 是同時發生的事，寫在 `lightDo`（島上的寫在各島的 `act`）；要玩家按幾下用 `scnPress(每一下的按鈕文字, 按了會怎樣)`。點燈時鏡頭由 `eveCam` 帶到看得見燈塔的角度。
- Faro 不是客人：不在 `NPCS`，沒有訂單、咖啡簿、碰撞箱；模型是小泡以前的 `char_player_mochi`（設定在 model-config.js 的 `FARO`：帽子、鬍子位置與大小），他要出現時才下載。
- 門口畫架（`EASEL`、`setEasel`）：Juno 收到第 12 杯後，她畫的小泡擺到咖啡店外（`decor.js` 的 `easel`，位置 `AT.easel`），走近可以看；不另外存檔，由杯數判斷。
- 走近時自動轉鏡頭（`doorCam`、`DCAM`）：作客目的地的門在鏡頭背面時（目前只有 Mori 家），9 公尺內把鏡頭轉到門那一側，離開 11 公尺再轉回來；玩家自己拖曳過就不再轉。轉的時候按住的方向不變（`moveYaw`）。
- 通知（`toast`、`tickToast`）：手機的說明視窗打開時（`helpCovers`）先排隊，關掉才一則一則出現。
- 打烊小結（`showDaySummary`）：燈串獎勵只在第一次顯示時發（`DAY.closed`、`DAY.bonus`）；在選夜間營業或下一天之前，其他面板都關掉時會自動回到畫面上。

## 已知尚未驗證
- 建築與道具 GLB 合計約 190 萬個三角形；壓縮後檔案約 20 MB，下載快了，但畫面負擔（三角形數）沒變，手機或內顯可能會卡；必要時把 Blender 腳本的 `DETAIL` 調低重新匯出。
- Blender 腳本只做過語法與網格封閉檢查，尚未在 Blender 實際執行過全部角色。
- GLB 載入後表情貼片與托盤位置是依參數推算，可能需要微調。

## 後續可能的工作
- 其餘 3D 場景物件（樹、咖啡機、櫃台等）改用 GLB；提示詞文件裡有每個物件的檔名與尺寸。建築已接上。
- 夜晚、天氣、更多客人與區域。
