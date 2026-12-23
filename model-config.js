// 模型設定：models/ 裡每個 GLB 給誰用、放在哪裡。
// 只放純資料（檔名、位置、大小），不放程式；index.html 用 import 取用，tools/check-models.mjs 也讀這份清單來檢查 models/。
//
// 常見的改法：
// - 從 Blender 重新匯出同名檔案 → 不用改這裡，雙擊 compress-models.bat 後重新整理遊戲就好。
// - 新增一個道具 → 把檔名（不含 .glb）加進 PROPS；要擺在哪裡則需要請 Claude 接上。
// - 微調位置 → 改下面的數字。座標單位是公尺：x 往右、y 往上、z 往鏡頭方向（往前）。
//   ry 是左右轉幾度（正值往左轉）。
// 改完可以執行 node tools/check-models.mjs（或雙擊 compress-models.bat）看看有沒有缺檔或打錯檔名。

/* ---------- 角色 ---------- */
// files：依序試的檔案（新版優先，舊版備援）；沒寫就是 <key>_mochi → <key>
// hz／r：舊版模型的頭中心高度與頭半徑（貼表情用；頭中心＝head 骨頭高度＋0.12）
// clips：遊戲裡的動作 → 模型裡的動作名稱。寫成 [ ] 好幾個名稱就輪流播（每 8～14 秒換一個）。
//   模型裡還沒有的動作會自動跳過，照舊用 idle 等現有動作，所以可以先寫好、等新模型再放進來。
//   主角：idle 站著、move 移動、happy 開心、wave 揮手、deliver 送達、carry 托盤上有飲料時站著（端盤）、pickup 撿東西（一次）
//   居民：idle 站著、happy 收到飲料、wave 主角靠近時揮手、greet 今天第一次見面（一次，取代揮手）、thanks 道謝（一次；完成委託、還失物）
//         walk 走路、chat 和別的居民閒聊、busy 沒事時的職業動作、night 黃昏與晚上沒事時、letter 有送信委託時、stop 走到停留點（一次）
// face：新版模型表情位置的微調（dy＝上下移幾公尺，scale＝放大倍數）
export const CHARACTERS = {
  char_player: { who: 'player', files: ['char_player_v7', 'char_player_v6', 'char_player_mochi', 'char_player'], hz: 1.18, r: 0.62,
    anchor: ['tray_anchor', 'socket_tray'],   // 主角的托盤掛點名稱（麻糬版、v6）
    clips: { idle: 'Idle', move: 'Float', happy: 'Happy', wave: 'Wave', deliver: 'Deliver', carry: 'Carry', pickup: 'Pickup' } },
  // Mori v3：茶杯、茶碟、書本是分開的道具，依動作掛到手上的掛點、放到小桌上或收起來（props／propStates／table）
  char_mori: { who: 'mori', files: ['char_mori_v3', 'char_mori_mochi', 'char_mori'], hz: 1.16, r: 0.62,
    clips: { idle: 'Mori_Idle', happy: 'Mori_Happy', wave: 'Mori_Wave', thanks: 'Mori_Nod',
      busy: ['Mori_Tea', 'Mori_Read'], night: 'Mori_Doze', walk: 'Mori_Walk', chat: 'Mori_Chat' },   // 喝茶、閱讀；黃昏打瞌睡
    // 道具：掛在模型裡哪個節點。v3 匯出的 socket_tea／socket_book 位置被抵銷到腳底（偏移量剛好是骨頭位置的負值），
    // 所以直接掛在它們的上層骨頭 tea_prop／book_prop（骨頭位置就是原本設計的掛點，動作也是動這兩根骨頭）
    props: { teacup: { file: 'prop_mori_teacup', socket: 'tea_prop' },
             saucer: { file: 'prop_mori_saucer', socket: 'tea_prop' },
             book:   { file: 'prop_mori_book', socket: 'book_prop' } },
    // 每個動作時道具在哪：hand＝掛點上、table＝小桌上（離桌子太遠就收起來）、hide＝收起來。沒列的動作用 default
    propStates: { default:   { teacup: 'hand', saucer: 'hand', book: 'hide' },
                  Mori_Read: { teacup: 'table', saucer: 'table', book: 'hand' },
                  Mori_Doze: { teacup: 'table', saucer: 'table', book: 'hide' },
                  Mori_Walk: { teacup: 'hide', saucer: 'hide', book: 'hide' } },
    // 小桌：放在 Mori 家（停留點）旁邊的地上；at＝相對 Mori 家的位置（放大前的地圖座標，公尺），ry＝方向（度）
    steam: { clip: 'Mori_Tea', prop: 'teacup', dy: 0.18 },   // 播這個動作時，這件道具上方冒蒸氣（dy＝離道具原點多高）
    table: { file: 'prop_mori_table', at: [1.6, 0.4], ry: 0, near: 3 } },
  // Pip v6：動作都是空手，道具由遊戲依動作掛上（規格見 blender/Pip_V6_BowAlignmentFix.py 開頭）
  char_pip:  { who: 'pip', files: ['char_pip_v6', 'char_pip_mochi', 'char_pip'], hz: 1.16, r: 0.60,
    clips: { idle: 'Pip_Idle', happy: 'Pip_Happy', wave: 'Pip_Wave', busy: 'Pip_Knead', pause: 'Pip_Wipe',
      walk: ['Pip_Walk', 'Pip_CarryBread'], chat: 'Pip_Chat' },   // 走路：每段路隨機空手或端麵包籃
    props: { baguette: { file: 'prop_pip_baguette_v6', socket: 'socket_baguette' },
             basket:   { file: 'prop_pip_breadbasket_v6', socket: 'socket_basket' },
             towel:    { file: 'prop_pip_towel_v6', socket: 'socket_towel' } },
    propStates: { default: { baguette: 'hide', basket: 'hide', towel: 'hide' },   // 揮手、聊天、開心、揉麵：手上不拿東西
      Pip_Idle: { baguette: 'hand' }, Pip_CarryBread: { basket: 'hand' }, Pip_Wipe: { towel: 'hand' } },
    // 工作台：固定擺在家門口（麵包店前）的地上。Pip 在家時面向它揉麵，別的地方不揉麵（busy 改成 idle）
    // face＝站在家時面向的方向（度，0＝+z、90＝+x）；ahead＝桌子中心在前方幾公尺；dough＝麵糰在前方幾公尺（放桌面）；
    // side＝碗放在桌面哪一側多遠（正＝Pip 的右手邊）；near＝離家多近算在工作台
    station: { file: 'prop_pip_kneadingbench_v6', face: 150, ahead: 1.0, near: 0.7, clip: 'Pip_Knead',
      dough: { file: 'prop_pip_dough_v6', ahead: 0.82, squash: 0.18 },
      side:  { file: 'prop_pip_flourbowl_v6', side: 0.42 } },
    pause: { during: 'Pip_Knead', every: [10, 18] } },   // 揉麵時每隔 10～18 秒停下來擦一次汗（clips.pause，播一次）
  char_vega: { who: 'vega', hz: 1.10, r: 0.63, clips: { idle: 'Vega_Idle', happy: 'Vega_Happy', wave: 'Vega_Wave',
    busy: 'Vega_Look', night: ['Vega_Telescope', 'Vega_Point', 'Vega_Look'], walk: 'Vega_Walk', chat: 'Vega_Chat' } },   // 晚上操作望遠鏡、指向星空
  char_juno: { who: 'juno', hz: 1.16, r: 0.61, clips: { idle: 'Juno_Idle', happy: 'Juno_Happy', wave: 'Juno_Wave',
    busy: ['Juno_Paint', 'Juno_Admire', 'Juno_Think'], walk: 'Juno_Walk', chat: 'Juno_Chat' } },   // 畫畫、後退欣賞、思考
  // Lulu 雙手捧星燈擋在臉前，表情往上移；她只在晚上出門，所以偷看放在 night 裡和發光輪流
  char_lulu: { who: 'lulu', hz: 1.04, r: 0.56, face: { dy: 0.15 }, clips: { idle: 'Lulu_Idle', happy: 'Lulu_Happy', wave: 'Lulu_Wave',
    busy: 'Lulu_Peek', greet: 'Lulu_Shy', night: ['Lulu_Glow', 'Lulu_Peek'], walk: 'Lulu_Walk', chat: 'Lulu_Chat' } },   // 害羞縮小、發光
  // Pom 的 Hurry 是趕路的樣子，改成走路時播；有送信委託時找信、走到停留點急停
  char_pom:  { who: 'pom',  hz: 1.14, r: 0.60, clips: { idle: 'Pom_Idle', happy: 'Pom_Happy', wave: 'Pom_Wave',
    walk: 'Pom_Hurry', letter: 'Pom_Search', stop: 'Pom_Stop', chat: 'Pom_Chat' } },
};

