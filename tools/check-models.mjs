// 檢查 models/ 裡的 GLB 和 model-config.js 對不對得上。只讀檔，不會改任何東西。
// 用法：node tools/check-models.mjs（compress-models.bat 壓縮完也會自動跑一次）
//
// 會列出：
// - 遊戲要用但 models/ 裡沒有的檔案（遊戲會改用程式畫的版本）
// - models/ 裡有、但遊戲沒用到的檔案（多半是新模型，要接上才會出現在遊戲裡）
// - 還沒壓縮的檔案
// - 角色：設定的動作名稱模型裡有沒有、有沒有 head 骨頭、主角有沒有托盤掛點
// - 建築擺放點要的道具有沒有在道具清單裡
// - 三角形最多的幾個檔案（畫面負擔參考）
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = process.env.MODELS_DIR || path.join(ROOT, 'models');
const MC = await import(pathToFileURL(path.join(ROOT, 'js', 'model-config.js')).href);

// 只讀 GLB 開頭的 JSON（模型的結構說明），不用解壓縮，很快
function readJSON(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32LE(0) !== 0x46546c67) throw new Error('不是 GLB 檔');
  const len = b.readUInt32LE(12);
  return JSON.parse(b.subarray(20, 20 + len).toString('utf8'));
}
function triangles(j) {
  let n = 0;
  const per = (j.meshes || []).map(m => m.primitives.reduce((s, p) => {
    const a = j.accessors[p.indices ?? p.attributes.POSITION];
    return s + (a ? a.count : 0) / 3;
  }, 0));
  for (const node of j.nodes || []) if (node.mesh != null) n += per[node.mesh] || 0;
  return Math.round(n);
}

// ---- 遊戲會讀的檔案 ----
const chars = new Set(), props = new Set(MC.PROPS), blds = new Set();
for (const c of Object.entries(MC.CHARACTERS)) (c[1].files || [c[0] + '_mochi', c[0]]).forEach(f => chars.add(f));
MC.BUILDINGS.forEach(b => blds.add(b.file));
const L = MC.LANDMARKS;
[L.deck.file, L.lighthouse.file, L.windmill.file, L.pond.file].forEach(f => blds.add(f));
// 設定檔其他地方提到的道具（要在 PROPS 裡才會被載入）
const mentioned = new Map();   // 檔名 → 在哪裡提到
const say = (f, where) => { if (f && !mentioned.has(f)) mentioned.set(f, where); };
Object.values(MC.CAFE_INSIDE).forEach(c => say(c.file, 'CAFE_INSIDE'));
Object.values(MC.DECO).forEach(c => say(c.file, 'DECO'));
['mochi', 'single', 'old', 'cup'].forEach(k => say(MC.TRAY[k], 'TRAY'));
[MC.TOP_MODELS, MC.ITEM_MODELS, MC.SPECIAL_MODELS].forEach(m => Object.values(m).forEach(f => say(f, '物品對照表')));
MC.GLOW_PROPS.forEach(f => say(f, 'GLOW_PROPS'));
[L.deck.lantern, L.deck.telescope, L.deck.bench, L.lemonCrate.file, L.market.file, 'sign_post', ...L.market.extras.map(e => e.file)].forEach(f => say(f, 'LANDMARKS'));
L.field.kinds.forEach(k => say(L.field.prefix + k, 'LANDMARKS'));
// 角色手上的道具與小桌
for (const c of Object.values(MC.CHARACTERS)) {
  Object.values(c.props || {}).forEach(p => say(p.file, 'CHARACTERS 的 props'));
  if (c.table) say(c.table.file, 'CHARACTERS 的 table');
  if (c.station) [c.station.file, c.station.dough && c.station.dough.file, c.station.side && c.station.side.file].forEach(f => say(f, 'CHARACTERS 的 station'));
}

const have = new Set(fs.readdirSync(DIR).filter(f => f.endsWith('.glb')).map(f => f.slice(0, -4)));
const used = new Set([...chars, ...props, ...blds]);
const out = { missing: [], unused: [], raw: [], notes: [], todo: [], tris: [] };

// ---- 缺檔（主角、居民的備援版本只要有一個就好） ----
for (const [k, c] of Object.entries(MC.CHARACTERS)) {
  const files = c.files || [k + '_mochi', k];
  if (!files.some(f => have.has(f))) out.missing.push(`${k}（${files.join('、')} 都沒有）`);
}
for (const f of [...props, ...blds]) if (!have.has(f)) out.missing.push(f);
for (const [f, where] of mentioned) if (!props.has(f)) out.notes.push(`${where} 用到 ${f}，但它不在 PROPS 道具清單裡，遊戲不會載入它`);

