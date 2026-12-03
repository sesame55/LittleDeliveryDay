# models

把 Blender 腳本匯出的 GLB 放在這裡，檔名要完全一樣，遊戲啟動時會自動載入：

- char_player.glb（主角）
- char_mori.glb
- char_pip.glb
- char_vega.glb
- char_juno.glb
- char_lulu.glb
- char_pom.glb

缺少的角色會用程式畫的暫代造型。

## 建築與道具

`bld_*.glb`（咖啡店一樓／二樓、麵包店、Mori 的家、Juno 畫室、Lulu 的家、郵局、Vega 觀星塔）和道具（`pot_*`、`basket_*`、`crate*`、`parcels`、`bench`、`lantern_post`）也會在啟動時自動載入，換掉遊戲裡程式畫的建築、長椅和路燈。缺少的檔案就保留原本的樣子。檔名要和 Blender 腳本匯出的一樣。

## 壓縮

從 Blender 匯出新檔放進這裡之後，到專案資料夾雙擊 `compress-models.bat`，檔案會縮成大約五分之一，遊戲載入更快。已壓縮過的檔案會自動跳過；沒壓縮的檔案遊戲也讀得到，只是比較大。