/* ---------- 道具（啟動時全部先載入，之後到處複製來用） ---------- */
export const PROPS = [
  // 建築擺放點用的盆栽、籃子、木箱（盆栽 _ss 春夏、_aw 秋冬）
  'pot_flower_ss', 'pot_flower_aw', 'pot_lavender_ss', 'pot_lavender_aw', 'pot_trailing_ss', 'pot_trailing_aw',
  'pot_lemon', 'pot_olive', 'pot_shrub', 'basket_bread', 'basket_baguette', 'crate', 'crate_bread', 'parcels',
  // 廣場與外圈
  'bench', 'lantern_post', 'barrel', 'barrel_small', 'sack', 'market_stall', 'crate_lemon', 'sign_post', 'deck_lantern', 'deck_telescope',
  'field_patch_lav', 'field_patch_pink', 'field_patch_white', 'field_patch_yellow',
  // 咖啡店裡
  'cafe_espresso', 'cafe_grinder', 'cafe_counter', 'cafe_topping_station', 'cafe_pastry_case', 'cafe_table', 'cafe_stool',
  'cafe_wall_shelf', 'cafe_chalkboard', 'cafe_sconce', 'cafe_open_sign', 'cafe_aframe_sign',
  // 角色手上的道具
  'prop_mori_teacup', 'prop_mori_saucer', 'prop_mori_book', 'prop_mori_table',
  'prop_pip_baguette_v6', 'prop_pip_breadbasket_v6', 'prop_pip_towel_v6', 'prop_pip_kneadingbench_v6', 'prop_pip_dough_v6', 'prop_pip_flourbowl_v6',
  // 托盤、杯子、配料、點心
  'prop_tray', 'prop_tray_mochi', 'prop_tray_mochi_single', 'cup_mochi_takeaway', 'cup_latte', 'cup_cocoa', 'cup_matcha',
  'top_foam', 'top_cinnamon', 'top_marshmallow', 'snack_croissant',
  // 收集物、委託物、事件失物
  'item_leaf', 'item_feather', 'item_glowstone', 'item_meteor', 'item_dew', 'item_lemon', 'item_bloom', 'item_shell',
  'event_pigeon', 'event_hat', 'event_scope', 'event_bird', 'event_letter',
  // 裝飾
  'deco_string_lights', 'deco_star_lamp', 'deco_leaf_wreath', 'deco_feather_chime',
];