// ---- 每個檔案 ----
const SEASONAL = /^pot_(flower|trailing|lavender)$/;
for (const f of [...have].sort()) {
  let j;
  try { j = readJSON(path.join(DIR, f + '.glb')); } catch (e) { out.notes.push(`${f}.glb 讀不出來：${e.message}`); continue; }
  if (!used.has(f)) out.unused.push(f);
  if (!(j.extensionsUsed || []).includes('EXT_meshopt_compression')) out.raw.push(f);
  out.tris.push([f, triangles(j)]);
  const names = new Set((j.nodes || []).map(n => n.name));
  if (chars.has(f)) {
    const key = Object.keys(MC.CHARACTERS).find(k => (MC.CHARACTERS[k].files || [k + '_mochi', k]).includes(f));
    const c = MC.CHARACTERS[key];
    const anims = new Set((j.animations || []).map(a => a.name));
    const wanted = Object.entries(c.clips).flatMap(([k, v]) => (Array.isArray(v) ? v : [v]).map(n => [k, n]));
    // idle 一定要有；其他還沒做的動作只是待辦（遊戲會先用現有動作代替）
    const lack = wanted.filter(([k, n]) => k === 'idle' && !anims.has(n)).map(([k, n]) => `${n}（${k}）`);
    const todo = wanted.filter(([k, n]) => k !== 'idle' && !anims.has(n)).map(([, n]) => n);
    const first = (c.files || [key + '_mochi', key])[0] === f;   // 備援的舊版少幾個新動作沒關係，只檢查優先用的那個
    if (lack.length && first) out.notes.push(`${f}：沒有動作 ${lack.join('、')}`);
    if (todo.length && first) out.todo.push(`${f}：${[...new Set(todo)].join('、')}`);
    const extra = [...anims].filter(n => !wanted.some(([, w]) => w === n));
    if (extra.length) out.notes.push(`${f}：有遊戲沒用到的動作 ${extra.join('、')}`);
    if (!names.has('head')) out.notes.push(`${f}：找不到 head 骨頭，表情不會跟著頭動`);
    // 手上道具要掛的骨頭（例：Mori 的 tea_prop、book_prop）
    if (first) for (const [k, p] of Object.entries(c.props || {}))
      if (!names.has(p.socket)) out.notes.push(`${f}：找不到道具 ${k} 要掛的 ${p.socket}，這件道具不會出現`);
    if (c.anchor && /_(mochi|v\d+)$/.test(f) && !c.anchor.some(a => names.has(a)))
      out.notes.push(`${f}：找不到托盤掛點（${c.anchor.join(' 或 ')}），托盤會用舊版的位置`);
  }
  // 建築擺放點要放的道具
  for (const n of j.nodes || []) {
    const p = n.extras && n.extras.prop;
    if (!p || (n.extras.move)) continue;
    const need = SEASONAL.test(p) ? [p + '_ss', p + '_aw'] : [p];
    for (const q of need) if (!props.has(q)) out.notes.push(`${f}：擺放點要放 ${q}，但它不在 PROPS 道具清單裡`);
  }
}

// ---- 報告 ----
const list = (title, arr, tip) => {
  console.log(`\n${arr.length ? '●' : '○'} ${title}：${arr.length ? arr.length + ' 個' : '沒有'}`);
  if (arr.length) { [...new Set(arr)].forEach(x => console.log('   - ' + x)); if (tip) console.log('   → ' + tip); }
};
console.log(`檢查 models/（${have.size} 個 GLB）和 model-config.js`);
list('遊戲要用但找不到的檔案', out.missing, '遊戲會先用程式畫的版本代替；檔名要和 model-config.js 寫的一樣（不含 .glb）');
list('models/ 裡有、但遊戲沒用到的檔案', out.unused, '如果是新模型，要加進 model-config.js 並請 Claude 接上');
list('還沒壓縮的檔案', out.raw, '雙擊 compress-models.bat 壓縮');
list('要注意的地方', out.notes);
list('設定好、但模型還沒有的動作（做好放進來就會自動用）', out.todo);
out.tris.sort((a, b) => b[1] - a[1]);
const total = out.tris.reduce((s, t) => s + t[1], 0);
console.log(`\n所有模型檔的三角形加起來約 ${(total / 1e4).toFixed(0)} 萬個；最多的五個：`);
out.tris.slice(0, 5).forEach(([f, n]) => console.log(`   - ${f}：${(n / 1e4).toFixed(1)} 萬`));
