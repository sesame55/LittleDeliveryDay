# 小小送貨日

療癒系送咖啡網頁遊戲原型（Three.js）。

## 怎麼開

遊戲要用本機伺服器開，直接雙擊 index.html 會讀不到 models/ 裡的模型。三種方法擇一：

1. VS Code 安裝 Live Server 擴充功能（開專案時會提示），在 index.html 上按右鍵 → Open with Live Server。
2. 終端機執行 `npx serve .`，再開它顯示的網址。
3. 終端機執行 `python -m http.server 8000`，再開 http://localhost:8000。

## 資料夾

| 位置 | 放什麼 |
|---|---|
| `index.html` | 遊戲的入口，只有畫面結構 |
| `css/` | 畫面樣式 |
| `js/main.js` | 主程式 |
| `js/model-config.js` | 模型設定（用哪個檔、放在哪裡） |
| `js/text/` | 台詞、故事、名稱；**想改文字改 `data.js` 就好** |
| `js/town/` | 小鎮的裝飾、會動的門窗、點心、花草和鴿子的反應 |
| `js/rooms/` | 居民家和小泡的房間 |
| `js/islands/` | 燈塔島、烤爐島、三色島、燈芽島、奶泡雲 |
| `js/book/` | 咖啡簿和小島護照 |
| `js/rules/` | 送貨順序、自動走、備份的規則 |
| `models/`、`img/` | 3D 模型、圖片 |
| `tools/` | 壓縮和檢查模型（`compress-models.bat` 會用到）、拍照的工具 |
| `docs/` | 玩法和建模的規劃文件 |

## 試玩入口

想直接看小島，不用先玩到那裡：在遊戲網址後面加上 `?try=oven`（烤爐島）、`?try=hue`（三色島）、`?try=bud`（燈芽島）或 `?try=milk`（奶泡雲）。

- 烤爐島：https://sesame55.github.io/LittleDeliveryDay/?try=oven
- 三色島：https://sesame55.github.io/LittleDeliveryDay/?try=hue
- 燈芽島：https://sesame55.github.io/LittleDeliveryDay/?try=bud
- 奶泡雲：https://sesame55.github.io/LittleDeliveryDay/?try=milk
- 試玩的進度不會存檔，原本的遊戲進度也不會變。

## 換成精緻模型

1. 用 Blender 開空白檔，到 Scripting 分頁貼上 `blender/` 裡的腳本執行（每個角色一個空白 .blend 檔）。`blender/` 只在自己的電腦上，沒有上傳到儲存庫。
2. 把匯出的 `char_*.glb` 放進 `models/`，再雙擊 `compress-models.bat` 壓縮和檢查。
3. 重新整理遊戲頁面，就會自動換上。

## 地中海風格建築與道具（blender/scene_med_*.py）

| 腳本 | 匯出內容 |
|---|---|
| `scene_med_cafe.py` | 咖啡店一樓 `bld_cafe`、二樓與屋頂 `bld_cafe_upper` |
| `scene_med_town.py` | 麵包店、Mori 的家、Juno 畫室、Lulu 的家、Vega 觀星塔、郵局 |
| `scene_med_props.py` | 盆栽（含春夏 `_ss`／秋冬 `_aw` 版本）、木箱、麵包籃、長棍麵包籃、包裹、長椅、路燈 |

- 建築原點在底面中央、正面朝 −Y（three.js 裡朝 +Z）；咖啡店原點在正面邊緣中央。
- 門、百葉窗、吊牌、風向標、觀星塔圓頂是可動零件；`js/town/movable.js` 負責開關門窗、擺動、轉動。
- 建築裡名稱像 `bld_bakery_spot3` 的空物件是道具擺放點，用 `js/town/movable.js` 的 `spawnProps()` 放上道具。
- 腳本開頭的 `DETAIL` 調整面數（遊戲用建議 0.7），`PROPS_SEPARATE = False` 會把道具直接做進建築。