// 晚上會發光的道具（模型裡名稱 Glow_ 開頭的材質晚上更亮）
export const GLOW_PROPS = ['item_dew', 'item_glowstone', 'item_meteor', 'event_scope', 'deco_feather_chime', 'deco_star_lamp', 'deco_string_lights'];

// 遊戲裡的東西 → 模型檔名
export const TOP_MODELS = { foam: 'top_foam', cinna: 'top_cinnamon', mallow: 'top_marshmallow' };   // 配料（季節配料沒有模型，照舊畫一顆）
export const ITEM_MODELS = { leaf: 'item_leaf', feather: 'item_feather', stone: 'item_glowstone', meteor: 'item_meteor' };   // 收集物
export const SPECIAL_MODELS = { dew: 'item_dew', lemon: 'item_lemon', bloom: 'item_bloom', shell: 'item_shell',   // 委託物與事件失物
  pigeon: 'event_pigeon', hat: 'event_hat', scope: 'event_scope', bird: 'event_bird', letter: 'event_letter' };

/* ---------- 托盤與杯子 ---------- */
export const TRAY = {
  mochi: 'prop_tray_mochi', single: 'prop_tray_mochi_single', old: 'prop_tray',   // 新版雙杯盤、新版單杯小木盤、舊版托盤
  cup: 'cup_mochi_takeaway', cupHeight: 0.346, cupX: 0.174,                       // 外帶杯高度、兩杯左右各離中心多遠
  oldCupHeight: 0.48, oldCupScale: 0.9,                                            // 舊版各飲料杯子 cup_<飲料id> 的高度與縮放
};

