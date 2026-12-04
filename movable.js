// 建築的可動零件 + 道具擺放 —— 配合 Blender 腳本 scene_med_*.py 匯出的 GLB 使用
//
// 【可動零件】建築底下的子物件，原點在轉軸上，userData：
//   move  : 'door' | 'shutter' | 'sign' | 'vane' | 'dome' | 'gear' | 'scope'（gear 一直轉；dome、scope 只在晚上轉）
//   mode  : 'toggle'（在兩個狀態間轉）| 'sway'（來回擺動）| 'spin'（持續轉動）
//   swing : toggle = 要轉幾度；sway = 擺幅（度）；spin = 每秒幾度
//   state : toggle 用，匯出時是 'closed' 還是 'open'
//   axis  : 轉軸（three.js 座標）
// 【擺放點】建築底下名稱像 bld_bakery_spot3 的空物件，userData.prop = 道具名稱（例如 'pot_flower'）。
//   道具 GLB 的根物件 userData.shadow = 接觸陰影半徑。
//
// 用法：
//   import * as Parts from './movable.js';
//   Parts.init(THREE);
//   Parts.setupBuilding(bakeryRoot);                       // 載入建築 GLB 後
//   Parts.spawnProps(bakeryRoot, propLib, 'ss');           // propLib = { 'pot_flower_ss': gltf.scene, ... }
//   Parts.setOpen(bakeryRoot, 'door', true);               // 開門；'shutter', false = 關窗
//   Parts.autoDoor(bakeryRoot, player.position);           // 玩家靠近自動開門
//   Parts.setSeason(bakeryRoot, propLib, 'aw');            // 換季：盆栽換成秋冬版本
//   每一幀：Parts.update(dt, { wind: 1, night: false });

let T = null;
const ALL = [];
let shadowTex = null;
const _v = [], _q = [];

export function init(THREE) {
  T = THREE;
  _v[0] = new T.Vector3(); _v[1] = new T.Vector3();
  _q[0] = new T.Quaternion();
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(40,28,20,0.42)'); gr.addColorStop(0.55, 'rgba(40,28,20,0.18)'); gr.addColorStop(1, 'rgba(40,28,20,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  shadowTex = new T.CanvasTexture(c);
}

export function setupBuilding(root) {
  const list = [];
  root.traverse(o => {
    const u = o.userData;
    if (!u || !u.move) return;
    u.baseQ = o.quaternion.clone();
    u.ax = new T.Vector3().fromArray(u.axis || [0, 1, 0]).normalize();
    u.t = 0; u.target = 0; u.wait = 0;
    u.delay = Math.random() * 0.15;
    u.phase = Math.random() * 6.28;
    u.ang = 0;
    list.push(o);
  });
  root.userData.movables = list;
  ALL.push(...list);
  return list;
}

// open = true：門開、百葉窗開；kind 省略 = 全部 toggle 零件
export function setOpen(root, kind, open) {
  for (const o of root.userData.movables || []) {
    const u = o.userData;
    if (u.mode !== 'toggle' || (kind && u.move !== kind)) continue;
    u.target = open === (u.state === 'open') ? 0 : 1;
    u.wait = u.delay;
  }
}

export function autoDoor(root, playerPos, dist = 2.2) {
  for (const o of root.userData.movables || []) {
    if (o.userData.move !== 'door') continue;
    o.userData.target = o.getWorldPosition(_v[0]).distanceTo(playerPos) < dist ? 1 : 0;
  }
}

function rotate(o, deg) {
  const u = o.userData;
  _q[0].setFromAxisAngle(u.ax, deg * Math.PI / 180);
  o.quaternion.copy(u.baseQ).premultiply(_q[0]);
}

// env.wind：0～2，風越大吊牌擺越大、風向標轉越快；env.night：觀星塔圓頂、望遠鏡只在晚上轉
export function update(dt, env = {}) {
  const wind = env.wind ?? 1, time = performance.now() / 1000;
  for (const o of ALL) {
    const u = o.userData;
    if (u.mode === 'toggle') {
      if (u.wait > 0) { u.wait -= dt; continue; }
      if (Math.abs(u.target - u.t) < 1e-3) continue;
      const sp = u.move === 'door' ? 2.6 : 1.8;
      u.t += Math.sign(u.target - u.t) * Math.min(Math.abs(u.target - u.t), dt * sp);
      rotate(o, u.t * u.t * (3 - 2 * u.t) * u.swing);
    } else if (u.mode === 'sway') {
      rotate(o, Math.sin(time * 1.7 + u.phase) * u.swing * (0.3 + 0.7 * wind) + Math.sin(time * 3.1 + u.phase) * 1.2 * wind);
    } else if (u.mode === 'spin') {
      if ((u.move === 'dome' || u.move === 'scope') && !env.night) continue;   // 圓頂、望遠鏡只在晚上轉
      const k = u.move === 'vane' ? wind * (0.6 + 0.4 * Math.sin(time * 0.3 + u.phase)) : 1;
      u.ang += u.swing * k * dt;
      rotate(o, u.ang);
    }
  }
}

// ---------- 道具 ----------
const SEASONAL = /^pot_(flower|trailing|lavender)$/;
function propName(name, season) { return SEASONAL.test(name) ? name + '_' + season : name; }

// 把建築裡每個擺放點換成道具（共用幾何，不會重複下載）
export function spawnProps(root, lib, season = 'ss') {
  const spots = [];
  root.traverse(o => { if (o.userData && o.userData.prop && !o.userData.move && o.children.length === 0) spots.push(o); });
  for (const s of spots) placeProp(s, lib, season);
  root.userData.spots = spots;
}

function placeProp(spot, lib, season) {
  const src = lib[propName(spot.userData.prop, season)];
  if (!src) return;
  const inst = src.clone(true);                 // clone 會共用 geometry 和 material
  spot.add(inst);
  const r = src.userData.shadow ?? src.children[0]?.userData?.shadow;   // gltf.scene 或它底下的根物件都可以
  if (r && shadowTex) {
    const m = new T.Mesh(new T.PlaneGeometry(r * 2.2, r * 2.2),
      new T.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.01; m.renderOrder = 1;
    spot.add(m);
  }
}

export function setSeason(root, lib, season) {
  for (const s of root.userData.spots || []) {
    if (!SEASONAL.test(s.userData.prop)) continue;
    s.clear();
    placeProp(s, lib, season);
  }
}
