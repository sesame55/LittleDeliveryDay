// 壓縮 models/ 裡的 GLB：檔案變小、載入變快，看起來幾乎一樣。
// 用法：在專案資料夾雙擊 compress-models.bat（或 node tools/compress-models.mjs [檔名…]）
// 已經壓縮過的檔案會自動跳過，所以每次從 Blender 匯出新檔後再跑一次就好。
//
// 做的事：
// 1. 顏色：Blender 多匯出一層空白顏色（COLOR_0 全白、真正顏色在 COLOR_1）時，把真正的顏色搬回 COLOR_0
// 2. 角色：只留自己的動作（例如 char_pom 只留 Pom_ 開頭的；主角留 Idle/Float/Happy/Wave）
// 3. 面數太多、遊戲裡又看不清楚細節的模型（遠方的燈塔、一大片的花田）先減面，見下方 SIMPLIFY
// 4. 去掉重複與沒用到的資料，把座標等數字改用比較省空間的格式（quantize），再用 meshopt 壓縮
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, quantize, meshopt, dequantize, weld, simplify } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';

const DIR = process.env.MODELS_DIR || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'models');
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;

// 減面：檔名開頭 → 保留幾成的三角形。已經減過的會記在檔案裡，不會重複減
const SIMPLIFY = { field_patch_: 0.2, landmark_lighthouse: 0.2 };
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

// 顏色屬性是不是幾乎全白
function allWhite(acc) {
  const n = acc.getCount(), el = [];
  for (let i = 0; i < n; i += Math.max(1, n >> 9)) {
    acc.getElement(i, el);
    if (el[0] < 0.99 || el[1] < 0.99 || el[2] < 0.99) return false;
  }
  return true;
}

function countTris(root) {
  let n = 0;
  for (const m of root.listMeshes()) for (const p of m.listPrimitives()) n += (p.getIndices() ? p.getIndices().getCount() : p.getAttribute('POSITION').getCount()) / 3;
  return Math.round(n);
}

const args = process.argv.slice(2);
const files = (args.length ? args : fs.readdirSync(DIR)).filter(f => f.endsWith('.glb'));
let before = 0, after = 0;
for (const f of files) {
  const file = path.join(DIR, path.basename(f));
  const size0 = fs.statSync(file).size;
  const doc = await io.read(file);
  const root = doc.getRoot();
  const ratio = Object.entries(SIMPLIFY).find(([k]) => path.basename(f).startsWith(k))?.[1];
  const scene = root.getDefaultScene() || root.listScenes()[0];
  const simplified = !!(scene && (scene.getExtras() || {}).simplified);
  if (root.listExtensionsUsed().some(e => e.extensionName === 'EXT_meshopt_compression') && (!ratio || simplified)) {
    console.log(`跳過（已壓縮）：${f}`); continue;
  }
  const tris0 = countTris(root);
  // 1. 顏色
  let fixed = 0;
  for (const mesh of root.listMeshes()) for (const prim of mesh.listPrimitives()) {
    const c0 = prim.getAttribute('COLOR_0'), c1 = prim.getAttribute('COLOR_1');
    if (c1) {
      if (!c0 || allWhite(c0)) { prim.setAttribute('COLOR_0', c1); fixed++; }
      prim.setAttribute('COLOR_1', null);   // 遊戲只用 COLOR_0
    }
  }
  // 2. 角色只留自己的動作
  let dropped = 0;
  const m = path.basename(f).match(/^char_(\w+)\.glb$/);
  if (m) {
    const who = m[1].split('_')[0];   // char_player_v6、char_pip_mochi 等新版：檔名後綴去掉，用角色 id（player、pip…）判斷要留的動作
    const keep = who === 'player' ? (n => !n.includes('_')) : (n => n.startsWith(who[0].toUpperCase() + who.slice(1) + '_'));
    for (const a of root.listAnimations()) if (!keep(a.getName())) { a.dispose(); dropped++; }
  }
  // 3. 減面
  if (ratio && !simplified) {
    await doc.transform(dequantize(), weld(), simplify({ simplifier: MeshoptSimplifier, ratio, error: 0.01 }));
    scene.setExtras({ ...(scene.getExtras() || {}), simplified: ratio });
  }
  // 4. 整理、量化、壓縮
  await doc.transform(dedup(), prune({ keepLeaves: true, keepAttributes: false, keepExtras: true }));   // 留著空節點：建築的盆栽擺放點
  // 量化會把位移、縮放併進節點；門窗這類會轉動的零件，轉軸要留在原處，所以先記下原本的位置
  const movers = root.listNodes().filter(n => n.getMesh() && (n.getExtras() || {}).move)
    .map(n => ({ n, t: n.getTranslation(), r: n.getRotation(), s: n.getScale() }));
  await doc.transform(
    quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12, quantizeColor: 8 }),
    meshopt({ encoder: MeshoptEncoder, level: 'medium' }));
  for (const { n, t, r, s } of movers) {
    const t1 = n.getTranslation(), s1 = n.getScale();
    if (t1.every((v, i) => Math.abs(v - t[i]) < 1e-7) && s1.every((v, i) => Math.abs(v - s[i]) < 1e-7)) continue;
    // 新的位移 = 原位移 + 旋轉(原縮放 × 量化位移)，反推量化位移，放到子節點上
    const d = [t1[0] - t[0], t1[1] - t[1], t1[2] - t[2]];
    const [x, y, z, w] = r;   // 用反向旋轉把 d 轉回節點自己的座標
    const ix = w * d[0] - y * d[2] + z * d[1], iy = w * d[1] - z * d[0] + x * d[2], iz = w * d[2] - x * d[1] + y * d[0], iw = x * d[0] + y * d[1] + z * d[2];
    const lx = ix * w + iw * x + iy * z - iz * y, ly = iy * w + iw * y + iz * x - ix * z, lz = iz * w + iw * z + ix * y - iy * x;
    const child = doc.createNode(n.getName() + '_mesh').setMesh(n.getMesh())
      .setTranslation([lx / s[0], ly / s[1], lz / s[2]]).setScale([s1[0] / s[0], s1[1] / s[1], s1[2] / s[2]]);
    n.setMesh(null).setTranslation(t).setScale(s).addChild(child);
  }
  await io.write(file, doc);
  const size1 = fs.statSync(file).size;
  before += size0; after += size1;
  console.log(`${f}: ${(size0 / 1e6).toFixed(1)} MB → ${(size1 / 1e6).toFixed(2)} MB` +
    (fixed ? `（修正顏色 ${fixed} 處）` : '') + (dropped ? `（拿掉別人的動作 ${dropped} 個）` : '') +
    (ratio && !simplified ? `（減面：${tris0} → ${countTris(root)} 個三角形）` : ''));
}
if (before) console.log(`合計：${(before / 1e6).toFixed(1)} MB → ${(after / 1e6).toFixed(1)} MB`);