/* ---------- 建築（一棟一棟載入；缺檔就保留程式畫的） ---------- */
// at：取代哪一棟程式畫的建築（位置、方向照舊）；pos：直接指定位置 [x, y, z]；ry：方向（度）
// smoke：煙囪口在模型裡的位置（炊煙從這裡冒）
export const BUILDINGS = [
  { file: 'bld_cafe', pos: [0, 0, -3], ry: 0 },         // 咖啡店一樓：原點在正面邊緣中央
  { file: 'bld_cafe_upper', pos: [0, 0, -3], ry: 0 },   // 咖啡店二樓與屋頂（玩家進店時淡出）
  { file: 'bld_bakery', at: 'bakery', smoke: [-1.75, 5.4, -0.75] },
  { file: 'bld_mori_house', at: 'mori' },
  { file: 'bld_juno_studio', at: 'juno' },
  { file: 'bld_lulu_house', at: 'lulu' },
  { file: 'bld_post_office', at: 'post' },
  { file: 'bld_vega_observatory', at: 'vega' },
];

/* ---------- 咖啡店裡的擺設（座標是咖啡店自己的座標；地板高 0.15、櫃台檯面高 1.31） ---------- */
export const CAFE_INSIDE = {
  counter:  { file: 'cafe_counter', pos: [0, 0.15, -7.6] },
  pastry:   { file: 'cafe_pastry_case', pos: [-2.6, 1.31, -7.6] },
  grinder:  { file: 'cafe_grinder', pos: [1.75, 1.31, -7.75] },
  tops:     { file: 'cafe_topping_station', pos: [2.7, 1.31, -7.7] },
  table:    { file: 'cafe_table', pos: [2.6, 0.15, -4.9] },
  stools:   { file: 'cafe_stool', list: [{ pos: [3.6, 0.15, -4.9], ry: -90 }, { pos: [1.6, 0.15, -4.9], ry: 90 }] },
  sconce:   { file: 'cafe_sconce', list: [{ pos: [-4.3, 2.7, -9.7] }, { pos: [4.3, 2.7, -9.7] }] },
  shelf:    { file: 'cafe_wall_shelf', pos: [-2.4, 1.45, -9.7] },   // 掛在後牆左半（cafeWallL）
  chalk:    { file: 'cafe_chalkboard', pos: [2.6, 1.2, -9.7] },     // 掛在後牆右半（cafeWallR）；板面在模型高度 0.2～1.1
  espresso: { file: 'cafe_espresso', pos: [0, 0.01, 0.1], beaconY: 2.31 },   // 咖啡機（放在可點的機器群組裡）；beaconY＝提示燈高度
  aframe:   { file: 'cafe_aframe_sign', tilt: -0.22 },                       // 門口立牌：前面那片板子往後斜（弧度）
  openSign: { file: 'cafe_open_sign', flip: 'cafe_open_sign_flip0', pivot: [0.35, 1.495, 0], flipY: 1.661 },   // 開店牌：板子繞 pivot 轉半圈
};

/* ---------- Faro（燈塔篇的老朋友，不是客人） ---------- */
// 用小泡以前的模型換色（程式在 lighthouse.js 的 dressFaro），再戴上船長帽和白鬍子。
// hat：帽子 [左右, 上下, 前後, 大小]，上下是離頭頂多高；beard：鬍子的位置（公尺，模型自己的座標）；scale：整體大小
export const FARO = { files: ['char_player_mochi'], hz: 1.18, r: 0.62, hat: [0, 0, 0, 1], beard: [0, 1.03, 0.86], scale: 1.05,
  clips: { idle: 'Idle', walk: 'Float', happy: 'Happy', wave: 'Wave' } };

/* ---------- Rye（Pip 的師傅，住在烤爐島，不是客人） ---------- */
// 用戴廚師帽的麻糬版 Pip 換色、拉高帽子（程式在 oven.js 的 dressRye），再加上捲捲的大鬍子。設定的意思和 FARO 一樣
export const RYE = { files: ['char_pip_mochi'], hz: 1.16, r: 0.6, beard: [0, 1.11, 0.86], scale: 1.12,
  clips: { idle: 'Pip_Idle', happy: 'Pip_Happy', wave: 'Pip_Wave', busy: 'Pip_Knead' } };

/* ---------- Nib（Juno 的老朋友，住在三色島，不是客人） ---------- */
// 用戴貝雷帽的麻糬版 Juno 換成線稿的樣子：白紙的顏色加墨線（程式在 hue.js 的 dressNib、inkBody）。設定的意思和 FARO 一樣
export const NIB = { files: ['char_juno_mochi'], hz: 1.16, r: 0.61, scale: 1,
  clips: { idle: 'Juno_Idle', happy: 'Juno_Happy', wave: 'Juno_Wave', busy: 'Juno_Paint' } };

/* ---------- Wick（種小夜燈的園丁，住在燈芽島，不是客人） ---------- */
// 用戴睡帽、提燈籠的麻糬版 Lulu 換色（程式在 bud.js 的 dressWick），再加上長長垂下來的白眉毛（跟著表情貼片的位置）。設定的意思和 FARO 一樣
export const WICK = { files: ['char_lulu_mochi'], hz: 1.04, r: 0.56, scale: 1, face: { dy: 0.15 },
  clips: { idle: 'Lulu_Idle', happy: 'Lulu_Happy', wave: 'Lulu_Wave' } };

/* ---------- 裝飾 ---------- */
export const DECO = {
  stringLights: { file: 'deco_string_lights', length: 10 },                 // 模型是沿 +x 長 10 m 的一段，依每段長度拉長
  starLamp:     { file: 'deco_star_lamp' },                                 // 廣場四角的星光石燈
  wreath:       { file: 'deco_leaf_wreath', pos: [-1.6, 1.78, -3.04], scale: 0.72 },   // 落葉花環，掛在咖啡店門左邊的柱子上
  chime:        { file: 'deco_feather_chime', y: 0.2 },                     // 羽毛風鈴，從頂端往下掛
};

/* ---------- 外圈地標 ---------- */
export const LANDMARKS = {
  deck:       { file: 'deck_boardwalk', lantern: 'deck_lantern', telescope: 'deck_telescope', bench: 'bench' },   // 觀景台
  lighthouse: { file: 'landmark_lighthouse' },
  windmill:   { file: 'landmark_windmill' },
  pond:       { file: 'landmark_pond', offset: [-3, 0.05, -25.3] },   // 水面在高度 0，抬高 5 公分免得被地面蓋住
  field:      { prefix: 'field_patch_', kinds: ['lav', 'pink', 'yellow', 'white'], x: -12, dx: [-3.9, -1.3, 1.3, 3.9] },   // 花田：每排 4 塊花圃
  lemonCrate: { file: 'crate_lemon', offset: [-22.6, 0, 4.6], ry: 11.5 },   // 果園的檸檬箱
  orchardSign: { offset: [-20.4, 2.5], ry: 90 },                           // 果園路牌（sign_post）
  market:     { file: 'market_stall', at: [-16.5, 6.2], ry: 180,           // 果園旁的小市集（at 是放大前的地圖座標）
    extras: [{ file: 'crate_lemon', pos: [0.2, 0, 1.05], ry: 5.7 }, { file: 'barrel', pos: [1.75, 0, 0.1] }, { file: 'sack', pos: [-1.7, 0, 0.25], ry: 34.4 }] },
};
