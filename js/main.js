// 小小送貨日的主程式。用「/* ---------- 某某 ---------- */」分區塊，想找哪一段就搜尋標題，例如「安排這趟」「燈塔島」。
// 文字在 text/data.js，各種東西長什麼樣子在 town/、rooms/、islands/、book/，每個檔案的說明在 CLAUDE.md。
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as Parts from './town/movable.js';
import {DRINKS,DK,TOPS,LIKES,SNACKS,SNACK_LOVE,SNACK_TALK,STORIES,BIRTH,STORY_AT,LINES,SEASONS,WEATHER,ITEMN,HOME_NAME,ARRIVALS,SECRETS,REQ_STORY_AT,REQ_STORIES,SPECIALS,PAIR_TALK,DECO_TALK,DECO_PAIR,VISITS,LETTER,MORE,CLOSE_AT,GUIDE,HOME,LIGHT,ISLE,OVEN,HUE,BUD,MILK,PASS,TRIAL,COVER,KEEP,REST,ALIVE} from './text/data.js';   // 文字與設定資料（台詞、故事、季節…）
import * as Decor from './town/decor.js';   // 小店買的小鎮裝飾：長相、位置
import * as Alive from './town/alive.js';   // 小鎮會回應小泡：花草彎腰、鴿子、水窪、雪地的痕跡
import * as Rooms from './rooms/rooms.js';   // 居民家裡的房間（打烊後作客）
import * as Light from './islands/lighthouse.js';   // 燈塔篇：閃光節奏、大燈、雲橋、Faro 的帽子
import * as Isle from './islands/isle.js';   // 燈塔島：走過雲橋去的小島
import * as Oven from './islands/oven.js';   // 烤爐島：Pip 的師傅 Rye 的家
import * as Hue from './islands/hue.js';   // 三色島：Juno 的老朋友 Nib 的家
import * as Bud from './islands/bud.js';   // 燈芽島：種小夜燈的園丁 Wick 的家
import * as Milk from './islands/milk.js';   // 奶泡雲（大咖啡杯、杯子屋、拉花、小鎮這一側的小雲）
import * as Plan from './rules/plan.js';   // 「安排這趟」的規則：杯子怎麼分給客人
import * as Snack from './town/snacks.js';   // 點心：長相、小圖示、誰配哪一種
import * as Book from './book/book.js';   // 咖啡簿的照片、集點卡、小圖案
import * as Pass from './book/passport.js';   // 咖啡簿裡「小島護照」的印章長相
import * as Backup from './rules/backup.js';   // 「備份進度」：存檔和備份文字互換
import * as Walk from './rules/walk.js';   // 「自動走」的規則：怎麼繞過房子和樹走到目的地
import * as MC from './model-config.js';   // 模型設定：檔名清單、角色資料、各模型的擺放位置
const DEG=Math.PI/180;   // 設定檔的角度用「度」，乘上 DEG 換成程式用的弧度
let PP=null;
try{
  const [a,b,c,d]=await Promise.all([import('three/addons/postprocessing/EffectComposer.js'),import('three/addons/postprocessing/RenderPass.js'),import('three/addons/postprocessing/GTAOPass.js'),import('three/addons/postprocessing/OutputPass.js')]);
  PP={EffectComposer:a.EffectComposer,RenderPass:b.RenderPass,GTAOPass:c.GTAOPass,OutputPass:d.OutputPass};
}catch(e){console.warn('postprocessing unavailable',e);}
{
const $=id=>document.getElementById(id);
const C={grass:0xa7c39a,grassD:0x8fb083,path:0xeadcc0,cream:0xf4ecdc,brick:0xc97b63,wood:0xbf9165,woodD:0x8a6242,sage:0x8fae92,sageD:0x5f8466,green:0x7fa58a,blue:0x7c9ee6,stone:0xe2d6bd,stoneD:0xc9bca2,dark:0x2b2c31,chrome:0xc8cfcc};
const mobile=Math.min(innerWidth,innerHeight)<600;
const CALM=matchMedia('(prefers-reduced-motion:reduce)').matches;   // 玩家在裝置上設定了「減少動態效果」：開場鏡頭不晃、不滑，草不會一直隨風搖
// 玩家自己選過的設定（音效、畫質）記在瀏覽器裡，下次打開照舊；沒選過的用預設值
let SET={};try{SET=JSON.parse(localStorage.getItem('dl-set')||'{}')||{};}catch(e){}
// 試玩入口（網址加 ?try=oven、?try=hue、?try=bud、?try=milk 或 ?try=en，文字和現成的進度在 data.js 的 TRIAL）：id＝哪座島、part＝哪一段。試玩時不讀也不存玩家自己的進度
const TRY=(()=>{const q=new URLSearchParams(location.search),has=(o,k)=>k!==null&&Object.prototype.hasOwnProperty.call(o,k),id=q.get('try');if(!has(TRIAL,id))return null;
  const D=TRIAL[id],at=q.get('at'),go=has(D.parts,at);return {id,D,part:go?at:Object.keys(D.parts)[0],go,used:false};})();
// 英文試玩（?try=en）：en.js 是「中文 → 英文」的對照表，只有這時候才下載。平常 EN 是 null，中文照原樣顯示
// 要給玩家看的字都經過 _t：一般的字寫 _t('…')，夾著數字或名字的寫 _t`…${x}…`
const EN=TRY?.D.lang==='en'?await import('./text/en.js'):null;
function _t(s,...v){if(typeof s==='string')return EN?EN.text(s):s;return EN?EN.text(s.reduce((a,x,i)=>`${a}{${i-1}}${x}`),v):s.reduce((a,x,i)=>`${a}${v[i-1]}${x}`);}
if(TRY)document.querySelectorAll('#load .link,#goBtn,#keep,#keepBtn,#dayKeep,[data-go=keepBtn]').forEach(e=>e.remove());   // 試玩沒有開場畫面，也不能備份（不是玩家自己的進度）
if(['localhost','127.0.0.1','[::1]'].includes(location.hostname))document.body.classList.add('local');   // 在自己電腦上開：「載入模型」按鈕才出現
const DAY1=!!TRY?.D.end;   // 只玩第一天的試玩（目前是英文試玩）
if(EN){EN.fill([DRINKS,TOPS,LIKES,SNACKS,SNACK_TALK,STORIES,LINES,SEASONS,WEATHER,MORE,ITEMN,HOME_NAME,SECRETS,REQ_STORIES,SPECIALS,PAIR_TALK,DECO_TALK,DECO_PAIR,GUIDE,VISITS,LETTER,PASS,REST,ALIVE]);EN.page(document.body);}
function loadSave(){if(!TRY)return JSON.parse(localStorage.getItem('dl-save')||'null');
  if(!TRY.D.save)return null;   // 英文試玩：從全新的第一天開始
  const {save:S}=TRY.D,{day,over,night,...v}=TRY.D.parts[TRY.part].save,t=night?4:8,k=over?t:0;return {...S,day,nt:true,visit:{...S.visit,...v},cur:over||night?{day,night:!!night,D:{total:t,spawned:k,done:k,over:!!over,open:true,closed:!!over}}:null};}   // night＝夜間營業的時候
function saveSet(k,v){SET[k]=v;if(TRY)return;try{localStorage.setItem('dl-set',JSON.stringify(SET));}catch(e){}}
let hq=(SET.hq??!mobile)&&!!PP;

/* ---------- 渲染器 ---------- */
const stage=$('stage');
const renderer=new THREE.WebGLRenderer({antialias:true});
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
stage.appendChild(renderer.domElement);
const scene=new THREE.Scene();
// 文字泡泡、標籤、愛心等貼片另外放一層，等場景（含環境光遮蔽）畫完再疊上去，才不會出現黑框
const overlay=new THREE.Scene();
const FOG=0xece6da;scene.fog=new THREE.Fog(FOG,55,120);scene.background=new THREE.Color(FOG);
const camera=new THREE.PerspectiveCamera(42,1,0.1,300);
let composer=null,gtao=null;
function buildComposer(){
  if(!PP)return;
  composer=new PP.EffectComposer(renderer);
  composer.addPass(new PP.RenderPass(scene,camera));
  gtao=new PP.GTAOPass(scene,camera,stage.clientWidth,stage.clientHeight);
  gtao.updateGtaoMaterial({radius:0.9,distanceExponent:1.2,thickness:1.5,scale:1.1,samples:12});
  gtao.blendIntensity=0.9;
  // 炊煙、燈塔光暈這類貼圖（Sprite）不參與陰影計算，不然會被算成一塊深色方塊
  if(gtao.overrideVisibility){const ov=gtao.overrideVisibility.bind(gtao);gtao.overrideVisibility=function(){ov();this.scene.traverse(o=>{if(o.isSprite)o.visible=false;});};}
  composer.addPass(gtao);composer.addPass(new PP.OutputPass());}
function resize(){const w=stage.clientWidth,h=stage.clientHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio,hq?1.5:1.25));renderer.setSize(w,h);
  if(composer){composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(w,h);}
  camera.aspect=w/h;camera.updateProjectionMatrix();}
if(PP)buildComposer();
const ro=new ResizeObserver(resize);ro.observe(stage);resize();

/* 天空 */
const sky=new THREE.Mesh(new THREE.SphereGeometry(150,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
  uniforms:{top:{value:new THREE.Color(0xbcd3dc)},bot:{value:new THREE.Color(0xf3ece0)}},
  vertexShader:'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform vec3 top;uniform vec3 bot;varying float h;void main(){gl_FragColor=vec4(mix(bot,top,smoothstep(-0.05,0.55,h)),1.);}'}));
sky.userData.noPick=true;scene.add(sky);
const DUSK={sun:new THREE.Color(0xffb98f),top:new THREE.Color(0xd9b3b8),bot:new THREE.Color(0xf8dcc2)};

const hemi=new THREE.HemisphereLight(0xfff6ea,0x8a9a84,1.35);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xfff0d6,2.6);
sun.position.set(16,30,14);sun.castShadow=true;
Object.assign(sun.shadow.camera,{left:-25,right:25,top:25,bottom:-25,near:1,far:90});
scene.add(sun.target);sun.shadow.bias=-0.0003;sun.shadow.normalBias=0.035;sun.shadow.radius=3;scene.add(sun);
// 陰影跟著畫質走：低畫質用小張的陰影圖，而且每兩格畫面才重畫一次（主迴圈處理）
function shadowQuality(){const s=hq?(mobile?2048:4096):1024;renderer.shadowMap.autoUpdate=hq;renderer.shadowMap.needsUpdate=true;
  if(sun.shadow.mapSize.x===s)return;sun.shadow.mapSize.set(s,s);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}}
shadowQuality();
const fill=new THREE.DirectionalLight(0xdde8ff,0.5);fill.position.set(-14,10,-10);scene.add(fill);

/* ---------- 工具 ---------- */
const mats={};
function mat(c,r=0.82,m=0){const k=c+'_'+r+'_'+m;return mats[k]||(mats[k]=new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m}));}
function mesh(geo,m,x=0,y=0,z=0,parent=scene){const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;}
const rgeo=(w,h,d,r=0.08)=>new RoundedBoxGeometry(w,h,d,3,Math.max(0.004,Math.min(r,w/2-0.002,h/2-0.002,d/2-0.002)));
function rbox(w,h,d,c,x,y,z,parent,r=0.08){return mesh(rgeo(w,h,d,r),typeof c==='number'?mat(c):c,x,y+h/2,z,parent);}
function cyl(rt,rb,h,c,x,y,z,parent,seg=24){return mesh(new THREE.CylinderGeometry(rt,rb,h,seg),typeof c==='number'?mat(c):c,x,y+h/2,z,parent);}
function sph(r,c,x,y,z,parent,seg=20){return mesh(new THREE.SphereGeometry(r,seg,Math.ceil(seg*0.75)),typeof c==='number'?mat(c):c,x,y,z,parent);}
function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}
function textTex(lines,w,h,bg,fg,size,border){return canvasTex(w,h,(g)=>{g.fillStyle=bg;g.fillRect(0,0,w,h);
  if(border){g.strokeStyle=border;g.lineWidth=8;g.strokeRect(10,10,w-20,h-20);}
  g.fillStyle=fg;g.textAlign='center';g.textBaseline='middle';g.font=`700 ${size}px "Noto Sans TC",sans-serif`;
  if(EN){const k=(w-32)/Math.max(...lines.map(t=>g.measureText(t).width));if(k<1){size*=k;g.font=`700 ${size}px "Noto Sans TC",sans-serif`;}}
  lines.forEach((t,i)=>g.fillText(t,w/2,h/2+(i-(lines.length-1)/2)*size*1.3));});}
const signs=[];
function sign(lines,w,h,bg,fg,size,pw,ph,x,y,z,ry=0,parent=scene,border){
  const m=new THREE.Mesh(new THREE.PlaneGeometry(pw,ph),new THREE.MeshStandardMaterial({map:textTex(lines,w,h,bg,fg,size,border),roughness:0.9}));
  m.position.set(x,y,z);m.rotation.y=ry;m.receiveShadow=true;parent.add(m);signs.push({m,args:[lines,w,h,bg,fg,size,border]});return m;}
const blobTex=canvasTex(64,64,(g)=>{const r=g.createRadialGradient(32,32,2,32,32,31);r.addColorStop(0,'rgba(40,45,35,.45)');r.addColorStop(1,'rgba(40,45,35,0)');g.fillStyle=r;g.fillRect(0,0,64,64);});
function blob(size){const m=new THREE.Mesh(new THREE.PlaneGeometry(size,size),new THREE.MeshBasicMaterial({map:blobTex,transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;m.userData.noPick=true;scene.add(m);return m;}

/* ---------- 地形與碰撞 ---------- */
const COL=[];
const addCol=(x,z,hw,hd,h=6)=>COL.push({x,z,hw,hd,h});
/* ---------- 地圖放大：咖啡店不動，其他東西以島中心為準往外推 MS 倍（東西本身大小不變） ----------
   程式裡寫的座標都還是「放大前」的數字，擺放時才經過 M() 換算。
   一整塊要一起移動的地方（房子和門口的東西、高台和樓梯、池塘……）塊內相對位置不變，整塊移到「錨點 × MS」。 */
const MS=1.2;
const _deckA=Math.atan2(4.5,8.5);
const RIGID=[
  {a:[0,0],t:(x,z)=>Math.abs(x)<5.6&&z<-1&&z>-11},                        // 咖啡店（不動）
  {a:[12,-12],t:(x,z)=>x>8.5&&x<15.8&&z<-3.5&&z>-15.6},                   // 高台、樓梯
  {a:[23,16],t:(x,z)=>{const dx=x-23,dz=z-16,c=Math.cos(_deckA),s=Math.sin(_deckA),u=dx*c+dz*s,v=-dx*s+dz*c;return u>-1.5&&u<10.5&&Math.abs(v)<2.6;}}, // 雲邊觀景台
  {a:[-3,-25.3],t:(x,z)=>Math.hypot(x+3,z+25.3)<5},                        // 池塘
  {a:[-24,4],t:(x,z)=>x>-28.6&&x<-19.4&&z>-1&&z<9},                       // 檸檬果園
  {a:[-12,22.85],t:(x,z)=>x>-17.8&&x<-6&&z>19.3&&z<26.8},                 // 花田
  {a:[-20.5,19],t:(x,z)=>Math.hypot(x+20.5,z-19)<2.6},                     // 風車
  ...[[-13.5,-3],[-12,12.5],[14.5,5],[-2,16.5],[21.5,-2.5]].map(a=>({a,t:(x,z)=>Math.hypot(x-a[0],z-a[1])<4.8}))]; // 五棟房子
function M(x,z){for(const r of RIGID)if(r.t(x,z))return [x+r.a[0]*(MS-1),z+r.a[1]*(MS-1)];return [x*MS,z*MS];}
const MP=list=>list.map(p=>[...M(p[0],p[1]),...p.slice(2)]);   // [[x,z,其他…]] 整串換算
// 照「放大前」的座標蓋一整塊東西，蓋完整塊（含碰撞、炊煙、淡出範圍）移到錨點 × MS
function rigid(ax,az,build){const n0=scene.children.length,c0=COL.length,f0=FADERS.length,s0=SMOKE.length;const out=build();
  const dx=ax*(MS-1),dz=az*(MS-1);
  scene.children.slice(n0).forEach(o=>{o.position.x+=dx;o.position.z+=dz;});
  COL.slice(c0).forEach(c=>{c.x+=dx;c.z+=dz;});
  SMOKE.slice(s0).forEach(s=>{s.o.x+=dx;s.o.z+=dz;});
  FADERS.slice(f0).forEach(f=>{f.g.updateMatrixWorld(true);f.box.setFromObject(f.g);});
  return out;}
function heightAt(x,z){
  {const px=x-12*(MS-1),pz=z+12*(MS-1);   // 高台和樓梯（整塊移過）
   if(px>9&&px<15&&pz>-15&&pz<-9)return 2;
   if(px>10&&px<14&&pz>=-9&&pz<-4)return Math.min(2,Math.max(0,(-4-pz)/5*2));}
  if(x>-5&&x<5&&z>-10&&z<-3)return 0.15;
  return 0;}
function onPath(x,z){
  if(typeof onNewPath==='function'&&onNewPath(x,z))return true;
  x/=MS;z/=MS;   // 下面是放大前的路（路面跟著放大）
  if(Math.hypot(x,z-7)<4.9)return true;
  if(Math.abs(x)<1.6&&z>-3.2&&z<3)return true;
  if(x>-11&&x<0&&Math.abs(z+1)<1.2)return true;
  if(x>0&&x<12.5&&Math.abs(z+1.4)<1.2)return true;
  if(Math.abs(x-12)<1.2&&z>-5.8&&z<-0.2)return true;
  return false;}

// 島
const ISLAND_TOP=mesh(new THREE.CylinderGeometry(32*MS,32.3*MS,0.6,128),new THREE.MeshStandardMaterial({color:C.grass,roughness:0.95}),0,-0.3,0);
mesh(new THREE.CylinderGeometry(32.3*MS,28*MS,3.2,128),mat(0xb89a78,0.95),0,-2.2,0);
mesh(new THREE.CylinderGeometry(28*MS,17*MS,3.5,96),mat(0x9c8266,0.95),0,-5.5,0);mesh(new THREE.CylinderGeometry(17*MS,6*MS,3,64),mat(0x8a7058,0.95),0,-8.7,0);
{const n=41;for(let i=0;i<n;i++){const a=i/n*Math.PI*2,r=(31.2+((i*7)%3)*0.3)*MS;sph(0.5+(i%4)*0.15,C.stoneD,Math.cos(a)*r,-1.2-(i%3)*0.6,Math.sin(a)*r,scene,12);}}
// 路（照放大前的大小畫，再整片放大）
const pathM=mat(C.path,0.95);
[mesh(new THREE.CylinderGeometry(4.9,4.9,0.04,64),pathM,0,0.02,7),
 rbox(3.2,0.04,6.4,pathM,0,0,-0.1,scene,0.02),
 rbox(11,0.04,2.4,pathM,-5.5,0,-1,scene,0.02),
 rbox(12.5,0.04,2.4,pathM,6.25,0,-1.4,scene,0.02),
 rbox(2.4,0.04,5.6,pathM,12,0,-3,scene,0.02)].forEach(o=>{o.position.x*=MS;o.position.z*=MS;o.scale.x=o.scale.z=MS;});
// 石板（instanced）
{const g=new THREE.CylinderGeometry(0.3,0.33,0.07,7);const N=260;const im=new THREE.InstancedMesh(g,mat(0xffffff,0.9),N);im.receiveShadow=true;
 const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),s=new THREE.Vector3(),p=new THREE.Vector3(),col=new THREE.Color();let k=0;
 const put=(x,z,sc)=>{if(k>=N)return;q.setFromAxisAngle(new THREE.Vector3(0,1,0),Math.random()*3);s.set(sc,1,sc*(0.8+Math.random()*0.3));p.set(x*MS,0.05,z*MS);m4.compose(p,q,s);im.setMatrixAt(k,m4);
   col.setHex([0xe9dcc2,0xdccfb3,0xf1e7d4,0xd8c8aa][k%4]);im.setColorAt(k,col);k++;};
 for(let r=2.5;r<4.7;r+=0.62)for(let a=0;a<Math.PI*2;a+=0.62/r){put(Math.cos(a)*r+(Math.random()-0.5)*0.1,7+Math.sin(a)*r,1);}
 for(let z=-2.6;z<2.6;z+=0.75){put(-0.45,z,1);put(0.45,z+0.35,0.9);}
 for(let x=-9.6;x<-1.6;x+=0.8)put(x,-1+(Math.random()-0.5)*0.6,0.95);
 for(let x=1.8;x<12;x+=0.8)put(x,-1.4+(Math.random()-0.5)*0.6,0.95);
 im.count=k;im.instanceMatrix.needsUpdate=true;scene.add(im);}

/* 圍欄（有三段可以打開，雲橋從那裡接出去：FGATE＝麵包店後面，去烤爐島；HGATE＝花田旁邊，去三色島；LGATE＝Lulu 家後面，去燈芽島） */
const FGATE=new THREE.Group(),HGATE=new THREE.Group(),LGATE=new THREE.Group(),GATE_I={[Oven.GATE.i]:FGATE,[Hue.GATE.i]:HGATE,[Bud.GATE.i]:LGATE};
{const n=100,R=31.3*MS;const pts=[];
 // 觀景台穿過圍欄的地方留缺口：算出觀景台中線和圍欄圓的交點角度
 const ax=23*MS,az=16*MS,c=Math.cos(_deckA),s=Math.sin(_deckA),b=ax*c+az*s,t=-b+Math.sqrt(b*b-(ax*ax+az*az-R*R)),ga=Math.atan2(az+t*s,ax+t*c);
 const gap=a=>Math.abs(Math.atan2(Math.sin(a-ga),Math.cos(a-ga)))<0.06;
 for(let i=0;i<n;i++){const a=i/n*Math.PI*2;pts.push([Math.cos(a)*R,Math.sin(a)*R,gap(a)]);}
 pts.forEach(([x,z,gp],i)=>{if(gp||pts[(i+1)%n][2])return;cyl(0.08,0.09,0.75,C.woodD,x,0,z,scene,8);sph(0.1,C.woodD,x,0.78,z,scene,8);const gt=GATE_I[i];if(gt){gt.position.set(x,0,z);scene.add(gt);}
   const [x2,z2]=pts[(i+1)%n];const len=Math.hypot(x2-x,z2-z);
   [0.32,0.6].forEach(y=>{const r=rbox(len,0.06,0.06,C.wood,(x+x2)/2,y,(z+z2)/2,scene,0.02);r.rotation.y=-Math.atan2(z2-z,x2-x);if(gt)gt.attach(r);});});}

/* ---------- 咖啡店 ---------- */
const cafe=new THREE.Group();scene.add(cafe);
// 外殼（地板、牆、柱子、招牌、遮陽棚）：載入 bld_cafe.glb 後整組藏起來，店內的櫃台、咖啡機等保留
const cafeShell=new THREE.Group();cafe.add(cafeShell);
// 後牆上的擺設：換成模型後後牆有兩扇窗，這兩組會往中間挪
const cafeWallL=new THREE.Group(),cafeWallR=new THREE.Group();cafe.add(cafeWallL,cafeWallR);
// 店內擺設分組：有 cafe_*.glb 時整組換成模型（見 swapCafeInside）
const CI={};['sconce','counter','pastry','grinder','tops','table','stools'].forEach(k=>{CI[k]=new THREE.Group();cafe.add(CI[k]);});
CI.shelf=new THREE.Group();cafeWallL.add(CI.shelf);CI.chalk=new THREE.Group();cafeWallR.add(CI.chalk);
rbox(10,0.15,7,C.wood,0,0,-6.5,cafeShell,0.04);
for(let i=0;i<9;i++)rbox(1.06,0.02,6.9,i%2?0xf0e2c6:0xd6a877,-4.4+i*1.1,0.15,-6.5,cafeShell,0.01);
rbox(10,3.3,0.3,C.cream,0,0.15,-9.85,cafeShell);
rbox(9.4,1.0,0.06,C.sageD,0,0.15,-9.68,cafe,0.02);
rbox(9.4,0.08,0.1,C.wood,0,1.15,-9.66,cafe,0.02);
[-1,1].forEach(sx=>{const x=sx*4.85;
  rbox(0.3,3.3,6.6,C.cream,x,0.15,-6.55,cafeShell);
  rbox(0.06,1.0,6.2,C.sageD,x-sx*0.17,0.15,-6.55,cafeShell,0.02);
  // 側窗
  rbox(0.12,1.3,1.6,C.wood,x-sx*0.16,1.6,-6.2,cafeShell,0.04);
  rbox(0.13,1.1,1.4,new THREE.MeshStandardMaterial({color:0xcfe3e3,roughness:0.15,emissive:0x8fb0b0,emissiveIntensity:0.15}),x-sx*0.17,1.7,-6.2,cafeShell,0.03);
  rbox(0.15,0.06,1.4,C.wood,x-sx*0.17,2.22,-6.2,cafeShell,0.02);rbox(0.15,1.1,0.06,C.wood,x-sx*0.17,1.7,-6.2,cafeShell,0.02);
  rbox(0.35,3.6,0.35,C.woodD,x,0.15,-3.1,cafeShell,0.06);
  rbox(0.5,0.25,7,C.woodD,x,3.4,-6.5,cafeShell,0.05);});
rbox(10.6,0.3,0.5,C.woodD,0,3.4,-9.85,cafeShell,0.05);
rbox(10.3,0.4,0.35,C.woodD,0,3.35,-3.1,cafeShell,0.06);
sign([_t('小小儀式咖啡')],768,112,'#f4ecdc','#4b3d30',72,3.6,0.52,0,3.55,-2.91,0,cafeShell);
// 條紋遮陽棚
for(let i=0;i<10;i++){const a=rbox(1.0,0.06,1.1,i%2?0xffffff:C.sageD,-4.5+i*1.0,3.0,-2.55,cafeShell,0.02);a.rotation.x=0.38;}
// 牆面
sign([_t('小小儀式')],512,96,'#f4ecdc','#5b4a3a',60,2.6,0.48,-2.4,2.75,-9.68,0,cafeWallL);
rbox(1.5,1.4,0.08,C.woodD,2.6,1.6,-9.66,CI.chalk,0.03);
sign([_t('今日推薦'),_t('燕麥拿鐵')],256,256,'#2f3b33','#f3ead8',42,1.3,1.2,2.6,2.3,-9.61,0,CI.chalk);
rbox(2.6,0.08,0.32,C.woodD,-2.4,2.05,-9.55,CI.shelf,0.02);
[-3.4,-3,-2.6,-2.2,-1.8,-1.4].forEach((x,i)=>{if(i%2)cyl(0.11,0.09,0.2,0xffffff,x,2.09,-9.55,CI.shelf,14);else{cyl(0.12,0.12,0.3,new THREE.MeshStandardMaterial({color:0xe6eee8,roughness:0.1,transparent:true,opacity:0.6}),x,2.09,-9.55,CI.shelf,14);sph(0.07,0x6b4a35,x,2.17,-9.55,CI.shelf,8);}});
// 壁燈
[-4.3,4.3].forEach(x=>{sph(0.16,new THREE.MeshStandardMaterial({color:0xfff2cf,emissive:0xffcf7f,emissiveIntensity:1.2}),x,2.7,-9.55,CI.sconce,12);});
const warm=new THREE.PointLight(0xffc98a,10,9,1.5);warm.position.set(0,2.8,-6.5);scene.add(warm);
// 櫃台
rbox(7.2,1.05,1,C.green,0,0.15,-7.6,CI.counter,0.08);
rbox(7.5,0.1,1.25,C.wood,0,1.2,-7.6,CI.counter,0.04);
for(let i=0;i<7;i++)rbox(0.04,0.8,0.02,0x6e9179,-3+i,0.3,-7.09,CI.counter,0.01);
// 甜點櫃
{const gl=new THREE.MeshStandardMaterial({color:0xe8f2f0,roughness:0.05,transparent:true,opacity:0.32});
 rbox(1.6,0.6,0.8,gl,-2.6,1.3,-7.6,CI.pastry,0.06);rbox(1.65,0.06,0.85,C.wood,-2.6,1.88,-7.6,CI.pastry,0.03);
 [[-3.1,0xe7b35c],[-2.75,0xf2c6cf],[-2.4,0xb07a4f],[-2.05,0xe7b35c]].forEach(([x,c])=>{const p=sph(0.13,c,x,1.42,-7.6,CI.pastry,12);p.scale.set(1.3,0.7,1);});}
// 咖啡機（放大、置中）
const machine=new THREE.Group();machine.position.set(0,1.3,-7.75);cafe.add(machine);
const cream2=0xeee3cb;const machBody=new THREE.Group();machine.add(machBody);   // 程式畫的咖啡機本體；有 cafe_espresso.glb 時換掉（提示燈 beacon 留著）
rbox(2.3,1.25,0.95,cream2,0,0,0,machBody,0.14);
rbox(2.45,0.14,1.05,mat(C.chrome,0.3,0.7),0,1.25,0,machBody,0.05);
rbox(2.1,0.45,0.06,C.sageD,0,0.55,0.47,machBody,0.04);
const glowMat=new THREE.MeshStandardMaterial({color:0xffe6b0,emissive:0xffc768,emissiveIntensity:1.2});
const glow=rbox(1.7,0.08,0.04,glowMat,0,0.95,0.49,machBody,0.02);
cyl(0.16,0.16,0.04,0xffffff,0,0.6,0.5,machBody,24).rotation.x=Math.PI/2;
{const n=cyl(0.015,0.015,0.12,0xc0392b,0,0.6,0.53,machBody,6);n.rotation.z=-0.8;n.position.set(0.03,0.66,0.53);}
[-0.6,0.6].forEach(x=>{cyl(0.16,0.13,0.22,mat(C.chrome,0.3,0.7),x,0.12,0.42,machBody,16);
  rbox(0.12,0.08,0.5,C.woodD,x,0.12,0.75,machBody,0.03);
  cyl(0.11,0.09,0.2,0xffffff,x,-0.1,0.48,machBody,14);});
rbox(1.9,0.07,0.5,mat(C.chrome,0.35,0.6),0,-0.06,0.5,machBody,0.02);
{const w=cyl(0.03,0.03,0.6,mat(C.chrome,0.3,0.7),1.0,0.0,0.5,machBody,8);w.rotation.z=0.25;}
[-0.6,-0.2,0.2,0.6].forEach(x=>cyl(0.1,0.08,0.18,0xf7efe0,x,1.39,0,machBody,12));
const beacon=sph(0.14,new THREE.MeshStandardMaterial({color:0xfff1c8,emissive:0xffc768,emissiveIntensity:2}),0,1.65,0,machine,14);
const mLight=new THREE.PointLight(0xffc36e,6,7,1.6);mLight.position.set(0,2.6,-6.6);scene.add(mLight);
// 磨豆機
rbox(0.55,0.75,0.55,0x3f4a43,1.75,1.3,-7.75,CI.grinder,0.08);
cyl(0.22,0.12,0.4,new THREE.MeshStandardMaterial({color:0xd8c4a8,roughness:0.2,transparent:true,opacity:0.7}),1.75,2.05,-7.75,CI.grinder,14);
rbox(0.5,0.35,0.5,0xf0e4cf,2.7,1.3,-7.7,CI.tops,0.06);
// 桌椅、盆栽
cyl(0.6,0.6,0.07,C.woodD,2.6,0.95,-4.9,CI.table,28);cyl(0.07,0.07,0.8,C.woodD,2.6,0.15,-4.9,CI.table,8);cyl(0.35,0.35,0.05,C.woodD,2.6,0.15,-4.9,CI.table,20);
[[3.6,-4.9],[1.6,-4.9]].forEach(([x,z])=>{cyl(0.27,0.27,0.1,C.brick,x,0.6,z,CI.stools,20);cyl(0.05,0.05,0.45,C.woodD,x,0.15,z,CI.stools,6);});
[[-4.2,-3.6],[4.2,-3.6],[-4.2,-9.2]].forEach(([x,z])=>{cyl(0.3,0.22,0.45,C.brick,x,0.15,z,cafe,16);
  [[0,0.95,0,0.32],[0.18,0.8,0.1,0.25],[-0.16,0.82,-0.08,0.24]].forEach(([a,b,c,r])=>sph(r,0x6f9a6c,x+a,b,z+c,cafe,14));});
// 立牌
{const g=new THREE.Group();g.position.set(2.6,0,-1.6);g.rotation.y=-0.4;scene.add(g);CI.aframe=g;
 const a=rbox(0.9,1.3,0.06,C.woodD,0,0,0.15,g,0.03);a.rotation.x=-0.18;const b=rbox(0.9,1.3,0.06,C.woodD,0,0,-0.15,g,0.03);b.rotation.x=0.18;
 const s=sign([_t('咖啡'),_t('往這裡')],256,320,'#2f3b33','#f3ead8',60,0.74,0.95,0,0.72,0.27,0,g);s.rotation.x=-0.18;
 addCol(2.6,-1.6,0.45,0.35,1.4);}
addCol(0,-9.85,5.1,0.2,3.5);addCol(-4.85,-6.55,0.2,3.35,3.5);addCol(4.85,-6.55,0.2,3.35,3.5);
addCol(0,-7.6,3.7,0.62,1.3);addCol(2.6,-4.9,0.65,0.65,1);addCol(3.6,-4.9,0.3,0.3,0.7);addCol(1.6,-4.9,0.3,0.3,0.7);
addCol(-4.85,-3.1,0.22,0.22);addCol(4.85,-3.1,0.22,0.22);addCol(-4.2,-3.6,0.35,0.35,1.2);addCol(4.2,-3.6,0.35,0.35,1.2);

/* ---------- 房子 ---------- */
function roofGeo(w,h,d){const s=new THREE.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(0,h);s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:0.08,bevelThickness:0.08,bevelSegments:3,curveSegments:1});g.translate(0,0,-d/2);return g;}
function house(x,z,w,d,h,wall,roof,ry,opt={}){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
  rbox(w+0.2,0.4,d+0.2,C.stoneD,0,0,0,g,0.08);
  rbox(w,h,d,wall,0,0.3,0,g,0.14);
  const rh=1.4+w*0.14;mesh(roofGeo(w+0.9,rh,d+0.7),mat(roof,0.8),0,h+0.25,0,g);
  rbox(0.25,0.22,d+0.9,mat(roof,0.8),0,h+0.25+rh-0.05,0,g,0.08);
  rbox(0.55,1.4,0.55,C.brick,w*0.22,h+0.5,-d*0.18,g,0.06);rbox(0.7,0.15,0.7,0x9a5a47,w*0.22,h+1.9,-d*0.18,g,0.05);
  rbox(1.15,1.95,0.14,C.woodD,0,0.3,d/2+0.02,g,0.06);sph(0.06,0xe7c46b,0.35,1.25,d/2+0.12,g,8);
  rbox(1.7,0.16,0.7,C.stoneD,0,0,d/2+0.3,g,0.05);
  [-w/3.2,w/3.2].forEach(wx=>{rbox(1.0,1.0,0.12,C.cream,wx,h*0.45,d/2+0.02,g,0.05);
    rbox(0.8,0.8,0.08,new THREE.MeshStandardMaterial({color:0xc7dcdc,roughness:0.12,emissive:0x9bb8b8,emissiveIntensity:0.12}),wx,h*0.45+0.1,d/2+0.06,g,0.03);
    rbox(0.06,0.8,0.1,C.cream,wx,h*0.45+0.1,d/2+0.08,g,0.02);rbox(0.8,0.06,0.1,C.cream,wx,h*0.45+0.47,d/2+0.08,g,0.02);
    rbox(1.1,0.25,0.32,C.woodD,wx,h*0.45-0.1,d/2+0.22,g,0.04);
    for(let i=0;i<5;i++)sph(0.09,[0xf2b8c6,0xf7e08f,0xffffff,0xe58f8f][i%4],wx-0.4+i*0.2,h*0.45+0.2,d/2+0.24,g,8);});
  if(opt.awning)for(let i=0;i<6;i++){const a=rbox(0.36,0.05,1.0,i%2?0xffffff:0x37423a,-0.9+i*0.36,2.55,d/2+0.45,g,0.02);a.rotation.x=0.4;}
  if(opt.sign)sign(opt.sign,320,96,'#f4ecdc','#5b4a3a',54,1.9,0.58,0,h-0.1,d/2+0.1,0,g);
  const s=Math.abs(Math.sin(ry))>0.5;addCol(x,z,(s?d:w)/2+0.1,(s?w:d)/2+0.1,h+3);return g;}
/* ---------- 角色的特色建築 ---------- */
// 可以淡出的建築：擋住鏡頭或玩家穿牆進去時，整棟變半透明
const FADERS=[];
// 程式畫的建築；models/ 裡有對應的 GLB 時會被換掉（見「建築與道具模型」）
const BLD={};
const GLB_BLD=[],PROP_LIB={},BLDS={season:'ss'};   // 已換上的建築模型、道具模型、目前盆栽用哪一季
const GLOW_M=[];   // [材質, 白天亮度, 夜晚加多少]
function addFader(g){const ms=[];g.updateMatrixWorld(true);g.traverse(o=>{if(o.isMesh&&o.material&&!o.userData.noFade){o.material=o.material.clone();ms.push(o.material);}});
  const box=new THREE.Box3().setFromObject(g);FADERS.push({g,box,mats:ms,op:1});return g;}
// 炊煙
const smokeTex=canvasTex(64,64,(q)=>{const r=q.createRadialGradient(32,32,2,32,32,31);r.addColorStop(0,'rgba(255,255,255,.95)');r.addColorStop(1,'rgba(255,255,255,0)');q.fillStyle=r;q.fillRect(0,0,64,64);});
const SMOKE=[];
function smokeAt(p,n=7){for(let i=0;i<n;i++){const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:smokeTex,transparent:true,depthWrite:false,opacity:0}));sp.userData.noPick=true;scene.add(sp);SMOKE.push({sp,o:p.clone(),t:i/n});}}
function croissant(parent,x,y,z,s,ry=0){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;g.scale.setScalar(s);parent.add(g);
  [[-0.34,0.09,0.11],[-0.18,0.035,0.15],[0,0,0.19],[0.18,0.035,0.15],[0.34,0.09,0.11]].forEach(([u,v,r],i)=>{const o=sph(r,i%2?0xc98a4a:0xe2ab5c,u,0,v,g,14);o.scale.set(0.9,0.82,1);});
  [-0.09,0.09].forEach(u=>{const t=mesh(new THREE.TorusGeometry(0.17,0.022,6,18),mat(0xb8783e),u,0,0.01,g);t.rotation.y=Math.PI/2;});return g;}
function roundWin(g,a,y,r,R,glow){const wx=Math.sin(a)*R,wz=Math.cos(a)*R;
  const fr=mesh(new THREE.TorusGeometry(r+0.03,0.065,8,22),mat(C.woodD),wx,y,wz,g);fr.rotation.y=a;
  const gm=new THREE.MeshStandardMaterial({color:0xf3d79a,emissive:glow,emissiveIntensity:0.45,roughness:0.3});GLOW_M.push([gm,0.35,1.3]);
  const gl=mesh(new THREE.CircleGeometry(r,22),gm,wx*1.01,y,wz*1.01,g);gl.rotation.y=a;}

// Mori：噴泉北邊的「帽子小屋」，屋頂是一頂綠色毛氈帽；郵筒的紅旗一直豎著（還在等信）
function moriHouse(x,z,ry){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
  cyl(2.55,2.65,0.35,C.stoneD,0,0,0,g,30);
  cyl(2.2,2.3,2.75,0xf1e6cf,0,0.3,0,g,30);
  cyl(2.25,2.25,0.12,C.woodD,0,1.15,0,g,30);
  for(let i=0;i<8;i++){const a=i*Math.PI/4+0.4;const b=rbox(0.12,2.6,0.08,0xc9b28c,Math.sin(a)*2.24,0.35,Math.cos(a)*2.24,g,0.02);b.rotation.y=a;}
  const hat=new THREE.Group();hat.position.set(0,3.02,0);hat.rotation.z=0.07;hat.rotation.x=-0.05;g.add(hat);
  cyl(3.2,3.3,0.22,0x5f8466,0,0,0,hat,40);
  cyl(1.78,2.08,1.75,0x6f9273,0,0.2,0,hat,32);
  cyl(1.45,1.78,0.28,0x6f9273,0,1.95,0,hat,32);
  cyl(2.11,2.11,0.4,0x3d5a44,0,0.26,0,hat,32);
  {const f=sph(0.2,0xf4ecdc,1.92,0.85,0.75,hat,12);f.scale.set(0.55,2.6,0.3);f.rotation.z=-0.55;f.rotation.y=0.4;}
  {const c=cyl(0.16,0.2,0.9,C.brick,-1.2,1.6,-0.6,hat,12);}
  // 帽簷上休息的兩隻鴿子
  [[2.5,0.4],[2.2,-1.2]].forEach(([u,v],i)=>{sph(0.16,0xeae7e0,u,0.36,v,hat,10).scale.set(1.3,0.9,0.9);sph(0.09,0xd7d3ca,u+0.17,0.5,v,hat,8);});
  // 圓頂門
  rbox(1.0,1.55,0.22,0x5f8466,0,0.32,2.2,g,0.05);
  {const t=mesh(new THREE.CylinderGeometry(0.5,0.5,0.22,24),mat(0x5f8466),0,1.87,2.2,g);t.rotation.x=Math.PI/2;}
  sph(0.07,0xe7c46b,0.32,1.05,2.34,g,8);
  rbox(1.7,0.14,0.75,C.stoneD,0,0,2.65,g,0.05);
  // 兩扇圓窗 + 花台
  [-0.95,0.95].forEach(a=>{roundWin(g,a,1.85,0.36,2.25,0xffc46a);
    const wx=Math.sin(a)*2.42,wz=Math.cos(a)*2.42;const fb=rbox(0.9,0.2,0.3,C.woodD,wx,1.25,wz,g,0.04);fb.rotation.y=a;
    for(let i=0;i<4;i++){const u=-0.3+i*0.2;sph(0.09,[0xf2b8c6,0xf7e08f,0xffffff,0xe58f8f][i],wx+Math.cos(a)*u,1.5,wz-Math.sin(a)*u,g,8);}});
  // 郵筒（紅旗豎著）
  cyl(0.05,0.05,1.0,C.woodD,1.65,0,2.85,g,8);rbox(0.44,0.34,0.58,0x6f8fb0,1.65,1.0,2.85,g,0.14);
  rbox(0.04,0.34,0.04,0xd9534f,1.9,1.1,2.72,g,0.01);rbox(0.04,0.13,0.2,0xd9534f,1.9,1.31,2.8,g,0.01);
  // 門牌
  cyl(0.05,0.06,1.25,C.woodD,-1.75,0,2.9,g,8);sign([_t('Mori 的家')],256,84,'#f4ecdc','#3d5a44',40,0.86,0.28,-1.75,1.12,2.94,0,g,'#c9b28c');
  addCol(x,z,2.6,2.6,6.5);return g;}

// Pip：麵包店加上屋頂大可頌、椒鹽卷餅吊牌、煙囪炊煙
function bakeryExtras(g,w,d,h){const rh=1.4+w*0.14;
  croissant(g,0,h+0.25+rh+0.32,0,3.4,Math.PI/2);
  const br=rbox(0.08,0.08,1.0,0x3d3d42,-w/2+0.25,3.35,d/2+0.5,g,0.02);
  const pz=new THREE.Group();pz.position.set(-w/2+0.25,2.95,d/2+0.95);g.add(pz);
  [-0.15,0.15].forEach(u=>mesh(new THREE.TorusGeometry(0.2,0.065,8,18),mat(0xc98a4a),u,0,0,pz));
  mesh(new THREE.TorusGeometry(0.26,0.06,8,18,Math.PI),mat(0xc98a4a),0,-0.05,0,pz).rotation.z=Math.PI;
  for(let i=0;i<6;i++)sph(0.025,0xffffff,-0.25+i*0.1,0.12-Math.abs(i-2.5)*0.04,0.07,pz,6);
  cyl(0.012,0.012,0.4,0x3d3d42,-w/2+0.25,3.0,d/2+0.95,g,4);
  g.updateMatrixWorld(true);smokeAt(g.localToWorld(new THREE.Vector3(w*0.22,h+2.15,-d*0.18)));}

// Vega：高台上的小觀星屋，圓頂開了一道縫，望遠鏡伸出來看天空
const OBS={scope:null};
function observatory(x,y,z){
  const g=new THREE.Group();g.position.set(x,y,z);scene.add(g);
  cyl(1.42,1.48,0.2,C.stoneD,0,0,0,g,28);
  cyl(1.22,1.28,1.95,0x4a5570,0,0.2,0,g,28);
  for(let i=0;i<11;i++){const a=i*0.62+0.3,yy=0.5+((i*5)%4)*0.36;sph(0.035,0xffe8a6,Math.sin(a)*1.26,yy,Math.cos(a)*1.26,g,6);}
  cyl(1.34,1.34,0.13,0xc9a45c,0,2.12,0,g,28);
  mesh(new THREE.SphereGeometry(1.3,30,14,0,Math.PI*2,0,Math.PI/2),mat(0x9aa7c7,0.45,0.35),0,2.24,0,g);
  {const s=mesh(rgeo(0.46,0.06,1.3,0.02),mat(0x1c2033),0,3.02,0.62,g);s.rotation.x=0.74;}
  const scope=new THREE.Group();scope.position.set(0,2.75,0.32);scope.rotation.x=0.78;g.add(scope);
  cyl(0.16,0.21,1.9,0xc9a45c,0,0,0,scope,16);cyl(0.2,0.2,0.12,0x3d3d42,0,1.85,0,scope,16);OBS.scope=scope;
  cyl(0.025,0.025,0.75,0x3d3d42,0,3.5,0,g,6);
  mesh(new THREE.OctahedronGeometry(0.2,0),new THREE.MeshStandardMaterial({color:0xffd27a,emissive:0xffc24a,emissiveIntensity:1.4}),0,4.35,0,g);
  rbox(0.72,1.25,0.14,C.woodD,0,0.2,1.22,g,0.05);
  {const t=mesh(new THREE.CylinderGeometry(0.36,0.36,0.14,20),mat(C.woodD),0,1.45,1.22,g);t.rotation.x=Math.PI/2;}
  sph(0.05,0xe7c46b,0.22,0.85,1.32,g,8);
  [-1.15,1.15].forEach(a=>roundWin(g,a,1.35,0.26,1.28,0xffc24a));
  sign([_t('觀星屋')],200,80,'#2f3850','#ffe8a6',40,0.62,0.25,0,1.98,1.3,0,g);
  addCol(x,z,1.45,1.45,y+5.5);return g;}

rigid(-13.5,-3,()=>{const bk=house(-13.5,-3,6,6,4,C.brick,C.sage,Math.PI/2,{awning:true,sign:[_t('每日麵包')]});bakeryExtras(bk,6,6,4);addFader(bk);BLD.bakery={g:bk};});
// Juno：畫家的畫室——屋頂一面是採光天窗，牆上濺滿顏料，門口擺著畫架
function junoStudio(x,z,ry){
  const w=5,d=5,h=3.4;const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
  rbox(w+0.2,0.4,d+0.2,C.stoneD,0,0,0,g,0.08);
  rbox(w,h,d,0xf6eedc,0,0.3,0,g,0.14);
  const rh=1.9,rw=w+0.9;mesh(roofGeo(rw,rh,d+0.7),mat(0xd98a6a,0.8),0,h+0.25,0,g);
  rbox(0.25,0.22,d+0.9,mat(0xc9775a,0.8),0,h+0.25+rh-0.05,0,g,0.08);
  // 天窗：鋪在右半邊屋頂上的玻璃
  {const ang=Math.atan2(rh,rw/2),sl=Math.hypot(rh,rw/2);const sk=new THREE.Group();sk.position.set(rw/4,h+0.25+rh/2,0);sk.rotation.z=-ang;g.add(sk);
   rbox(sl*0.72,0.1,d*0.78,new THREE.MeshStandardMaterial({color:0xbfe0ea,roughness:0.08,metalness:0.2,emissive:0x9fc6d6,emissiveIntensity:0.15}),0,0.08,0,sk,0.03);
   for(let i=-1;i<=1;i++)rbox(sl*0.74,0.06,0.07,C.woodD,0,0.17,i*d*0.26,sk,0.02);rbox(0.07,0.06,d*0.8,C.woodD,0,0.17,0,sk,0.02);}
  // 牆上的顏料點點
  const pc=[0xe58f8f,0x8fb8e0,0xf7d46a,0x9cc57a,0xc7a2e0,0xf2a65a];
  for(let i=0;i<16;i++){const side=i%2,u=((i*37)%10)/10-0.5,v=0.25+((i*53)%10)/10*0.65;const r=0.09+((i*7)%4)*0.04;
    const o=side?sph(r,pc[i%6],u*w*0.85,0.3+v*h,d/2+0.01,g,10):sph(r,pc[i%6],w/2+0.01,0.3+v*h,u*d*0.85,g,10);o.scale.set(side?1:0.15,1,side?0.15:1);}
  // 門（五顏六色）與窗（每扇窗框不同顏色）
  rbox(1.15,1.95,0.14,0x8bb174,0,0.3,d/2+0.02,g,0.06);
  [[0xf7d46a,-0.3,1.6],[0xe58f8f,0.25,1.2],[0x8fb8e0,-0.2,0.8]].forEach(([c,u,v])=>sph(0.08,c,u,v,d/2+0.1,g,8).scale.z=0.3);
  sph(0.06,0xe7c46b,0.4,1.25,d/2+0.12,g,8);rbox(1.7,0.16,0.7,C.stoneD,0,0,d/2+0.3,g,0.05);
  [[-w/3.1,0xe58f8f],[w/3.1,0x8fb8e0]].forEach(([wx,fc])=>{rbox(1.05,1.15,0.12,fc,wx,h*0.42,d/2+0.02,g,0.05);
    const gm=new THREE.MeshStandardMaterial({color:0xd7e8e6,roughness:0.12,emissive:0xffc46a,emissiveIntensity:0.08});GLOW_M.push([gm,0.08,1.0]);
    rbox(0.85,0.95,0.08,gm,wx,h*0.42+0.1,d/2+0.06,g,0.03);rbox(0.06,0.95,0.1,fc,wx,h*0.42+0.1,d/2+0.08,g,0.02);});
  // 調色盤招牌
  {const p=mesh(new THREE.CylinderGeometry(0.62,0.62,0.06,28),mat(0xf1e2c4),0,h+0.0,d/2+0.08,g);p.rotation.x=Math.PI/2;p.scale.set(1.25,1,1);
   pc.forEach((c,i)=>{const a=-2.4+i*0.62;sph(0.09,c,Math.cos(a)*0.5,h+Math.sin(a)*0.33,d/2+0.13,g,8).scale.z=0.35;});
   sign([_t('Juno 畫室')],220,70,'#f1e2c4','#5b4a3a',34,0.62,0.2,0,h-0.05,d/2+0.13,0,g);}
  // 門口的畫架與畫
  const ez=d/2+1.4,ex=-1.9;
  [[-0.32,0.18],[0.32,0.18],[0,-0.32]].forEach(([u,v])=>{const l=rbox(0.06,1.7,0.06,C.wood,ex+u,0,ez+v,g,0.02);l.rotation.x=v>0?-0.12:0.18;l.rotation.z=-u*0.25;});
  {const art=canvasTex(160,120,(q)=>{const sk=q.createLinearGradient(0,0,0,70);sk.addColorStop(0,'#9fc6e8');sk.addColorStop(1,'#f6dccb');q.fillStyle=sk;q.fillRect(0,0,160,120);
      q.fillStyle='#ffd27a';q.beginPath();q.arc(122,30,13,0,7);q.fill();q.fillStyle='#fff';[[30,40,16],[50,38,12],[95,56,14]].forEach(([a,b,r])=>{q.beginPath();q.arc(a,b,r,0,7);q.fill();});
      q.fillStyle='#a7c39a';q.beginPath();q.ellipse(80,96,72,22,0,0,7);q.fill();q.fillStyle='#e8dcc0';q.beginPath();q.ellipse(80,92,20,7,0,0,7);q.fill();
      q.fillStyle='#8fcbe0';q.beginPath();q.ellipse(80,90,10,4,0,0,7);q.fill();q.fillStyle='#c97b63';q.fillRect(40,78,14,12);q.fillStyle='#4a5570';q.fillRect(112,74,12,16);});
   rbox(1.08,0.84,0.05,0xf4ecdc,ex,0.95,ez+0.12,g,0.02);
   const cv=new THREE.Mesh(new THREE.PlaneGeometry(0.98,0.74),new THREE.MeshStandardMaterial({map:art,roughness:0.9}));cv.position.set(ex,1.37,ez+0.15);g.add(cv);
   rbox(1.1,0.05,0.12,C.wood,ex,0.9,ez+0.16,g,0.02);}
  pc.slice(0,4).forEach((c,i)=>cyl(0.09,0.09,0.16,c,ex+0.7+i*0.2,0,ez+0.1,g,10));
  cyl(0.07,0.07,0.28,0xc9a45c,ex+0.75,0,ez-0.25,g,10);for(let i=0;i<3;i++)cyl(0.012,0.012,0.45,C.woodD,ex+0.72+i*0.03,0.1,ez-0.25,g,4);
  {const st=new THREE.Group();st.position.set(ex,0,ez+0.95);g.add(st);cyl(0.24,0.24,0.06,C.wood,0,0.45,0,st,14);[[0.15,0.15],[-0.15,0.15],[0,-0.18]].forEach(([a,b])=>cyl(0.025,0.025,0.45,C.woodD,a,0,b,st,6));}
  const s=Math.abs(Math.sin(ry))>0.5;addCol(x,z,(s?d:w)/2+0.1,(s?w:d)/2+0.1,h+3);
  {const c=Math.cos(ry),sn=Math.sin(ry);addCol(x+ex*c+ez*sn,z-ex*sn+ez*c,0.6,0.6,2);}
  return g;}

// Lulu：怕生的小幽靈住在「小夜燈屋」——屋頂是一個大燈罩，晚上會亮；窗簾都只拉開一半
function luluHouse(x,z,ry){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;scene.add(g);
  cyl(2.35,2.45,0.32,C.stoneD,0,0,0,g,30);
  cyl(1.95,2.05,2.6,0xbcc6dc,0,0.3,0,g,30);
  cyl(2.0,2.0,0.1,0x8f9cc0,0,2.85,0,g,30);
  const sm=new THREE.MeshStandardMaterial({color:0xf6e3b4,emissive:0xffd58a,emissiveIntensity:0.12,roughness:0.85});GLOW_M.push([sm,0.12,1.3]);
  cyl(1.25,2.85,1.9,sm,0,2.9,0,g,36);
  for(let i=0;i<18;i++){const a=i/18*Math.PI*2;const rb=rbox(0.05,2.45,0.05,0xe8cf98,0,0,0,g,0.02);rb.rotation.order='YXZ';rb.rotation.set(-0.7,a,0);rb.position.set(Math.sin(a)*2.07,3.85,Math.cos(a)*2.07);}
  cyl(1.3,1.3,0.12,0xd9bf86,0,4.78,0,g,30);
  cyl(0.06,0.06,0.5,0x8f7a5a,0,4.85,0,g,8);sph(0.16,0xf2d78a,0,5.45,0,g,12);
  // 小門與門上的貓眼
  rbox(0.85,1.35,0.18,0x6f7fa8,0,0.3,1.98,g,0.05);
  {const t=mesh(new THREE.CylinderGeometry(0.425,0.425,0.18,22),mat(0x6f7fa8),0,1.65,1.98,g);t.rotation.x=Math.PI/2;}
  {const ph=mesh(new THREE.CircleGeometry(0.07,14),new THREE.MeshStandardMaterial({color:0xffe6a6,emissive:0xffc46a,emissiveIntensity:0.6}),0,1.55,2.08,g);}
  sph(0.05,0xe7c46b,0.26,0.95,2.1,g,8);rbox(1.4,0.14,0.6,C.stoneD,0,0,2.4,g,0.05);
  // 三扇圓窗，窗簾只拉開一半
  [-1.0,1.0,Math.PI].forEach(a=>{roundWin(g,a,1.75,0.32,2.0,0xffc46a);
    const cm=mesh(new THREE.CircleGeometry(0.33,18,0,Math.PI),mat(0xe9b8c8),Math.sin(a)*2.03,1.75,Math.cos(a)*2.03,g);cm.rotation.set(0,a,Math.PI/2);});
  // 門廊的小燈串
  const lp=[[-1.6,2.9],[1.6,2.9]];lp.forEach(([u,v])=>{cyl(0.05,0.06,2.6,C.woodD,u,0,v,g,8);sph(0.07,C.woodD,u,2.62,v,g,8);});
  for(const [u,v] of lp){for(let i=1;i<6;i++){const t=i/6;
    const bm=new THREE.MeshStandardMaterial({color:[0xffe6a6,0xf6b8c8,0xb9e6d6][i%3],emissive:[0xffd27a,0xf2a0b8,0x8fe0c4][i%3],emissiveIntensity:0.3});GLOW_M.push([bm,0.3,1.6]);
    sph(0.07,bm,u*t,2.95+(2.6-2.95)*t-Math.sin(t*Math.PI)*0.25,2.0+(v-2.0)*t,g,8);}}
  // 會發光的小蘑菇
  [[2.4,0.8],[2.2,-1.2],[-2.3,1.3],[-2.5,-0.6],[0.9,-2.5],[-1.0,-2.4]].forEach(([u,v],i)=>{cyl(0.05,0.07,0.25,0xf4ecdc,u,0,v,g,8);
    const mm=new THREE.MeshStandardMaterial({color:i%2?0xa8f0dc:0xf6b8c8,emissive:i%2?0x6fe0c0:0xf28fb0,emissiveIntensity:0.15});GLOW_M.push([mm,0.15,1.4]);
    mesh(new THREE.SphereGeometry(0.17,12,8,0,Math.PI*2,0,Math.PI/2),mm,u,0.24,v,g);});
  cyl(0.05,0.06,1.2,C.woodD,1.5,0,2.75,g,8);sign([_t('Lulu 的小夜燈屋')],300,72,'#3b4a7a','#ffe6a6',34,0.95,0.23,1.5,1.12,2.79,0,g);
  addCol(x,z,2.5,2.5,5.5);return g;}

BLD.juno={g:addFader(rigid(-12,12.5,()=>junoStudio(-12,12.5,0.6)))};
rigid(21.5,-2.5,()=>{const po=house(21.5,-2.5,4,4,3,0xf2e6d6,0xc9624f,-Math.PI/2,{sign:[_t('雲泊郵局')]});
 cyl(0.06,0.06,0.9,0x3d3d42,1.3,0,2.7,po,8);rbox(0.5,0.62,0.42,0xd9534f,1.3,0.9,2.7,po,0.18);rbox(0.36,0.05,0.06,0x3d3d42,1.3,1.32,2.92,po,0.01);
 [[-1.3,2.5,0.5],[-1.6,2.8,0.4],[-1.4,2.6,0.32]].forEach(([u,v,sz],i)=>rbox(sz,sz*0.7,sz,i%2?0xc9a77a:0xb98d5e,u,i*0.33,v,po,0.03));
 mesh(new THREE.BoxGeometry(0.5,0.32,0.03),mat(0xfff6e0),0,4.85,0,po);cyl(0.025,0.025,0.6,0x3d3d42,0,4.3,0,po,6);
 addCol(21.5-2.7,-2.5+1.3,0.35,0.35,1.5);addFader(po);BLD.post={g:po,cols:[COL.at(-1)]};});
BLD.lulu={g:addFader(rigid(14.5,5,()=>luluHouse(14.5,5,-Math.PI/2)))};
BLD.mori={g:addFader(rigid(-2,16.5,()=>moriHouse(-2,16.5,Math.PI)))};
// 麵包店門口的箱子
const CRATES={g:new THREE.Group()};
rigid(-13.5,-3,()=>{scene.add(CRATES.g);
[[-10,-6.2],[-10.2,-5.4]].forEach(([x,z],i)=>{rbox(0.7,0.5,0.7,C.wood,x,0.5*i,z,CRATES.g,0.05);for(let k=0;k<3;k++){const b=sph(0.12,0xd9a25a,x-0.2+k*0.2,0.55+0.5*i,z,CRATES.g,10);b.scale.set(1.6,0.8,0.9);}});
addCol(-10.1,-5.8,0.45,0.8,1.2);CRATES.col=COL.at(-1);});

/* ---------- 高台 ---------- */
rigid(12,-12,()=>{
rbox(6,2,6,C.stone,12,0,-12,scene,0.12);
rbox(6.1,0.15,6.1,C.stoneD,12,1.95,-12,scene,0.05);
for(let i=0;i<8;i++){const z=-4.3-i*0.625,h=(i+1)*0.25;rbox(4,h,0.62,i%2?C.green:C.cream,12,0,z,scene,0.04);}
[[9.25,-14.75],[14.75,-14.75],[9.25,-9.25],[14.75,-9.25],[9.25,-12],[14.75,-12]].forEach(([x,z])=>{cyl(0.07,0.07,0.85,C.woodD,x,2.05,z,scene,8);sph(0.09,C.woodD,x,2.92,z,scene,8);});
rbox(0.06,0.06,5.5,C.wood,9.25,2.75,-12,scene,0.02);rbox(0.06,0.06,5.5,C.wood,14.75,2.75,-12,scene,0.02);rbox(5.5,0.06,0.06,C.wood,12,2.75,-14.75,scene,0.02);
BLD.vega={g:addFader(observatory(13.3,2.05,-13.6))};});

/* ---------- 廣場 ---------- */
const drops=new THREE.InstancedMesh(new THREE.SphereGeometry(0.06,8,6),new THREE.MeshStandardMaterial({color:0xcde8ea,roughness:0.1}),36);drops.userData.noPick=true;
rigid(0,7,()=>{const lat=(pts)=>new THREE.LatheGeometry(pts.map(([x,y])=>new THREE.Vector2(x,y)),48);
 mesh(lat([[0,0],[2.05,0],[2.15,0.5],[2.0,0.62],[1.85,0.5],[1.8,0.25],[0,0.25]]),mat(C.stone),0,0,7);
 const water=mesh(new THREE.CylinderGeometry(1.82,1.82,0.06,40),new THREE.MeshStandardMaterial({color:0x9cc8cc,roughness:0.08,metalness:0.1,transparent:true,opacity:0.9}),0,0.45,7);water.userData.water=true;
 cyl(0.22,0.3,1.4,C.stone,0,0.3,7,scene,16);
 mesh(lat([[0,0],[0.9,0.1],[0.95,0.3],[0.82,0.32],[0.75,0.2],[0,0.18]]),mat(C.stone),0,1.65,7);
 cyl(0.75,0.75,0.04,new THREE.MeshStandardMaterial({color:0x9cc8cc,roughness:0.08}),0,1.83,7,scene,28);
 cyl(0.08,0.12,0.5,C.stone,0,1.85,7,scene,10);sph(0.14,C.stone,0,2.4,7,scene,12);
scene.add(drops);
addCol(0,7,2.1,2.1,0.7);});
// 長椅
const BENCH={};
rigid(6,10.4,()=>{const g=new THREE.Group();g.position.set(6,0,10.4);g.rotation.y=-0.55;scene.add(g);BENCH.g=g;
 for(let i=0;i<3;i++)rbox(2.1,0.07,0.17,C.wood,0,0.45,-0.2+i*0.19,g,0.03);
 for(let i=0;i<2;i++)rbox(2.1,0.15,0.06,C.wood,0,0.65+i*0.22,0.3,g,0.03);
 [-0.9,0.9].forEach(x=>{rbox(0.08,0.45,0.55,0x3d4a40,x,0,0,g,0.02);rbox(0.08,0.5,0.06,0x3d4a40,x,0.45,0.32,g,0.02);});
 addCol(6,10.4,1.1,0.6,1);});
// 樹
const LEAF_M=[0x93b886,0xa3c492,0x86ad7d].map(c=>new THREE.MeshStandardMaterial({color:c,roughness:0.82}));
const PINE_M=new THREE.MeshStandardMaterial({color:0x7fa587,roughness:0.82});
const TREES=[[27,4],[26,-6],[26,-13],[22,-17],[16,-23],[7,-27],[-14,-26],[-21,-19],[-27,-10],[-28,13],[-24,16],[4,27],[12,24],[25,11],[-9,27.5],[18,20],[-17,8],[-15,15.5],[-7,18],[6,18],[18.5,3],[18,-5],[-18.5,-1],[-17,-11],[-8,-16],[3,-16.5],[-5.5,11],[10,15.5],[-19,5],[7,-6.5],[-8,6],[17,-11],[-13,-16]].map(([x,z])=>M(x,z));
TREES.forEach(([x,z],i)=>{const s=0.85+((i*37)%10)/22;
  cyl(0.16*s,0.24*s,1.4*s,C.woodD,x,0,z,scene,10);
  if(i%3!==1){const cs=[0x93b886,0xa3c492,0x86ad7d];
    [[0,2.2,0,1.05],[0.65,1.85,0.2,0.72],[-0.6,1.95,-0.1,0.7],[0.1,2.85,0.05,0.72],[0,1.85,-0.6,0.66],[-0.2,2.0,0.6,0.62]].forEach(([a,b,c,r],k)=>sph(r*s,LEAF_M[(i+k)%3],x+a*s,b*s,z+c*s,scene,16));}
  else{[[1.25,1.6,1.7],[0.95,1.35,2.6],[0.6,1.0,3.35]].forEach(([r,h,y])=>mesh(new THREE.ConeGeometry(r*s,h*s,14),PINE_M,x,y*s,z));}
  addCol(x,z,0.35,0.35,5);});
// 燈
const LAMP_M=[],LAMP_P=[];
const LAMP_G=[];   // 每根路燈一個群組；有 lantern_post.glb 時換成模型
MP([[3,3],[-3,3],[8,1],[-6.5,1.6],[11,-3.2]]).forEach(([x,z])=>{const g=new THREE.Group();scene.add(g);LAMP_G.push({g,x,z});
  cyl(0.07,0.1,2.3,0x3d4a40,x,0,z,g,10);cyl(0.14,0.18,0.1,0x3d4a40,x,0,z,g,12);
  LAMP_M.push(rbox(0.34,0.4,0.34,new THREE.MeshStandardMaterial({color:0xfff1c8,emissive:0xffd27a,emissiveIntensity:0.9,roughness:0.3}),x,2.3,z,g,0.05).material);LAMP_P.push([x,z]);
  mesh(new THREE.ConeGeometry(0.3,0.25,4),mat(0x3d4a40),x,2.83,z,g).rotation.y=Math.PI/4;addCol(x,z,0.15,0.15,3);});
// 草叢與花（instanced）
/* ---------- 擴大的外圈：觀景台、花田、池塘、檸檬果園 ---------- */
const ISLAND_R=32*MS,WALK_R=30.6*MS;
const DECK={x:23*MS,z:16*MS,ang:Math.atan2(4.5,8.5),len:9.4,hw:1.4};
function onDeck(x,z){const c=Math.cos(DECK.ang),s=Math.sin(DECK.ang),dx=x-DECK.x,dz=z-DECK.z;const u=dx*c+dz*s,v=-dx*s+dz*c;return u>-0.6&&u<DECK.len&&Math.abs(v)<DECK.hw;}
// 新的小路（線段：起點、終點、半寬）
const NEWPATHS=[[12.6,-1.4,19.0,-2.4,0.55],[3.4,11.1,23.2,16.1,0.6],[-3.2,11.2,-12,19.6,0.55],[-6.5,-1.6,-5,-21,0.55],[-9.8,0.8,-21,3.6,0.55]].map(([x1,z1,x2,z2,hw])=>[...M(x1,z1),...M(x2,z2),hw]);
function segDist(x,z,a){const [x1,z1,x2,z2]=a,dx=x2-x1,dz=z2-z1,t=Math.max(0,Math.min(1,((x-x1)*dx+(z-z1)*dz)/(dx*dx+dz*dz)));return Math.hypot(x-(x1+dx*t),z-(z1+dz*t));}
function onNewPath(x,z){return NEWPATHS.some(a=>segDist(x,z,a)<a[4]);}
NEWPATHS.forEach(([x1,z1,x2,z2,hw])=>{const len=Math.hypot(x2-x1,z2-z1);const r=rbox(len,0.04,hw*2,pathM,(x1+x2)/2,0,(z1+z2)/2,scene,0.02);r.rotation.y=-Math.atan2(z2-z1,x2-x1);
  for(let t=0.6;t<len-0.3;t+=0.85){const k=t/len,x=x1+(x2-x1)*k,z=z1+(z2-z1)*k;const st=cyl(0.28,0.31,0.06,[0xe9dcc2,0xdccfb3,0xf1e7d4][Math.floor(t*3)%3],x+(Math.random()-0.5)*0.3,0.02,z+(Math.random()-0.5)*0.3,scene,7);st.castShadow=false;}});

// 雲邊觀景台：伸出浮島邊緣的木棧道，看得到雲海遠方的燈塔
{const g=new THREE.Group();g.position.set(DECK.x,0,DECK.z);g.rotation.y=-DECK.ang;scene.add(g);
 const base=new THREE.Group(),lamps=new THREE.Group(),scope=new THREE.Group();g.add(base,lamps,scope);Object.assign(DECK,{g,base,lamps,scope});   // 有模型時整組換掉
 rbox(DECK.len+0.6,0.16,DECK.hw*2+0.3,C.woodD,DECK.len/2-0.3,-0.08,0,base,0.04);
 for(let u=0;u<DECK.len;u+=0.55)rbox(0.48,0.04,DECK.hw*2+0.1,(Math.round(u/0.55))%2?C.wood:0xcfa577,u,0.06,0,base,0.015);
 [[5.5,1],[8.8,1],[5.5,-1],[8.8,-1]].forEach(([u,v])=>cyl(0.16,0.12,3.6,C.woodD,u,-3.6,v*1.3,base,10));
 for(const v of [-1,1]){for(let u=0.4;u<=DECK.len+0.01;u+=1.5){cyl(0.06,0.07,0.9,C.woodD,u,0.08,v*DECK.hw,base,8);sph(0.08,C.woodD,u,0.98,v*DECK.hw,base,8);}
   rbox(DECK.len,0.07,0.07,C.wood,DECK.len/2,0.85,v*DECK.hw,base,0.02);rbox(DECK.len,0.05,0.05,C.wood,DECK.len/2,0.45,v*DECK.hw,base,0.02);}
 rbox(0.07,0.07,DECK.hw*2,C.wood,DECK.len,0.85,0,base,0.02);rbox(0.05,0.05,DECK.hw*2,C.wood,DECK.len,0.45,0,base,0.02);
 // 兩盞燈籠（晚上會亮）
 [[DECK.len-0.15,DECK.hw],[DECK.len-0.15,-DECK.hw]].forEach(([u,v])=>{cyl(0.05,0.06,1.6,0x3d4a40,u,0.08,v,lamps,8);
   const lm=rbox(0.26,0.32,0.26,new THREE.MeshStandardMaterial({color:0xfff1c8,emissive:0xffd27a,emissiveIntensity:0.9,roughness:0.3}),u,1.68,v,lamps,0.05);LAMP_M.push(lm.material);
   mesh(new THREE.ConeGeometry(0.24,0.2,4),mat(0x3d4a40),u,2.1,v,lamps).rotation.y=Math.PI/4;
   const c=Math.cos(DECK.ang),s=Math.sin(DECK.ang);LAMP_P.push([DECK.x+u*c-v*s,DECK.z+u*s+v*c]);});
 // 投幣望遠鏡
 cyl(0.08,0.12,0.9,0x6f8f8a,DECK.len-0.9,0.08,0,scope,10);{const t=cyl(0.1,0.13,0.45,0x6f8f8a,DECK.len-0.9,0.95,0,scope,12);t.rotation.z=-1.2;}
 // 長椅
 {const b=new THREE.Group();b.position.set(DECK.len-3,0.08,0);b.rotation.y=-Math.PI/2;g.add(b);DECK.bench=b;
  for(let i=0;i<3;i++)rbox(1.6,0.06,0.15,C.wood,0,0.42,-0.18+i*0.17,b,0.03);rbox(1.6,0.14,0.05,C.wood,0,0.62,0.28,b,0.03);
  [-0.7,0.7].forEach(x=>rbox(0.07,0.42,0.48,0x3d4a40,x,0,0,b,0.02));}
 // 入口招牌
 {const c=Math.cos(DECK.ang),s=Math.sin(DECK.ang);const sx=DECK.x-0.9*c+1.7*s,sz=DECK.z-0.9*s-1.7*c;
  DECK.sign=[cyl(0.05,0.06,1.3,C.woodD,sx,0,sz,scene,8),sign([_t('雲邊觀景台')],320,96,'#f4ecdc','#5b4a3a',46,1.1,0.33,sx-0.06*c,1.35,sz-0.06*s,-Math.PI/2-DECK.ang)];DECK.signAt=[sx,sz,-Math.PI/2-DECK.ang];addCol(sx,sz,0.15,0.15,2);}
 const c=Math.cos(DECK.ang),s=Math.sin(DECK.ang);
 addCol(DECK.x+(DECK.len-0.9)*c,DECK.z+(DECK.len-0.9)*s,0.25,0.25,1.5);addCol(DECK.x+(DECK.len-3)*c,DECK.z+(DECK.len-3)*s,0.45,0.45,1);}

// 遠方的燈塔（Mori 等的信就是從這裡寄出來的）
const LH={light:null,g:null,dots:[]};
const LH_POS=[DECK.x+Math.cos(DECK.ang)*42,-24,DECK.z+Math.sin(DECK.ang)*42];
{const g=new THREE.Group();g.position.set(LH_POS[0],LH_POS[1],LH_POS[2]);g.scale.setScalar(1.35);g.userData.noPick=true;scene.add(g);LH.g=g;
 // 燈塔腳下的雲海
 [[0,0,0,9],[6,-0.6,4,6],[-6,-0.4,3,6.5],[3,-0.8,-6,6],[-5,-0.7,-5,5.5],[10,-1,-2,5],[-10,-1,1,5]].forEach(([a,b,c,r])=>{const o=sph(r,0xffffff,a,b-0.6,c,g,16);o.scale.y=0.28;o.castShadow=false;o.material=new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,emissive:0xffffff,emissiveIntensity:0.25});});
 const body=new THREE.Group();g.add(body);LH.body=body;   // 燈塔本體；有模型時換掉（雲海和光暈留著）
 mesh(new THREE.CylinderGeometry(7,2.5,6,16),mat(0xb89a78,0.95),0,-3,0,body);mesh(new THREE.CylinderGeometry(7.2,7,0.8,24),mat(C.grass,0.95),0,0.3,0,body);
 for(let i=0;i<5;i++)mesh(new THREE.CylinderGeometry(1.55-i*0.09-0.09,1.55-i*0.09,2,20),mat(i%2?0xc9624f:0xf6efe2,0.8),0,1.7+i*2,0,body);
 mesh(new THREE.CylinderGeometry(1.35,1.35,0.25,20),mat(0x3d4a40),0,11.6,0,body);
 mesh(new THREE.CylinderGeometry(0.95,0.95,1.3,16),new THREE.MeshStandardMaterial({color:0xfff2c4,emissive:0xffd27a,emissiveIntensity:1.6,roughness:0.3}),0,12.4,0,body);
 mesh(new THREE.ConeGeometry(1.25,1.4,16),mat(0xc9624f),0,14.4,0,body);sph(0.25,0x3d4a40,0,15.2,0,body,10);
 mesh(new THREE.BoxGeometry(2.6,1.6,2),mat(0xf6efe2),3,1.5,1,body);mesh(new THREE.ConeGeometry(2.1,1.2,4),mat(0xc9624f),3,2.9,1,body).rotation.y=Math.PI/4;
 const glowT=LH.glow=canvasTex(64,64,(q)=>{const r=q.createRadialGradient(32,32,0,32,32,31);r.addColorStop(0,'rgba(255,245,210,1)');r.addColorStop(0.35,'rgba(255,215,130,.55)');r.addColorStop(1,'rgba(255,215,130,0)');q.fillStyle=r;q.fillRect(0,0,64,64);});
 const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:glowT,transparent:true,depthWrite:false,toneMapped:false,fog:false}));sp.position.set(0,12.4,0);sp.scale.setScalar(9);g.add(sp);LH.light=sp;
 const a=new THREE.Vector3(DECK.x+Math.cos(DECK.ang)*5,-9,DECK.z+Math.sin(DECK.ang)*5),b=new THREE.Vector3(LH_POS[0],LH_POS[1]+11.6*1.35,LH_POS[2]);
 for(let i=1;i<18;i++){const t=i/18,d=new THREE.Sprite(new THREE.SpriteMaterial({map:glowT,transparent:true,depthWrite:false,toneMapped:false,opacity:0.35}));
   d.position.copy(a).lerp(b,t);d.position.y-=Math.sin(t*Math.PI)*4;d.scale.setScalar(0.9);d.userData.noPick=true;scene.add(d);LH.dots.push(d);}}

// 花田與風車（北）
const FIELD={g:null,rows:[[20.6,'lav'],[21.5,'pink'],[22.4,'yellow'],[23.3,'lav'],[24.2,'white'],[25.1,'pink']]};   // 有 field_patch_*.glb 時，每排換成 4 塊花圃模型
rigid(-12,22.85,()=>{const rows=[[20.6,0xc7b6e8],[21.5,0xf2b8c6],[22.4,0xf7e08f],[23.3,0xb9a3e3],[24.2,0xffffff],[25.1,0xe9a0a8]];const fg=new THREE.Group();FIELD.g=fg;scene.add(fg);
 const N=rows.length*30;const im=new THREE.InstancedMesh(new THREE.SphereGeometry(0.15,8,6),mat(0xffffff,0.8),N);im.castShadow=true;im.userData.noPick=true;
 const m4=new THREE.Matrix4(),col=new THREE.Color();let k=0;
 rows.forEach(([z,c],ri)=>{rbox(10.4,0.22,0.55,0x7fa06e,-12,0,z,fg,0.1);
   for(let i=0;i<30;i++){const x=-17+i*(10/29)+(Math.random()-0.5)*0.12;m4.makeTranslation(x,0.3+Math.random()*0.08,z+(Math.random()-0.5)*0.3);im.setMatrixAt(k,m4);col.setHex(c);im.setColorAt(k,col);k++;}});
 im.count=k;fg.add(im);addCol(-12,22.85,5.2,2.6,0.4);});
const MILL={blades:null};
rigid(-20.5,19,()=>{const g=new THREE.Group();g.position.set(-20.5,0,19);g.rotation.y=0.6;scene.add(g);
 mesh(new THREE.CylinderGeometry(0.9,1.4,4.2,10),mat(C.cream),0,2.1,0,g);mesh(new THREE.ConeGeometry(1.25,1.3,10),mat(C.brick),0,4.85,0,g);
 rbox(0.55,0.9,0.08,C.woodD,0,0,1.25,g,0.04);
 const hub=new THREE.Group();hub.position.set(0,3.9,1.15);g.add(hub);sph(0.2,C.woodD,0,0,0,hub,10);
 for(let i=0;i<4;i++){const b=new THREE.Group();b.rotation.z=i*Math.PI/2;hub.add(b);rbox(0.12,2.3,0.05,C.woodD,0,0.1,0,b,0.02);rbox(0.5,1.7,0.03,0xf4ecdc,0.28,0.55,0.02,b,0.02);}
 MILL.blades=hub;MILL.g=g;addCol(-20.5,19,1.3,1.3,5);});

// 池塘（南）
const POND={g:null};
rigid(-3,-25.3,()=>{const cx=-3,cz=-25.3;const pg=new THREE.Group();scene.add(pg);POND.g=pg;   // 有 landmark_pond.glb 時整組換掉
 mesh(new THREE.CylinderGeometry(3.6,3.6,0.08,40),new THREE.MeshStandardMaterial({color:0x9cc8cc,roughness:0.08,metalness:0.1}),cx,0.03,cz,pg).userData.water=true;
 for(let i=0;i<26;i++){const a=i/26*Math.PI*2,r=3.75+(i%3)*0.08;const st=sph(0.32+(i%3)*0.06,[C.stoneD,C.stone,0xb9b2a6][i%3],cx+Math.cos(a)*r,0.05,cz+Math.sin(a)*r,pg,8);st.scale.y=0.55;}
 [[-1.2,0.8],[1.4,-0.6],[0.2,1.9],[-1.8,-1.4],[1.9,1.3]].forEach(([x,z],i)=>{const p=cyl(0.42-i*0.04,0.42-i*0.04,0.03,0x7fa06e,cx+x,0.07,cz+z,pg,14);p.castShadow=false;
   if(i<2)sph(0.08,i?0xf2b8c6:0xffffff,cx+x+0.1,0.14,cz+z,pg,8);});
 for(let i=0;i<14;i++){const a=2.4+i*0.11,r=3.3+(i%2)*0.3;const rd=cyl(0.025,0.04,0.9+(i%3)*0.25,0x7f9a5a,cx+Math.cos(a)*r,0,cz+Math.sin(a)*r,pg,5);rd.rotation.z=(i%2?0.1:-0.1);
   if(i%3===0)cyl(0.06,0.06,0.22,0x8a6242,cx+Math.cos(a)*r,0.85+(i%3)*0.25,cz+Math.sin(a)*r,pg,6);}
 addCol(cx,cz,3.1,3.1,0.6);});

// 檸檬果園（西）
const ORCH={crate:null,sign:null};
rigid(-24,4,()=>{const T=[[-27,0.6],[-24,0.6],[-21.2,0.4],[-27,7.4],[-24,7.6],[-21.2,7.6]];
 T.forEach(([x,z],i)=>{cyl(0.12,0.17,1.1,C.woodD,x,0,z,scene,8);
   [[0,1.55,0,0.85],[0.45,1.3,0.2,0.55],[-0.4,1.35,-0.15,0.55],[0,2.05,0,0.55]].forEach(([a,b,c,r],k)=>sph(r,LEAF_M[(i+k)%3],x+a,b,z+c,scene,12));
   for(let j=0;j<7;j++){const a=j*0.9+i,y=1.25+((j*7)%5)*0.17,r=0.72+((j*3)%3)*0.08;const l=sph(0.09,0xf4d34a,x+Math.cos(a)*r,y,z+Math.sin(a)*r,scene,8);l.scale.y=1.2;}
   addCol(x,z,0.35,0.35,3);});
 {const cg=new THREE.Group();scene.add(cg);ORCH.crate=cg;rbox(0.7,0.45,0.5,C.wood,-22.6,0,4.6,cg,0.04);for(let j=0;j<6;j++)sph(0.09,0xf4d34a,-22.8+(j%3)*0.2,0.5,4.5+(j>2?0.15:-0.05),cg,8);}addCol(-22.6,4.6,0.4,0.3,1);
 {const sg=new THREE.Group();scene.add(sg);ORCH.sign=sg;sign([_t('檸檬果園')],256,96,'#f4ecdc','#5b4a3a',44,0.9,0.34,-20.3,1.2,2.5,Math.PI/2,sg);cyl(0.05,0.06,1.2,C.woodD,-20.4,0,2.5,sg,8);}addCol(-20.4,2.5,0.15,0.15,2);});

if(MILL.g)addFader(MILL.g);
let GRASS_IM=null,FLOWER_IM=null;
const solid=(x,z)=>COL.some(b=>Math.abs(x-b.x)<b.hw+0.2&&Math.abs(z-b.z)<b.hd+0.2)||heightAt(x,z)>0.01||onPath(x,z);
{const N=3700;const im=new THREE.InstancedMesh(new THREE.ConeGeometry(0.06,0.34,4),mat(0xffffff,0.95).clone(),N);GRASS_IM=im;im.receiveShadow=true;im.userData.noPick=true;
 const m4=new THREE.Matrix4(),q=new THREE.Quaternion(),s=new THREE.Vector3(1,1,1),p=new THREE.Vector3(),col=new THREE.Color(),ax=new THREE.Vector3(0,0,1);let k=0,tries=0;
 while(k<N&&tries<26000){tries++;const a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*30.8*MS,x=Math.cos(a)*r,z=Math.sin(a)*r;if(solid(x,z))continue;
   for(let j=0;j<3&&k<N;j++){q.setFromAxisAngle(ax,(Math.random()-0.5)*0.5);const sc=0.6+Math.random()*0.8;s.set(sc,sc,sc);p.set(x+(Math.random()-0.5)*0.2,0.15*sc,z+(Math.random()-0.5)*0.2);
     m4.compose(p,q,s);im.setMatrixAt(k,m4);col.setHex([0x86ab78,0x9cbf8c,0x7a9f6e,0xa9c897][k%4]);im.setColorAt(k,col);k++;}}
 im.count=k;scene.add(im);}
{const N=260;const im=new THREE.InstancedMesh(new THREE.SphereGeometry(0.11,8,6),mat(0xffffff,0.8).clone(),N);FLOWER_IM=im;im.castShadow=true;im.userData.noPick=true;
 const m4=new THREE.Matrix4(),col=new THREE.Color();let k=0;
 const FL=[[2.5,12.6],[-3,10.8],[6.5,5.5],[-6,4.8],[9,9],[-15,7],[16,-1],[-8.5,-8.5],[4,-12],[-3,-13],[-16,-6],[13,11],[-10,16],[18,9]].map(([x,z])=>M(x,z));
 FL.forEach(([cx,cz],i)=>{for(let j=0;j<18&&k<N;j++){const a=j*2.4,r=0.25+j*0.07,x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;if(solid(x,z))continue;
   m4.makeTranslation(x,0.14+Math.random()*0.08,z);im.setMatrixAt(k,m4);col.setHex([0xf2b8c6,0xf7e08f,0xffffff,0xe9a0a8][(i+j)%4]);im.setColorAt(k,col);k++;}});
 im.count=k;scene.add(im);}
// 雲
const clouds=new THREE.Group();clouds.userData.noPick=true;scene.add(clouds);
for(let i=0;i<7;i++){const a=i/7*Math.PI*2,r=(46+(i%3)*6)*MS,g=new THREE.Group();g.position.set(Math.cos(a)*r,16+(i%3)*3,Math.sin(a)*r);
  [[0,0,0,2.2],[2,-0.3,0.3,1.6],[-2,-0.4,0,1.5],[0.8,0.9,0,1.4]].forEach(([x,y,z,s])=>{const m=new THREE.Mesh(new THREE.SphereGeometry(s,16,12),new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,emissive:0xffffff,emissiveIntensity:0.25}));m.position.set(x,y,z);g.add(m);});
  clouds.add(g);}

/* ---------- 角色 ---------- */
function faceTex(o){const c=document.createElement('canvas');c.width=160;c.height=120;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return Object.assign({c,t,key:''},o);}
function drawFace(f,state,blink){
  const key=state+(blink?'b':'');if(f.key===key)return;f.key=key;const g=f.c.getContext('2d');
  g.clearRect(0,0,160,120);
  const my=f.muzzle?88:76;
  if(f.ring){g.fillStyle=f.ring;[50,110].forEach(x=>{g.beginPath();g.arc(x,46,26,0,7);g.fill();});}
  if(f.muzzle){g.fillStyle=f.muzzle;g.beginPath();g.ellipse(80,82,30,22,0,0,7);g.fill();}
  if(f.blush&&(state==='happy'||state==='love')){g.fillStyle='rgba(240,130,140,.5)';[26,134].forEach(x=>{g.beginPath();g.ellipse(x,72,13,8,0,0,7);g.fill();});}
  g.strokeStyle=g.fillStyle=f.eye;g.lineWidth=6;g.lineCap='round';g.lineJoin='round';
  const ex=f.ring?[50,110]:[52,108],er=f.ring?11:8.5;
  ex.forEach(x=>{g.beginPath();g.fillStyle=f.eye;
    if(state==='love'){g.arc(x,52,er,Math.PI*1.15,Math.PI*1.85);g.stroke();}
    else if(blink){g.moveTo(x-er,46);g.lineTo(x+er,46);g.stroke();}
    else{g.ellipse(x,46,er,state==='sad'?er*0.7:er*1.15,0,0,7);g.fill();g.fillStyle='#fff';g.beginPath();g.arc(x+er*0.35,46-er*0.45,er*0.36,0,7);g.fill();}});
  if(f.nose){g.fillStyle=f.nose;g.beginPath();if(f.beak){g.moveTo(71,60);g.lineTo(89,60);g.lineTo(80,78);g.closePath();}else g.ellipse(80,72,8,5.5,0,0,7);g.fill();}
  g.strokeStyle=f.eye;g.lineWidth=5;g.beginPath();
  if(state==='happy'||state==='love'){
    if(f.muzzle){g.moveTo(80,77);g.lineTo(80,my-6);g.arc(72,my-6,8,0,Math.PI*0.9);g.moveTo(80,my-6);g.arc(88,my-6,8,Math.PI,Math.PI*0.1,true);}
    else g.arc(80,my-12,13,0.15*Math.PI,0.85*Math.PI);}
  else if(state==='ok'){g.moveTo(71,my);g.lineTo(89,my);}
  else g.arc(80,my+12,11,1.2*Math.PI,1.8*Math.PI);
  g.stroke();f.t.needsUpdate=true;}
function facePlane(parent,r,opt){const f=faceTex(opt);
  const p=new THREE.Mesh(new THREE.PlaneGeometry(r*1.7,r*1.275),new THREE.MeshBasicMaterial({map:f.t,transparent:true,depthWrite:false,toneMapped:false}));
  p.position.set(0,0,r+0.012);p.renderOrder=2;parent.add(p);drawFace(f,'happy');return f;}

// 新版麻糬角色的臉：模型本身臉是空白的。載入時從正前方往模型射一排水平線，
// 找出圍巾（披肩）上緣到帽子下緣之間露出來的身體（材質名稱含 Mochi 或 Ivory），把表情貼在那一段的下半部；
// 貼片做成順著頭左右彎的弧面，上下也照身體表面的斜度傾斜。量不到就回傳 null（改用舊的平面貼法）
function mochiFace(model,opt){
  // 先把模型暫時拿出來，在模型自己的座標裡量（骨架的位置才不會和角色在地圖上的位置混在一起），量完再放回去
  const par=model.parent;if(par)par.remove(model);
  try{return fitFace(model,opt);}finally{if(par)par.add(model);}}
function fitFace(model,opt){
  const meshes=[];model.updateMatrixWorld(true);
  model.traverse(c=>{if(c.isMesh){meshes.push(c);if(c.isSkinnedMesh)c.skeleton.update();}});
  const M=model.matrixWorld,inv=M.clone().invert(),rc=new THREE.Raycaster();
  const isBody=h=>{const m=Array.isArray(h.object.material)?h.object.material[h.face.materialIndex]:h.object.material;return BODY_MAT.test(m&&m.name||'');};
  const hit=(x,y)=>{const o=new THREE.Vector3(x,y,5).applyMatrix4(M),t=new THREE.Vector3(x,y,0).applyMatrix4(M);
    rc.set(o,t.sub(o).normalize());const h=rc.intersectObjects(meshes,false)[0];return h?{body:isBody(h),z:h.point.applyMatrix4(inv).z}:null;};
  const hb=model.getObjectByName('head');const hy=hb?hb.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv).y:1.1;
  // 往上掃：最長的一段露出身體的高度；中間被眼鏡框這類細東西擋住兩格以內不算斷
  let best=null,cur=null,gap=0;const keep=()=>{if(cur&&(!best||cur.hi-cur.lo>best.hi-best.lo))best=cur;cur=null;gap=0;};
  for(let y=hy-0.3;y<hy+1.2;y+=0.02){const h=hit(0,y);
    if(h&&h.body){if(!cur)cur={lo:y,hi:y};cur.hi=y;gap=0;}
    else if(cur&&h&&gap<2)gap++;
    else keep();}
  keep();
  if(!best||best.hi-best.lo<0.2)return null;
  // 表面的位置與左右彎度（取 x=±0.3 的表面算出圓半徑）
  const zAt=y=>{const h=hit(0,y);return h?h.z:null;};
  const w0=0.3;
  // 大小：貼圖 160×120，五官大約占寬度 0.84、高度 0.28～0.67（從上往下）
  const yProbe=best.lo+0.15,z0=zAt(yProbe);if(z0==null)return null;
  const side=[hit(w0,yProbe),hit(-w0,yProbe)].filter(Boolean).map(h=>h.z);
  const za=side.length?side.reduce((a,b)=>a+b,0)/side.length:z0-0.05,d=Math.min(-0.005,za-z0);
  const R=THREE.MathUtils.clamp(-(w0*w0+d*d)/(2*d),0.4,1.6);
  const w=THREE.MathUtils.clamp(R*0.95,0.55,0.9)*(opt.scale||1),h=w*0.75;
  let yc=best.lo+0.05+h*0.17+(opt.dy||0);                    // 嘴巴下緣在露出部分的下緣往上 5 公分
  yc=Math.min(yc,best.hi-0.03-h*0.22);                        // 眼睛不要跑到帽子裡
  const zc=zAt(yc),zt=zAt(yc+0.12);if(zc==null)return null;
  const tilt=zt==null?0:Math.atan2(zt-zc,0.12);              // 上面比較往後縮：貼片上緣往後傾
  const f=faceTex(opt);
  const Rf=R+0.014,L=w/Rf;
  const geo=new THREE.CylinderGeometry(Rf,Rf,h,24,1,true,-L/2,L);
  const p=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:f.t,transparent:true,depthWrite:false,toneMapped:false}));
  p.position.z=-R;p.renderOrder=2;
  const pivot=new THREE.Object3D();pivot.position.set(0,yc,zc);pivot.rotation.x=tilt;pivot.add(p);model.add(pivot);
  if(hb){pivot.updateMatrixWorld(true);hb.attach(pivot);}
  drawFace(f,'happy');return f;}

function ghostRig(rig,a){
  const body=new THREE.Group();rig.add(body);
  const m=new THREE.MeshStandardMaterial({color:a.col,roughness:0.55,emissive:a.col,emissiveIntensity:0.22,transparent:true,opacity:0.94});
  const head=new THREE.Group();head.position.y=1.5;body.add(head);
  sph(0.62,m,0,0,0,head,30);
  cyl(0.61,0.72,0.92,m,0,0.55,0,body,30);
  for(let i=0;i<8;i++){const a2=i/8*Math.PI*2;sph(0.2,m,Math.cos(a2)*0.6,0.56,Math.sin(a2)*0.6,body,14);}
  mesh(new THREE.CircleGeometry(0.66,24),m,0,0.42,0,body).rotation.x=Math.PI/2;
  const face=facePlane(head,0.62,{eye:'#2c2a36',blush:true});
  [-1,1].forEach(s=>{const e=sph(0.15,m,s*0.68,1.12,0.32,body,12);e.scale.set(0.8,1.2,1);});
  if(a.extra)a.extra(body,head,m);
  return{body,head,feet:[],face,trayPos:new THREE.Vector3(0,1.1,0.8),float:0.32,gmat:m};}

function hat(head,y,c){cyl(0.44,0.48,0.08,c,0,y,0,head,24);cyl(0.3,0.32,0.3,c,0,y+0.06,0,head,24);cyl(0.315,0.325,0.07,0xe7c46b,0,y+0.08,0,head,24);}
function chefHat(head,y){cyl(0.26,0.26,0.22,0xffffff,0,y,0,head,18);[[0,0.4,0],[0.16,0.34,0.05],[-0.16,0.34,0.05],[0,0.34,-0.16],[0,0.34,0.16]].forEach(([x,yy,z])=>sph(0.18,0xffffff,x,y+yy,z,head,14));}
const PCFG={
  ghost:{col:0xeef6f4,extra:(b)=>{const s=mesh(new THREE.TorusGeometry(0.66,0.09,10,32),mat(C.sageD),0,1.02,0,b);s.rotation.x=Math.PI/2;
    rbox(0.17,0.42,0.07,C.sageD,0.3,0.6,0.64,b,0.03).rotation.z=0.15;}}};

function rigFor(o,cfg){if(o.rig)o.g.remove(o.rig);const rig=new THREE.Group();o.g.add(rig);o.rig=rig;
  Object.assign(o,ghostRig(rig,cfg.ghost));o.face.key='';}

// 每個人的身體半徑（公尺，縮小成 PS 倍之後的大小，量模型得來的）。屋裡和島上直接用，小鎮上是原本大小，要除以 PS
const PS=Rooms.PS,BODY={player:0.8,mori:0.84,pip:0.6,vega:0.8,juno:0.78,lulu:0.55,pom:0.78,faro:0.82,rye:0.84,nib:0.78,wick:0.68,puff:0.62};
const gapOf=(a,b)=>(BODY[a]+BODY[b])/PS;   // 小鎮上兩個人中心要離多遠，身體才不會疊在一起
const BW=EN?460:320,LW=EN?480:320;   // 泡泡、頭上名稱的寬度（英文比較長，做寬一點）
function makeNPC(d){
  {const [x,z]=M(d.pos[0],d.pos[2]);d.pos=[x,d.pos[1],z];d.look=M(d.look[0],d.look[1]);}   // 放大前的座標換算
  const g=new THREE.Group();g.position.set(...d.pos);scene.add(g);
  const dx=d.look[0]-d.pos[0],dz=d.look[1]-d.pos[2];g.rotation.y=Math.atan2(dx,dz);
  const bc=document.createElement('canvas');bc.width=BW;bc.height=190;
  const bt=new THREE.CanvasTexture(bc);bt.colorSpace=THREE.SRGBColorSpace;
  const bubble=new THREE.Sprite(new THREE.SpriteMaterial({map:bt,depthTest:false,toneMapped:false}));
  bubble.scale.set(2.0*BW/320,1.19,1);bubble.position.set(d.pos[0],d.pos[1]+3.6,d.pos[2]);bubble.renderOrder=10;bubble.userData.noPick=true;overlay.add(bubble);
  const fwd=new THREE.Vector3(Math.sin(g.rotation.y),0,Math.cos(g.rotation.y));
  addCol(d.pos[0],d.pos[2],0.5,0.5,d.pos[1]+2.5);const col=COL[COL.length-1];col.npc=true;
  const sh=blob(1.6);sh.position.set(d.pos[0],d.pos[1]+0.03,d.pos[2]);
  return Object.assign(d,{g,bubble,bc,bt,sh,col,home:[...d.pos],ri:0,wait:2,walking:false,order:null,cool:d.first,served:0,joy:0,bkey:'',blinkT:1+Math.random()*3,
    ip:new THREE.Vector3(d.pos[0]+fwd.x*1.45,d.pos[1],d.pos[2]+fwd.z*1.45)});}

const NPCS=[
  {id:'mori',name:'Mori',pos:[4.9,0,9.6],look:[0,6],first:2,
   cfg:{ghost:{col:0xd9efdf,extra:(b,h)=>hat(h,0.5,0x6f8f73)}},
   story:STORIES.mori},
  {id:'pip',name:'Pip',pos:[-9.2,0,-2.6],look:[0,-2],first:16,
   cfg:{ghost:{col:0xffe4d8,extra:(b,h)=>{chefHat(h,0.5);rbox(0.62,0.5,0.06,0xffffff,0,0.6,0.72,b,0.03).rotation.x=-0.12;}}},
   story:STORIES.pip},
  {id:'vega',name:'Vega',pos:[11.4,2,-10.6],look:[0,-6],first:32,
   cfg:{ghost:{col:0xdcd6f2,extra:(b,h)=>{
     // 垂向一邊的深藍睡帽＋帽尖發光星星＋右手的黃銅望遠鏡
     const cap=new THREE.Group();cap.position.set(0.1,0.38,0.02);cap.rotation.z=-0.55;h.add(cap);
     mesh(new THREE.ConeGeometry(0.5,0.8,28),mat(0x3e4a6b,0.95),0,0.36,0,cap);
     const cuff=mesh(new THREE.TorusGeometry(0.48,0.075,10,36),mat(0xf3e6d0,0.95),0,-0.02,0,cap);cuff.rotation.x=Math.PI/2;
     mesh(new THREE.OctahedronGeometry(0.12,0),new THREE.MeshStandardMaterial({color:0xffd27a,emissive:0xffc24a,emissiveIntensity:1.6}),0,0.84,0,cap);
     const sc=cyl(0.045,0.06,0.45,0xc9a45c,-0.72,0.92,0.42,b,14);sc.rotation.x=-0.7;}}},
   story:STORIES.vega},
  {id:'juno',name:'Juno',pos:[-10.3,0,16.6],look:[-12,19.5],first:8,
   cfg:{ghost:{col:0xfbe6d2,extra:(b,h)=>{const be=new THREE.Group();be.position.set(0.06,0.5,0);be.rotation.z=-0.35;h.add(be);
     const t=sph(0.42,0xc9624f,0,0.05,0,be,20);t.scale.set(1,0.32,1);sph(0.06,0xc9624f,0,0.2,0,be,8);
     const br=cyl(0.03,0.03,0.6,C.woodD,0.72,0.75,0.35,b,8);br.rotation.z=0.5;sph(0.06,0x8fb8e0,0.88,1.02,0.35,b,8);}}},
   story:STORIES.juno},
  {id:'lulu',name:'Lulu',pos:[11.0,0,5.0],look:[8,3],first:4,
   cfg:{ghost:{col:0xe6ecf8,extra:(b,h)=>{const c=sph(0.3,0xc7b6e8,0.08,0.44,0,h,14);c.scale.set(1,0.38,1);
     const ln=new THREE.Group();ln.position.set(0.72,0.62,0.38);b.add(ln);cyl(0.012,0.012,0.25,0x8f7a5a,0,0.18,0,ln,4);
     sph(0.12,new THREE.MeshStandardMaterial({color:0xfff1c8,emissive:0xffd27a,emissiveIntensity:1.2}),0,0.05,0,ln,12);}}},
   story:STORIES.lulu},
  {id:'pom',name:'Pom',pos:[18.5,0,-2.5],look:[12,-1.4],first:6,
   cfg:{ghost:{col:0xd8ecf6,extra:(b,h)=>{cyl(0.34,0.36,0.2,0x3f5f8f,0,0.42,0,h,20);const v=cyl(0.24,0.24,0.03,0x2f4a70,0,0.42,0.3,h,16);v.scale.set(1,1,0.6);
     sph(0.07,0xf7d46a,0,0.56,0.33,h,8);const bag=rbox(0.42,0.34,0.16,0x9c6b45,0.55,0.32,0.16,b,0.05);bag.rotation.y=0.5;sph(0.04,0xf7d46a,0.6,0.52,0.27,b,6);}}},
   story:STORIES.pom},
].map(makeNPC);

// 依寬度換行：標點不放在行首；「……」當成一整個，放不下就移到下一行開頭
// 瀏覽器有中文斷詞功能就以詞為單位換行，沒有就一個字一個字
const SEG=window.Intl?.Segmenter?new Intl.Segmenter('zh-Hant',{granularity:'word'}):null;
function wrapText(g,t,maxW){const out=[];let cur='';for(const ch of (t.match(/…+|[^…]+/gu)||[]).flatMap(p=>p[0]==='…'?[p]:SEG?[...SEG.segment(p)].map(s=>s.segment):[...p])){if(cur&&!'。，、！？」）～：'.includes(ch[0])&&g.measureText(cur+ch).width>maxW){out.push(cur);cur=ch;}else cur+=ch;}if(cur)out.push(cur);return out;}
// 泡泡裡的字：先試一行或「在標點後面換行」（字可以小一點），才不會把一個詞切成兩半；沒有適合的標點才照寬度換行
function bubbleLines(g,t){const font=fs=>{g.font=`700 ${fs}px "Noto Sans TC",sans-serif`;};
  for(const fs of [38,33,29]){font(fs);const W=fs===38?262:266,w=s=>g.measureText(s).width;if(w(t)<=W)return {fs,L:[t]};
    const cut=[...t.matchAll(/[。，！？：…」）]+/gu)].filter(m=>m.index).map(m=>m.index+m[0].length).filter(i=>i<t.length);let best=null;
    const tryCut=(...c)=>{const L=[...c,t.length].map((e,i)=>t.slice(i?c[i-1]:0,e)),k=Math.max(...L.map(w));if(k<=W&&(!best||k<best.k))best={k,L};};
    cut.forEach(a=>tryCut(a));if(!best&&fs===29)cut.forEach((a,i)=>cut.slice(i+1).forEach(b=>tryCut(a,b)));   // 長的可以分三行
    if(best)return {fs,L:best.L};}
  font(38);let L=wrapText(g,t,262);if(L.length<=2)return {fs:38,L};font(29);L=wrapText(g,t,266);return {fs:29,L};}
const BC=BW/2-2;   // 泡泡中線
function bubbleFrame(g,w=BW-24){const x=BC-w/2;   // w＝外框寬度（英文的泡泡照字的長度伸縮）
  g.clearRect(0,0,BW,190);
  g.fillStyle='rgba(40,50,40,.18)';g.beginPath();g.roundRect(x+4,16,w,136,38);g.fill();
  g.fillStyle='#fffaf0';g.strokeStyle='#8fae92';g.lineWidth=7;
  g.beginPath();g.roundRect(x,8,w,136,38);g.fill();g.stroke();
  g.beginPath();g.moveTo(BC-18,141);g.lineTo(BC,178);g.lineTo(BC+18,141);g.fill();g.stroke();
  g.fillRect(BC-20,134,40,11);}
function drawBubble(n){
  const sleeping=NIGHT.on&&n.id==='mori'&&!LGT.eve;
  const txt=n.say||(sleeping?'Zz…':!n.order&&lightWant(n.id)?_t('有話想說'):'');
  const key=(txt?'s:'+txt:(n.order||''))+(n.likeKnown?'k':'')+(n.reqC&&!n.reqC.done?'r':'')+'#'+planNo(n);
  if(key===n.bkey)return;n.bkey=key;n.bubble.visible=!!(txt||n.order);if(!txt&&!n.order)return;
  const g=n.bc.getContext('2d');if(!EN)bubbleFrame(g);
  if(txt){let {fs,L}=EN?EN.lines(g,txt,BW-52):bubbleLines(g,txt);const max=BW-52;
    L=L.slice(0,3);const wide=Math.max(...L.map(l=>g.measureText(l).width));if(wide>max){fs*=max/wide;g.font=`700 ${fs}px "Noto Sans TC",sans-serif`;}   // 還是太寬就縮小一點，不凸出泡泡
    if(EN)bubbleFrame(g,n.bw=Math.max(150,Math.min(BW-24,wide+56)));g.fillStyle='#2e3a31';g.textAlign='center';g.textBaseline='middle';
    L.forEach((l,i)=>g.fillText(l,BC,77+(i-(L.length-1)/2)*fs*1.22));n.bt.needsUpdate=true;return;}
  const nm=DRINKS[n.order].name,rqb=n.reqC&&!n.reqC.done&&n.order===n.reqC.d,big=`700 ${nm.length>(EN?7:3)?36:46}px "Noto Sans TC",sans-serif`,small='700 28px "Noto Sans TC",sans-serif';
  const sub=rqb?_t('委託＋')+TOPS[n.reqC.top].name:n.likeKnown?_t('最愛＋')+likeName(n):'',no=planNo(n);let fw=296;
  if(EN){g.font=big;fw=g.measureText(nm).width+(no&&!sub?28:0);g.font=small;fw=Math.min(BW-24,Math.max(fw,g.measureText(sub).width)+134);bubbleFrame(g,n.bw=fw);}
  g.save();g.translate(BC-fw/2-10,0);
  g.fillStyle='#ffffff';g.strokeStyle='#5b4a3a';g.lineWidth=4;
  g.beginPath();g.moveTo(40,46);g.lineTo(94,46);g.lineTo(88,118);g.lineTo(46,118);g.closePath();g.fill();g.stroke();
  g.fillStyle=DRINKS[n.order].band;g.fillRect(44,70,46,20);
  g.fillStyle='#5b4a3a';g.beginPath();g.roundRect(34,36,66,12,5);g.fill();
  g.fillStyle='#2e3a31';g.textAlign='left';g.textBaseline='middle';
  g.font=big;g.fillText(nm,114,sub?58:76);
  if(sub){g.font=small;g.fillStyle=rqb?'#c06d55':'#a0653e';g.fillText(sub,116,106);}
  if(no){g.fillStyle='#5f8466';g.beginPath();g.arc(fw-24,36,24,0,7);g.fill();g.fillStyle='#fff';g.textAlign='center';g.font='700 32px "Noto Sans TC",sans-serif';g.fillText(no,fw-24,38);}   // 安排好的順序
  g.restore();
  n.bt.needsUpdate=true;}
// 「安排這趟」的名單：[{id:客人, no:第幾張訂單}]，照送的順序排。訂單編號用來分辨同一位客人的新舊訂單
const PLAN=[];
// 「自動走」：on＝小泡正在自己走、goal＝現在要去的地方（客人、配料台、咖啡機）、path＝要依序走過的點、t＝多久後重新找一次路、wait＝停下來聽客人說話幾秒、
// tops＝這趟問過配料了、tries＝同一站試了幾次、st／sx／sz／slow＝有沒有卡住、told＝說明過怎麼接手了
const AUTO={on:false,goal:null,path:[],t:0,wait:0,tops:false,snack:false,tries:0,st:0,sx:0,sz:0,slow:0,told:false};   // tops、snack＝這趟已經去過配料台、甜點櫃了
function planNo(n){return n.order?PLAN.findIndex(e=>e.id===n.id)+1:0;}

const P={g:new THREE.Group(),tray:new THREE.Group(),sh:blob(1.6),blinkT:2};scene.add(P.g);
{const t=P.tray;rbox(1.04,0.07,0.74,C.wood,0,-0.07,0,t,0.03);[0.36,-0.36].forEach(z=>rbox(1.04,0.12,0.05,C.woodD,0,-0.02,z,t,0.02));rbox(0.05,0.42,0.05,C.woodD,0,0,0,t,0.02);rbox(0.72,0.05,0.05,C.woodD,0,0.4,0,t,0.02);P.trayBase=[...t.children];}
function applyStyle(fxOn){rigFor(P,PCFG);P.body.add(P.tray);P.tray.position.copy(P.trayPos);NPCS.forEach(n=>rigFor(n,n.cfg));
  if(fxOn){poof(P.g.position);NPCS.forEach(n=>poof(n.g.position));}}
applyStyle(false);
const pos=new THREE.Vector3(0,0,-0.5);let vy=0,onGround=true,facing=Math.PI,squash=0;

/* 配料與喜好 */
NPCS.forEach(n=>{n.reqN=0;n.state=['mori','pip','vega'].includes(n.id)?'resident':'hidden';n.like=LIKES[n.id][0];n.hintTxt=LIKES[n.id][1];n.likeDrink=LIKES[n.id][2]||null;n.likeKnown=false;n.hintHeard=false;n.ate=[];n.say='';n.sayT=0;n.keep=false;n.sayQ=[];n.chatT=0;n.greeted=false;});
/* ---------- 雲泊鎮：台詞、季節、天氣、時鐘（內容來自世界觀文件） ---------- */
const CLOCK={season:0,dayIn:1,doy:1,weather:'sun'};
const NIGHT={on:false,taught:false};
const STATS={total:0,dayServed:0,stoneToday:false,lastServed:0,stoneYesterday:false};
function rand01(n){let t=(Math.imul(n|0,2654435761)>>>0)^0x9e3779b9;t^=t>>>15;t=Math.imul(t,2246822507)>>>0;t^=t>>>13;t=Math.imul(t,3266489909)>>>0;t^=t>>>16;return (t>>>0)/4294967296;}
function seasonOf(n){return Math.floor((n-1)/7)%4;}
function baseWeather(n){if(n<=1)return 'sun';const s=seasonOf(n),r=rand01(n*31+7);
  if(s===0&&r<0.3)return 'rain';if(s===2){if(r<0.25)return 'rain';if(r<0.5)return 'fog';}if(s===3){if(r<0.55)return 'snow';if(r<0.7)return 'fog';}return 'sun';}
function weatherFor(n){const w=baseWeather(n);return w==='sun'&&n>1&&baseWeather(n-1)==='rain'?'rainbow':w;}
function setClock(){CLOCK.season=seasonOf(DAY.n);CLOCK.dayIn=(DAY.n-1)%7+1;CLOCK.doy=(DAY.n-1)%28+1;CLOCK.weather=weatherFor(DAY.n);
  const t=SEASONS[CLOCK.season].top;TOPS.season={name:t.name,col:t.col};
  tray.forEach(c=>{if(c.top==='season')c.top=null;});}
// 客人最愛的名稱：有指定飲料的（Juno）會寫成「抹茶＋花瓣糖」
function likeName(n){const t=TOPS[n.like]?TOPS[n.like].name:_t('當季配料');return n.likeDrink?_t`${DRINKS[n.likeDrink].name}＋${t}`:t;}
// 這杯是不是客人的最愛
function isLiked(n,cup){return cup.top===n.like&&(!n.likeDrink||cup.d===n.likeDrink);}
function pick(a){return Array.isArray(a)?a[Math.floor(Math.random()*a.length)]:a;}
// 居民平常的一句話（k＝greet 打招呼、idle 閒聊、dusk、order 點單、deliver 收到飲料、nightNear）：LINES 加 MORE 一起抽。
// 打招呼和閒聊有時說季節、天氣，熟了以後（CLOSE_AT）會說比較親近的話；最近說過的六句先不重複
function lineOf(n,k){const L=LINES[n.id],M=MORE[n.id],S=n.said||(n.said=[]);
  if(NIGHT.on){if(k==='order'&&L.nightOrder)k='nightOrder';if(k==='deliver'&&L.nightDeliver)k='nightDeliver';}
  const meet=k==='greet'||k==='idle'||(k==='nightNear'&&n.id==='lulu'),wx=M.wx[CLOCK.weather],r=Math.random();let a=null;
  if(meet&&r<(wx?0.45:0.3))a=[...M.season[CLOCK.season],...(wx?[wx,wx]:[])];
  else if(meet&&r>0.7&&n.served>=CLOSE_AT[0])a=n.served>=CLOSE_AT[1]?[...M.close,...M.best]:M.close;
  else if(/eliver/.test(k)&&r>0.6&&n.served>=CLOSE_AT[0])a=M.sent;
  a=a||[...(L[k]||L.idle),...(M[k]||[])];
  const f=a.filter(t=>!S.includes(t)),t=f.length?pick(f):a.reduce((x,y)=>S.lastIndexOf(y)<S.lastIndexOf(x)?y:x);S.push(t);if(S.length>6)S.shift();return t;}
function say(n,t,d=3.2){if(!t||n.keep)return;n.say=t;n.sayT=d;n.bkey='';}   // 平常的招呼、閒聊：正在說重要的話時不打斷
// 重要的話（委託謝詞、收到飲料、喜好線索）：一句說完才說下一句，不會互相蓋掉
function sayKeep(n,t,d=3.2){if(!t)return;if(n.keep){n.sayQ.push([t,d]);return;}say(n,t,d);n.keep=true;}
function hush(n){n.say='';n.sayT=0;n.keep=false;n.sayQ=[];}
function orderFor(n){
  if(n.reqC&&!n.reqC.done&&!NIGHT.on)return n.reqC.d;
  if(NIGHT.on)return n.id==='vega'?'moon':(Math.random()<0.6?'cocoa':'moon');
  if(n.likeDrink&&Math.random()<0.5)return n.likeDrink;
  const w=CLOCK.weather;if((w==='rain'||w==='snow')&&Math.random()<0.5)return 'cocoa';
  return DK[Math.floor(Math.random()*DK.length)];}
function newsFor(){
  if(DAY.n===1)return _t('咖啡店來了新店員小泡，今天開始營業。');
  if(MAIL.day&&MAIL.day===DAY.n-1)return LETTER.paper;
  if(LGT.s===4&&LGT.d===DAY.n-1)return LIGHT.paper.bridge;
  if(LGT.s===6&&LGT.d===DAY.n-1)return LIGHT.paper.meet;
  if(V.isle.lit&&V.isle.lit===DAY.n-1)return ISLE.paper;
  if(V.oven.d&&V.oven.d===DAY.n-1)return OVEN.paper;
  if(V.hue.d&&V.hue.d===DAY.n-1)return HUE.paper;
  if(V.bud.d&&V.bud.d===DAY.n-1)return BUD.paper;
  if(V.milk.d&&V.milk.d===DAY.n-1)return MILK.paper;
  if(LGT.s===6&&faroDay())return LIGHT.paper.again;
  const w=CLOCK.weather;
  if(w==='rain')return _t('氣象：今天有雨，請記得熱可可。');
  if(w==='rainbow')return _t('昨天的雨停了，彩虹從燈塔方向跨過雲海。');
  if(w==='fog')return _t('今晨起霧。Mori 表示：霧天的信走得更慢了。');
  if(w==='snow')return _t('下雪了，噴泉邊的鴿子都縮成一團。');
  if(CLOCK.season===3&&CLOCK.dayIn===6)return _t('長夜節將至，請各家準備一盞燈。');
  const opts=[_t('噴泉邊出現第 13 隻鴿子，Mori 表示：不急。'),_t('麵包店昨日可頌歪斜程度創新低。'),_t('高台上的望遠鏡今晨被發現對著咖啡店。')];
  if(STATS.lastServed)opts.push(_t`咖啡店的小泡，昨天送出 ${STATS.lastServed} 杯熱飲。`);
  if(STATS.stoneYesterday)opts.unshift(_t('不明人士深夜穿牆，疑似在找發光石。'));
  return STATS.stoneYesterday?opts[0]:opts[Math.floor(rand01(DAY.n*13+5)*opts.length)];}


const tray=[];// {d,top}
let cap=3,speed=5.5,spiritMax=1,spirit=1,exhausted=false,phasing=false,wasPhasing=false,phaseHold=false;
let snacks=[],snackMax=0,extraItems=0,closeBonus=0,trip=0;
const INV={leaf:0,feather:0,stone:0,meteor:0};
const cupG={body:new THREE.CylinderGeometry(0.13,0.105,0.34,18),band:new THREE.CylinderGeometry(0.134,0.123,0.1,18),lid:new THREE.CylinderGeometry(0.14,0.14,0.05,18),top:new THREE.CylinderGeometry(0.06,0.1,0.04,12)};
function slots(n){const cols=n<=4?2:3,out=[];for(let r=0;r<2;r++)for(let c=0;c<cols;c++)out.push([(c-(cols-1)/2)*(cols===2?0.54:0.34),(r-0.5)*0.32]);return out;}
let cupMeshes=[];
const TOP_GLB=MC.TOP_MODELS,TR=MC.TRAY;   // 配料模型（季節配料沒有模型，照舊畫一顆）；托盤與杯子的模型設定
const wispG=new THREE.SphereGeometry(0.07,8,6),topG=new THREE.SphereGeometry(0.1,12,8);
// 一杯飲料（杯底在 y=0）：新版小泡用外帶杯，舊版用各飲料的杯子模型，都沒有就用程式畫的
function cupGroup(c,mochi){const g=new THREE.Group();let wy;
  const key=mochi&&PROP_LIB[TR.cup]?TR.cup:PROP_LIB['cup_'+c.d]?'cup_'+c.d:null;
  if(key){const take=key===TR.cup,tall=take?TR.cupHeight:TR.oldCupHeight*TR.oldCupScale;   // 外帶杯高 0.346，舊杯子模型高 0.48（縮成 0.9 倍）
    const m=PROP_LIB[key].clone(true);if(!take)m.scale.setScalar(TR.oldCupScale);g.add(m);wy=tall+0.06;
    const tm=c.top&&PROP_LIB[TOP_GLB[c.top]];
    if(tm){const t=tm.clone(true);t.scale.setScalar(0.9);t.position.y=tall-0.02;g.add(t);wy+=0.08;}
    else if(c.top){const t=mesh(topG,mat(new THREE.Color(TOPS[c.top].col).getHex(),0.7),0,tall,0,g);t.scale.set(1.1,0.7,1.1);wy+=0.06;}}
  else{const q=new THREE.Group();q.position.y=0.17;g.add(q);wy=0.57;
    mesh(cupG.body,mat(0xfbf7ef,0.6),0,0,0,q);mesh(cupG.band,mat(new THREE.Color(DRINKS[c.d].band).getHex(),0.8),0,-0.01,0,q);mesh(cupG.lid,mat(0xefe4d2,0.6),0,0.19,0,q);
    if(c.top){const t=mesh(topG,mat(new THREE.Color(TOPS[c.top].col).getHex(),0.7),0,0.26,0,q);t.scale.set(1.1,0.7,1.1);}else mesh(cupG.top,mat(0xefe4d2,0.6),0,0.23,0,q);}
  const w=new THREE.Mesh(wispG,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.35,depthWrite:false}));w.position.y=wy;w.userData.noPick=true;g.add(w);c.wisp=w;c.wy=wy;
  return g;}
// 新版小泡每盤放兩樣：有點心時一杯飲料配一個點心同一盤，其餘飲料兩杯一盤（剩一樣就用單杯小木盤）。
// 回傳每一盤放什麼：數字＝tray 裡第幾杯，'snack'＝點心。例：3 杯＋1 點心 → [[0,'snack'],[1,2]]
// 要送的信也一樣配一杯飲料（'letter'），信先配、點心後配；撿到的事件失物（'ev:<種類>'）比較大，自己佔最後一盤
const carryKind=()=>{try{return CARRY?CARRY.kind:null;}catch(e){return null;}};   // 撿到的事件失物種類
const hasLetter=()=>{try{return REQS.some(r=>!r.done&&r.type==='letter'&&r.stage===1);}catch(e){return false;}};   // 啟動初期 REQS 還沒建好時當作沒有信
// 最多就是手上一盤＋身後四盤（P.extra）。東西太多排不下時，把點心疊起來（'snack2'＝同一個位置疊兩個）
function trayPlan(){const L=hasLetter()?['letter']:[],ev=carryKind(),max=1+P.extra.length-(ev?1:0);
  const deal=k=>{const out=[],ex=[...L,...Array.from({length:k},(_,i)=>{const n=Math.floor(snacks.length/k)+(i<snacks.length%k?1:0);return n>1?'snack'+n:'snack';})];let d=0,e=0;   // k＝點心分成幾疊
    while(e<ex.length&&d<tray.length)out.push([d++,ex[e++]]);
    while(d<tray.length){out.push(d+1<tray.length?[d,d+1]:[d]);d+=2;}
    while(e<ex.length){out.push(ex.slice(e,e+2));e+=2;}
    return out;};
  let k=snacks.length,out=deal(k);while(out.length>max&&k>1)out=deal(--k);
  if(ev)out.push(['ev:'+ev]);
  return out;}
// 盤子上的信：平放，稍微斜一點
// 盤子上的事件失物（鴿子、帽子、望遠鏡、小鳥）：自己佔一個金邊盤，最長縮到約 0.8 m（可以稍微超出盤子），底部貼在盤面
const _eb=new THREE.Box3(),_es=new THREE.Vector3();
function eventOnTray(kind){const m=specialMesh(kind),g=new THREE.Group();g.add(m);m.updateMatrixWorld(true);
  _eb.setFromObject(m);_eb.getSize(_es);const k=Math.min(1,0.8/Math.max(_es.x,_es.z,0.01));
  m.scale.multiplyScalar(k);m.position.y-=_eb.min.y*k;g.rotation.y=0.4;g.traverse(o=>{o.userData.noPick=true;});return g;}
function letterOnTray(){const g=specialMesh('letter');g.scale.setScalar(0.8);g.position.y=0.01;g.rotation.y=-0.35;g.traverse(o=>{o.userData.noPick=true;});return g;}
// 一個點心：有模型檔（snack_<種類>.glb）就用模型，沒有就用程式做的（snacks.js）；底部在 y=0
function snackMesh(k){let g=glbItem('snack_'+k);if(g){g.scale.setScalar(0.75);return g;}
  g=Snack.make(THREE,k);if(!g){g=new THREE.Group();croissant(g,0,0.08,0,0.4);}return g;}
// 盤子上的點心：L＝疊在這個位置的幾種，上面的轉一個方向、稍微壓下去一點
function snackOnTray(L){const pile=new THREE.Group();Snack.pileUp(L).forEach((k,i)=>{const g=snackMesh(k);
    g.rotation.y=(k==='croissant'?0.5:0.15)+i*1.3;if(i){_eb.setFromObject(pile);g.position.y=(_eb.max.y-_eb.min.y)*0.86;}pile.add(g);});
  pile.traverse(o=>{o.userData.noPick=true;});return pile;}
// 新版小泡：照 trayPlan 分盤，第二盤以後有東西才出現；舊版：全部放在同一個托盤，失物、信、點心浮在上方
function renderTray(){
  cupMeshes.forEach(c=>c.removeFromParent());cupMeshes=[];const mochi=!!P.anchor,SL=slots(cap);
  if(!mochi)tray.forEach((c,i)=>{const g=cupGroup(c,false);g.position.set(SL[i][0],-0.03,SL[i][1]);P.tray.add(g);cupMeshes.push(g);});
  else{const plates=trayPlan(),all=[P.tray,...P.extra];let sn=0;   // sn＝點心擺到第幾個了
    plates.forEach((p,k)=>p.forEach((it,j)=>{
      const g=String(it).startsWith('snack')?snackOnTray(snacks.slice(sn,sn+=+it.slice(5)||1)):it==='letter'?letterOnTray():typeof it==='string'?eventOnTray(it.slice(3)):cupGroup(tray[it],true);
      g.position.set(p.length===2?(j?TR.cupX:-TR.cupX):0,0,0);all[k].add(g);cupMeshes.push(g);}));
    P.extra.forEach((t,k)=>{const on=plates.length>k+1;if(on&&!t.visible)t.userData.init=false;t.visible=on;});
    all.forEach((t,k)=>trayLook(t,!plates[k]?0:String(plates[k][0]).startsWith('ev:')?2:plates[k].length));}   // 失物用大的金邊盤
  $('trayHud').innerHTML=tray.map(c=>`<span class="cup"><span class="dot" style="background:${DRINKS[c.d].band}"></span>${DRINKS[c.d].name}${c.top?_t`<small>＋${TOPS[c.top].name}</small>`:''}</span>`).join('')+
    _t`<span class="cup empty">托盤 ${tray.length}/${cap}</span>`+(snackMax?_t`<span class="cup empty">點心 ${snacks.length}/${snackMax}</span>`:'')+(snacks.length?`<span class="cup sns">${snacks.map(Snack.icon).join('')}</span>`:'');}

/* 新版小泡的漂浮托盤：第一盤照模型的 tray_anchor 擺在身前，第二、三盤在身後依序跟著飄；盤下有薄荷綠光環，盤與盤之間有小光點 */
const MINT=0x9fe6cf,haloG=new THREE.TorusGeometry(0.5,0.018,8,40),dotG=new THREE.SphereGeometry(0.035,8,6);
P.extra=[1,2,3,4].map(()=>{const t=new THREE.Group();t.visible=false;t.userData.noPick=true;scene.add(t);return t;});
const TRAY_DOTS=[...Array(12)].map(()=>{const d=new THREE.Mesh(dotG,new THREE.MeshBasicMaterial({color:MINT,transparent:true,opacity:0.8,depthWrite:false}));d.visible=false;d.userData.noPick=true;scene.add(d);return d;});
let trayDeco=[];
function trayHalo(t){const m=new THREE.Mesh(haloG,new THREE.MeshBasicMaterial({color:MINT,transparent:true,opacity:0.45,depthWrite:false}));m.rotation.x=Math.PI/2;m.position.y=-0.15;m.userData.noPick=true;m.userData.halo=true;t.add(m);return m;}
// 依目前的主角模型換托盤外觀：新版用金邊圓托盤 prop_tray_mochi（承杯面在原點），舊版用 prop_tray；都沒有就用程式畫的
function dressTrays(){
  trayDeco.forEach(o=>o.removeFromParent());trayDeco=[];
  const mochi=!!P.anchor,lib=mochi&&PROP_LIB[TR.mochi]?TR.mochi:PROP_LIB[TR.old]?TR.old:null;
  const y=lib===TR.mochi?0:mochi?-0.07:-0.105;
  P.trayBase.forEach(o=>{o.visible=!lib;});
  [P.tray,...P.extra].forEach(t=>{t.userData.look=null;t.userData.lookM=null;});
  const keep=(t,m)=>{trayDeco.push(m);t.userData.look=lib;t.userData.lookM=m;};
  if(lib)keep(P.tray,putProp(lib,0,y,0,0,P.tray));
  if(mochi){trayDeco.push(trayHalo(P.tray));
    P.extra.forEach(t=>{if(lib)keep(t,putProp(lib,0,y,0,0,t));else trayDeco.push(cyl(0.45,0.45,0.05,C.wood,0,-0.03,0,t,24));trayDeco.push(trayHalo(t));t.userData.init=false;});}}
// 新版托盤外觀依這一盤的杯數換：一杯用單杯小木盤（prop_tray_mochi_single），空盤和兩杯用金邊盤；承杯面都在高度 0
function trayLook(t,n){const want=n===1&&PROP_LIB[TR.single]?TR.single:PROP_LIB[TR.mochi]?TR.mochi:null;
  if(!want||t.userData.look===want)return;const old=t.userData.lookM;if(old){old.removeFromParent();trayDeco=trayDeco.filter(o=>o!==old);}
  const m=putProp(want,0,0,0,0,t);trayDeco.push(m);t.userData.look=want;t.userData.lookM=m;
  t.children.forEach(o=>{if(o.userData.halo)o.scale.setScalar(want===TR.single?0.62:1);});}
const _tv=new THREE.Vector3(),_tw=new THREE.Vector3(),_tp=[];
function holdTray(time){P.g.updateMatrixWorld(true);P.anchor.getWorldPosition(_tv);P.g.worldToLocal(_tv);
  P.tray.position.copy(_tv);P.tray.position.y+=Math.sin(time*2.2)*0.025;P.tray.rotation.set(0,0,0);}   // 手上那盤：保持水平，只輕輕浮動
function followTrays(dt,time){holdTray(time);
  const fx=Math.sin(facing),fz=Math.cos(facing);
  P.tray.getWorldPosition(_tv);_tp.length=0;_tp.push(_tv.clone());
  P.extra.forEach((t,k)=>{if(!t.visible)return;
    const back=1.45+k*1.05;_tw.set(pos.x-fx*back,_tv.y+Math.sin(time*2.2+(k+1)*1.3)*0.04,pos.z-fz*back);
    if(!t.userData.init){t.position.copy(_tw);t.rotation.y=facing;t.userData.init=true;}
    else{t.position.lerp(_tw,Math.min(1,dt*(5-k*1.2)));let da=facing-t.rotation.y;da=Math.atan2(Math.sin(da),Math.cos(da));t.rotation.y+=da*Math.min(1,dt*5);}
    _tp.push(t.position);});
  TRAY_DOTS.forEach((d,i)=>{const seg=Math.floor(i/3),a=_tp[seg],b=_tp[seg+1];if(!b){d.visible=false;return;}
    const u=((i%3)+1)/4;d.visible=true;d.position.lerpVectors(a,b,u);d.position.y+=-0.12+Math.sin(u*Math.PI)*0.12+Math.sin(time*3+i)*0.03;
    d.material.opacity=0.45+0.4*Math.sin(time*4-i*0.9);});
  trayDeco.forEach(o=>{if(o.userData.halo)o.material.opacity=0.35+0.15*Math.sin(time*2.5);});}

/* 手上帶著的東西（事件失物、要送的信、點心）浮在托盤上方 */
const CARRY_G=new THREE.Group();CARRY_G.userData.noPick=true;CARRY_G.position.set(0,0.95,0);P.tray.add(CARRY_G);let carryKey=null;
let trayLetter='';
function updateCarry(){const list=[];
  const lt=hasLetter(),tk=(CARRY?CARRY.kind:'')+'|'+lt;if(P.anchor&&tk!==trayLetter){trayLetter=tk;renderTray();}   // 新版小泡的失物、信、點心放在盤子上（renderTray）
  if(!P.anchor&&CARRY)list.push(CARRY.kind);
  if(!P.anchor&&lt)list.push('letter');
  if(!P.anchor)snacks.slice(0,2).forEach(k=>list.push('snack_'+k));
  const key=list.join(',');if(key===carryKey)return;carryKey=key;CARRY_G.clear();
  list.forEach((k,i)=>{let g;
    if(k.startsWith('snack_')){g=snackMesh(k.slice(6));g.scale.multiplyScalar(0.8);}
    else{g=specialMesh(k);g.scale.setScalar(0.75);}
    g.position.x=(i-(list.length-1)/2)*0.5;g.userData.k=k;CARRY_G.add(g);});}

/* 咖啡店燈串 */
const lightsGroup=new THREE.Group();lightsGroup.visible=false;lightsGroup.userData.noPick=true;scene.add(lightsGroup);
const LIGHT_RUNS=[[[-4.8,3.35,-3.1],[4.8,3.35,-3.1]],[[-4.8,3.35,-9.7],[4.8,3.35,-9.7]],[[-4.8,3.35,-3.1],[4.8,3.35,-9.7]],[[4.8,3.35,-3.1],[-4.8,3.35,-9.7]]];
{const runs=[[[-4.8,3.35,-3.1],[4.8,3.35,-3.1]],[[-4.8,3.35,-9.7],[4.8,3.35,-9.7]],[[-4.8,3.35,-3.1],[4.8,3.35,-9.7]],[[4.8,3.35,-3.1],[-4.8,3.35,-9.7]]];
 const cols=[0xffd27a,0xffb3a1,0xfff1c8,0xbfe3c8];
 runs.forEach(([a,b])=>{const pts=[];for(let i=0;i<=24;i++){const t=i/24;pts.push(new THREE.Vector3(a[0]+(b[0]-a[0])*t,a[1]-Math.sin(t*Math.PI)*0.55,a[2]+(b[2]-a[2])*t));}
   lightsGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0x4b3d30})));
   pts.forEach((p,i)=>{if(i%2||i===0||i===24)return;const m=new THREE.Mesh(new THREE.SphereGeometry(0.07,10,8),new THREE.MeshStandardMaterial({color:cols[i%4],emissive:cols[i%4],emissiveIntensity:1.6}));m.position.copy(p).y-=0.06;lightsGroup.add(m);});});}
/* 收集物裝飾 */
const wreath=new THREE.Group();wreath.visible=false;wreath.position.set(-4.85,2.3,-2.86);scene.add(wreath);
{const t=mesh(new THREE.TorusGeometry(0.34,0.09,10,28),mat(0x7a9a5e),0,0,0,wreath);for(let i=0;i<14;i++){const a=i/14*Math.PI*2;const l=sph(0.09,[0xe0894a,0xd8b04a,0xc9624f][i%3],Math.cos(a)*0.34,Math.sin(a)*0.34,0.05,wreath,8);l.scale.set(1.4,0.8,0.5);}
 rbox(0.25,0.12,0.06,0xc9624f,0,0.3,0.08,wreath,0.02);}
const chime3=new THREE.Group();chime3.visible=false;chime3.position.set(4.6,2.95,-2.86);scene.add(chime3);
{cyl(0.25,0.25,0.04,C.woodD,0,0,0,chime3,16);const fe=[];for(let i=0;i<5;i++){const a=i/5*Math.PI*2,g=new THREE.Group();g.position.set(Math.cos(a)*0.2,0,Math.sin(a)*0.2);chime3.add(g);
  cyl(0.006,0.006,0.4,0x555555,0,-0.4,0,g,4);const f=sph(0.1,0xffffff,0,-0.55,0,g,8);f.scale.set(0.35,1.6,0.15);fe.push(g);}chime3.userData.fe=fe;}
const stoneLamps=new THREE.Group();stoneLamps.visible=false;scene.add(stoneLamps);
MP([[3.3,4.2],[-3.3,4.2],[3.3,9.8],[-3.3,9.8]]).forEach(([x,z])=>{cyl(0.12,0.16,0.6,C.stoneD,x,0,z,stoneLamps,10);
  const s=mesh(new THREE.IcosahedronGeometry(0.2,0),new THREE.MeshStandardMaterial({color:0xb8f1ee,emissive:0x6fd6d0,emissiveIntensity:1.4,roughness:0.3}),x,0.85,z,stoneLamps);s.userData.spin=true;});

/* 小店 */
const UP={tray:0,speed:0,spirit:0,snack:0,bag:0,lights:0,wreath:0,chime:0,lamps:0,
  flower:0,flags:0,terrace:0,swing:0,balloon:0,moon:0,stars:0,flies:0,wish:0};   // 小鎮裝飾（decor.js）
// 最近買的裝飾 [{id,day:買的那天,told:[已經說過感想的居民]}]，買了兩天內每位居民會各說一次感想（decoNews）。讀檔時就要用到，所以放在這裡
let NEWS=[];
// 第一天邊玩邊教：seen＝已經教過的、off＝不用教（舊存檔、或玩家選「不用教我」）；存檔欄位 tut
const TUT={off:false,seen:new Set(),id:null,t:0,gap:1.2,ok:0,walked:0,turned:0};
// 作客：id＝正要去（或正在）哪位居民家、room＝人在屋裡時的房間；V＝每位居民的作客紀錄（存檔欄位 visit）
const VISIT={id:null,room:null,busy:false},V={};
[...Object.keys(VISITS),'home','isle','oven','hue','bud','milk'].forEach(id=>{V[id]={n:0,last:0,inv:false,seen:[]};});
Object.assign(V.isle,{lit:0,cup:0,told:false});   // 燈塔島另外記：lit＝第一次點燈是第幾天（0＝還沒）、cup＝上次請 Faro 喝咖啡是第幾天、told＝聽過小雲的來歷
Object.assign(V.oven,{s:0,d:0,bake:0,cup:0,met:false});   // 烤爐島另外記：s＝進行到哪裡（0 還沒、1 拿著 Pip 的紙袋、2 烤好了要帶給 Pip、3 交給 Pip 了）、d＝第一次烤好是第幾天、bake＝上次烤可頌、cup＝上次請 Rye 喝是第幾天、met＝Pip 和師傅在島上見過面
Object.assign(V.hue,{s:0,d:0,mix:0,cup:0,met:false,col:'',flag:[]});   // 三色島另外記：s＝進行到哪裡（0 還沒、1 拿著 Juno 的顏料盒、2 有顏色了，要把線稿帶給 Juno、3 交給她了）、d＝哪天上色的、mix＝上次調今天的顏色、col＝島上有哪些顏色（o 橘 g 綠 p 紫 k 跑腿粉）、flag＝每面旗子的顏色、met＝Juno 和 Nib 在島上見過面
Object.assign(V.bud,{s:0,d:0,plant:0,cup:0,met:false,up:[],bed:[]});   // 燈芽島另外記：s＝進行到哪裡（0 還沒、1 拿著 Lulu 的小夜燈、2 全部亮了，要把小夜燈還給 Lulu、3 還給她了）、d＝哪天亮起來的、plant＝上次種燈籽、up＝第一次時哪幾叢醒了、bed＝花圃裡每一株是哪一種、met＝Lulu 和 Wick 在島上見過面
// 小泡的房間：own＝買過的（例：'bed1'）、use＝每個位置用哪個風格（0＝空的）、gifts＝朋友留下紀念品的順序、g＝今晚誰來坐坐（存檔欄位 home）
const HS={own:[],use:Object.fromEntries(Object.keys(HOME.slots).map(k=>[k,0])),gifts:[],g:{day:0,id:null}};
// 奶泡雲另外記：s＝進行到哪裡（0 還沒、1 拿著 Mori 的舊杯子、2 裝了一杯雲，要拿給 Mori、3 給他了）、d＝哪天揮完手、pic＝第一次時做到哪（0 還沒看窗子、1～3 正在走第幾張拉花、4 剩下的一半、5 去揮手）、mine＝玩家自己畫的那一半、art＝上次拉花、arts＝杯架上的拉花、met＝Mori 回來過了
Object.assign(V.milk,{s:0,d:0,pic:0,mine:[],art:0,cup:0,met:false,arts:[]});
function placeOf(id){return id==='home'?HOME:id==='isle'?ISLE:id==='oven'?OVEN:id==='hue'?HUE:id==='bud'?BUD:id==='milk'?MILK:VISITS[id];}
// 舊信（文字在 data.js 的 LETTER）：day＝在第幾天交給 Mori 的，0＝還沒（存檔欄位 letter）
const MAIL={day:0};
function mailReady(){const p=npcOf('pom');return !MAIL.day&&p.state==='resident'&&p.served>=LETTER.need;}   // 信在小泡身上
// 信送到之後，把還在等信的台詞換掉（讀檔時已經送到的也會呼叫）
function mailDone(){const A=LETTER.after;LINES.mori.nightNear=A.nightNear;SECRETS.mori=A.secret;PAIR_TALK['mori+pom'][0]=A.pom;PAIR_TALK['mori+vega'][0]=A.vega;VISITS.mori.talks[2]=A.talk3;VISITS.mori.later.push(...A.later);}
// 燈塔篇：s＝進行到哪裡（0 還沒、1 要去問 Mori、2 收集大燈的東西、3 等打烊去點燈、4 燈塔回答了、5 Faro 跟著走、6 見到面了）、
// d＝最近一次進展是第幾天、p＝已經收到的東西、eve＝大家正在觀景台（不存檔）。存檔欄位 light（5 存成 4）
const LGT={s:0,d:0,p:[],eve:false,back:null,force:-1,k:0,cam:0};
const SCN={on:false,L:[],i:0,t:0,n:0,mode:'',lock:0,hold:[],end:null};   // 正在演的對話
let FARO=null,LAMPS=null,RYE=null,WIND=null,NIB=null,HUEW=null,WICK=null,BUDW=null,PUFF=null,MILKW=null;   // PUFF＝載小泡去奶泡雲的小雲、MILKW＝小鎮這一側的奶泡雲（天上那一朵、停在噴泉邊的小雲）、 RYE＝烤爐島的師傅、NIB＝三色島的筆尖、WICK＝燈芽島的園丁、WIND／HUEW／BUDW＝小鎮這一側去烤爐島／三色島／燈芽島的雲橋
function lightReady(){return LGT.s===0&&MAIL.day>0&&DAY.n>=MAIL.day+LIGHT.wait;}
function lightNeed(){return LIGHT.need.filter(id=>npcOf(id).state==='resident'&&!LGT.p.includes(id));}
// 這位居民現在有燈塔篇的話要說嗎（頭上會有「有話想說」）
function lightWant(id){if(NIGHT.on)return !DAY.over&&budWant(id);return DAY.over?false:ovenWant(id)||hueWant(id)||milkWant(id)?true:LGT.s===0?id==='vega'&&lightReady():LGT.s===1?id==='mori':LGT.s===2&&lightNeed().includes(id);}
// Faro 今天在鎮上嗎：回答後的隔天起在觀景台等，見到 Mori 以後每季第 5 天會再來
function faroDay(){return !NIGHT.on&&!!(LGT.s===4&&DAY.n>LGT.d||LGT.s===5||LGT.s===6&&(DAY.n===LGT.d||CLOCK.dayIn===5));}
// 雲橋在的日子（白天到打烊後、開始夜間營業之前）可以走去燈塔島
function isleOpen(){return LGT.s===6&&faroDay();}
// 烤爐島、三色島、燈芽島各跟著一位居民，彼此沒有先後：送他滿 need 杯，他就會有話想說。試玩時只算正在試玩的那座島
function landReady(id,D,who){const n=npcOf(who);return V[id].s===0&&n.state==='resident'&&n.served>=D.need&&!(TRY&&TRY.id!==id);}
// 烤爐島：送 Pip 滿 OVEN.need 杯，她會收到師傅的信。第一次的雲橋會一直等到去過為止，之後每季第 2 天再來
function ovenReady(){return landReady('oven',OVEN,'pip');}
function ovenWant(id){return id==='pip'&&(V.oven.s===2||ovenReady());}
function ovenOpen(){const v=V.oven;return !NIGHT.on&&(v.s===1||v.s>1&&(DAY.n===v.d||CLOCK.dayIn===2));}
function mateAlong(id){return V[id].s>=3&&DAY.over&&!(id==='milk'&&NIGHT.on);}   // 打烊以後去，那座島的老朋友（烤爐島是 Pip、三色島是 Juno、燈芽島是 Lulu、奶泡雲是 Mori）會一起在島上（Mori 晚上要睡覺）
function ovenDone(){if(V.oven.s>=3&&!VISITS.pip.later.includes(OVEN.later[0]))VISITS.pip.later.push(...OVEN.later);}
// 三色島：送 Juno 滿 HUE.need 杯，她會收到一張白紙。拿著顏料盒的時候雲橋每個白天都在，之後每季第 3 天再來
function hueReady(){return landReady('hue',HUE,'juno');}
function hueWant(id){return id==='juno'&&(V.hue.s===2||hueReady());}
function hueOpen(){const v=V.hue;return !NIGHT.on&&(v.s===1||v.s>1&&(DAY.n===v.d||CLOCK.dayIn===3));}
function hueDone(){if(V.hue.s>=3&&!VISITS.juno.later.includes(HUE.later[0]))VISITS.juno.later.push(...HUE.later);}
// 燈芽島：送 Lulu 滿 BUD.need 杯，她的小夜燈會一直眨眼睛（她只在夜間營業時出門）。雲橋只有打烊後和夜間營業時才在：拿著小夜燈的時候每晚都有，之後每季第 6 天再來
function budReady(){return landReady('bud',BUD,'lulu');}
function budWant(id){return id==='lulu'&&(V.bud.s===2||budReady());}
function budOpen(){const v=V.bud;return (NIGHT.on||DAY.over)&&(v.s===1||v.s>1&&(DAY.n===v.d||CLOCK.dayIn===6));}
function budDone(){if(V.bud.s>=3&&!VISITS.lulu.later.includes(BUD.later[0]))VISITS.lulu.later.push(...BUD.later);}
const lampOut=()=>V.bud.s===1||V.bud.s===2;   // Lulu 的小夜燈出門了（在小泡身上）
// 奶泡雲：前面四座島都去過（要帶回來的東西也交給居民了），過 MILK.wait 天，小雲飛來噴泉邊等著（不用雲橋）。拿著舊杯子的時候每天都在，之後每季第 1 天再來；白天晚上都可以去
function milkReady(){const {isle:a,oven:b,hue:c,bud:d}=V;return V.milk.s===0&&a.lit>0&&[b,c,d].every(v=>v.s===3)&&DAY.n>=Math.max(a.lit,b.d,c.d,d.d)+MILK.wait;}
function milkWant(id){return id==='mori'&&(V.milk.s===2||milkReady());}
function milkOpen(){const v=V.milk;return v.s===1||v.s>1&&(DAY.n===v.d||CLOCK.dayIn===1);}
function milkDone(){if(V.milk.s>=3&&!VISITS.mori.later.includes(MILK.later[0]))VISITS.mori.later.push(...MILK.later);}
function isleDone(){if(V.isle.lit&&!LIGHT.idle.includes(ISLE.town[0]))LIGHT.idle.push(...ISLE.town);}   // 點過燈以後，Faro 在鎮上多兩句話
function lightDone(){if(LGT.s>=4&&!LGT.told){LGT.told=true;Light.setAnswered(true);VISITS.vega.items.log={...VISITS.vega.items.log,next:{light:true,...LIGHT.log}};}
  if(LGT.s===6&&!LGT.met){LGT.met=true;VISITS.mori.later.push(...LIGHT.later);}}
Decor.init(THREE,{scene,mesh,rbox,cyl,sph,mat,canvasTex,addCol,addGlow,portrait:(q,w,h)=>Rooms.PICS.portrait(q,w,h),addFader:(g,min)=>{addFader(g);FADERS.at(-1).min=min;}});
const deco=(id,name,desc,costs,cur)=>({id,name,desc,costs,cur,sec:cur?'night':'town',apply:l=>Decor.set(id,l)});
// sec：小店裡的分區標題（沒寫就是最上面的升級）
const SHOP_SEC={town:_t('小鎮裝飾'),item:_t('用收集物換裝飾'),night:_t('夜晚裝飾（用夜間營業撿到的流星屑換）')};
const SHOP=[
  {id:'tray',name:_t('大托盤'),desc:_t('托盤多放 1 杯'),costs:[5,12],apply:l=>{cap=3+l;}},
  {id:'speed',name:_t('輕飄飄'),desc:_t('移動速度變快'),costs:[4,10],apply:l=>{speed=5.5+l*0.9;}},
  {id:'spirit',name:_t('靈力瓶'),desc:_t('穿牆可以撐更久'),costs:[5,12],apply:l=>{spiritMax=1+l*0.5;}},
  {id:'snack',name:_t('點心櫃'),desc:_t('從甜點櫃拿點心，順手送給客人。每升一級多拿 1 個，也多一種口味'),costs:[8,16,20,24,28],apply:l=>{snackMax=l;snacks.length=Math.min(snacks.length,l);showCase();}},
  {id:'bag',name:_t('收集袋'),desc:_t('每天鎮上多出現 4 個收集物'),costs:[6],apply:l=>{extraItems=l*4;}},
  {id:'lights',name:_t('咖啡店燈串'),desc:_t('店裡掛上彩色燈泡，每天打烊多拿 3 ♥'),costs:[10],apply:l=>{lightsGroup.visible=!!l;closeBonus=l*3;}},
  deco('flower',_t('四季花圃'),_t('咖啡店門口的木頭花箱，花會跟著季節換；第二級加到廣場旁'),[18,30]),
  deco('flags',_t('廣場彩旗'),_t('從咖啡店屋簷一路拉到噴泉廣場'),[35]),
  deco('terrace',_t('露天座位'),_t('廣場西邊的陽傘和小圓桌'),[50]),
  deco('swing',_t('花花鞦韆'),_t('麵包店後面的草地，靠近會盪得比較高'),[70]),
  deco('balloon',_t('熱氣球'),_t('繫在麵包店旁邊，慢慢地浮上浮下'),[120]),
  {id:'wreath',name:_t('落葉花環'),desc:_t('掛在咖啡店門口'),cur:'leaf',sec:'item',costs:[6],apply:l=>{wreath.visible=!!l;}},
  {id:'chime',name:_t('羽毛風鈴'),desc:_t('掛在門口，風吹會輕輕搖'),cur:'feather',sec:'item',costs:[4],apply:l=>{chime3.visible=!!l;}},
  {id:'lamps',name:_t('星光石燈'),desc:_t('讓噴泉廣場亮起來'),cur:'stone',sec:'item',costs:[3],apply:l=>{stoneLamps.visible=!!l;}},
  deco('moon',_t('月亮燈'),_t('廣場長椅旁的一枚月亮'),[3],'meteor'),
  deco('stars',_t('星星小路'),_t('往觀景台的小路兩旁，插上星星燈'),[5],'meteor'),
  deco('flies',_t('螢火蟲'),_t('傍晚以後，花田、池塘和噴泉邊會有點點微光'),[6],'meteor'),
  deco('wish',_t('許願樹'),_t('廣場南邊，掛滿星星和願望紙條的樹'),[10],'meteor')];
const have=cur=>cur?INV[cur]:hearts;
const unit=cur=>cur?' '+ITEMN[cur]:' ♥';
function renderShop(){
  $('wallet').innerHTML=_t`你有 <b>${hearts}</b> ♥ · 落葉 ${INV.leaf} · 羽毛 ${INV.feather} · 發光石 ${INV.stone} · 流星屑 ${INV.meteor}`;
  $('shopList').innerHTML=SHOP.map((it,k)=>{const l=UP[it.id],max=l>=it.costs.length,cost=it.costs[l];
    const lv=it.costs.length>1?`<span class="lv">${'●'.repeat(l)}${'○'.repeat(it.costs.length-l)}</span>`:(l?_t('<span class="lv">已擁有</span>'):'');
    const head=it.sec&&it.sec!==SHOP[k-1].sec?`<h3 class="sub">${SHOP_SEC[it.sec]}</h3>`:'';
    return `${head}<div class="shopi"><b>${it.name}${lv}</b><button type="button" data-buy="${it.id}" ${max||have(it.cur)<cost?'disabled':''}>${max?_t('已完成'):cost+unit(it.cur)}</button><small>${it.desc}</small></div>`;}).join('');}
function buy(id){const it=SHOP.find(x=>x.id===id);const l=UP[id];if(l>=it.costs.length||have(it.cur)<it.costs[l])return;
  if(it.cur)INV[it.cur]-=it.costs[l];else hearts-=it.costs[l];
  UP[id]=l+1;it.apply(UP[id]);if(DECO_TALK[id])NEWS=[...NEWS.filter(e=>e.id!==id&&DAY.n-e.day<2),{id,day:DAY.n,told:[]}];$('hearts').textContent=hearts;renderShop();renderTray();save();
  toast(_t`買到了：${it.name}`);if(id==='snack')toast(_t('甜點櫃有新口味：')+Object.values(SNACKS).filter(s=>s.lv===UP.snack).map(s=>s.name).join(_t('、')),3.4);chime([523,659,784,1047]);poof(Decor.where(id,UP[id])||P.g.position);}

/* ---------- 日夜、季節、天氣特效 ---------- */
// 星星
const stars=(()=>{const N=520,p=new Float32Array(N*3);
  for(let i=0;i<N;i++){const u=Math.random()*Math.PI*2,v=0.06+Math.random()*1.3,r=140;p[i*3]=Math.cos(u)*Math.cos(v)*r;p[i*3+1]=Math.sin(v)*r;p[i*3+2]=Math.sin(u)*Math.cos(v)*r;}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));
  const o=new THREE.Points(g,new THREE.PointsMaterial({color:0xfff6dd,size:2.2,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false}));
  o.userData.noPick=true;o.visible=false;scene.add(o);return o;})();
// 月亮
const moon=new THREE.Mesh(new THREE.SphereGeometry(5,24,16),new THREE.MeshBasicMaterial({color:0xfff3d0,transparent:true,opacity:0,fog:false}));
moon.position.set(-62,58,-92);moon.userData.noPick=true;moon.visible=false;scene.add(moon);
// 彩虹
const rainbow=new THREE.Group();
[0xe88a8a,0xf2b27a,0xf2dc84,0x9fd08f,0x8fb8e0,0xb59ad8].forEach((c,i)=>{rainbow.add(new THREE.Mesh(new THREE.TorusGeometry(52-i*1.3,0.65,8,72,Math.PI),
  new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:0.3,fog:false,depthWrite:false})));});
rainbow.position.set(12,-6,-96);rainbow.rotation.y=-0.15;rainbow.visible=false;rainbow.userData.noPick=true;scene.add(rainbow);
// 路燈的光（夜晚才亮）
const LAMP_L=LAMP_P.map(([x,z])=>{const l=new THREE.PointLight(0xffc98a,0,8,1.6);l.position.set(x,2.5,z);scene.add(l);return l;});
const CLOUD_M=[];clouds.traverse(o=>{if(o.material)CLOUD_M.push(o.material);});
// 飄落物（花瓣、落葉、雪）與雨
const PN=260,RN=420;
const partM=new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,transparent:true,opacity:0.92,depthWrite:false});
const parts=new THREE.InstancedMesh(new THREE.PlaneGeometry(0.17,0.12),partM,PN);parts.userData.noPick=true;parts.frustumCulled=false;parts.count=0;scene.add(parts);
const rain=new THREE.InstancedMesh(new THREE.BoxGeometry(0.018,0.62,0.018),new THREE.MeshBasicMaterial({color:0xaec4d6,transparent:true,opacity:0.5,depthWrite:false}),RN);
rain.userData.noPick=true;rain.frustumCulled=false;rain.count=0;scene.add(rain);
const pState=[...Array(PN)].map(()=>({x:(Math.random()-0.5)*36,y:Math.random()*14,z:(Math.random()-0.5)*36,s:0.6+Math.random()*0.8,r:Math.random()*6}));
const rState=[...Array(RN)].map(()=>({x:(Math.random()-0.5)*34,y:Math.random()*14,z:(Math.random()-0.5)*34}));
const _pm=new THREE.Matrix4(),_pq=new THREE.Quaternion(),_pe=new THREE.Euler(),_pv=new THREE.Vector3(),_ps=new THREE.Vector3(1,1,1);
function updateParticles(dt){
  const se=CLOCK.season,w=CLOCK.weather;
  const n=se===0||se===2?110:se===3?(w==='snow'?260:50):0;parts.count=n;
  if(n){const spd=se===3?0.9:0.75;
    for(let i=0;i<n;i++){const p=pState[i];p.y-=spd*p.s*dt;p.x+=Math.sin(time*0.7+p.r)*0.45*dt;p.r+=dt*(se===3?0.5:2.2);
      if(p.y<0||Math.abs(p.x-camT.x)>18||Math.abs(p.z-camT.z)>18){p.y=p.y<0?12+Math.random()*3:p.y;p.x=camT.x+(Math.random()-0.5)*34;p.z=camT.z+(Math.random()-0.5)*34;}
      _pq.setFromEuler(_pe.set(p.r,p.r*0.7,0));_ps.setScalar(se===3?0.75:1);_pm.compose(_pv.set(p.x,p.y,p.z),_pq,_ps);parts.setMatrixAt(i,_pm);}
    parts.instanceMatrix.needsUpdate=true;}
  const rn=w==='rain'?RN:0;rain.count=rn;
  if(rn){for(let i=0;i<rn;i++){const p=rState[i];p.y-=14*dt;
      if(p.y<0||Math.abs(p.x-camT.x)>17||Math.abs(p.z-camT.z)>17){p.y=p.y<0?10+Math.random()*4:p.y;p.x=camT.x+(Math.random()-0.5)*34;p.z=camT.z+(Math.random()-0.5)*34;}
      _pm.makeTranslation(p.x,p.y,p.z);rain.setMatrixAt(i,_pm);}
    rain.instanceMatrix.needsUpdate=true;}}
// 一天的光線跟著送貨進度走（送了幾杯／今天總共幾杯）：0 清晨 → 0.25 白天 → 0.6 白天 → 0.82 午後金光 → 1 黃昏 → 2 夜晚
const ENVK=[[0,0xffc9a8,2.0,0xd7c6d6,0xf6dccb,1.15],[0.25,0xfff0d6,2.6,null,0xf3ece0,1.35],[0.6,0xfff0d6,2.6,null,0xf3ece0,1.35],
  [0.82,0xffd49a,2.4,null,0xf7e3c8,1.25],
  [1,0xffa06a,1.75,0xe3a58e,0xf6c7a2,0.88],[2,0x8a9ad0,0.45,0x141a36,0x343a5e,0.42]];
const ENV={sun:new THREE.Color(),top:new THREE.Color(),bot:new THREE.Color(),sunI:0,hemiI:0};
const _ec=new THREE.Color(),_eg=new THREE.Color(0xc4c8ca),_en=new THREE.Color(0x6c7398);
let envT=0;
function envAt(t){let i=0;while(i<ENVK.length-2&&t>ENVK[i+1][0])i++;const a=ENVK[i],b=ENVK[i+1];const k=Math.min(1,Math.max(0,(t-a[0])/(b[0]-a[0])));
  const sk=SEASONS[CLOCK.season].sky;
  ENV.sun.setHex(a[1]).lerp(_ec.setHex(b[1]),k);ENV.sunI=a[2]+(b[2]-a[2])*k;
  ENV.top.setHex(a[3]??sk).lerp(_ec.setHex(b[3]??sk),k);ENV.bot.setHex(a[4]).lerp(_ec.setHex(b[4]),k);ENV.hemiI=a[5]+(b[5]-a[5])*k;}
function updateEnv(dt){
  const target=NIGHT.on||LGT.eve?2:DAY.done/DAY.total;envT+=(target-envT)*Math.min(1,dt*0.8);envAt(envT);
  const night=Math.max(0,Math.min(1,envT-1)),w=CLOCK.weather;
  const dusk=Math.max(0,Math.min(1,(envT-0.75)/0.25)),glowK=Math.max(night,dusk*0.6);   // 黃昏時燈先亮一點
  const mist=(w==='sun'||w==='rainbow')&&!NIGHT.on?Math.max(0,1-envT/0.25):0;           // 晴天清晨的薄霧
  const grey=(w==='rain'?0.45:w==='fog'?0.35:w==='snow'?0.2:0)*(1-night);
  if(grey){ENV.top.lerp(_eg,grey);ENV.bot.lerp(_eg,grey*0.8);ENV.sun.lerp(_eg,grey*0.5);ENV.sunI*=1-grey*0.55;}
  sun.color.copy(ENV.sun);sun.intensity=ENV.sunI;hemi.intensity=ENV.hemiI;fill.intensity=0.5*(1-night*0.6);
  sky.material.uniforms.top.value.copy(ENV.top);sky.material.uniforms.bot.value.copy(ENV.bot);scene.fog.color.copy(ENV.bot);
  const fn=w==='fog'?12:55-mist*30,ff=w==='fog'?62:120-mist*35,k=Math.min(1,dt*1.5);scene.fog.near+=(fn-scene.fog.near)*k;scene.fog.far+=(ff-scene.fog.far)*k;
  stars.visible=moon.visible=night>0.02;stars.material.opacity=night;moon.material.opacity=night;
  const fest=CLOCK.dayIn===7&&CLOCK.season===3?1.6:1;
  LAMP_M.forEach(m=>m.emissiveIntensity=0.9+glowK*1.8*fest);GLOW_M.forEach(([m,b,k])=>m.emissiveIntensity=b+glowK*k);LAMP_L.forEach(l=>l.intensity=glowK*7*fest);warm.intensity=10+glowK*9;
  CLOUD_M.forEach(m=>{m.color.setHex(0xffffff).lerp(_en,night);m.emissiveIntensity=0.25*(1-night);});
  rainbow.visible=w==='rainbow'&&envT<1.3;
  renderer.toneMappingExposure=1.05+night*0.12;}
// 套用季節：草地、樹葉、草叢、花、飄落物顏色
function applySeason(){const se=SEASONS[CLOCK.season];
  ISLAND_TOP.material.color.setHex(se.grass);LEAF_M.forEach((m,i)=>m.color.setHex(se.leaf[i]));PINE_M.color.setHex(se.pine);
  if(GRASS_IM)GRASS_IM.visible=CLOCK.season!==3;if(FLOWER_IM)FLOWER_IM.visible=se.flowers;
  if(se.part)partM.color.setHex(se.part);bldSeason();Decor.season({i:CLOCK.season,leaf:se.leaf});}
// 夜晚的流星屑：掉在高台和小鎮各處，天亮就消失
const NIGHT_SPOTS=MP([[29.8,19.4,0],[-6,-29,0],[-26,9,0],[12.6,-12.3,2],[10.4,-10.2,2],[13.6,-9.9,2],[-3.5,-12,0],[8.5,7.5,0],[-12,7,0],[15,2,0],[-16,-8,0],[3,15,0]]);
// 建立一個收集物（葉子、羽毛、發光石、流星屑）；讀檔還原時也用這個
function collectItem(type,x,z,y=0){const g=itemMesh(type);let st=null,base=y+0.8;
  if(type==='leaf'||type==='feather')base=0.6;
  else{st=new THREE.Sprite(new THREE.SpriteMaterial({map:starTex,transparent:true,depthWrite:false,toneMapped:false,color:type==='meteor'?0xffe08a:0xffffff}));st.scale.setScalar(1.3);st.position.set(x,y+6.2,z);st.userData.noPick=true;overlay.add(st);}
  g.position.set(x,base,z);scene.add(g);ITEMS.push({type,g,x,z,y,base,star:st,inside:type==='stone'});}
function spawnNightItems(){
  const shower=(CLOCK.season===1||CLOCK.season===3)&&CLOCK.weather!=='rain'&&rand01(DAY.n*7+3)<0.5;
  if(shower)toast(_t('今晚有流星雨！Vega 一定很多話'),3.6);
  [...NIGHT_SPOTS].sort(()=>Math.random()-0.5).slice(0,shower?6:3).forEach(([x,z,y])=>collectItem('meteor',x,z,y));}

/* ---------- 一天 ---------- */
const DAY={n:1,total:8,spawned:0,done:0,earned:0,liked:0,items:0,pages:0,drank:0,over:false,overT:0,closed:false,bonus:0};
let dayLight=0;
function save(){if(!saveReady||TRY)return;try{localStorage.setItem('dl-save',JSON.stringify({v:5,nt:NIGHT.taught,tot:STATS.total,hearts,UP,INV,news:NEWS,visit:V,letter:MAIL.day,tut:TUT.off?1:[...TUT.seen],home:HS,light:{s:LGT.s===5?4:LGT.s,d:LGT.d,p:LGT.p},day:DAY.n,
  npc:Object.fromEntries(NPCS.map(n=>[n.id,{s:n.served,k:n.likeKnown,h:n.hintHeard,st:n.state,r:n.reqN,a:n.ate}])),cur:snapDay()}));}catch(e){}}
let saveReady=false;   // 讀檔完成前不存，免得把舊存檔蓋掉
// 今天進行到一半的狀態：訂單、托盤、委託進度、地上的東西、夜間營業、打烊小結
function snapDay(){const D={};['total','spawned','done','earned','liked','items','pages','drank','over','open','closed','bonus'].forEach(k=>D[k]=DAY[k]);
  return {day:DAY.n,night:NIGHT.on,D,snacks,ev:EVENT.armed,evt:snapEvent(),stats:{...STATS},
    tray:tray.map(c=>[c.d,c.top||'']),orders:Object.fromEntries(NPCS.filter(n=>n.order).map(n=>[n.id,n.order])),
    ono:Object.fromEntries(NPCS.filter(n=>n.order).map(n=>[n.id,n.ono|0])),plan:PLAN.map(e=>[e.id,e.no]),
    reqs:REQS.map(r=>({k:r.type+'/'+r.who,done:r.done?1:0,got:r.got|0,stage:r.stage|0,seen:r.seen?1:0,parts:r.parts?r.parts.map(q=>q.got):null})),
    items:ITEMS.filter(it=>!it.ev).map(it=>[it.type,it.kind||'',+it.x.toFixed(2),+it.z.toFixed(2),+(it.y||0).toFixed(2),it.req?REQS.indexOf(it.req):-1,it.star?1:0,it.dew?1:0])};}
// 照存檔把今天接回來（存檔的天數要和現在一樣）。回傳 false 表示接不上，改成重新開始這一天
function restoreDay(c){if(!c||c.day!==DAY.n||!c.D)return false;
  NIGHT.on=!!c.night;Object.assign(DAY,c.D,{overT:0});setClock();applySeason();resetNPCs(NIGHT.on);
  genReqs();   // 委託內容每天固定，重抽一次再套上進度
  ITEMS.forEach(it=>{scene.remove(it.g);if(it.star)overlay.remove(it.star);});ITEMS.length=0;
  (c.reqs||[]).forEach((o,i)=>{const r=REQS[i];if(!r||o.k!==r.type+'/'+r.who)return;
    if(r.type==='fetch')r.got=o.got;if(r.type==='letter')r.stage=o.stage;if(r.type==='visit')r.seen=!!o.seen;if(r.parts&&o.parts)r.parts.forEach((q,k)=>q.got=o.parts[k]|0);
    if(o.done){r.done=true;NPCS.forEach(n=>{if(n.reqC===r)n.reqC=null;});}});
  for(const [type,kind,x,z,y,ri,star,dew] of c.items||[]){
    if(type==='special'){const req=REQS[ri];if(ri>=0&&(!req||req.done))continue;specialItem(kind,x,z,y,dew?{dew:true}:ri>=0?{req}:{},!!star);}
    else if(INV[type]!==undefined)collectItem(type,x,z,y);}
  tray.length=0;(c.tray||[]).forEach(([d,top])=>{if(DRINKS[d]&&tray.length<cap)tray.push({d,top:top||null});});
  snacks=(Array.isArray(c.snacks)?c.snacks.filter(k=>SNACKS[k]):Array(Math.min(9,c.snacks|0)).fill('croissant')).slice(0,snackMax);Object.assign(STATS,c.stats||{});EVENT.armed=!!c.ev;restoreEvent(c.evt);
  NPCS.forEach(n=>{const o=c.orders?.[n.id];if(o&&DRINKS[o]){n.order=o;n.ono=c.ono?.[n.id]|0;}});
  PLAN.length=0;(c.plan||[]).forEach(([id,no])=>PLAN.push({id,no}));prunePlan();
  envT=NIGHT.on?2:DAY.done/DAY.total;if(DAY.open&&!NIGHT.on&&OPEN_SIGN.board)OPEN_SIGN.board.rotation.y=Math.PI;
  renderTray();renderReqs();
  if(DAY.over)drinkLeftovers();   // 舊存檔打烊時托盤還有飲料：也喝掉
  if(DAY.closed)showDaySummary();else if(DAY.over)DAY.overT=0.8;
  toast(NIGHT.on?_t('接著昨晚的夜間營業繼續'):_t`接著第 ${DAY.n} 天的進度繼續`,3.2);return true;}

/* ---------- 互動 ---------- */
const MACH={kind:'machine',name:_t('咖啡機'),ip:new THREE.Vector3(0,0.15,-6.35),range:1.8,top:new THREE.Vector3(0,3.9,-7.75)};
const TOPST={kind:'tops',name:_t('配料台'),ip:new THREE.Vector3(2.7,0.15,-6.35),range:1.3,loc:new THREE.Vector3(2.7,0,-7.7),top:new THREE.Vector3(2.7,3.3,-7.7)};
// 甜點櫃上面擺著目前有的口味，升級一次多一種
const CASE_G=new THREE.Group();CASE_G.userData.noPick=true;cafe.add(CASE_G);
function showCase(){const K=snackKinds();CASE_G.clear();CASE_G.position.set(-2.6,CI.pastry.visible?1.91:2.01,-7.55);
  K.forEach((k,i)=>{const g=snackMesh(k);g.position.x=(i-(K.length-1)/2)*0.265;g.rotation.y=k==='croissant'?0.3:0;g.scale.multiplyScalar(k==='croissant'?0.7:0.85);g.traverse(o=>{o.userData.noPick=true;});CASE_G.add(g);});}
const SNACK={kind:'snack',name:_t('甜點櫃'),ip:new THREE.Vector3(-2.6,0.15,-6.35),range:1.3,loc:new THREE.Vector3(-2.6,0,-7.6),top:new THREE.Vector3(-2.6,3.3,-7.7)};
// 配料台上的三個罐子
Object.values(TOPS).forEach((t,i)=>{const x=2.45+i*0.25;cyl(0.09,0.09,0.2,new THREE.MeshStandardMaterial({color:0xe6eee8,roughness:0.1,transparent:true,opacity:0.6}),x,1.65,-7.7,CI.tops,12);sph(0.07,new THREE.Color(t.col).getHex(),x,1.72,-7.7,CI.tops,8);});
sign([_t('配料')],192,80,'#f4ecdc','#5b4a3a',46,0.5,0.21,2.7,1.48,-7.36,0,cafe);   // 貼在配料台模型的抽屜前面
NPCS.forEach(n=>{n.kind='npc';n.range=3.25-gapOf('player',n.id);n.top=new THREE.Vector3(n.pos[0],n.pos[1]+5,n.pos[2]);});

/* ---------- 開店牌：早上「準備中」，翻牌才開店 ---------- */
// 牌子旁邊有人擋著時，站遠一點也搆得到
const OPEN_SIGN={kind:'opensign',name:_t('開店牌'),get range(){return NPCS.some(n=>npcOut(n)&&Math.hypot(n.pos[0]-this.ip.x,n.pos[2]-this.ip.z)<2.8)?3.6:2.4;},ip:new THREE.Vector3(2.5,0,-1.4),top:new THREE.Vector3(2.5,3.2,-2.2)};
const signG=new THREE.Group();signG.position.set(2.5,0,-2.2);scene.add(signG);
{cyl(0.07,0.08,1.55,C.woodD,0,0,0,signG,10);rbox(0.5,0.12,0.5,C.stoneD,0,0,0,signG,0.04);
 const board=new THREE.Group();board.position.set(0,1.35,0);signG.add(board);OPEN_SIGN.board=board;
 rbox(1.1,0.62,0.08,C.woodD,0,-0.31,0,board,0.04);
 const f=new THREE.Mesh(new THREE.PlaneGeometry(0.98,0.5),new THREE.MeshStandardMaterial({map:textTex([_t('準備中')],256,130,'#f4ecdc','#8a6242',64,'#c9b28c'),roughness:0.9}));f.position.set(0,0,0.045);board.add(f);
 const b=new THREE.Mesh(new THREE.PlaneGeometry(0.98,0.5),new THREE.MeshStandardMaterial({map:textTex([_t('營業中')],256,130,'#f4ecdc','#5f8466',64,'#8fae92'),roughness:0.9}));b.position.set(0,0,-0.045);b.rotation.y=Math.PI;board.add(b);
 addCol(2.5,-2.2,0.28,0.28,2);}
let flipT=0;
function openShop(){
  if(NIGHT.on||DAY.open){toast(_t('已經在營業了'));return;}
  DAY.open=true;flipT=1;chime([523,659,784,1047]);poof(signG.position);
  toast(_t`開店了！今天有 ${DAY.total} 張訂單`,3);
  NPCS.forEach((n,i)=>{if(canOrder(n)){n.cool=1.5+i*2.5;const d=Math.hypot(n.pos[0]-pos.x,n.pos[2]-pos.z);if(d<18)say(n,pick([_t('開店了！'),_t('早安！今天也要一杯！'),_t('等好久了！')]),2.6);}});
  ITEMS.filter(it=>it.type==='special'&&it.kind==='dew').forEach(it=>{scene.remove(it.g);if(it.star)overlay.remove(it.star);ITEMS.splice(ITEMS.indexOf(it),1);});}
const DEW_SPOTS=MP([[-14.5,21.5],[-2.8,-21.8],[-24.5,9.2],[26,8.5],[8.6,23],[-20,-14],[18,-18],[6.5,-24],[-27,-5],[22.5,14]]);
function spawnDew(){[...DEW_SPOTS].sort(()=>Math.random()-0.5).slice(0,4).forEach(([x,z])=>specialItem('dew',x,z,0,{dew:true}));}
const INTER=[MACH,TOPST,SNACK,OPEN_SIGN,...NPCS];
let hearts=0,muted=!!SET.muted,ac=null;
function unlockAudio(){try{ac=ac||new AudioContext();if(ac.state==='suspended')ac.resume();}catch(e){}}
function chime(notes){if(muted||!ac)return;try{notes.forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain();o.type='sine';o.frequency.value=f;const t=ac.currentTime+i*0.09;
  g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(0.1,t+0.02);g.gain.exponentialRampToValueAtTime(0.001,t+0.5);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+0.55);});}catch(e){}}
// 通知一則一則顯示。手機的說明視窗打開時會和通知疊在一起，所以先排隊，關掉說明才跳出來
let toastT=0,toastNow=null;const toastQ=[];
function helpCovers(){return ['help','trial'].some(k=>!$(k).classList.contains('hidden'))&&(document.body.classList.contains('touch')||innerWidth<701);}
function toast(s,d){toastQ.push([s,d||2.6]);if(toastQ.length>4)toastQ.splice(0,toastQ.length-4);if(toastT<=0&&!helpCovers())nextToast();}
function nextToast(){const it=toastNow=toastQ.shift()||null;const t=$('toast');if(!it){toastT=0;t.classList.remove('on');return;}t.textContent=it[0];t.classList.add('on');toastT=it[1];}
function tickToast(dt){if(helpCovers()){if(toastNow){toastQ.unshift(toastNow);toastNow=null;toastT=0;$('toast').classList.remove('on');}return;}
  if(toastT>0)toastT-=dt;if(toastT<=0&&(toastNow||toastQ.length))nextToast();}

function needed(){const want=NPCS.filter(n=>n.order).map(n=>n.order);const have_=tray.map(c=>c.d);
  return want.filter(d=>{const i=have_.indexOf(d);if(i>=0){have_.splice(i,1);return false;}return true;});}
// 卡住了：托盤滿了，卻沒有一杯是現在有人要的。這時在咖啡機旁小泡會自己喝掉一杯，騰出位子
function trayStuck(){const w=NPCS.filter(n=>n.order).map(n=>n.order);return tray.length>=cap&&w.length>0&&!tray.some(c=>w.includes(c.d));}
function sipOne(){const keep=Plan.reserved(tray,allWants());let i=tray.findIndex((c,k)=>!keep.has(k));if(i<0)i=0;
  const [c]=tray.splice(i,1);DAY.drank=(DAY.drank||0)+1;renderTray();oneShot(P,'happy');toast(_t`這些暫時沒人要，小泡先喝掉一杯${DRINKS[c.d].name}，騰出位子`,3);}
function brew(){
  if((DAY.open||NIGHT.on)&&trayStuck())sipOne();
  if(!DAY.open&&!NIGHT.on){const room=cap-tray.length;if(!room){toast(_t('托盤滿了'));return;}
    const pre=[...new Set([...REQS.filter(r=>r.type==='combo'&&!r.done).map(r=>r.d),'latte','cocoa','matcha'])].filter(d=>!tray.some(c=>c.d===d)).slice(0,room);
    if(!pre.length){toast(_t('先沖好的已經夠了，去翻牌開店吧'));return;}
    tray.push(...pre.map(d=>({d,top:null})));trip=0;renderTray();toast(_t('先沖好了：')+pre.map(d=>DRINKS[d].name).join(_t('、'))+_t('。開店後客人點到就能直接送（放太久會變涼）'),4);chime([523,659,784]);steam(16);return;}
  const need=needed();
  // 有安排順序時，名單上還缺的先沖
  if(PLAN.length){const first=planState().miss.map(w=>w.d);first.forEach(d=>{const i=need.indexOf(d);if(i>=0)need.splice(i,1);});need.unshift(...first);}
  if(!need.length){toast(tray.length?_t('托盤上的飲料已經夠送了'):DAY.over?_t('今天的訂單都送完了'):_t('現在沒有人點單，四處逛逛吧'));return;}
  const room=cap-tray.length;if(!room){toast(_t('托盤滿了，先送一些出去'));return;}
  const add=need.slice(0,room);tray.push(...add.map(d=>({d,top:null})));trip=0;AUTO.tops=AUTO.snack=false;renderTray();
  toast(_t('沖好了：')+add.map(d=>DRINKS[d].name).join(_t('、')));
  if(NPCS.some(n=>n.hintHeard||n.likeKnown))toast(_t('想加配料，可以去右邊的配料台'));
  chime([523,659,784]);steam(16);}
function openTops(){if(!tray.length){toast(_t('托盤是空的，先沖飲料再來加配料'));return;}renderTops();toggle('tops',true);}
function renderTops(){
  // 安排過順序的，寫上每一杯是誰的、他喜歡什麼
  const st=PLAN.length?planState():null,who=i=>{const w=st?.list.find(w=>st.cup.get(w.id)===i);if(!w)return '';const n=npcOf(w.id);return _t`<small>給 ${n.name}${w.rq?_t('・委託要加')+TOPS[w.rq.top].name:n.likeKnown?_t('・最愛')+likeName(n):''}</small>`;};
  $('topList').innerHTML=tray.map((c,i)=>`<div class="toprow"><span class="cup"><span class="dot" style="background:${DRINKS[c.d].band}"></span>${DRINKS[c.d].name}${who(i)}</span><div class="topbtns">`+
    [['',_t('無')],...Object.entries(TOPS).map(([k,t])=>[k,t.name])].map(([k,nm])=>`<button type="button" data-cup="${i}" data-top="${k}" class="${(c.top||'')===k?'on':''}">${nm}</button>`).join('')+`</div></div>`).join('');
  const known=NPCS.filter(n=>n.likeKnown||n.hintHeard).map(n=>n.likeKnown?_t`${n.name}：最愛${likeName(n)}`:_t`${n.name}：${n.hintTxt}`);
  $('topHints').innerHTML=known.length?known.map(t=>`<li>${t}</li>`).join(''):_t('<li>還不知道大家的喜好。送咖啡時多注意客人說的話。</li>');}
/* 甜點櫃：按一次小泡自己搭配著拿（Snack.mix），拿滿了再按一次可以換口味。
   snacks＝手上的點心（種類的清單），n.ate＝這位居民吃過哪幾種；吃過最愛的那一種（SNACK_LOVE）就算知道了 */
const snackKinds=()=>Object.keys(SNACKS).filter(k=>SNACKS[k].lv<=UP.snack);
const snackEater=n=>({id:n.id,love:SNACK_LOVE[n.id],ate:n.ate}),snackKnown=n=>n.ate.includes(SNACK_LOVE[n.id]);
// 等一下可能會送到的客人：安排好的最先，再來是點了單的，最後是還沒點單的
function snackGuests(){const at=n=>{const i=PLAN.findIndex(e=>e.id===n.id);return i>=0?i:n.order?50:99;};
  return NPCS.filter(canOrder).sort((a,b)=>at(a)-at(b)).map(snackEater);}
const snackNames=L=>[...new Set(L)].map(k=>{const c=L.filter(x=>x===k).length;return SNACKS[k].name+(c>1?' ×'+c:'');}).join(_t('、'));
// 還沒拿滿的部分，小泡照客人的喜好搭配著補滿
function fillSnack(){const add=Snack.mix(snackKinds(),snacks,snackMax-snacks.length,snackGuests());if(add.length){snacks.push(...add);renderTray();save();}return add;}
function takeSnack(){if(!snackMax){toast(_t('在小店買「點心櫃」就能拿點心'));return;}if(snacks.length>=snackMax){openSnacks();return;}
  const add=fillSnack();
  toast(_t`拿了${snackNames(add)}（${snacks.length}/${snackMax}）`);chime([659,880]);
  if(!SET.snackTip){saveSet('snackTip',1);toast(_t('想換口味的話，在甜點櫃再按一次'),3.4);}}
function openSnacks(){renderSnacks();toggle('snacks',true);}
function renderSnacks(){const K=snackKinds(),nx=Object.values(SNACKS).find(s=>s.lv>UP.snack);
  $('snackList').innerHTML=K.map(k=>{const c=snacks.filter(x=>x===k).length,who=NPCS.filter(n=>n.state==='resident'&&snackKnown(n)&&SNACK_LOVE[n.id]===k).map(n=>n.name).join(_t('、'));
    return `<div class="snrow">${Snack.icon(k)}<span><b>${SNACKS[k].name}</b>${who?_t`<small>${who} 最愛</small>`:''}</span><button type="button" data-sn="${k}" data-d="-1" aria-label="${_t`少拿一個${SNACKS[k].name}`}" ${c?'':'disabled'}>−</button><i>${c}</i><button type="button" data-sn="${k}" data-d="1" aria-label="${_t`多拿一個${SNACKS[k].name}`}" ${c<snackMax?'':'disabled'}>＋</button></div>`;}).join('');
  snackGoText();
  $('snackNext').textContent=nx?_t`把點心櫃再升一級，就有${nx.name}。`:'';}
function snackGoText(){$('snackGo').textContent=AUTO.on?_t`出發（${snacks.length}/${snackMax}）`:_t`拿好了（${snacks.length}/${snackMax}）`;}
// ＋：拿滿時，從手上最多的那一種換一個過來
function pickSnack(k,d){if(!SNACKS[k]||SNACKS[k].lv>UP.snack)return;
  if(d<0){const i=snacks.lastIndexOf(k);if(i<0)return;snacks.splice(i,1);}
  else{if(snacks.length>=snackMax){const o=snacks.filter(x=>x!==k);if(!o.length)return;const c=x=>o.filter(y=>y===x).length;snacks.splice(snacks.lastIndexOf(o.reduce((a,x)=>c(x)>=c(a)?x:a,o[0])),1);}snacks.push(k);}
  renderTray();renderSnacks();save();chime([d>0?784:587]);}
const LAND_OF={pip:[OVEN,ovenReady,()=>ovenSync()],juno:[HUE,hueReady,()=>hueSync()],lulu:[BUD,budReady,()=>budSync()]};   // 送滿 need 杯，就會說起他的島
function deliver(n){
  if(n.state==='arriving'){welcome(n);return;}
  if(handleSpecial(n))return;
  const L=LINES[n.id],planNo0=planNo(n);
  if(!n.order){
    if(NIGHT.on&&n.id==='mori'){say(n,lineOf(n,'nightNear'));return;}
    say(n,lineOf(n,NIGHT.on?'nightNear':(DAY.over||envT>0.8)&&L.dusk?'dusk':'idle'));n.joy=0.8;chime([659]);return;}
  const rq=n.reqC&&!n.reqC.done?n.reqC:null;
  // 挑一杯給他：先避開留給別人的（別人委託指定的、安排好要給別人的）；只剩那杯時還是可以送，會提醒一聲
  const W=wantOf(n),all=allWants(),st=planState(),mine=st.cup.get(n.id);let i=mine??-1,from='';
  if(i<0)i=Plan.pickCup(tray,W,all,new Set(st.cup.values()));
  if(i<0){i=Plan.pickCup(tray,W,all,new Set(),true);
    if(i>=0)from=Plan.reserved(tray,all,n.id).get(i)||[...st.cup].find(([,k])=>k===i)?.[0]||'';}
  if(i<0){toast(_t`托盤上沒有${DRINKS[n.order].name}，先回咖啡機沖一杯`);return;}
  const cup=tray[i];tray.splice(i,1);trip++;
  if(from)toast(_t`這杯原本要留給 ${nameOf(from)}，記得再沖一杯`,3.4);
  let h=2;const parts=[];
  const tb=trip>=3?2:trip===2?1:0;if(tb){h+=tb;parts.push(_t`一趟第 ${trip} 杯 +${tb}`);}
  const liked=isLiked(n,cup),seasonal=cup.top==='season';
  if(liked){h+=2;DAY.liked++;parts.push(_t`最愛的${likeName(n)} +2`);}
  if(seasonal){h+=1;parts.push(_t`季節配料 +1`);}
  // 配一個點心：挑他最愛的（還不知道就挑沒吃過的），別人的最愛盡量留著
  let ate='',tasty=false,found=false;const si=Snack.give(snacks,snackEater(n),NPCS.filter(o=>o!==n&&o.order).map(snackEater));
  if(si>=0){ate=snacks.splice(si,1)[0];tasty=ate===SNACK_LOVE[n.id];found=tasty&&!snackKnown(n);
    const sb=((CLOCK.dayIn===7&&CLOCK.season===2)?2:1)+(tasty?1:0);h+=sb;parts.push(tasty?_t`最愛的${SNACKS[ate].name} +${sb}`:_t`點心 +${sb}`);}
  const newBite=!!ate&&!n.ate.includes(ate);if(newBite)n.ate.push(ate);
  if(CLOCK.weather==='rainbow'&&!NIGHT.on){h+=1;parts.push(_t('彩虹 +1'));}
  const bday=CLOCK.doy===BIRTH[n.id];if(bday){h*=2;parts.push(_t('生日 ×2'));}
  if(rq&&cup.d===rq.d&&cup.top===rq.top){h+=rq.reward;parts.push(_t`委託 +${rq.reward}`);rq.done=true;n.reqC=null;reqCredit(rq.who);setTimeout(()=>{renderReqs();toast(_t`委託完成：${rq.text}`,3);if(REQS.every(x=>x.done))toast(_t('今天的委託都完成了！'),3);},10);}
  renderTray();
  hearts+=h;STATS.total+=h;DAY.earned+=h;$('hearts').textContent=hearts;if(!$('shop').classList.contains('hidden'))renderShop();
  n.served++;n.order=null;n.cool=7+Math.random()*8;n.joy=1.6;DAY.done++;if(!NIGHT.on)STATS.dayServed++;
  oneShot(n,'happy');oneShot(P,P.glb&&P.glb.acts.deliver?'deliver':'happy');   // v6 主角有送達動作
  let line=liked?pick(L.liked):seasonal&&SEASONS[CLOCK.season].fav[n.id]?SEASONS[CLOCK.season].fav[n.id]:liked?pick(L.liked):ate&&(newBite||n.ateDay!==DAY.n||Math.random()<(tasty?0.7:0.35))?pick(SNACK_TALK[n.id][ate]):lineOf(n,'deliver');if(ate)n.ateDay=DAY.n;   // 第一次吃這一種、或今天第一次配點心，一定會說點心的話，之後偶爾才說
  if(!line)line=pick(L.deliver);
  if(!liked&&cup.top&&!seasonal)line=_t`${TOPS[cup.top].name}也不錯。`;
  sayKeep(n,line,3.4);
  toast(_t`${n.name} 收到了！ +${h} ♥`+(parts.length?_t('（')+parts.join(_t('、'))+_t('）'):''));
  if(found){const t=SNACK_TALK[n.id][ate];if(!t.includes(line))sayKeep(n,t[0],3.4);toast(_t`${n.name} 眼睛瞇起來了！原來最愛吃${SNACKS[ate].name}`);renderBook();}
  if(liked&&!n.likeKnown){n.likeKnown=true;toast(_t`${n.name} 眼睛發亮了！原來最愛${likeName(n)}`);renderBook();}
  // 還不知道最愛：沒加配料、或加了但沒猜中，都會說出線索（第一次一定說，之後偶爾再提）；照委託指定的做就不說
  else if(!liked&&!rq?.done&&!n.likeKnown&&(!n.hintHeard||Math.random()<0.4)){n.hintHeard=true;sayKeep(n,n.hintTxt.replace(/[「」"]/g,''),4);toast(_t`${n.name} 好像喜歡什麼配料……記在咖啡簿裡了`);}
  const k=STORY_AT.indexOf(n.served);
  if(k>=0){DAY.pages++;toast(_t`咖啡簿新增一頁：${n.name}`);renderBook();}
  if(n.id==='pom'&&n.served===LETTER.need&&!MAIL.day){sayKeep(n,LETTER.hand,4.2);toast(LETTER.tip,4.6);}
  if(n.id==='juno'&&setEasel(true)){sayKeep(n,_t('這張畫送你。放在咖啡店門口，好不好？'),4.2);toast(_t('咖啡店門口多了一個畫架，去看看吧'),4);}
  if(canVisit(n.id)&&!V[n.id].inv){V[n.id].inv=true;sayKeep(n,VISITS[n.id].invite,4.2);toast(_t`${n.name} 邀你打烊後去家裡坐坐`,3.4);}
  if(planNo0){prunePlan();if(!PLAN.length&&DAY.done<DAY.total)toast(_t('這趟安排的都送完了！'));}
  if(DAY.done>=DAY.total){DAY.over=true;DAY.overT=2.2;setTimeout(drinkLeftovers,1300);}   // 送完最後一杯，稍等一下把多的喝掉
  {const [D,ready,sync]=LAND_OF[n.id]||[];if(D&&n.served===D.need&&ready()&&lightWant(n.id)){toast(NIGHT.on?D.startNight:D.start,3.8);sync();renderReqs();}}   // 剛好送滿：他馬上有話想說，遠方的島也看得到了
  save();
  chime(h>=5?[659,784,988,1319,1568]:h>=3?[659,784,988,1319]:[659,784,988]);
  for(let j=0;j<Math.min(h,6);j++)heart(n.g.position,j);}
function interact(it){if(!it||VISIT.busy)return;if(SCN.on){if(it===SCN)scnTap();return;}if(it.run)it.run();else if(it.kind==='opensign')openShop();else if(it.kind==='machine')brew();else if(it.kind==='tops')openTops();else if(it.kind==='snack')takeSnack();else deliver(it);}

// 咖啡簿是一本書：每位客人一頁，上方的名字書籤點了直接翻到那位。
// 電腦版一次攤開兩面（左：資料與故事，右：委託的小故事）；手機一次一面，按鈕或左右滑動翻頁
const BOOK={who:null,half:0,tip:$('bookTip').innerHTML},BOOK_COL={mori:'#8fae92',pip:'#e3a77c',vega:'#8f93c9',juno:'#d98f7e',lulu:'#a9c98c',pom:'#7fa7c6',pass:'#53709a'};
const bookSpread=()=>!document.body.classList.contains('touch')&&matchMedia('(min-width:701px)').matches;
function bookUnits(){const out=[];NPCS.filter(n=>n.state==='resident').forEach(n=>{
  if(bookSpread())out.push([n.id,0]);else{out.push([n.id,0]);if(REQ_STORIES[n.id])out.push([n.id,1]);}});if(passOn())out.push(['pass',0]);return out;}
function bookGo(step){const U=bookUnits();if(!U.length)return;
  let i=U.findIndex(([id,h])=>id===BOOK.who&&(bookSpread()||h===BOOK.half));if(i<0)i=0;
  const j=Math.max(0,Math.min(U.length-1,i+step));if(j===i)return;[BOOK.who,BOOK.half]=U[j];renderBook(step>0?'next':'prev');}
// 作客小記：去過他家之後，看過的東西各記一句
function visitNotes(n){const v=V[n.id];if(!v||!v.n&&!v.seen.length)return '';
  return `<div class="memo"><h3>${_t('作客小記')}</h3><small class="req">${_t`去過 ${VISITS[n.id].home} ${v.n} 次`}</small><ul>${v.seen.map(k=>`<li>${memoOf(n.id,k)}</li>`).join('')}</ul></div>`;}
// 小島護照：最後一個書籤，第 PASS.from 天起才有。每座島一格，第一次的故事走完就蓋章（isle 看 lit、其他看 s 和 d，不另外存檔）
const PASS_IDS=['isle','oven','hue','bud','milk'],PASS_OPEN={isle:()=>isleOpen(),oven:()=>ovenOpen(),hue:()=>hueOpen(),bud:()=>budOpen()||!NIGHT.on&&V.bud.s>1&&CLOCK.dayIn===6,milk:()=>milkOpen()};
const PASS_NEW=new Set();   // 剛蓋好、還沒翻開來看過的章（翻開時會蓋下去一次）
function passOn(){return DAY.n>=PASS.from;}
function passDone(id){return id==='isle'?V.isle.lit>0:V[id].s>1;}
// 還沒蓋章的島，接下來要做什麼（回傳 [島名知不知道, 說明]）
function passNext(id){const D=PASS[id],v=V[id],n=npcOf(D.who),shut=TRY&&TRY.id!==id,known=id==='isle'?LGT.s===6:v.s>0,L={oven:OVEN,hue:HUE,bud:BUD,milk:MILK}[id];
  if(known)return [true,v.n>0?id==='isle'?D.lamp:PASS.half:id==='isle'?isleOpen()?ISLE.hint:D.back:id==='bud'&&!NIGHT.on&&!DAY.over?L.hint.goDay:L.hint.go];
  if(id==='milk'){if(milkReady())return [false,L.hint.ask];const k=['isle','oven','hue','bud'].filter(k=>k==='isle'?!V.isle.lit:V[k].s<3).length;return [false,k?D.far(k):D.soon];}
  if(n.state!=='resident')return [false,PASS.away];
  const need=id==='isle'?LETTER.need:L.need;if(!(id==='isle'&&MAIL.day)&&n.served<need)return [false,PASS.cups(n.name,need-n.served)];
  if(id==='isle')return [false,!MAIL.day?D.letter:LGT.s>0||lightReady()?lightHint(true)||D.dawn:D.wait];
  return [false,shut?PASS.other:id==='bud'&&!NIGHT.on?L.hint.askDay:L.hint.ask];}
function passRow(id){const D=PASS[id],v=V[id],done=passDone(id),name=placeOf(id).name;
  if(!done){const [known,t]=passNext(id);return `<div class="isl"><i class="st">${Pass.blank(id)}</i><div><b>${known?name:PASS.unknown}</b><p>${t}</p></div></div>`;}
  const d=id==='isle'?v.lit:v.d,open=PASS_OPEN[id](),late=id==='bud'&&!NIGHT.on&&!DAY.over,give=id!=='isle'&&v.s===2?{oven:OVEN,hue:HUE,bud:BUD,milk:MILK}[id].hint[late?'giveDay':'give']:'';
  return `<div class="isl done${PASS_NEW.has(id)?' fresh':''}"><i class="st">${Pass.stamp(id,d?_t`第 ${d} 天`:'')}</i><div><b>${name}</b><small>${D.home}</small>${open?`<em>${late?PASS.tonight:PASS.today}</em>`:''}<p>${D.memo}</p><p class="req">${give||`${PASS.times(Math.max(1,v.n))} · ${D.back}`}</p></div></div>`;}
function passPages(spread){const R=PASS_IDS.map(passRow),k=PASS_IDS.filter(passDone).length,
  id=`<div class="pid">${Book.photo('pass')}<div><b>${PASS.title}</b><small>${PASS.owner} · ${PASS.job}</small><p>${PASS.count(k,PASS_IDS.length)}</p></div></div>`;
  return spread?[`<div class="page who pass">${id}${R.slice(0,2).join('')}</div>`,`<div class="page who pass">${R.slice(2).join('')}</div>`]:[`<div class="page who pass">${id}<div class="mini" aria-hidden="true">${PASS_IDS.map(k=>`<i class="st${PASS_NEW.has(k)?' fresh':''}">${passDone(k)?Pass.stamp(k):Pass.blank(k)}</i>`).join('')}</div>${R.join('')}</div>`];}   // 手機一次一面：最上面先排一列小章，不用往下滑就看得到蓋了幾個
function renderBook(turn){
  let total=0;const R=NPCS.filter(n=>n.state==='resident');
  const pages={};
  R.forEach(n=>{const items=n.story.map((s,i)=>{const need=STORY_AT[i];const ok=n.served>=need;if(ok)total++;
    return `<li${ok?'':' class="lock"'}><i>${need}</i><span>${ok?s:_t`送到第 ${need} 杯解鎖`}</span></li>`;}).join('');
    const like=n.likeKnown?_t`最愛：${likeName(n)}`:n.hintHeard?_t`喜好線索：${n.hintTxt}`:_t('喜好：？？？');
    const bite=snackKnown(n)?_t`最愛的點心：${SNACKS[SNACK_LOVE[n.id]].name}`:_t('最愛的點心：？？？');
    // 委託的小故事：完成這位客人的委託累積到 REQ_STORY_AT 次解鎖
    const RS=REQ_STORIES[n.id];const req=RS?RS.map((s,i)=>{const need=REQ_STORY_AT[i];const ok=n.reqN>=need;if(ok)total++;
      return `<li${ok?'':' class="lock"'}><i>${need}</i><span>${ok?s:_t`完成 ${need} 次委託解鎖`}</span></li>`;}).join(''):'';
    const bd=BIRTH[n.id],D=DRINKS[n.likeDrink],tp=TOPS[n.like],sk=snackKnown(n)?SNACK_LOVE[n.id]:'';
    pages[n.id]=[`<div class="page who"><div class="rh">${Book.photo(n.id)}<div><b>${n.name}</b><small>${_t`生日：${SEASONS[Math.floor((bd-1)/7)].name}季第 ${(bd-1)%7+1} 天`}</small>
        <div class="like">${n.likeKnown?Book.drink(D?D.band:'#c98a5b',tp?tp.col:SEASONS[CLOCK.season].top.col,!tp):Book.drink()}<span>${like}</span></div><div class="like">${sk?Snack.icon(sk):Book.plate()}<span>${bite}</span></div></div></div>
      <div class="pts"><small>${_t`已送 ${n.served} 杯`}</small>${Book.cups(n.served,STORY_AT)}</div><h3>${_t('小故事')}</h3><ul>${items}</ul></div>`,
      `<div class="page who${RS?'':' blank'}">${RS?`<h3>${_t('委託的小故事')}</h3><small class="req">${_t`已完成 ${n.reqN} 次委託`}</small><ul>${req}</ul>${visitNotes(n)}`:`<p>${_t`這一頁還空著。<br>也許哪天 ${n.name} 會有事情想拜託你。`}</p>`}${Book.mark(n.id)}</div>`];});
  $('bookN').textContent=total+'/'+residents().reduce((a,n)=>a+STORY_AT.length+(REQ_STORIES[n.id]?REQ_STORY_AT.length:0),0);
  if(!R.length){$('bookList').innerHTML=_t('<div class="page who blank"><p>還沒有客人。</p></div>');$('bookTabs').innerHTML='';$('bookPg').textContent='';return;}
  if(!(BOOK.who==='pass'&&passOn())&&!R.some(n=>n.id===BOOK.who)){BOOK.who=R[0].id;BOOK.half=0;}
  const spread=bookSpread(),P2=BOOK.who==='pass'?passPages(spread):pages[BOOK.who];if(!spread&&!REQ_STORIES[BOOK.who])BOOK.half=0;
  const L=$('bookList');L.classList.toggle('spread',spread);
  L.innerHTML=spread?P2.join(''):P2[BOOK.half];L.style.setProperty('--tab',BOOK_COL[BOOK.who]||'#c9b28c');$('bookTip').innerHTML=BOOK.who==='pass'?PASS.tip:BOOK.tip;if(BOOK.who==='pass'&&!$('book').classList.contains('hidden'))PASS_NEW.clear();
  if(turn){L.classList.remove('turn-next','turn-prev');void L.offsetWidth;L.classList.add('turn-'+turn);}
  $('bookTabs').innerHTML=[...R,...passOn()?[{id:'pass',name:PASS.title}]:[]].map(n=>`<button type="button" role="tab" data-who="${n.id}" aria-selected="${n.id===BOOK.who}" style="--c:${BOOK_COL[n.id]||'#c9b28c'}" aria-label="${n.name}">${Book.face(n.id)}<span>${n.name}</span></button>`).join('');
  const U=bookUnits(),i=U.findIndex(([id,h])=>id===BOOK.who&&(spread||h===BOOK.half));
  $('bookPg').textContent=`${i+1} / ${U.length}`;$('bookPrev').disabled=i<=0;$('bookNext').disabled=i>=U.length-1;}
$('bookTabs').addEventListener('click',e=>{const b=e.target.closest('[data-who]');if(!b||b.dataset.who===BOOK.who&&BOOK.half===0)return;
  const R=[...NPCS.filter(n=>n.state==='resident').map(n=>n.id),'pass'],dir=R.indexOf(b.dataset.who)>R.indexOf(BOOK.who)?'next':'prev';
  BOOK.who=b.dataset.who;BOOK.half=0;renderBook(dir);});
$('bookPrev').addEventListener('click',()=>bookGo(-1));$('bookNext').addEventListener('click',()=>bookGo(1));
{let sx=null;const L=$('bookList');   // 手機：左右滑動翻頁
  L.addEventListener('touchstart',e=>{sx=e.touches[0].clientX;},{passive:true});
  L.addEventListener('touchend',e=>{if(sx==null)return;const dx=e.changedTouches[0].clientX-sx;sx=null;if(Math.abs(dx)>50)bookGo(dx<0?1:-1);});}
addEventListener('resize',()=>{if(!$('book').classList.contains('hidden'))renderBook();});

/* 收集物 */
const ITEMS=[];
const OUT_SPOTS=MP([[28.4,18.6],[-10,26.4],[-1,-29.6],[-25.5,4],[22,-10],[5,24],[-22,12],[15,-25],[-17,-24],[27,-2],[-6,8.5],[8,6],[-14,9.5],[15.5,-2],[-16,3],[4,14],[-3,-12.5],[7,-14],[-11,-9],[17,8.5],[-9,14.5],[2.5,5],[-17.5,-6],[10,12],[-6,-6],[16,-8],[-13,6],[1,-18],[13,15],[-19,-3]]);
const IN_SPOTS=MP([[-13.5,-3,0],[-12,12.5,0],[14.5,5,0],[-2,16.5,0],[13.3,-13.6,2]]);
const starTex=canvasTex(64,64,(g)=>{const r=g.createRadialGradient(32,32,0,32,32,30);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(0.3,'rgba(180,240,235,.8)');r.addColorStop(1,'rgba(180,240,235,0)');g.fillStyle=r;g.beginPath();
  for(let i=0;i<8;i++){const a=i/8*Math.PI*2,rr=i%2?8:30;g.lineTo(32+Math.cos(a)*rr,32+Math.sin(a)*rr);}g.fill();});
// 收集物、委託物、事件失物的模型（有模型就用，沒有就用下面程式畫的）
const ITEM_GLB=MC.ITEM_MODELS,SPECIAL_GLB=MC.SPECIAL_MODELS;   // 收集物、委託物與事件失物的模型（見 model-config.js）
function glbItem(name){const L=name&&PROP_LIB[name];if(!L)return null;const g=new THREE.Group();g.add(L.clone(true));g.traverse(o=>{o.userData.noPick=true;if(o.isMesh)o.castShadow=false;});return g;}
// 模型載好之前就放在地上的東西，換成模型
function reskinItems(){ITEMS.forEach(it=>{const g=it.type==='special'?specialMesh(it.kind):itemMesh(it.type);g.position.copy(it.g.position);g.rotation.copy(it.g.rotation);scene.remove(it.g);scene.add(g);it.g=g;});}
function itemMesh(type){const gm=glbItem(ITEM_GLB[type]);if(gm)return gm;const g=new THREE.Group();
  if(type==='leaf'){const l=sph(0.2,[0xe0894a,0xd8a84a,0xc9624f][Math.floor(Math.random()*3)],0,0,0,g,10);l.scale.set(1,0.18,0.65);cyl(0.015,0.015,0.18,C.woodD,0.22,-0.02,0,g,4).rotation.z=1.4;}
  else if(type==='feather'){const f=sph(0.2,0xffffff,0,0,0,g,10);f.scale.set(0.35,1.3,0.12);cyl(0.012,0.012,0.5,0xbbbbbb,0,0,0.02,g,4);}
  else if(type==='meteor'){mesh(new THREE.OctahedronGeometry(0.17,0),new THREE.MeshStandardMaterial({color:0xfff0b0,emissive:0xffcf5a,emissiveIntensity:2,roughness:0.3}),0,0,0,g);}
  else{mesh(new THREE.IcosahedronGeometry(0.2,0),new THREE.MeshStandardMaterial({color:0xb8f1ee,emissive:0x6fd6d0,emissiveIntensity:1.3,roughness:0.3}),0,0,0,g);}
  g.traverse(o=>{o.userData.noPick=true;});return g;}
function spawnItems(){
  ITEMS.forEach(it=>{scene.remove(it.g);if(it.star)overlay.remove(it.star);});ITEMS.length=0;
  const out=[...OUT_SPOTS].sort(()=>Math.random()-0.5).slice(0,6+extraItems);
  out.forEach(([x,z],i)=>collectItem(i%2?'feather':'leaf',x,z,0));
  [...IN_SPOTS].sort(()=>Math.random()-0.5).slice(0,2).forEach(([x,z,y])=>collectItem('stone',x,z,y));}

/* ---------- 新居民入住、每日委託、隨機小事件 ---------- */
const NIGHT_WALK=['vega','lulu'],NIGHT_ORDER=['pip','vega','lulu'];
const ARRIVE_POS=(([x,z])=>[x,0,z])(M(-2.6,3.3));
{const l=NPCS.find(n=>n.id==='lulu');if(l)l.g.scale.setScalar(0.8);const p=NPCS.find(n=>n.id==='pom');if(p)p.spd=1.45;}
function nameOf(id){const n=NPCS.find(x=>x.id===id);return n?n.name:id;}
function has(id){const n=NPCS.find(x=>x.id===id);return !!n&&n.state==='resident';}
function residents(){return NPCS.filter(n=>n.state==='resident');}
function npcOut(n){if(n.state==='hidden'||n.id===VISIT.id)return false;   // 要去他家作客時，他先回家等
  if(n.state==='arriving')return true;
  if(LGT.eve)return true;   // 去點燈的晚上，搬來的都到了
  if(n.id==='lulu')return NIGHT.on;if(NIGHT.on&&(n.id==='juno'||n.id==='pom'))return false;return true;}
function canOrder(n){return n.state==='resident'&&npcOut(n)&&(!NIGHT.on||NIGHT_ORDER.includes(n.id));}
function rewardHearts(h){hearts+=h;STATS.total+=h;DAY.earned+=h;$('hearts').textContent=hearts;if(!$('shop').classList.contains('hidden'))renderShop();}

// ---- 新居民 ----
function placeArriving(n){n.pos[0]=ARRIVE_POS[0];n.pos[1]=0;n.pos[2]=ARRIVE_POS[2];npcSync(n);n.order=null;say(n,LINES[n.id].arrive,9999);}
function checkArrivals(when){
  if(NPCS.some(n=>n.state==='arriving'))return;
  for(const a of ARRIVALS){const n=NPCS.find(x=>x.id===a.id);if(!n||n.state!=='hidden')continue;
    if(STATS.total>=a.need&&a.when===when&&(a.id!=='lulu'||NIGHT.taught)){n.state='arriving';placeArriving(n);
      toast(a.id==='lulu'?_t('噴泉後面好像躲著什麼……'):_t('噴泉邊的水霧裡，好像有新的動靜……'),4);save();}
    break;}}
function welcome(n){n.state='resident';hush(n);say(n,LINES[n.id].welcome,4.5);n.ri=0;n.wait=1.2;n.served=0;
  toast(_t`${n.name} 搬進了${HOME_NAME[n.id]}！以後也是咖啡店的客人了`,4.2);rewardHearts(3);
  renderBook();poof(n.g.position);chime([523,659,784,1047]);save();}

// ---- 特殊物品（委託要撿的東西、事件的失物） ----
function specialMesh(kind){const gm=glbItem(SPECIAL_GLB[kind]);if(gm)return gm;const g=new THREE.Group();
  if(kind==='dew'){const d=sph(0.14,new THREE.MeshStandardMaterial({color:0xcff3ff,emissive:0x9fe6ff,emissiveIntensity:0.9,roughness:0.05,transparent:true,opacity:0.85}),0,0,0,g,14);d.scale.set(1,1.3,1);}
  else if(kind==='lemon'){const l=sph(0.17,0xf4d34a,0,0,0,g,12);l.scale.set(1,1.25,1);sph(0.06,0x7fa06e,0,0.22,0,g,6);}
  else if(kind==='bloom'){cyl(0.015,0.015,0.35,0x5f8f55,0,-0.3,0,g,4);for(let i=0;i<5;i++){const a=i*1.26;sph(0.07,0xf2b8c6,Math.cos(a)*0.09,0.05,Math.sin(a)*0.09,g,6);}sph(0.05,0xf7e08f,0,0.06,0,g,6);}
  else if(kind==='acorn'){const b=sph(0.13,0xb07a4f,0,0,0,g,12);b.scale.set(1,1.2,1);const c=sph(0.14,0x7a5236,0,0.1,0,g,12);c.scale.set(1,0.55,1);cyl(0.015,0.015,0.08,0x5b3d28,0,0.15,0,g,4);}
  else if(kind==='maple'){for(let i=0;i<5;i++){const a=i*1.26+Math.PI/2;const l=sph(0.09,0xd2553a,Math.cos(a)*0.09,0,Math.sin(a)*0.09,g,6);l.scale.set(1,0.25,1);}cyl(0.01,0.01,0.15,0x8a4a2a,0,-0.02,0.12,g,4).rotation.x=1.4;}
  else if(kind==='pinecone'){for(let i=0;i<4;i++)sph(0.13-i*0.025,0x8a6242,0,-0.08+i*0.08,0,g,8).scale.set(1,0.7,1);}
  else if(kind==='shell'){const s=sph(0.18,0xd9d2c4,0,0,0,g,12);s.scale.set(1.2,0.6,1);}
  else if(kind==='spot'){const r=mesh(new THREE.TorusGeometry(0.45,0.05,8,28),new THREE.MeshStandardMaterial({color:0xf2c14e,emissive:0xf2c14e,emissiveIntensity:0.8}),0,-0.4,0,g);r.rotation.x=Math.PI/2;}
  else if(kind==='pigeon'){const b=sph(0.2,0xeae7e0,0,0,0,g,12);b.scale.set(1.3,0.9,0.9);sph(0.11,0xd7d3ca,0.22,0.14,0,g,10);sph(0.03,0xe0904f,0.33,0.13,0,g,6);}
  else if(kind==='hat'){const t=sph(0.3,0xc9624f,0,0,0,g,16);t.scale.set(1,0.3,1);sph(0.05,0xc9624f,0,0.1,0,g,6);}
  else if(kind==='scope'){const t=cyl(0.08,0.11,0.6,0xc9a45c,0,-0.3,0,g,12);t.rotation.z=1.2;}
  else if(kind==='letter'){rbox(0.4,0.03,0.26,0xfbf4e6,0,0,0,g,0.01);sph(0.04,0xc9624f,0,0.02,0,g,6).scale.set(1,0.4,1);}
  else if(kind==='bird'){const b=sph(0.22,0xffffff,0,0,0,g,12);b.scale.set(1.3,0.9,1);[-1,1].forEach(s=>{const w=sph(0.16,0xbfe3f2,0,0.05,s*0.2,g,8);w.scale.set(1.2,0.3,0.6);});sph(0.03,0xe0904f,0.3,0.05,0,g,6);}
  g.traverse(o=>{o.userData.noPick=true;});return g;}
function specialItem(kind,x,z,y,data,star=false){const g=specialMesh(kind);g.position.set(x,y+0.6,z);scene.add(g);let st=null;
  if(star){st=new THREE.Sprite(new THREE.SpriteMaterial({map:starTex,transparent:true,depthWrite:false,toneMapped:false,color:0xffb8a0}));st.scale.setScalar(1.2);st.position.set(x,y+5.5,z);st.userData.noPick=true;overlay.add(st);}
  ITEMS.push({type:'special',kind,g,x,z,y,base:y+0.6,star:st,...data});}
function onSpecial(it){chime([988,1319]);poof(it.g.position);
  if(it.dew){rewardHearts(1);toast(_t('撿到清晨的露水 +1 ♥（開店後就會蒸發）'));save();return;}
  if(it.req){const r=it.req;if(r.done)return;
    if(r.type==='fetch'){r.got++;toast(r.got>=r.need?_t`${r.label}夠了，拿去給 ${nameOf(r.who)}`:_t`撿到${r.label}（${r.got}/${r.need}）`);}
    else if(r.type==='multi'){const q=r.parts.find(q=>q.item===it.kind);if(q){q.got++;
      toast(r.parts.every(q=>q.got>=q.need)?_t`東西都齊了，拿去給 ${nameOf(r.who)}`:_t`撿到${q.label}（${Math.min(q.got,q.need)}/${q.need}）`);}}
    else if(r.type==='visit'){r.seen=true;toast(r.seenMsg,3.4);}
    renderReqs();return;}
  if(it.ev){const e=it.ev;if(e.kind==='bird'){INV.feather+=2;EVENT.done=true;toast(_t('雲鳥蹭了蹭你，留下兩根羽毛飛走了（羽毛 +2）'),3.6);save();return;}
    CARRY=e;toast(_t`撿起了${e.label}，拿去還給 ${nameOf(e.target)}`,3.4);save();}}

// ---- 每日委託 ----
const REQS=[];
// 樹下的撿拾點：闊葉樹下有橡實、紅葉，松樹下有松果
const _treeSpot=(p,i)=>[p[0]+Math.cos(i*2.3)*2.0,p[1]+Math.sin(i*2.3)*2.0];   // 樹冠外一點，鏡頭看得到
const FETCH_SPOTS={lemon:MP([[-27.6,1.8],[-24.6,1.9],[-21.8,1.6],[-27.4,6.2],[-24.4,6.3],[-21.6,6.4],[-25.8,4.0]]),
  bloom:MP([[-16.6,19.8],[-14.2,19.8],[-11.6,19.8],[-9,19.8],[-6.4,21.5],[-6.4,24],[-12,26.2],[-9.5,26.2]]),
  shell:MP([[0.9,-25.3],[-6.9,-24.5],[-3,-29.3],[-0.4,-21.6],[-5.8,-21.7]]),
  acorn:TREES.map(_treeSpot).filter((_,i)=>i%3!==1),
  maple:TREES.map((p,i)=>_treeSpot(p,i+1)).filter((_,i)=>i%3!==1),
  pinecone:TREES.map(_treeSpot).filter((_,i)=>i%3===1)};
function fetchReq(who,item,need,text,label,thanks){return {type:'fetch',who,item,need,got:0,reward:4+need,text,label,thanks,
  init(){[...FETCH_SPOTS[item]].sort(()=>Math.random()-0.5).slice(0,need+1).forEach(([x,z])=>specialItem(item,x,z,0,{req:this}));}};}
function visitReq(who,spot,text,thanks,seenMsg){return {type:'visit',who,spot,seen:false,reward:5,text,thanks,seenMsg,
  init(){specialItem('spot',spot[0],spot[1],0,{req:this},true);}};}
// 每天的委託：從「當天可能出現的委託」裡抽 2～3 個。
// 同一種委託的說法、數量、要的東西會變，也會跟季節、天氣連動（同一天重開遊戲，抽到的會一樣）
function genReqs(){
  REQS.length=0;NPCS.forEach(n=>n.reqC=null);
  const R=residents().filter(n=>n.id!=='lulu');const rnd=k=>rand01(DAY.n*101+k);
  const pk=(a,k)=>a[Math.floor(rnd(k)*a.length)];          // 依天數固定地挑一個
  const num=(lo,hi,k)=>lo+Math.floor(rnd(k)*(hi-lo+1));
  const se=CLOCK.season,w=CLOCK.weather,cold=se===3||w==='snow'||w==='rain',hot=se===1&&w==='sun';
  const pool=[];
  // 1. 指定的咖啡：冷天比較想喝熱可可、加肉桂；天熱想喝抹茶；有時想要當季配料
  R.forEach((n,i)=>pool.push(()=>{
    const d=cold&&rnd(31+i)<0.55?'cocoa':hot&&rnd(31+i)<0.5?'matcha':DK[Math.floor(rnd(11+i)*3)];
    const t=rnd(41+i)<0.35?'season':cold&&rnd(43+i)<0.4?'cinna':['foam','cinna','mallow'][Math.floor(rnd(23+i)*3)];
    const dn=DRINKS[d].name,tn=TOPS[t].name,nm=n.name;
    const lines=[_t`${nm} 想喝一杯加${tn}的${dn}`,_t`${nm} 今天特別想要${dn}，上面加${tn}`,_t`${nm} 說：「如果有${tn}${dn}就好了……」`];
    if(w==='rain')lines.push(_t`下雨天，${nm} 想要一杯暖暖的${dn}加${tn}`);
    if(w==='snow')lines.push(_t`下雪了，${nm} 想捧著一杯${dn}（加${tn}）看雪`);
    if(w==='fog')lines.push(_t`霧好大，${nm} 想喝一杯${dn}加${tn}提提神`);
    if(w==='rainbow')lines.push(_t`看到彩虹了！${nm} 想用${tn}${dn}慶祝一下`);
    if(t==='season')lines.push(_t`${nm} 想嚐嚐這個季節的${tn}，配${dn}`);
    return {type:'combo',who:n.id,d,top:t,reward:t==='season'?6:5,text:pk(lines,51+i),init(){n.reqC=this;}};}));
  // 2. 撿東西：數量每天不同，要的東西跟季節有關
  if(has('pip')){
    if(se===2){const k=num(3,5,61);pool.push(()=>fetchReq('pip','acorn',k,pk([_t`Pip 想做橡實餅乾，需要 ${k} 顆樹下的橡實`,_t`秋天到了，Pip 想撿 ${k} 顆橡實當麵包店的裝飾`],62),_t('橡實'),_t('烤好第一盤就分你吃！')));}
    else{const k=num(2,4,63);pool.push(()=>fetchReq('pip','lemon',k,pk([_t`Pip 需要 ${k} 顆檸檬做檸檬塔`,_t`Pip 的檸檬用完了，想請你去果園摘 ${k} 顆`,se===3?_t`冬天的檸檬最酸！Pip 想要 ${k} 顆做熱檸檬茶`:_t`Pip 想做檸檬可頌，需要 ${k} 顆檸檬`],64),_t('檸檬'),_t('謝謝！今天的檸檬塔一定很好吃！')));}}
  if(has('juno')){
    if(se<=1){const k=num(3,5,71);pool.push(()=>fetchReq('juno','bloom',k,pk([_t`Juno 想要 ${k} 朵花田的花來畫畫`,_t`Juno 的畫還缺一點顏色，想要 ${k} 朵小花`],72),_t('小花'),_t('這個顏色，我要記下來。謝謝你！')));}
    else if(se===2){const k=num(3,5,73);pool.push(()=>fetchReq('juno','maple',k,_t`Juno 想收集 ${k} 片最紅的落葉，夾在素描本裡`,_t('紅葉'),_t('好紅……秋天就是這個顏色！')));}
    else{const k=num(2,4,75);pool.push(()=>fetchReq('juno','pinecone',k,_t`Juno 想畫冬天的靜物，需要 ${k} 顆松樹下的松果`,_t('松果'),_t('擺在窗邊剛剛好。謝謝你！')));}}
  if(has('mori')){const k=num(2,3,81);pool.push(()=>fetchReq('mori','shell',k,pk([_t`Mori 想要 ${k} 顆池塘邊的圓石頭當紙鎮`,_t`風大，Mori 的明信片一直被吹走，想要 ${k} 顆圓石頭壓著`],82),_t('圓石頭'),_t('壓住明信片剛好。不急、不急，謝謝你。')));}
  // 3. 去看看：看的東西跟天氣、季節有關
  const DECK_END=M(30.2,20.0),POND=M(-3,-21.2),MILL_P=M(-18.6,16.8);
  if(has('vega')){
    const v=w==='fog'?[_t('Vega 想知道這麼大的霧，觀景台還看不看得到燈塔'),_t('……霧裡的燈塔，像一顆不肯睡的星星。'),_t('霧裡還看得到一點燈光！回去告訴 Vega')]
      :w==='rain'?[_t('Vega 想知道下雨天，燈塔還亮不亮'),_t('……雨天也亮著啊。它比我勇敢。'),_t('燈塔在雨裡亮著！回去告訴 Vega')]
      :w==='snow'?[_t('Vega 想知道燈塔有沒有戴上雪帽子'),_t('……雪帽子。我也想要一頂。'),_t('燈塔頂上積了雪！回去告訴 Vega')]
      :[_t('Vega 想知道觀景台今天看不看得到燈塔'),_t('……燈塔今天也亮著。星星說的。'),_t('看到燈塔了！回去告訴 Vega')];
    pool.push(()=>visitReq('vega',DECK_END,v[0],v[1],v[2]));}
  if(has('mori')){
    const v=se===0||se===1?[_t('Mori 想知道池塘的荷花開了沒'),_t('開了啊……以前那朵雲也是這個顏色。'),_t('荷花開了！回去告訴 Mori')]
      :se===2?[_t('Mori 想知道池塘裡漂了幾片落葉'),_t('像小船一樣……說不定信也是坐這種船來的。'),_t('池塘上漂著好多落葉小船！回去告訴 Mori')]
      :[_t('Mori 想知道池塘結冰了沒'),_t('結冰了啊……那鴿子們要去哪裡喝水呢。'),_t('池塘結了一層薄冰！回去告訴 Mori')];
    pool.push(()=>visitReq('mori',POND,v[0],v[1],v[2]));}
  if(w==='rainbow'&&has('juno'))pool.push(()=>visitReq('juno',MILL_P,_t('Juno 說彩虹好像掛在風車上，想請你去確認'),_t('真的嗎！我要趕快把它畫下來！'),_t('彩虹真的掛在風車後面！回去告訴 Juno')));
  if(w==='fog'&&has('pip'))pool.push(()=>visitReq('pip',MILL_P,_t('霧太大了，Pip 擔心風車還有沒有在轉'),_t('還在轉就好……麵粉明天也有著落了。'),_t('風車慢慢地轉著！回去告訴 Pip')));
  // 4. 送信
  if(has('pom')){const others=R.filter(n=>n.id!=='pom');if(others.length)pool.push(()=>{const to=others[Math.floor(rnd(77)*others.length)].id;const tn=nameOf(to);
    return {type:'letter',who:'pom',to,stage:0,reward:6,text:pk([_t`Pom 請你幫忙把信送給 ${tn}`,_t`Pom 忙不過來，拜託你把一封信交給 ${tn}`,w==='rain'?_t`下雨了，Pom 怕信淋濕，請你趕快送給 ${tn}`:_t`有一封寄給 ${tn} 的信，Pom 說是很重要的那種`],78)};});}
  // 5. 每週特別委託：每季第 4 天，要兩種東西，獎勵比較多（內容在 data.js 的 SPECIALS）
  let cnt=R.length>=5?3:2;const used=new Set(),spItems=new Set();
  {const S=SPECIALS[se];if(CLOCK.dayIn===4&&S&&has(S.who)){
    REQS.push({type:'multi',who:S.who,special:true,reward:15,text:'★ '+S.text,thanks:S.thanks,parts:S.parts.map(([item,need,label])=>({item,need,label,got:0})),
      init(){this.parts.forEach(q=>[...FETCH_SPOTS[q.item]].sort(()=>Math.random()-0.5).slice(0,q.need+1).forEach(([x,z])=>specialItem(q.item,x,z,0,{req:this})));}});
    used.add(S.who);S.parts.forEach(([item])=>spItems.add(item));cnt++;setTimeout(()=>toast(_t('今天有 ★ 特別委託！獎勵比較多'),3.6),2200);}}
  for(const [,f] of pool.map((f,i)=>[rnd(200+i),f]).sort((a,b)=>a[0]-b[0])){if(REQS.length>=cnt)break;const r=f();
    if(used.has(r.who)||(r.type==='letter'&&used.has(r.to))||(r.type==='fetch'&&spItems.has(r.item)))continue;used.add(r.who);if(r.to)used.add(r.to);REQS.push(r);}
  REQS.forEach(r=>r.init&&r.init());renderReqs();}
// 完成某位客人的委託：累計次數，到了就解鎖咖啡簿的委託小故事
function reqCredit(id){const n=NPCS.find(x=>x.id===id);if(!n)return;n.reqN=(n.reqN||0)+1;
  if(REQ_STORIES[id]&&REQ_STORY_AT.includes(n.reqN))setTimeout(()=>{toast(_t`咖啡簿多了一頁：${n.name} 的委託小故事`,3.6);chime([784,988,1175,1568]);},1600);
  renderBook();}
function npcThanks(n){if(n.glb)oneShot(n,n.glb.acts.thanks?'thanks':'happy');}   // 道謝：有點頭動作（Mori_Nod）就點頭，沒有就開心
function completeReq(r,n,line){r.done=true;npcThanks(n);rewardHearts(r.reward);reqCredit(r.who);sayKeep(n,line,3.8);toast(_t`委託完成：${r.text}　+${r.reward} ♥`,3.4);chime([659,784,988,1319]);
  if(REQS.every(x=>x.done))toast(_t('今天的委託都完成了！'),3);renderReqs();save();}
function reqStatus(r){if(r.done)return _t('完成');
  if(r.type==='combo')return _t`沖好送去（${DRINKS[r.d].name}＋${TOPS[r.top].name}）`;
  if(r.type==='fetch')return r.got>=r.need?_t`拿去給 ${nameOf(r.who)}`:`${r.got}/${r.need}`;
  if(r.type==='visit')return r.seen?_t`回去告訴 ${nameOf(r.who)}`:_t('去看看（地圖上有星星）');
  if(r.type==='multi')return r.parts.every(q=>q.got>=q.need)?_t`拿去給 ${nameOf(r.who)}`:r.parts.map(q=>`${q.label} ${Math.min(q.got,q.need)}/${q.need}`).join(_t('、'));
  return r.stage===0?_t('先去郵局找 Pom 拿信'):_t`把信交給 ${nameOf(r.to)}`;}
function renderReqs(){const d=REQS.filter(r=>r.done).length;$('reqN').textContent=`${d}/${REQS.length}`;
  $('reqList').innerHTML=REQS.length?REQS.map(r=>`<li class="${r.done?'done':''}"><b>${r.done?'✓':'○'}</b> ${r.text}<small>${reqStatus(r)}</small></li>`).join(''):_t('<li>今天沒有委託</li>');
  for(const [h,t] of [[milkHint(true),MILK.title],[budHint(true),BUD.title],[hueHint(true),HUE.title],[ovenHint(true),OVEN.title],[lightHint(true),LIGHT.title]])if(h)$('reqList').insertAdjacentHTML('afterbegin',`<li class="story"><b>★ ${t}</b> ${h}</li>`);}
// 手上有東西要還、委託做完了可以交：先提醒這個
function reqTodo(){
  if(CARRY)return _t`把${CARRY.label}拿去還給 ${nameOf(CARRY.target)}`;
  for(const r of REQS){if(r.done)continue;
    if(r.type==='fetch'&&r.got>=r.need)return _t`把${r.label}拿去給 ${nameOf(r.who)}`;
    if(r.type==='visit'&&r.seen)return _t`回去告訴 ${nameOf(r.who)}`;
    if(r.type==='multi'&&r.parts.every(q=>q.got>=q.need))return _t`把東西拿去給 ${nameOf(r.who)}`;
    if(r.type==='letter'&&r.stage===1)return _t`把信交給 ${nameOf(r.to)}`;}
  return '';}
function reqHint(){return reqTodo()||storyNow().h;}
// 燈塔和小島的事可能同時有好幾件，底部提示（h）和箭頭（to）一次只帶一件：
// Faro 在等、燈塔島的橋今天才有 → 手上有東西要交給居民 → 燈塔的故事 → 已經答應要去的島 → 有人有話想說 → 現在還不能做的只提醒。全部列在委託清單
const STORY=[['oven','pip',ovenHint,ovenOpen],['hue','juno',hueHint,hueOpen],['bud','lulu',budHint,budOpen],['milk','mori',milkHint,milkOpen]];
function storyNow(){const at=s=>S.find(o=>o.s===s&&o.to),L=lightHint(),who=['vega','mori'][LGT.s],
    light={h:L,to:LGT.s===5?npcOf('mori'):who&&lightWant(who)?npcOf(who):null},
    S=STORY.map(([id,who,hint,open])=>({s:V[id].s,h:hint(),to:V[id].s===1?open()?DOORS[id]:null:lightWant(who)?npcOf(who):null})).filter(o=>o.h);
  if(L&&(LGT.s===6||LGT.s>3&&!DAY.over))return light;
  return at(2)||(L&&LGT.s<3&&!NIGHT.on&&!DAY.over?light:null)||at(1)||at(0)||(L?light:S[0])||{h:'',to:null};}

// ---- 隨機小事件 ----
const EVENT={kind:null,done:true,armed:false};let CARRY=null;
const EVENTS=[
  {kind:'pigeon',target:'mori',label:_t('迷路的鴿子'),spots:[[-9,19.6],[-19,13],[-7,-23.5],[-25.6,3.9],[25,8]],news:_t('一隻鴿子迷路了……Mori 一直在數'),thanks:_t('牠回來了……第 13 隻。謝謝你。')},
  {kind:'hat',target:'juno',alt:'mori',label:_t('被風吹走的帽子'),spots:[[10,15.5],[-8,6.8],[6,18.6],[-17,8.6]],news:_t('一陣風把帽子吹走了！')},
  {kind:'scope',target:'vega',label:_t('掉下高台的望遠鏡'),spots:[[12,-3.3]],news:_t('咚！高台那邊好像有東西掉下來了'),thanks:_t('……謝謝。星星會記得的。')},
  {kind:'smoke',target:'pip',news:_t('麵包店冒出黑煙！Pip 好像慌了')},
  {kind:'bird',label:_t('雲鳥'),spots:[[3.8,-1.5],[-2.6,-2.2]],news:_t('一隻雲鳥停在咖啡店門口')}];
EVENTS.forEach(e=>{if(e.spots)e.spots=MP(e.spots);});   // 放大前的座標換算
function smokeDark(on){SMOKE.forEach(s=>s.sp.material.color.setHex(on?0x4a4a4a:0xffffff));}
function armEvent(){EVENT.kind=null;EVENT.done=true;EVENT.armed=rand01(DAY.n*57+1)<0.65;CARRY=null;smokeDark(false);}
function hatThanks(e){if(e.kind==='hat')e.thanks=e.target==='juno'?_t('我的貝雷帽！謝謝你～沾到顏料也沒關係。'):_t('我的備用帽子……不急、不急，謝謝你。');}
// 進行中的事件存進存檔：哪一種、要還給誰、已經撿起來了還是還在地上（at＝位置）
function snapEvent(){if(EVENT.done)return null;const it=ITEMS.find(i=>i.ev);
  return {kind:EVENT.kind,target:(CARRY||it?.ev)?.target||'',carry:CARRY?1:0,at:it?[+it.x.toFixed(2),+it.z.toFixed(2),it.y||0]:null};}
function restoreEvent(o){const base=o&&EVENTS.find(e=>e.kind===o.kind);if(!base)return;
  const e={...base};if(o.target)e.target=o.target;hatThanks(e);
  if(e.kind==='smoke')smokeDark(true);else if(o.carry)CARRY=e;else if(o.at)specialItem(e.kind,o.at[0],o.at[1],o.at[2],{ev:e},true);else return;
  EVENT.kind=e.kind;EVENT.done=false;}
function triggerEvent(){EVENT.armed=false;
  const list=EVENTS.filter(e=>!e.target||has(e.target)||(e.alt&&has(e.alt)));const e={...list[Math.floor(Math.random()*list.length)]};
  if(e.target&&!has(e.target))e.target=e.alt;
  hatThanks(e);
  EVENT.kind=e.kind;EVENT.done=false;toast(e.news,4);
  if(e.kind==='smoke'){smokeDark(true);const p=NPCS.find(n=>n.id==='pip');if(p)sayKeep(p,_t('救命！烤箱冒煙了！'),4);return;}
  const [x,z]=e.spots[Math.floor(Math.random()*e.spots.length)];specialItem(e.kind,x,z,0,{ev:e},true);}
// 跟角色互動時，先處理委託與事件的交件。回傳 true 表示這次互動已經用掉了
function handleSpecial(n){let done=false;
  if(CARRY&&CARRY.target===n.id){const e=CARRY;CARRY=null;EVENT.done=true;npcThanks(n);rewardHearts(3);sayKeep(n,e.thanks,3.8);toast(_t`${e.label}還給 ${n.name} 了！ +3 ♥`);chime([659,784,988]);done=true;}
  if(EVENT.kind==='smoke'&&!EVENT.done&&n.id==='pip'){EVENT.done=true;smokeDark(false);rewardHearts(3);sayKeep(n,_t('謝謝你……我差點把烤箱燒掉了！'),3.8);toast(_t('麵包店的煙散了 +3 ♥'));done=true;}
  for(const r of REQS){if(r.done)continue;
    if(r.type==='fetch'&&r.who===n.id&&r.got>=r.need){completeReq(r,n,r.thanks);done=true;}
    else if(r.type==='visit'&&r.who===n.id&&r.seen){completeReq(r,n,r.thanks);done=true;}
    else if(r.type==='multi'&&r.who===n.id&&r.parts.every(q=>q.got>=q.need)){completeReq(r,n,r.thanks);done=true;}
    else if(r.type==='letter'){
      if(r.stage===0&&n.id==='pom'){r.stage=1;sayKeep(n,_t('這封信拜託你了！快遞！呃，是平信！'),3.6);toast(_t`收到一封要給 ${nameOf(r.to)} 的信`);renderReqs();done=true;}
      else if(r.stage===1&&n.id===r.to){completeReq(r,n,pick(SECRETS[n.id]||[_t('謝謝你送信來！')]));done=true;}}}
  const cup=n.order&&tray.some(c=>c.d===n.order);if(done){if(cup)return false;save();return true;}
  return cup?false:lightTalk(n);}   // 手上有他點的飲料：先交給他，再聽他說

/* ---------- 打烊 ---------- */
// 今天的訂單都送完了，托盤上還有做多、做錯沒人要的飲料：小泡自己喝掉（打烊小結會記一筆）
function drinkLeftovers(){if(!DAY.over||!tray.length)return;
  const n=tray.length;tray.length=0;DAY.drank=(DAY.drank||0)+n;renderTray();
  oneShot(P,'happy');steam(10);chime([784,659,523]);
  toast(n>1?_t`沒送出去的 ${n} 杯，小泡自己喝掉了。暖呼呼的～`:_t('沒送出去的那杯，小泡自己喝掉了。暖呼呼的～'),3);save();}
// 打烊小結。燈串獎勵只在第一次打開時發；之後（關掉別的面板、重新整理）只是再顯示一次
function showDaySummary(){const first=!DAY.closed;
  if(first){DAY.closed=true;DAY.bonus=NIGHT.on?0:closeBonus;hearts+=DAY.bonus;$('hearts').textContent=hearts;save();}
  const lines=[_t`送出 ${DAY.done} 杯飲料`,_t`得到 ${DAY.earned} ♥`+(DAY.bonus?_t`，燈串加碼 +${DAY.bonus} ♥`:''),_t`猜中客人最愛 ${DAY.liked} 次`,_t`撿到 ${DAY.items} 個收集物`];
  if(DAY.pages)lines.push(_t`咖啡簿新增 ${DAY.pages} 頁`);
  if(DAY.drank)lines.push(_t`沒送出去的 ${DAY.drank} 杯，小泡自己喝掉了`);
  const s=SEASONS[CLOCK.season];
  $('dayTitle').textContent=NIGHT.on?_t('夜間營業結束了'):_t`小泡的第 ${DAY.n} 天打烊了`;
  $('dayText').textContent=NIGHT.on?_t('星星和燈都還亮著。留一點熱給明天，該睡了。'):_t('今天辛苦了。小鎮的燈一盞一盞亮起來。');
  $('dayList').innerHTML=lines.map(t=>`<li>${t}</li>`).join('');
  // 作客：受邀的居民；還差幾杯就提一下
  const go=Object.keys(VISITS).filter(canVisit);$('visitRow').classList.toggle('hidden',!go.length);$('visitRow').classList.toggle('many',go.length>1);$('visitRow').classList.toggle('lots',go.length>4);
  $('visitRow').innerHTML=(go.length>1?_t`<span>${NIGHT.on?_t('睡覺前'):_t('打烊後')}，去誰家坐坐？</span>`:'')+go.map(id=>{const D=VISITS[id],v=V[id],t=id==='mori'&&mailReady()?_t('帶著舊信'):v.last===DAY.n?_t('今天去過了'):v.n?'':_t`${D.ta}在等你`;   // 只有一家時一顆大按鈕，兩家以上並排，五家以上排三欄
    return `<button class="act wide" type="button" data-who="${id}">${go.length>1?`${D.home}${t?`<small>${t}</small>`:''}`:v.n&&!(id==='mori'&&mailReady())?_t`去 ${D.home}坐坐`:_t`去 ${D.home}作客（${t}）`}</button>`;}).join('');
  $('lightGo').classList.toggle('hidden',LGT.s!==3);$('lightGo').textContent=LIGHT.go;
  $('isleGo').classList.toggle('hidden',!isleOpen());$('isleGo').textContent=ISLE.go[V.isle.lit?1:0];
  $('ovenGo').classList.toggle('hidden',!ovenOpen());$('ovenGo').textContent=OVEN.go[mateAlong('oven')?2:V.oven.s>1?1:0];
  $('hueGo').classList.toggle('hidden',!hueOpen());$('hueGo').textContent=HUE.go[mateAlong('hue')?2:V.hue.s>1?1:0];
  $('budGo').classList.toggle('hidden',!budOpen());$('budGo').textContent=BUD.go[mateAlong('bud')?2:V.bud.s>1?1:0];
  $('milkGo').classList.toggle('hidden',!milkOpen());$('milkGo').textContent=MILK.go[mateAlong('milk')?2:V.milk.s>1?1:0];
  $('dayKeep')?.classList.toggle('hidden',CLOCK.dayIn!==7||DAY.n-(SET.bak|0)<7);   // 一季的最後一天，太久沒備份才提一下
  if(milkReady()||V.milk.s===2)$('dayList').insertAdjacentHTML('beforeend',`<li>${MILK.hint[V.milk.s===2?'giveNight':'askNight']}</li>`);   // Mori 打烊後要休息：提醒天亮以後再說
  if(!NIGHT.on&&(budReady()||V.bud.s===2))$('dayList').insertAdjacentHTML('beforeend',`<li>${BUD.hint[V.bud.s===2?'giveDay':'askDay']}</li>`);   // Lulu 晚上才出門：提醒選夜間營業
  if(!DAY1){const g=homeGuest(),nw=!V.home.inv;$('homeGo').textContent=nw?_t('看看樓上的空房間'):g?_t`回樓上的房間（${npcOf(g).name} 來坐坐）`:_t('回樓上的房間');if(nw)$('dayList').insertAdjacentHTML('beforeend',_t('<li>咖啡店樓上有一間空房間，鑰匙上寫著你的名字</li>'));}
  if(mailReady())$('dayList').insertAdjacentHTML('beforeend',_t('<li>小泡還保管著一封要給 Mori 的舊信</li>'));
  if(!NIGHT.on&&!DAY1){const near=Object.keys(VISITS).map(id=>({n:npcOf(id),D:VISITS[id]})).filter(({n,D})=>n.state==='resident'&&n.served>0&&n.served<D.need).sort((a,b)=>(a.D.need-a.n.served)-(b.D.need-b.n.served))[0];   // 最快會邀請你的那位
    if(near)$('dayList').insertAdjacentHTML('beforeend',_t`<li>再送 ${near.n.name} ${near.D.need-near.n.served} 杯，${near.D.ta}會邀你去家裡坐坐</li>`);}
  $('nightBtn').classList.toggle('hidden',NIGHT.on);
  $('nightBtn').textContent=(CLOCK.dayIn===7&&(CLOCK.season===1||CLOCK.season===3))?_t`夜間營業（今晚是${s.fest}）`:_t('夜間營業（4 杯）');
  $('dayNext').textContent=_t`${NIGHT.on?_t('睡覺'):_t('直接睡覺')}，開始第 ${DAY.n+1} 天`;
  if(DAY1){['homeGo','nightBtn'].forEach(k=>$(k).classList.add('hidden'));$('dayNext').textContent=TRY.D.next;}   // 只玩第一天的試玩：到這裡結束
  toggle('day',true);if(first)chime([523,659,784,1047,1319]);}
function resetNPCs(night){PLAN.length=0;autoStop();NPCS.forEach((n,i)=>{n.pos[0]=n.home[0];n.pos[1]=n.home[1];n.pos[2]=n.home[2];n.ri=1;n.wait=0.5+i;npcSync(n);n.order=null;n.bkey='x';n.cool=night?2+i*3:2+i*4;n.greeted=false;n.metToday=false;hush(n);n.chatT=0;});NPCS.forEach(n=>{if(n.state==='arriving')placeArriving(n);});trip=0;}
function newDay(first){
  if(!first){STATS.lastServed=STATS.dayServed;STATS.stoneYesterday=STATS.stoneToday;DAY.n++;}
  STATS.dayServed=0;STATS.stoneToday=false;NIGHT.on=false;
  Object.assign(DAY,{total:8,spawned:0,done:0,earned:0,liked:0,items:0,pages:0,drank:0,over:false,overT:0,open:false,closed:false,bonus:0});flipT=0;if(OPEN_SIGN.board)OPEN_SIGN.board.rotation.y=0;
  resetNPCs(false);setClock();applySeason();envT=0;
  spawnItems();spawnDew();genReqs();armEvent();$('day').classList.add('hidden');
  const s=SEASONS[CLOCK.season];
  if(!first){toast(_t`今天也暖暖的。${s.name}季第 ${CLOCK.dayIn} 天，${WEATHER[CLOCK.weather]}`);poof(P.g.position);}
  toast(_t('《雲泊週報》')+newsFor(),4.8);
  if(CLOCK.dayIn===7)toast(_t`今天是${s.fest}：${s.festTxt}`,4.8);
  NPCS.forEach(n=>{if(n.state==='resident'&&BIRTH[n.id]===CLOCK.doy)toast(_t`今天是 ${n.name} 的生日！送飲料心意加倍`,3.6);});
  if(REQS.length&&TUT.off)toast(_t`週報旁邊貼了 ${REQS.length} 張委託`,3);
  if(DAY.n<=2&&TUT.off)toast(_t('早上咖啡店還沒開，可以先四處逛逛、撿清晨的露水。準備好了到門口翻牌開店'),5);
  {const D=[[lightReady,LIGHT],[ovenReady,OVEN],[hueReady,HUE],[budReady,BUD],[milkReady,MILK]].find(([f])=>f());if(D)toast(D[1].start,3.8);}   // 好幾位都有話想說時，早上只說一位
  faroSync();if(isleOpen()&&!V.isle.lit)toast(ISLE.invite,4.6);ovenSync();if(ovenOpen()&&V.oven.s>1)toast(OVEN.invite,4.2);
  hueSync();if(hueOpen()&&V.hue.s>1)toast(HUE.invite,4.2);
  if(V.bud.s>1&&CLOCK.dayIn===6)toast(BUD.invite,4.2);
  milkSync();if(V.milk.s>1&&milkOpen())toast(MILK.invite,4.2);
  checkArrivals('day');save();}
function startNight(){
  NIGHT.on=true;Object.assign(DAY,{total:4,spawned:0,done:0,earned:0,liked:0,items:0,pages:0,drank:0,over:false,overT:0,open:true,closed:false,bonus:0});
  if(LGT.s===5)LGT.s=4;faroSync();ovenSync();hueSync();
  resetNPCs(true);$('day').classList.add('hidden');spawnNightItems();checkArrivals('night');
  toast(_t('夜間營業開始了，今晚有 4 張訂單'));if(budReady())toast(BUD.startNight,3.8);
  if(!NIGHT.taught){NIGHT.taught=true;toast(_t('Vega 教你做「月光牛奶」：溫牛奶加一點蜂蜜'),4);save();}
  chime([392,523,659]);save();}

/* ---------- 第一天邊玩邊教：左上角的小卡片，走到哪裡提示到哪裡（文字在 data.js 的 GUIDE） ----------
   每一項：[名稱, 什麼時候出現, 做到了沒, 最多顯示幾秒（0＝做到才收）, 要閃一下的按鈕]。一次只出現一張，先寫的優先 */
const shown=id=>!$(id).classList.contains('hidden');
const TUT_STEPS=[['move',()=>true,()=>TUT.walked>2.5,0],['look',()=>TUT.seen.has('move'),()=>TUT.turned>0.5,14],
  ['open',()=>!DAY.open&&!NIGHT.on&&TUT.seen.has('look'),()=>DAY.open||NIGHT.on,0],
  ['brew',()=>needed().length>0&&!tray.length,()=>tray.length>0,0],['give',()=>tray.length>0&&NPCS.some(n=>n.order&&tray.some(c=>c.d===n.order)),()=>DAY.done>0||STATS.total>0,0],
  ['taste',()=>NPCS.some(n=>n.hintHeard),()=>tray.some(c=>c.top)||NPCS.some(n=>n.likeKnown),16],
  ['more',()=>DAY.done>0&&NPCS.filter(n=>n.order).length>1,()=>trip>1,12],
  ['item',()=>ITEMS.some(i=>['leaf','feather','stone'].includes(i.type)&&Math.hypot(i.x-pos.x,i.z-pos.z)<7),()=>DAY.items>0,14],
  ['plan',()=>DAY.done>1&&canPlan()&&atMach()&&NPCS.filter(n=>n.order).length>1,()=>PLAN.length>0||shown('plan'),14,'planBtn'],
  ['reqs',()=>DAY.done>1&&REQS.length>0,()=>shown('reqs')||REQS.some(q=>q.done),14,'reqBtn'],
  ['phase',()=>DAY.done>2,()=>phasing,14,'phaseBtn'],['shop',()=>DAY.done>3&&hearts>=4,()=>shown('shop')||Object.values(UP).some(v=>v>0),14,'shopBtn']];
function tutHide(){$('tip').classList.add('hidden');document.querySelectorAll('.tipglow').forEach(e=>e.classList.remove('tipglow'));TUT.id=null;TUT.gap=1.5;}
function tutSeen(k){TUT.seen.add(k);if(TUT.seen.size>=TUT_STEPS.length)TUT.off=true;save();}
function tutStep(dt){if(TUT.off&&!TUT.id)return;
  if(TUT.id){const s=TUT_STEPS.find(x=>x[0]===TUT.id);
    if(innerWidth<701&&frame%6===0){const on=$('toast').classList.contains('on');$('tip').style.top=on?Math.max(134,$('toast').offsetTop+$('toast').offsetHeight+8)+'px':'';}   // 手機：通知出現時往下讓開
    if(TUT.ok>0){if((TUT.ok-=dt)<=0)tutHide();return;}
    TUT.t+=dt;if(s[2]()){TUT.ok=1.3;$('tip').classList.add('ok');tutSeen(s[0]);}   // 做到了：打勾，停一下再收
    else if(s[3]&&TUT.t>s[3]){tutSeen(s[0]);tutHide();}
    return;}
  if((TUT.gap-=dt)>0||VISIT.id||DAY.over||PANELS.some(shown))return;TUT.gap=0.25;
  for(const [k,when,did,,el] of TUT_STEPS){if(TUT.seen.has(k)||!when())continue;if(did()){tutSeen(k);continue;}   // 自己先會了就不用教
    const G=GUIDE[k];TUT.id=k;TUT.t=TUT.ok=0;$('tipName').textContent=G.name;$('tipText').textContent=(G.text||(isTouch?G.tc:G.pc)).replaceAll('{E}',isTouch?_t('點綠色按鈕'):_t('按 E '));
    $('tip').classList.remove('hidden','ok');if(el)$($(el).offsetParent===null?'menuBtn':el).classList.add('tipglow');return;}}
$('tipX').addEventListener('click',()=>{if(TUT.id)tutSeen(TUT.id);tutHide();});
$('tipOff').addEventListener('click',()=>{TUT.off=true;tutHide();save();toast(_t('好，想看說明的話，點「?」就有'),3);});

/* 目前目標 */
function objective(){
  if(SCN.on)return null;
  if(VISIT.id)return DOORS[VISIT.id];   // 正要去作客：帶路到他家門口
  if(!DAY.open&&!NIGHT.on)return OPEN_SIGN;
  if(AUTO.on&&AUTO.goal)return AUTO.goal;   // 小泡自己走的時候，箭頭指著牠要去的地方
  if(PLAN.length){const st=planState();
    // 還在店裡、有人指定配料但還沒加：先去配料台（走出店門就當作不加了）
    if(inCafe(pos)&&st.list.some(w=>w.rq&&st.cup.has(w.id)&&tray[st.cup.get(w.id)].top!==w.rq.top))return TOPST;
    const w=st.list.find(w=>st.cup.has(w.id));if(w)return NPCS.find(n=>n.id===w.id);
    if(st.list.length&&tray.length<cap)return MACH;}
  const can=NPCS.filter(n=>n.order&&tray.some(c=>c.d===n.order));
  if(can.length){can.sort((a,b)=>a.ip.distanceTo(pos)-b.ip.distanceTo(pos));return can[0];}
  if(needed().length&&(tray.length<cap||trayStuck()))return MACH;
  return reqTodo()?null:storyNow().to;}   // 沒有別的事了：帶路去小島、去找有話想說的居民、把帶回來的東西交給他

/* ---------- 安排這趟：自己選送給誰、先後順序（規則在 plan.js）。不安排就跟著箭頭走 ---------- */
function wantOf(n){return {id:n.id,d:n.order,rq:n.reqC&&!n.reqC.done&&(!NIGHT.on||n.reqC.d===n.order)?{d:n.reqC.d,top:n.reqC.top}:null,liked:c=>isLiked(n,c)};}
function allWants(){return NPCS.filter(n=>n.state==='resident'&&npcOut(n)).map(wantOf);}
// 名單裡已經送完、換了新訂單、不在鎮上的拿掉
function prunePlan(list=PLAN){for(let i=list.length-1;i>=0;i--){const n=NPCS.find(x=>x.id===list[i].id);if(!n||!n.order||n.ono!==list[i].no||!npcOut(n))list.splice(i,1);}}
function planState(list=PLAN){prunePlan(list);const L=list.map(e=>wantOf(NPCS.find(n=>n.id===e.id)));return {list:L,...Plan.assign(tray,L,allWants())};}
const atMach=()=>Math.hypot(MACH.ip.x-pos.x,MACH.ip.z-pos.z)<2.4;
const canPlan=()=>(DAY.open||NIGHT.on)&&!DAY.over&&NPCS.some(n=>n.order);
let DRAFT=[],planKey='';   // 面板上正在選的名單，按下確認才生效
function openPlan(){if(!$('plan').classList.contains('hidden')){$('plan').classList.add('hidden');return;}
  if(!canPlan()){toast(DAY.open||NIGHT.on?_t('現在還沒有人點單，等一下再安排'):_t('開店後有人點單，才能安排順序'));return;}
  DRAFT=PLAN.map(e=>({...e}));planKey='';toggle('plan',true);renderPlan();}
// 這位客人能不能加進名單：托盤上有他的杯子，或在咖啡機旁而且還放得下
function planFits(list){const m=planState(list).miss.length;return m<=Math.max(atMach()?cap-tray.length:0,planState().miss.length);}
function renderPlan(){prunePlan(DRAFT);const st=planState(DRAFT),room=cap-tray.length-st.miss.length,here=atMach();
  const key=JSON.stringify([DRAFT,tray.map(c=>[c.d,c.top]),NPCS.map(n=>[n.order,n.likeKnown,n.hintHeard]),here,cap,PLAN.length,SET.auto,DAY.n]);if(key===planKey)return;planKey=key;
  $('planInfo').textContent=here?_t`點一下客人加入，再點一下取消。托盤還可以放 ${Math.max(0,room)} 杯。`:_t('離咖啡機比較遠，現在只能調整托盤上已經有的飲料。');
  const O=NPCS.filter(n=>n.order&&npcOut(n)),no=n=>DRAFT.findIndex(e=>e.id===n.id);
  O.sort((a,b)=>(no(a)<0?99:no(a))-(no(b)<0?99:no(b)));
  $('planList').innerHTML=O.map(n=>{const k=no(n),w=wantOf(n),on=k>=0,c=on&&st.cup.has(n.id)?tray[st.cup.get(n.id)]:null;
    const like=w.rq?_t`<em>委託：要加${TOPS[w.rq.top].name}</em>`:n.likeKnown?_t`最愛${likeName(n)}`:n.hintHeard?n.hintTxt:_t('喜好還不知道');
    const fit=on||planFits([...DRAFT,{id:n.id,no:n.ono}]);
    const cup=on?(c?(w.rq&&c.top!==w.rq.top?_t`已有杯子，還沒加${TOPS[w.rq.top].name}`:_t('已有杯子')):_t('會幫你沖')):fit?'':here?_t('托盤放不下了'):_t('要回咖啡機沖');
    return _t`<li class="${on?'on':''}"><button type="button" class="pick" data-pick="${n.id}" aria-pressed="${on}" ${fit?'':'disabled'}><i>${on?k+1:''}</i><span><b>${n.name}</b>　<span class="dot" style="background:${DRINKS[n.order].band}"></span>${DRINKS[n.order].name}<small>${like}</small><small>約 ${Math.round(Math.hypot(n.pos[0]-pos.x,n.pos[2]-pos.z))} 公尺${cup?' · '+cup:''}</small></span></button>`+
      (on&&DRAFT.length>1?_t`<span class="mv"><button type="button" data-mv="-1" data-id="${n.id}" aria-label="${n.name} 往前" ${k?'':'disabled'}>▲</button><button type="button" data-mv="1" data-id="${n.id}" aria-label="${n.name} 往後" ${k<DRAFT.length-1?'':'disabled'}>▼</button></span>`:'')+'</li>';}).join('')||_t('<li>現在沒有人點單</li>');
  const m=here?st.miss.length:0;$('planGo').disabled=!DRAFT.length;$('planGo').textContent=!DRAFT.length?_t('先選一位客人'):autoOk()&&SET.auto?m?_t`沖 ${m} 杯，讓小泡去送`:_t('讓小泡照順序去送'):m?_t`沖 ${m} 杯，照這個順序送`:_t('照這個順序送');
  $('planAuto').classList.toggle('hidden',!autoOk());$('planAuto').setAttribute('aria-checked',!!SET.auto);
  $('planClear').textContent=PLAN.length?_t('取消安排，改回跟著箭頭'):_t('不安排，跟著箭頭就好');}
$('planAuto').addEventListener('click',()=>{saveSet('auto',SET.auto?0:1);renderPlan();});
$('planList').addEventListener('click',e=>{const mv=e.target.closest('[data-mv]'),pk=e.target.closest('[data-pick]');
  if(mv){const i=DRAFT.findIndex(x=>x.id===mv.dataset.id),j=i+ +mv.dataset.mv;if(i<0||j<0||j>=DRAFT.length)return;[DRAFT[i],DRAFT[j]]=[DRAFT[j],DRAFT[i]];}
  else if(pk){const i=DRAFT.findIndex(x=>x.id===pk.dataset.pick),n=NPCS.find(x=>x.id===pk.dataset.pick);if(i>=0)DRAFT.splice(i,1);else if(n?.order&&planFits([...DRAFT,{id:n.id,no:n.ono}]))DRAFT.push({id:n.id,no:n.ono});}
  else return;chime([784]);renderPlan();});
// 確認：再核對一次訂單和空位，只補還缺的杯子
$('planGo').addEventListener('click',()=>{unlockAudio();const st=planState(DRAFT);if(!DRAFT.length){renderPlan();return;}
  PLAN.splice(0,PLAN.length,...DRAFT);const add=atMach()?st.miss.slice(0,cap-tray.length):[];
  if(add.length){tray.push(...add.map(w=>({d:w.d,top:null})));trip=0;renderTray();steam(16);}
  toast((add.length?_t('沖好了：')+add.map(w=>DRINKS[w.d].name).join(_t('、'))+_t('。'):'')+_t('這趟的順序：')+PLAN.map(e=>nameOf(e.id)).join(' → '),3.6);
  chime([523,659,784]);$('plan').classList.add('hidden');AUTO.tops=AUTO.snack=false;if(SET.auto)autoStart();else autoStop();save();});
$('planClear').addEventListener('click',()=>{if(PLAN.length){PLAN.length=0;autoStop();toast(_t('改回跟著箭頭走'));save();}$('plan').classList.add('hidden');});
$('planBtn').addEventListener('click',()=>{unlockAudio();openPlan();});

/* ---------- 自動走：排好順序以後，小泡照名單自己走過去送（第二天起；怎麼找路在 walk.js） ----------
   一趟：在店裡先看要不要加配料（知道最愛、或委託指定的才問）→ 有點心櫃就到甜點櫃選點心 → 一站一站送 → 送完走回咖啡機，有人點單就打開「安排這趟」。
   只省走路，其他都還是玩家決定：動一下搖桿、方向鍵或點地面就換玩家走，按「自動走」再接著走。面板打開、有人在說故事時會停下來等。不存檔，重新整理後按一下就能繼續。 */
function autoOk(){return DAY.n>1;}
// 去過配料台、甜點櫃的紀錄這裡不動：同一趟停下來再接著走時不會重複去；重新安排（planGo）或重新沖（brew）才歸零
function autoStart(){if(!autoOk()||!PLAN.length||DAY.over||VISIT.id)return;target=null;targetIt=null;autoMap.clear();Object.assign(AUTO,{on:true,goal:null,path:[],t:0,wait:0.3,tries:0,st:0,slow:0,sx:pos.x,sz:pos.z});autoShow();}
function autoStop(msg){if(!AUTO.on)return;Object.assign(AUTO,{on:false,goal:null,path:[]});if(msg)toast(msg,3);autoShow();}
// 玩家自己動了：交給玩家走
function autoYield(){if(!AUTO.on)return;const more=PLAN.length>0&&!AUTO.told;if(more)AUTO.told=true;autoStop(more?_t('換你走。想讓小泡接著送，按「自動走」'):'');}
function autoToggle(){if(AUTO.on)autoYield();else if(PLAN.length)autoStart();else if(autoOk()&&canPlan()&&!VISIT.id)openPlan();}
function autoShow(){const on=AUTO.on||autoOk()&&PLAN.length>0&&canPlan()&&!VISIT.id&&!SCN.on;$('autoBtn').classList.toggle('hidden',!on);$('autoBtn').classList.toggle('on',AUTO.on);if(on)$('autoTxt').textContent=AUTO.on?_t('停下來'):_t('自動走');
  $('topsGo').classList.toggle('hidden',!AUTO.on);snackGoText();}
// 這位客人的杯子要不要先去配料台：委託指定的，或已經知道他最愛什麼、還沒加
function autoTop(w,st){const c=tray[st.cup.get(w.id)],n=npcOf(w.id);if(!c)return false;return w.rq?c.top!==w.rq.top:n.likeKnown&&!c.top&&(!n.likeDrink||n.likeDrink===c.d);}
function autoGoal(){if(!DAY.open&&!NIGHT.on||DAY.over||VISIT.id||LGT.eve)return null;
  if(PLAN.length){const st=planState();if(!AUTO.tops&&inCafe(pos)&&st.list.some(w=>autoTop(w,st)))return TOPST;
    const w=st.list.find(w=>st.cup.has(w.id));if(w)return snackMax&&!AUTO.snack&&inCafe(pos)?SNACK:npcOf(w.id);}
  return MACH;}   // 名單上有人的杯子不見了就回去補沖；都送完了也回咖啡機
// 這一格多難走：房子、樹、桌子過不去；貼著牆和高台邊緣、站著別人的地方盡量避開。
// 不會動的部分（autoGround）算過就記在 autoMap，不用每次重算；每次出發、或買了新裝飾（COL 變多）時清掉
const autoMap=new Map();let autoN=0;
function autoCost(x,z){if(autoN!==COL.length){autoN=COL.length;autoMap.clear();}
  const k=Math.round((x+60)*20)*4096+Math.round((z+60)*20);let c=autoMap.get(k);if(c===undefined){c=autoGround(x,z);if(autoMap.size<2e5)autoMap.set(k,c);}
  if(c<Infinity)for(const n of crowd()){if(n===AUTO.goal||n!==FARO&&!npcOut(n)||n===FARO&&LGT.s===5||Math.hypot(x-n.pos[0],z-n.pos[2])>gapOf('player',n.id)+0.2||Math.abs(n.pos[1]-heightAt(x,z))>1.2)continue;c+=5;}
  return c;}
function autoGround(x,z){if(!canStand(x,z))return Infinity;const y=heightAt(x,z);let c=1;
  for(const b of COL){if(b.npc||y>=b.h)continue;const d=Math.max(Math.abs(x-b.x)-b.hw,Math.abs(z-b.z)-b.hd);if(d<R-0.02)return Infinity;if(d<R+0.35)c+=1.2;}
  for(const [a,b] of [[0.45,0],[-0.45,0],[0,0.45],[0,-0.45]])if(Math.abs(heightAt(x+a,z+b)-y)>0.5)c+=3;
  return c;}
// 主迴圈每一格問一次要往哪走（回傳方向，[0,0]＝先站著）
function autoMove(dt){
  if(SIT.on){standUp();return [0,0];}   // 坐著的話先站起來再出發
  if(SCN.on||PANELS.some(k=>!$(k).classList.contains('hidden')))return [0,0];
  if(AUTO.wait>0){AUTO.wait-=dt;return [0,0];}
  const g=autoGoal();if(!g){autoStop();return [0,0];}
  if(g!==AUTO.goal)Object.assign(AUTO,{goal:g,path:[],t:0,st:0,slow:0,sx:pos.x,sz:pos.z});
  const npc=g.kind==='npc',to=npc?[g.pos[0],g.pos[2]]:[g.ip.x,g.ip.z],near=npc?gapOf('player',g.id)+0.4:0.5,d=Math.hypot(to[0]-pos.x,to[1]-pos.z);
  if(d<near&&Math.abs((npc?g.pos[1]:g.ip.y)-pos.y)<1.2){autoArrive(g,npc);return [0,0];}
  // 客人會走動，所以隔一下就重新找一次路
  AUTO.t-=dt;const end=AUTO.path.at(-1);if(!end||AUTO.t<=0||npc&&Math.hypot(end[0]-to[0],end[1]-to[1])>near+0.8){AUTO.t=1.5;
    const p=Walk.find({from:[pos.x,pos.z],to,near:near-0.15,cost:autoCost,height:heightAt});
    if(!p){AUTO.path=[];if(++AUTO.slow>3)autoStop(_t('這裡小泡走不過去，換你帶路'));else AUTO.wait=0.5;return [0,0];}
    AUTO.path=p;}
  // 卡住了嗎：每一秒看一次有沒有前進
  AUTO.st+=dt;if(AUTO.st>1){if(Math.hypot(pos.x-AUTO.sx,pos.z-AUTO.sz)<0.4){AUTO.t=0;if(++AUTO.slow>4){autoStop(_t('這邊有點擠，換你帶路一下'));return [0,0];}}else AUTO.slow=0;AUTO.st=0;AUTO.sx=pos.x;AUTO.sz=pos.z;}
  while(AUTO.path.length>1&&Math.hypot(AUTO.path[0][0]-pos.x,AUTO.path[0][1]-pos.z)<0.42)AUTO.path.shift();
  const a=AUTO.path[0]||to,x=a[0]-pos.x,z=a[1]-pos.z,l=Math.hypot(x,z);if(l<0.12){AUTO.path=[];return [0,0];}
  return [x/l,z/l];}
function autoArrive(g,npc){AUTO.goal=null;AUTO.path=[];
  if(!npc&&g===MACH&&!PLAN.length){autoStop();if(canPlan())openPlan();else toast(_t('回到咖啡機了。有人點單，再安排下一趟'),3);return;}
  if(g===TOPST){AUTO.tops=true;AUTO.wait=0.2;openTops();return;}
  if(g===SNACK){AUTO.snack=true;AUTO.wait=0.2;if(fillSnack().length)chime([659,880]);openSnacks();return;}   // 先照名單配好，要不要換口味玩家決定
  if(++AUTO.tries>4){autoStop(_t('換你看看這一站'));return;}   // 同一站試了好幾次都沒送成
  if(npc){const no=DAY.done;deliver(g);AUTO.wait=2.2;if(DAY.done>no)AUTO.tries=0;}
  else{brew();AUTO.wait=0.9;}}
// 地面箭頭跟著要走的路排（d＝離小泡多遠）
function autoAt(d){let x=pos.x,z=pos.z;for(const [a,b] of AUTO.path){const l=Math.hypot(a-x,b-z);if(l>0&&d<=l)return [x+(a-x)*d/l,z+(b-z)*d/l,Math.atan2(a-x,b-z)];d-=l;x=a;z=b;}return null;}
$('autoBtn').addEventListener('click',()=>{unlockAudio();autoToggle();});

/* ---------- 導航：浮動箭頭、地面箭頭、標籤 ---------- */
const navMat=new THREE.MeshStandardMaterial({color:0x6fa877,emissive:0x4f8a5a,emissiveIntensity:0.5,roughness:0.5});
const marker=new THREE.Group();marker.userData.noPick=true;scene.add(marker);
{const c=new THREE.Mesh(new THREE.ConeGeometry(0.42,0.75,20),navMat);c.rotation.x=Math.PI;c.castShadow=true;marker.add(c);
 const r=new THREE.Mesh(new THREE.TorusGeometry(0.42,0.07,10,28),navMat);r.rotation.x=Math.PI/2;r.position.y=0.38;marker.add(r);}
const labelC=document.createElement('canvas');labelC.width=LW;labelC.height=96;
const labelT=new THREE.CanvasTexture(labelC);labelT.colorSpace=THREE.SRGBColorSpace;
const label=new THREE.Sprite(new THREE.SpriteMaterial({map:labelT,depthTest:false,toneMapped:false}));label.scale.set(2.2*LW/320,0.66,1);label.renderOrder=11;label.userData.noPick=true;overlay.add(label);
let labelTxt='';
function drawLabel(t){if(t===labelTxt)return;labelTxt=t;const g=labelC.getContext('2d');g.clearRect(0,0,LW,96);
  g.font='700 40px "Noto Sans TC",sans-serif';const w=Math.min(LW-20,g.measureText(t).width+48);
  g.fillStyle='#5f8466';g.beginPath();g.roundRect((LW-w)/2,14,w,66,33);g.fill();
  g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.fillText(t,LW/2,48,EN?LW-60:undefined);labelT.needsUpdate=true;}
const chevG=new THREE.ConeGeometry(0.28,0.5,3);chevG.rotateX(Math.PI/2);chevG.scale(1,0.25,1);
const chevs=[];for(let i=0;i<6;i++){const m=new THREE.Mesh(chevG,new THREE.MeshBasicMaterial({color:0x5f9a68,transparent:true,depthWrite:false}));m.userData.noPick=true;scene.add(m);chevs.push(m);}
const ring=new THREE.Mesh(new THREE.RingGeometry(0.85,1.05,40),new THREE.MeshBasicMaterial({color:0x6f9a74,transparent:true,opacity:0.8,depthWrite:false}));
ring.rotation.x=-Math.PI/2;ring.userData.noPick=true;scene.add(ring);
const mark=new THREE.Mesh(new THREE.RingGeometry(0.25,0.38,28),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false}));
mark.rotation.x=-Math.PI/2;mark.userData.noPick=true;scene.add(mark);

/* ---------- 特效 ---------- */
const fx=[];
const heartTex=canvasTex(64,64,(g)=>{g.fillStyle='#e8737f';g.beginPath();g.moveTo(32,56);g.bezierCurveTo(2,36,8,8,32,22);g.bezierCurveTo(56,8,62,36,32,56);g.fill();});
function heart(p,j){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:heartTex,transparent:true,depthTest:false,toneMapped:false}));
  s.scale.setScalar(0.5);s.position.set(p.x+(j-1)*0.45,p.y+2.7,p.z);s.userData.noPick=true;overlay.add(s);fx.push({o:s,t:0,life:1.4,vy:1.4,delay:j*0.12});}
const steamG=new THREE.SphereGeometry(0.12,8,6);
function poof(v){for(let i=0;i<12;i++){const m=new THREE.Mesh(steamG,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.9,depthWrite:false}));
  const a=i/12*Math.PI*2;m.position.set(v.x+Math.cos(a)*0.55,v.y+0.4+(i%4)*0.5,v.z+Math.sin(a)*0.55);m.userData.noPick=true;scene.add(m);fx.push({o:m,t:0,life:0.7,vy:0.7,delay:0,grow:true});}}
function steam(n,soft){for(let i=0;i<n;i++){const m=new THREE.Mesh(steamG,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:soft?0.35:0.8,depthWrite:false}));
  m.position.set((Math.random()-0.5)*1.2,2.7,-7.6);m.userData.noPick=true;scene.add(m);fx.push({o:m,t:0,life:1.3,vy:0.8+Math.random(),delay:i*0.04,grow:true});}}

/* ---------- 輸入 ---------- */
const keys=new Set();let target=null,targetIt=null,stuck=0;
let moveYaw=null,yaw=0,pitch=0.72,dist=15,scenic=0,deckToast=false,deckTurn=false,wasDeck=false;
addEventListener('keydown',e=>{
  if(e.target.closest?.('textarea'))return;   // 正在貼備份文字，不是在玩
  if(OPEN.on){coverKey(e);return;}
  const mv=['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code);
  if(e.repeat&&!mv)return;unlockAudio();keys.add(e.code);
  if(e.code==='ShiftLeft'||e.code==='ShiftRight')togglePhase();
  if(mv){target=null;targetIt=null;if(helpCovers())['help','trial'].forEach(k=>$(k).classList.add('hidden'));if(e.code.startsWith('Arrow'))e.preventDefault();}
  if(e.code==='Space'){e.preventDefault();if(onGround){vy=6.6;onGround=false;}}
  if(e.code==='KeyE')interact(nearest);
  if(e.code==='KeyR'&&!e.ctrlKey&&!e.metaKey)openPlan();
  if(e.code==='KeyT'&&!e.ctrlKey&&!e.metaKey)autoToggle();
  if(e.code==='KeyJ')toggle('book');
  if(e.code==='KeyB')openStore();
  if(e.code==='Escape')PANELS.filter(id=>id!=='day').forEach(id=>$(id).classList.add('hidden'));});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',()=>keys.clear());
const cv=renderer.domElement;let down=null;const pointers=new Map();let pinch=0;
// 手機虛擬搖桿：螢幕左半邊按下就出現，拖曳方向＝移動方向
const joyEl=$('joy'),joyKnob=joyEl.querySelector('i');const JOY={id:null,x0:0,y0:0,x:0,y:0,R:56};
const isTouch=matchMedia('(pointer:coarse)').matches||'ontouchstart' in window;
const PRESS=isTouch?_t('點<b>綠色按鈕</b>'):_t('按 <b>E</b> ');   // 提示文字：手機沒有鍵盤，改說點按鈕
// 沒在用時搖桿停在左下角。離底 212px：下面的按鈕加上三行提示最高約 147px，搖桿半徑 62px，剛好不會碰到
function joyIdle(){if(!isTouch)return;joyEl.style.display='block';joyEl.classList.add('idle');joyEl.style.left='96px';joyEl.style.top=(innerHeight-212)+'px';joyKnob.style.transform='';}
if(isTouch){document.body.classList.add('touch');if(mobile)dist=12.5;joyIdle();setTimeout(()=>{if(TUT.off&&DAY.n<=2)toast(_t('按住左下角拖曳移動，右邊拖曳轉視角'),4.5);},1200);addEventListener('resize',()=>{if(JOY.id===null)joyIdle();});}
function joyStart(e){JOY.id=e.pointerId;JOY.x0=e.clientX;JOY.y0=e.clientY;JOY.x=JOY.y=0;target=null;targetIt=null;
  joyEl.classList.remove('idle');joyEl.style.display='block';joyEl.style.left=e.clientX+'px';joyEl.style.top=e.clientY+'px';joyKnob.style.transform='';}
function joyMove(e){let dx=e.clientX-JOY.x0,dy=e.clientY-JOY.y0;const d=Math.hypot(dx,dy);if(d>JOY.R){dx*=JOY.R/d;dy*=JOY.R/d;}
  JOY.x=dx/JOY.R;JOY.y=dy/JOY.R;joyKnob.style.transform=`translate(${dx}px,${dy}px)`;}
function joyEnd(){JOY.id=null;JOY.x=JOY.y=0;joyIdle();}
cv.addEventListener('pointerdown',e=>{unlockAudio();cv.setPointerCapture(e.pointerId);
  if(!$('help').classList.contains('hidden'))$('help').classList.add('hidden');
  if(e.pointerType==='touch'&&JOY.id===null&&e.clientX<innerWidth*0.45&&e.clientY>innerHeight*0.25){joyStart(e);return;}
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  down={x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,drag:false};
  if(pointers.size===2){const [a,b]=[...pointers.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y);}});
cv.addEventListener('pointermove',e=>{if(e.pointerId===JOY.id){joyMove(e);return;}if(!pointers.has(e.pointerId))return;pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===2){const [a,b]=[...pointers.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);if(d>0)dist=Math.min(24,Math.max(7,dist*pinch/d));pinch=d;if(down)down.drag=true;return;}
  if(!down)return;const dx=e.clientX-down.lx,dy=e.clientY-down.ly;
  if(Math.hypot(e.clientX-down.x,e.clientY-down.y)>6)down.drag=true;
  if(down.drag){TUT.turned+=Math.abs(dx)*0.006;yaw-=dx*0.006;pitch=Math.min(1.3,Math.max(0.35,pitch+dy*0.004));}
  down.lx=e.clientX;down.ly=e.clientY;});
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
const picked=o=>{while(o){if(o.userData.noPick)return false;o=o.parent;}return true;};
cv.addEventListener('pointerup',e=>{if(e.pointerId===JOY.id){joyEnd();return;}pointers.delete(e.pointerId);if(!down)return;const wasDrag=down.drag;if(pointers.size===0)down=null;if(wasDrag)return;
  const r=cv.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);
  ray.setFromCamera(ndc,camera);
  if(VISIT.busy)return;if(VISIT.room){VISIT.room.isle?landPick():roomPick();return;}
  const hits=ray.intersectObjects(scene.children,true).filter(h=>!h.object.isSprite&&picked(h.object));
  if(!hits.length)return;
  let o=hits[0].object,it=null;
  while(o){if(o===machine)it=MACH;if(o===Decor.easelG)it=EASEL;if(o===signG&&!DAY.open&&!NIGHT.on)it=OPEN_SIGN;const n=NPCS.find(n=>n.g===o);if(n&&npcOut(n))it=n;o=o.parent;}
  if(!it&&VISIT.id){const p=hits[0].point,D=DOORS[VISIT.id];if(Math.hypot(p.x-D.house.x,p.z-D.house.z)<3)it=D;}   // 點他家房子＝走到門口
  if(!it){const p=hits[0].point;for(const st of [TOPST,SNACK])if(Math.hypot(p.x-st.loc.x,p.z-st.loc.z)<0.8&&p.y>0.9)it=st;}
  if(!it){const p=hits[0].point;it=SEATS.find(s=>s.on&&Math.hypot(p.x-s.x,p.z-s.z)<1&&p.y>0.3)||null;}
  autoYield();if(it){target=it.ip.clone();targetIt=it;}else{target=hits[0].point.clone();targetIt=null;}
  mark.position.set(target.x,heightAt(target.x,target.z)+0.05,target.z);mark.material.opacity=0.9;stuck=0;});
cv.addEventListener('pointercancel',e=>{if(e.pointerId===JOY.id){joyEnd();return;}pointers.delete(e.pointerId);down=null;});
$('jumpBtn').addEventListener('pointerdown',e=>{e.preventDefault();unlockAudio();if(onGround){vy=6.6;onGround=false;}});
cv.addEventListener('wheel',e=>{e.preventDefault();dist=Math.min(24,Math.max(7,dist+e.deltaY*0.01));},{passive:false});

const PANELS=['help','book','shop','tops','snacks','day','menu','reqs','plan','look','furn','trial',...(TRY?[]:['keep'])];let autoSaveT=5;
function toggle(id,force){const el=$(id);const open=force||el.classList.contains('hidden');
  PANELS.forEach(k=>$(k).classList.add('hidden'));if(open){el.classList.remove('hidden');if(id==='book'){Book.font();renderBook();}if(id==='shop')renderShop();if(id==='keep')renderKeep();if(id==='furn'){FURN.pre=HS.use[FURN.slot];renderFurn();}}}
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>$(b.dataset.close).classList.add('hidden')));
$('helpBtn').addEventListener('click',()=>toggle('help'));
$('bookBtn').addEventListener('click',()=>toggle('book'));
$('reqBtn').addEventListener('click',()=>{renderReqs();toggle('reqs');});
$('menuBtn').addEventListener('click',()=>{$('menuBook').textContent=$('bookN').textContent;$('menuSound').textContent=$('soundBtn').textContent;
  $('menuQ').textContent=$('qBtn').textContent;$('menuQ').classList.toggle('hidden',$('qBtn').classList.contains('hidden'));toggle('menu');});
document.querySelectorAll('[data-go]').forEach(b=>b.addEventListener('click',()=>{const id=b.dataset.go;$('menu').classList.add('hidden');$(id).click();
  if(id==='soundBtn'||id==='qBtn'){$('menuSound').textContent=$('soundBtn').textContent;$('menuQ').textContent=$('qBtn').textContent;}}));
$('shopBtn').addEventListener('click',openStore);
$('topList').addEventListener('click',e=>{const b=e.target.closest('[data-cup]');if(!b)return;const c=tray[+b.dataset.cup];if(!c)return;c.top=b.dataset.top||null;renderTray();renderTops();chime([784]);});
$('snackList').addEventListener('click',e=>{const b=e.target.closest('[data-sn]');if(b)pickSnack(b.dataset.sn,+b.dataset.d);});
$('snackAuto').addEventListener('click',()=>{snacks.length=0;snacks.push(...Snack.mix(snackKinds(),[],snackMax,snackGuests()));renderTray();renderSnacks();save();chime([659,880]);});
$('dayNext').addEventListener('click',()=>{unlockAudio();if(DAY1)tryPanel(true);else newDay(false);});
$('nightBtn').addEventListener('click',()=>{unlockAudio();startNight();});
$('shopList').addEventListener('click',e=>{const b=e.target.closest('[data-buy]');if(b){unlockAudio();buy(b.dataset.buy);}});
function updPhaseBtn(){const pb=$('phaseBtn');pb.classList.toggle('on',phaseHold);pb.textContent=phaseHold?(isTouch?_t('停止'):_t('停止穿牆')):(isTouch?_t('穿牆'):_t('穿牆（Shift）'));}
// 穿牆：手機和電腦一樣，點一下開始、再點一下停止（電腦也可以按一下 Shift）
function togglePhase(){if(VISIT.room||VISIT.busy)return;phaseHold=!phaseHold;if(phaseHold&&exhausted){phaseHold=false;toast(_t('靈力還沒恢復，休息一下再穿牆'));}updPhaseBtn();}
{const pb=$('phaseBtn');
 pb.addEventListener('pointerdown',e=>{e.preventDefault();unlockAudio();togglePhase();});
 updPhaseBtn();}
document.addEventListener('contextmenu',e=>{if(e.target.closest('button,.hud,#stage,#joy'))e.preventDefault();});
// 讀取存檔
try{const sv=loadSave();if(sv){hearts=sv.hearts|0;Object.keys(UP).forEach(k=>{UP[k]=Math.min(sv.UP?.[k]|0,SHOP.find(x=>x.id===k).costs.length);});
  if(Array.isArray(sv.tut))sv.tut.forEach(k=>TUT.seen.add(k));else TUT.off=true;
  if(sv.INV)Object.keys(INV).forEach(k=>INV[k]=sv.INV[k]|0);if(sv.day)DAY.n=sv.day|0||1;NIGHT.taught=!!sv.nt;if(Array.isArray(sv.news))NEWS=sv.news.filter(e=>e&&newsTalk(e.id)&&Array.isArray(e.told));if(sv.letter|0){MAIL.day=sv.letter|0;mailDone();}
  for(const id in V){const o=sv.visit?.[id];if(o)V[id]={n:o.n|0,last:o.last|0,inv:!!o.inv,seen:(Array.isArray(o.seen)?o.seen:[]).filter(k=>placeOf(id).items[k]),...(id==='isle'?{lit:o.lit|0,cup:o.cup|0,told:!!o.told}:id==='oven'?{s:Math.max(0,Math.min(3,o.s|0)),d:o.d|0,bake:o.bake|0,cup:o.cup|0,met:!!o.met}:id==='hue'?{s:Math.max(0,Math.min(3,o.s|0)),d:o.d|0,mix:o.mix|0,cup:o.cup|0,met:!!o.met,col:['o','g','p','k'].filter(k=>String(o.col||'').includes(k)).join(''),flag:(Array.isArray(o.flag)?o.flag:[]).filter(k=>Object.hasOwn(Hue.MIX,k)).slice(-HUE.flags)}:id==='bud'?{s:Math.max(0,Math.min(3,o.s|0)),d:o.d|0,plant:o.plant|0,cup:o.cup|0,met:!!o.met,up:[0,1,2,3,4].filter(k=>Array.isArray(o.up)&&o.up.includes(k)),bed:(Array.isArray(o.bed)?o.bed:[]).filter(k=>Number.isInteger(k)&&k>=0&&k<5).slice(-BUD.beds)}:id==='milk'?{s:Math.max(0,Math.min(3,o.s|0)),d:o.d|0,pic:Math.max(0,Math.min(5,o.pic|0)),art:o.art|0,cup:o.cup|0,met:!!o.met,arts:(Array.isArray(o.arts)?o.arts:[]).filter(k=>Object.hasOwn(MILK.arts,k)).slice(1-Milk.RACKS),mine:(Array.isArray(o.mine)?o.mine:[]).filter(L=>Array.isArray(L)&&L.length>1&&L.length<300&&L.every(x=>Number.isInteger(x)&&Math.abs(x)<=100)).slice(0,20)}:{})};}isleDone();ovenDone();hueDone();budDone();milkDone();
  if(sv.light&&MAIL.day){LGT.s=Math.max(0,Math.min(6,sv.light.s|0));LGT.d=sv.light.d|0;LGT.p=(Array.isArray(sv.light.p)?sv.light.p:[]).filter(k=>LIGHT.parts[k]);lightDone();}
  if(sv.home){const h=sv.home;for(const k in HS.use){[1,2,3].forEach(i=>{if(h.own?.includes?.(k+i))HS.own.push(k+i);});const u=h.use?.[k]|0;if(HS.own.includes(k+u))HS.use[k]=u;}HS.gifts=(Array.isArray(h.gifts)?h.gifts:[]).filter(g=>HOME.guests[g]);if(h.g)HS.g={day:h.g.day|0,id:HOME.guests[h.g.id]?h.g.id:null};}
  STATS.total=sv.tot??hearts;
  NPCS.forEach(n=>{const o=sv.npc?.[n.id]||(n.id==='vega'?sv.npc?.null:null);if(o){n.served=o.s|0;n.reqN=o.r|0;n.likeKnown=!!o.k;n.hintHeard=!!o.h;if(Array.isArray(o.a))n.ate=o.a.filter(k=>SNACKS[k]);if(o.st)n.state=o.st;}else n.served=sv.served?.[n.id]|0;});}}catch(e){}
SHOP.forEach(it=>it.apply(UP[it.id]));$('hearts').textContent=hearts;renderTray();renderBook();
{let ok=false;try{ok=restoreDay(loadSave()?.cur);}catch(e){console.warn('接續進度失敗',e);}
 saveReady=true;if(!ok)newDay(true);else save();}
addEventListener('pagehide',save);document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
$('soundBtn').textContent=muted?_t('音效 關'):_t('音效 開');
$('soundBtn').addEventListener('click',()=>{muted=!muted;saveSet('muted',muted);$('soundBtn').textContent=muted?_t('音效 關'):_t('音效 開');unlockAudio();});
const qBtn=$('qBtn');qBtn.textContent=hq?_t('畫質 高'):_t('畫質 低');if(!PP)qBtn.classList.add('hidden');
qBtn.addEventListener('click',()=>{hq=!hq;saveSet('hq',hq);qBtn.textContent=hq?_t('畫質 高'):_t('畫質 低');resize();shadowQuality();});
$('act').addEventListener('click',()=>{unlockAudio();interact(nearest);});

/* ---------- 小地圖 ---------- */
const mapC=$('map'),mg=mapC.getContext('2d');
const MAPSHAPES=[{x:0,z:-6.5,w:10,d:7,c:'#d6a877'},{x:-13.5,z:-3,w:6.2,d:6.2,c:'#c97b63'},{x:-12,z:12.5,w:5,d:5,c:'#e4d9c4'},{x:14.5,z:5,w:5,d:5,c:'#cfd8c8'},{x:-2,z:16.5,w:4.5,d:4.5,c:'#b9cdb3'},{x:12,z:-12,w:6,d:6,c:'#d9ccb2'},{x:12,z:-6.5,w:4,d:5,c:'#c9bca2'}].map(s=>{const [x,z]=M(s.x,s.z);return {...s,x,z};});
function drawMap(obj){
  const S=mapC.width,cx=S/2,sc=(S/2-8)/22,ox=pos.x,oz=pos.z;
  const fx_=-Math.sin(yaw),fz=-Math.cos(yaw),rx=Math.cos(yaw),rz=-Math.sin(yaw);
  const tp=(x,z)=>[cx+((x-ox)*rx+(z-oz)*rz)*sc,cx-((x-ox)*fx_+(z-oz)*fz)*sc];
  mg.clearRect(0,0,S,S);mg.save();mg.beginPath();mg.arc(cx,cx,S/2,0,7);mg.clip();
  mg.fillStyle='#e3ddd0';mg.fillRect(0,0,S,S);{const [ix,iy]=tp(0,0);mg.fillStyle='#b7cfab';mg.beginPath();mg.arc(ix,iy,ISLAND_R*sc,0,7);mg.fill();}
  mg.strokeStyle='#eadcc0';mg.lineCap='round';NEWPATHS.forEach(([x1,z1,x2,z2,hw])=>{const [a,b]=tp(x1,z1),[c,d]=tp(x2,z2);mg.lineWidth=hw*2*sc;mg.beginPath();mg.moveTo(a,b);mg.lineTo(c,d);mg.stroke();});
  {const c=Math.cos(DECK.ang),s=Math.sin(DECK.ang);const [a,b]=tp(DECK.x,DECK.z),[e,f]=tp(DECK.x+DECK.len*c,DECK.z+DECK.len*s);mg.strokeStyle='#b88b5e';mg.lineWidth=DECK.hw*2*sc;mg.beginPath();mg.moveTo(a,b);mg.lineTo(e,f);mg.stroke();}
  {const [a,b]=tp(...M(-3,-25.3));mg.fillStyle='#9cc8cc';mg.beginPath();mg.arc(a,b,3.6*sc,0,7);mg.fill();}
  {mg.fillStyle='#d9b8e0';const [a,b]=tp(-17,20.3),[c,d]=tp(-7,25.4);mg.beginPath();MP([[-17,20.3],[-7,20.3],[-7,25.4],[-17,25.4]]).forEach(([x,z],i)=>{const [u,v]=tp(x,z);i?mg.lineTo(u,v):mg.moveTo(u,v);});mg.fill();}
  mg.fillStyle='#eadcc0';mg.beginPath();const [px,py]=tp(0,7*MS);mg.arc(px,py,4.9*MS*sc,0,7);mg.fill();
  MAPSHAPES.forEach(s=>{mg.fillStyle=s.c;mg.beginPath();[[-1,-1],[1,-1],[1,1],[-1,1]].forEach(([a,b],i)=>{const [u,v]=tp(s.x+a*s.w/2,s.z+b*s.d/2);i?mg.lineTo(u,v):mg.moveTo(u,v);});mg.fill();});
  ITEMS.forEach(it=>{const [u,v]=tp(it.x,it.z);mg.fillStyle=it.type==='stone'?'#4fc3bd':it.type==='leaf'?'#d9844a':it.type==='meteor'?'#f2c14e':it.type==='special'?'#ef8f7a':'#ffffff';mg.beginPath();mg.arc(u,v,4,0,7);mg.fill();});
  // 咖啡機
  const [mx,my]=tp(0,-7.7);mg.fillStyle='#4b3d30';mg.beginPath();mg.arc(mx,my,7,0,7);mg.fill();mg.fillStyle='#ffd27a';mg.beginPath();mg.arc(mx,my,3.5,0,7);mg.fill();
  NPCS.forEach(n=>{if(!npcOut(n))return;const [u,v]=tp(n.pos[0],n.pos[2]);mg.fillStyle=n.order?'#fffaf0':'#8a8f86';mg.strokeStyle=n.order?'#c06d55':'transparent';mg.lineWidth=4;mg.beginPath();mg.arc(u,v,8,0,7);mg.fill();mg.stroke();
    const no=planNo(n);if(no){mg.fillStyle='#5f8466';mg.beginPath();mg.arc(u,v,13,0,7);mg.fill();mg.fillStyle='#fff';mg.font='700 19px "Noto Sans TC",sans-serif';mg.textAlign='center';mg.textBaseline='middle';mg.fillText(no,u,v+1);}});
  if(obj){const [u,v]=tp(obj.ip.x,obj.ip.z);const r=13+Math.sin(time*5)*3;mg.strokeStyle='#5f8466';mg.lineWidth=5;mg.beginPath();mg.arc(u,v,r,0,7);mg.stroke();}
  const [ux,uy]=tp(pos.x,pos.z);const fa=Math.atan2(Math.sin(facing),Math.cos(facing));
  const dxm=Math.sin(fa),dzm=Math.cos(fa);const sx=(dxm*rx+dzm*rz),sy=-(dxm*fx_+dzm*fz);const an=Math.atan2(sy,sx);
  mg.save();mg.translate(ux,uy);mg.rotate(an);mg.fillStyle='#4f74c9';mg.strokeStyle='#fff';mg.lineWidth=3;mg.beginPath();mg.moveTo(13,0);mg.lineTo(-8,-9);mg.lineTo(-4,0);mg.lineTo(-8,9);mg.closePath();mg.fill();mg.stroke();mg.restore();
  mg.restore();}


// 開場畫面的狀態（內容在最後面的「開場畫面」區塊）。on＝還在開場、n／all＝載了幾個檔案、ready＝小鎮擺好了、k＝鏡頭從開場滑到小泡身後的進度（1＝到了）
const OPEN={on:!TRY,n:0,all:1,ready:false,t:0,say:0,k:1,pos:new THREE.Vector3(),q:new THREE.Quaternion()};

/* ---------- 載入 Blender 匯出的 GLB 模型 ---------- */
// 每個角色的檔案、頭的位置、動作名稱、表情微調都寫在 model-config.js 的 CHARACTERS
const CHAR_INFO=MC.CHARACTERS;
Object.entries(CHAR_INFO).forEach(([k,v])=>{if(!v.files)v.files=[k+'_mochi',k];});   // 沒寫就是新版 → 舊版
const ONE_SHOT=['happy','wave','thanks','deliver','greet','pickup','stop','pause'];   // 播一次就停的動作（其他的重複播）
let GLTFLoaderC=null;
// 讀 GLB 的工具：models/ 裡的檔案用 meshopt 壓縮過（見 tools/compress-models.mjs），要配解壓縮器
async function gltfLoader(){
  if(!GLTFLoaderC){const [g,m]=await Promise.all([import('three/addons/loaders/GLTFLoader.js'),import('three/addons/libs/meshopt_decoder.module.js')]);
    await m.MeshoptDecoder.ready;GLTFLoaderC=g.GLTFLoader;GLTFLoaderC.meshopt=m.MeshoptDecoder;}
  return new GLTFLoaderC().setMeshoptDecoder(GLTFLoaderC.meshopt);}
// 啟動時要用的檔案先一起下載，輪到它時再解開（一個載完才載下一個，網路慢的人要等很久）
const PULL=new Map();
function pull(name){let p=PULL.get(name);if(!p){p=fetch(`models/${name}.glb`,{cache:'no-cache'}).then(r=>r.ok?r.arrayBuffer():null);   // no-cache：每次跟伺服器確認，換了模型檔重整就看得到
  p.catch(()=>{});PULL.set(name,p);}return p;}
async function pulled(name){const p=pull(name);PULL.delete(name);return p;}
function modelKey(fileName){
  const n=fileName.toLowerCase();
  if(n.includes('player'))return 'char_player';
  if(n.includes('mori'))return 'char_mori';
  if(n.includes('pip'))return 'char_pip';
  if(n.includes('vega')||n.includes('null'))return 'char_vega';
  if(n.includes('juno'))return 'char_juno';
  if(n.includes('lulu'))return 'char_lulu';
  if(n.includes('pom'))return 'char_pom';
  return null;}
async function loadGLB(key,buf){
  const ld=await gltfLoader();
  const gltf=await new Promise((res,rej)=>ld.parse(buf,'',res,rej));fixVertexColors(gltf.scene);
  const info=CHAR_INFO[key];
  const o=info.who==='player'?P:NPCS.find(n=>n.id===info.who);
  attachGLB(o,gltf,info);}
function attachGLB(o,gltf,info){
  if(o.rig)o.g.remove(o.rig);
  const rig=new THREE.Group();o.g.add(rig);o.rig=rig;
  const body=new THREE.Group();body.position.y=0.32;rig.add(body);          // 飄在半空中
  const model=gltf.scene;body.add(model);
  const mats=[];
  model.traverse(c=>{if(c.isMesh){c.castShadow=true;c.receiveShadow=true;c.frustumCulled=false;
    (Array.isArray(c.material)?c.material:[c.material]).forEach(m=>mats.push(m));}});
  // 表情貼片：放在頭的正前方，再掛到 head 骨頭上，點頭、歪頭時會跟著動
  model.updateMatrixWorld(true);
  const holder=new THREE.Object3D();holder.position.set(0,info.hz,0);model.add(holder);holder.updateMatrixWorld(true);
  // 主角的托盤掛點：麻糬版叫 tray_anchor，v6 叫 socket_tray
  const anchor=o===P?(info.anchor||[]).map(n=>model.getObjectByName(n)).find(Boolean)||null:null;
  // 新版（麻糬版、v6）模型臉是空白的：依模型的頭型量出臉的位置再貼表情（mochiFace）。模型裡有名稱含 mochi 的物件就算新版
  let mochi=!!anchor;model.traverse(c=>{if(/mochi/i.test(c.name))mochi=true;if(c.isMesh&&(Array.isArray(c.material)?c.material:[c.material]).some(m=>BODY_MAT.test(m.name||'')))mochi=true;});
  const fopt={eye:'#2c2a36',blush:true,...(info.face||{})};
  let face=null;if(mochi){try{face=mochiFace(model,fopt);}catch(e){console.warn('表情位置',e);}}
  if(!face)face=facePlane(holder,info.r,fopt);
  const hb=model.getObjectByName('head');if(hb)hb.attach(holder);
  const mixer=new THREE.AnimationMixer(model);
  const acts={};
  // 設定檔的動作可以是一個名稱，或好幾個名稱（輪流播，例如 Juno 畫畫／後退欣賞／思考）；模型裡沒有的動作就跳過
  const vars={};
  for(const [k,v] of Object.entries(info.clips)){
    const list=(Array.isArray(v)?v:[v]).map(n=>THREE.AnimationClip.findByName(gltf.animations,n)).filter(Boolean).map(c=>mixer.clipAction(c));
    if(!list.length)continue;acts[k]=list[0];if(list.length>1)vars[k]=list;
    if(ONE_SHOT.includes(k))list.forEach(a=>{a.setLoop(THREE.LoopOnce);a.clampWhenFinished=true;});}
  const g={mixer,acts,vars,cur:null,curK:null,varAt:0,lock:false};
  mixer.addEventListener('finished',()=>{g.lock=false;});
  Object.assign(o,{body,head:new THREE.Object3D(),face,float:0,feet:[],glb:g,glbModel:model,glbInfo:info});
  if(o.cprops&&o.cprops.model!==model){Object.values(o.cprops.items).forEach(it=>it.m.removeFromParent());o.cprops=null;}
  setupCharProps(o);
  if(o===P){P.anchor=anchor||null;
    if(anchor){P.g.add(P.tray);P.tray.rotation.set(0,0,0);}   // 托盤不跟身體傾斜：每幀照掛點位置擺（followTrays）
    else{P.body.add(P.tray);P.tray.position.set(0,0.92,0.92);}
    P.glbMats=mats;P.gmat={opacity:0.94,emissiveIntensity:0.22};dressTrays();renderTray();}
  playClip(o,'idle');}
// 新版模型的身體材質名稱（麻糬版 Mochi／Ivory，Mori v3、主角 v7 叫 body）：用來找臉的位置、判斷是不是新版
const BODY_MAT=/mochi|ivory|^body$/i;
/* 角色手上的道具（model-config.js 的 props／propStates／table）：依目前播的動作，把道具掛到模型的掛點、放到小桌上或收起來。
   只在換動作時搬一次，不每幀重掛。道具模型還沒載好時先跳過，載好後（swapSmall）再補上 */
function setupCharProps(o){const info=o.glbInfo,model=o.glbModel;if(!info||!model)return;setupStation(o);if(!info.props||o.cprops&&o.cprops.model===model)return;
  if(o.cprops)Object.values(o.cprops.items).forEach(it=>it.m.removeFromParent());
  const items={};
  for(const [k,c] of Object.entries(info.props)){const src=PROP_LIB[c.file],sock=model.getObjectByName(c.socket);if(!src||!sock)continue;
    const m=src.clone(true);m.traverse(x=>{x.userData.noPick=true;if(x.isMesh)x.castShadow=false;});items[k]={m,sock};}
  if(!Object.keys(items).length)return;
  o.cprops={model,items,clip:null};
  // 小桌：放在角色家旁邊的地上（不掛在角色身上），桌面高度看模型裡的 tabletop_height
  const T=info.table;if(T&&PROP_LIB[T.file]&&!o.ctable){const L=PROP_LIB[T.file];
    const x=o.home[0]+T.at[0]*MS,z=o.home[2]+T.at[1]*MS,t=L.clone(true);t.position.set(x,heightAt(x,z),z);t.rotation.y=(T.ry||0)*DEG;scene.add(t);
    let th=0.66;L.traverse(q=>{if(q.userData.tabletop_height!=null)th=q.userData.tabletop_height;});
    addCol(x,z,0.35,0.35,th+0.1);o.ctable={g:t,top:new THREE.Vector3(x,t.position.y+th,z),near:T.near||3};}}
/* 工作台（model-config.js 的 station，Pip 的揉麵桌）：固定擺在家旁邊的地上，桌上放麵糰、桌邊放碗。
   角色在家（near 內）且主角不在身邊時面向桌子播 station.clip，別的地方忙碌改成站著；麵糰跟著手往下壓變扁 */
function setupStation(o){const S=o.glbInfo&&o.glbInfo.station;if(!S||o.station||!PROP_LIB[S.file])return;
  const a=(S.face||0)*DEG,fx=Math.sin(a),fz=Math.cos(a),rx=-fz,rz=fx;   // 面向的方向、右手邊方向
  const put=(file,x,z,y)=>{const m=PROP_LIB[file].clone(true);m.traverse(q=>{q.userData.noPick=true;});m.position.set(x,y,z);m.rotation.y=a;scene.add(m);return m;};
  const hx=o.home[0],hz=o.home[2],bx=hx+fx*S.ahead,bz=hz+fz*S.ahead,by=heightAt(bx,bz);
  const bench=put(S.file,bx,bz,by);let top=0.675;PROP_LIB[S.file].traverse(q=>{if(q.userData.worktop_height!=null)top=q.userData.worktop_height;});
  const bb=new THREE.Box3().setFromObject(bench);addCol(bx,bz,(bb.max.x-bb.min.x)/2,(bb.max.z-bb.min.z)/2,top+0.1);
  const ty=by+top,st={g:bench,face:a,stand:[hx,hz],near:S.near||0.7,clip:S.clip,top:ty,sq:0,lo:null,hi:null};
  if(S.dough&&PROP_LIB[S.dough.file]){const d=S.dough.ahead??S.ahead;st.dough=put(S.dough.file,hx+fx*d,hz+fz*d,ty);st.dough.rotation.y=a+0.4;st.squash=S.dough.squash||0.15;}
  if(S.side&&PROP_LIB[S.side.file])st.bowl=put(S.side.file,bx+rx*S.side.side,bz+rz*S.side.side,ty);
  o.station=st;}
function atStation(n){const S=n.station;if(!S)return false;
  return Math.hypot(n.pos[0]-S.stand[0],n.pos[2]-S.stand[1])<S.near&&Math.hypot(pos.x-n.pos[0],pos.z-n.pos[2])>2.8;}
// 揉麵：手越往下，麵糰越扁（自動量手的最高、最低點，不用知道動作細節）
const _hv=new THREE.Vector3();
function stationTick(n,dt){const S=n.station;if(!S||!S.dough)return;
  if(S.model!==n.glbModel){S.model=n.glbModel;S.hands=['socket_hand_L','socket_hand_R'].map(k=>S.model.getObjectByName(k)).filter(Boolean);}   // 換過模型就重新找手
  const on=n.glb&&n.glb.cur&&n.glb.cur.getClip().name===S.clip&&S.hands.length;let t=0;
  if(on){let y=0;S.hands.forEach(h=>{h.getWorldPosition(_hv);y+=_hv.y;});y/=S.hands.length;
    S.lo=S.lo==null?y:Math.min(y,S.lo+dt*0.05);S.hi=S.hi==null?y:Math.max(y,S.hi-dt*0.05);
    if(S.hi-S.lo>0.01)t=(S.hi-y)/(S.hi-S.lo);}else S.lo=S.hi=null;
  S.sq+=(t-S.sq)*Math.min(1,dt*12);const k=S.squash*S.sq;S.dough.scale.set(1+k*0.6,1-k,1+k*0.6);}
// 揉麵時每隔一段時間停下來擦汗（model-config.js 的 pause，播一次 clips.pause 再回去揉）
function npcPause(n){const Z=n.glbInfo&&n.glbInfo.pause,g=n.glb;if(!Z||!g.acts.pause||g.lock)return;
  if(g.cur&&g.cur.getClip().name===Z.during){const [a,b]=Z.every||[10,18];
    if(!n.pauseAt)n.pauseAt=time+a+Math.random()*(b-a);else if(time>n.pauseAt){n.pauseAt=0;oneShot(n,'pause');}}
  else n.pauseAt=0;}
function charPropState(o){const C=o.cprops;if(!C||!o.glb)return;const name=o.glb.cur?o.glb.cur.getClip().name:'';if(name===C.clip)return;C.clip=name;
  const S=o.glbInfo.propStates||{},st={...(S.default||{}),...(S[name]||{})},tb=o.ctable;
  const nearT=tb&&Math.hypot(o.pos[0]-tb.top.x,o.pos[2]-tb.top.z)<tb.near;const onT=[];
  for(const [k,it] of Object.entries(C.items)){const mode=st[k]||'hand',m=it.m;
    if(mode==='hand'){if(m.parent!==it.sock)it.sock.add(m);m.position.set(0,0,0);m.rotation.set(0,0,0);m.scale.set(1,1,1);m.visible=true;}
    else if(mode==='table'&&nearT){const ws=it.sock.getWorldScale(new THREE.Vector3());(VISIT.room?.scene||scene).add(m);
      m.position.copy(tb.top);m.rotation.set(0,(o.glbInfo.table.ry||0)*DEG,0);m.scale.copy(ws);m.visible=true;onT.push(m);}
    else m.visible=false;}
  // 茶托的原點在上表面、茶杯在杯底：放上桌後量整組最低點，整組抬到剛好貼著桌面，茶托才不會陷進桌面
  if(onT.length){const b=new THREE.Box3();onT.forEach(m=>{m.updateMatrixWorld(true);b.expandByObject(m);});const dy=tb.top.y-b.min.y;onT.forEach(m=>m.position.y+=dy);}}
// 手上道具冒蒸氣（Mori 喝茶時茶杯冒煙）：設定在 model-config.js 的 steam
function propSteam(o,dt){const C=o.cprops,S=o.glbInfo&&o.glbInfo.steam;if(!C||!S||C.clip!==S.clip)return;const it=C.items[S.prop];if(!it||!it.m.visible)return;
  if((C.steamT=(C.steamT||0)-dt)>0)return;C.steamT=0.45+Math.random()*0.3;
  const v=it.m.getWorldPosition(new THREE.Vector3()),m=new THREE.Mesh(steamG,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.3,depthWrite:false}));
  m.position.set(v.x+(Math.random()-0.5)*0.06,v.y+(S.dy||0.18),v.z+(Math.random()-0.5)*0.06);m.userData.noPick=true;(VISIT.room?.scene||scene).add(m);
  fx.push({o:m,t:0,life:1.2,vy:0.25+Math.random()*0.15,delay:0,grow:true,sc:0.3,op:0.35});}
function playClip(o,k,force){
  const g=o.glb;if(!g)return;
  if(g.vars[k]&&(g.curK!==k||k!=='walk'&&time>g.varAt)){   // 走路只在每段開始時換，避免走到一半手上的東西突然出現
  const L=g.vars[k],c=L.filter(a=>a!==g.acts[k]);   // 輪流播：每 8～14 秒換一個
    if(g.curK===k||Math.random()<0.5)g.acts[k]=c[Math.floor(Math.random()*c.length)];g.varAt=time+8+Math.random()*6;}
  g.curK=k;
  const a=g.acts[k]||g.acts.idle;if(!a)return;
  if(g.cur===a&&!force)return;
  a.reset().play();if(g.cur&&g.cur!==a)g.cur.crossFadeTo(a,0.25,false);g.cur=a;}
function oneShot(o,k){if(!o.glb||!o.glb.acts[k])return;o.glb.lock=true;playClip(o,k,true);}

// 模型存在瀏覽器裡，下次打開自動載入
const modelDB={
  open(){return this.p||(this.p=new Promise((res,rej)=>{const r=indexedDB.open('dl-models',1);
    r.onupgradeneeded=()=>r.result.createObjectStore('m');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);}));},
  async put(k,v){const db=await this.open();return new Promise((res,rej)=>{const t=db.transaction('m','readwrite');t.objectStore('m').put(v,k);t.oncomplete=res;t.onerror=()=>rej(t.error);});},
  async all(){const db=await this.open();return new Promise((res,rej)=>{const out={};const rq=db.transaction('m').objectStore('m').openCursor();
    rq.onsuccess=()=>{const c=rq.result;if(c){out[c.key]=c.value;c.continue();}else res(out);};rq.onerror=()=>rej(rq.error);});}};
$('modelBtn').addEventListener('click',()=>$('modelFile').click());
$('modelFile').addEventListener('change',async e=>{
  const ok=[],bad=[];
  for(const f of e.target.files){
    const key=modelKey(f.name);
    if(!key){bad.push(f.name);continue;}
    try{const buf=await f.arrayBuffer();await loadGLB(key,buf);ok.push(CHAR_INFO[key].who==='player'?_t('主角'):NPCS.find(n=>n.id===CHAR_INFO[key].who).name);
      try{await modelDB.put(key,buf);}catch(err){}}
    catch(err){console.error(err);bad.push(f.name);}}
  e.target.value='';
  if(ok.length)toast(_t('已換成精緻模型：')+ok.join(_t('、')));
  if(bad.length)toast(_t('沒辦法載入：')+bad.join(_t('、'))+_t('（檔名要包含 player、mori、pip、vega、juno、lulu 或 pom）'));});
// 啟動時自動載入：先找專案的 models/ 資料夾，找不到的角色再用瀏覽器裡記住的檔案
const charsUp=(async()=>{
  Object.values(CHAR_INFO).forEach(c=>pull(c.files[0]));
  let saved={};try{saved=await modelDB.all();}catch(err){}
  for(const key of Object.keys(CHAR_INFO)){let done=false;
    for(const f of CHAR_INFO[key].files||[key]){
      try{const buf=await pulled(f);if(buf){await loadGLB(key,buf);done=true;break;}
      }catch(err){console.warn('角色模型',f,err);}}
    OPEN.n++;if(done)continue;
    try{if(saved[key])await loadGLB(key,saved[key]);}catch(err){console.warn('saved model',key,err);}
  }})();


/* ---------- 建築與道具模型（models/ 裡的 bld_*.glb 與道具 GLB） ---------- */
// 有檔案就把程式畫的建築換成模型；缺檔或載入失敗就保留原本的樣子。
// 建築的門、百葉窗、吊牌、風向標、觀星塔圓頂由 movable.js 負責；擺放點放上獨立的道具 GLB（盆栽依季節換 _ss／_aw）。
Parts.init(THREE);
const PROP_FILES=MC.PROPS;   // 道具清單在 model-config.js
function seasonKey(){return CLOCK.season>=2?'aw':'ss';}   // 春夏 ss、秋冬 aw
async function fetchGLTF(name){
  const ld=await gltfLoader();
  const buf=await pulled(name);if(!buf)return null;
  return new Promise((res,rej)=>ld.parse(buf,'',res,rej)).then(g=>{fixVertexColors(g.scene);return g;});}
// Blender 匯出時若多了一層空白的顏色屬性，GLB 會有 COLOR_0（全白）和 COLOR_1（真正的顏色）；
// 遊戲只讀 COLOR_0，所以整棟變白。遇到這種情況改用 COLOR_1。
function fixVertexColors(root){root.traverse(o=>{const g=o.isMesh&&o.geometry;if(!g||!g.attributes.color_1)return;
  const c=g.attributes.color;let white=true;
  if(c)for(let i=0;i<c.count&&white;i+=Math.max(1,c.count>>8))if(c.getX(i)<0.99||c.getY(i)<0.99||c.getZ(i)<0.99)white=false;
  if(white){g.setAttribute('color',g.attributes.color_1);g.deleteAttribute('color_1');
    (Array.isArray(o.material)?o.material:[o.material]).forEach(m=>{if(!m.vertexColors){m.vertexColors=true;m.needsUpdate=true;}});}});}
// 開陰影；本來就半透明的東西（玻璃、道具的接觸陰影）不參與淡出，不然淡出程式會把它們變成不透明
function prepModel(root){root.traverse(o=>{if(!o.isMesh)return;o.castShadow=true;o.receiveShadow=true;
  if((Array.isArray(o.material)?o.material:[o.material]).some(m=>m.transparent)){o.userData.noFade=true;o.castShadow=false;}});return root;}
function matsOf(root){const out=new Set();root.traverse(o=>{if(o.isMesh)(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>out.add(m));});return [...out];}
// 名稱是 Glow_ 開頭的發光材質：晚上更亮
function addGlow(mats,list=GLOW_M){mats.forEach(m=>{if(m.name&&m.name.startsWith('Glow_')&&m.emissive){list.push(list===GLOW_M?[m,m.emissiveIntensity*0.6,1.4]:m);}});}
// 換季後重新整理淡出用的材質清單（新放上的盆栽也要能淡出）
function refreshFader(f){const has=new Set(f.mats);f.g.traverse(o=>{if(o.isMesh&&o.material&&!o.userData.noFade&&!has.has(o.material)){o.material=o.material.clone();f.mats.push(o.material);has.add(o.material);}});}
function bldSeason(){const k=seasonKey();if(k===BLDS.season)return;BLDS.season=k;
  for(const b of GLB_BLD){Parts.setSeason(b.root,PROP_LIB,k);prepModel(b.root);if(b.fader)refreshFader(b.fader);}}
// 把建築模型裡「正面」的三角形另外切成一組（模型整棟合成一個網格，沒辦法單獨淡出正面）。
// test(x,y,z) 用建築本身的座標，三個頂點都符合就歸到正面那組。回傳那一組（可以拿去淡出）
function splitFront(root,test){
  const box=new THREE.Group();root.add(box);root.updateMatrixWorld(true);
  const inv=new THREE.Matrix4().copy(root.matrixWorld).invert(),M=new THREE.Matrix4(),v=new THREE.Vector3();
  const meshes=[];root.traverse(o=>{if(!o.isMesh)return;for(let q=o;q&&q!==root;q=q.parent)if(q.userData.move||q.userData.prop)return;meshes.push(o);});
  for(const m of meshes){
    const g=m.geometry,pa=g.attributes.position;if(!pa)continue;
    M.multiplyMatrices(inv,m.matrixWorld);
    const idx=g.index?g.index.array:[...Array(pa.count).keys()];
    const keep=[],front=[];
    for(let i=0;i<idx.length;i+=3){let ok=true;
      for(let k=0;k<3&&ok;k++){v.fromBufferAttribute(pa,idx[i+k]).applyMatrix4(M);ok=test(v.x,v.y,v.z);}
      (ok?front:keep).push(idx[i],idx[i+1],idx[i+2]);}
    if(!front.length)continue;
    const g2=new THREE.BufferGeometry();for(const k in g.attributes)g2.setAttribute(k,g.attributes[k]);
    g2.setIndex(front);g.setIndex(keep);g2.computeBoundingSphere();g2.computeBoundingBox();g.computeBoundingSphere();
    const fm=new THREE.Mesh(g2,m.material);fm.castShadow=m.castShadow;fm.receiveShadow=m.receiveShadow;
    fm.matrixAutoUpdate=false;fm.matrix.copy(M);box.add(fm);}
  return box;}
// 把一棟程式畫的建築換成 GLB。b = BLD 裡的項目（位置、方向照舊）；opt.pos／opt.ry 直接指定位置
async function swapBuilding(b,name,opt={}){
  const gltf=await fetchGLTF(name);if(!gltf)return null;
  const root=gltf.scene;const old=b&&b.g;
  if(old){root.position.copy(old.position);root.rotation.copy(old.rotation);}
  if(opt.pos)root.position.set(...opt.pos);if(opt.ry!=null)root.rotation.y=opt.ry;
  if(opt.noPick)root.userData.noPick=true;
  scene.add(root);
  Parts.setupBuilding(root);
  Parts.spawnProps(root,PROP_LIB,BLDS.season);
  prepModel(root);
  if(opt.before)opt.before(root);
  root.updateMatrixWorld(true);
  // 地上的盆栽、木箱擋路
  for(const s of root.userData.spots||[]){const p=s.getWorldPosition(new THREE.Vector3());if(p.y-root.position.y<0.3)addCol(p.x,p.z,0.28,0.28,1.2);}
  if(old){old.removeFromParent();const i=FADERS.findIndex(f=>f.g===old);if(i>=0)FADERS.splice(i,1);}
  (b&&b.cols||[]).forEach(c=>c.h=-1);       // 舊造型才有的東西，碰撞一起拿掉
  let fader=null;
  if(opt.fade!==false){addFader(root);fader=FADERS.at(-1);if(opt.zone)fader.zone=opt.zone;if(opt.min!=null)fader.min=opt.min;}
  addGlow(fader?fader.mats:matsOf(root));
  GLB_BLD.push({root,fader,name});
  return root;}

const inCafe=v=>Math.abs(v.x)<5.4&&v.z<-2.7&&v.z>-10.4;   // 玩家在咖啡店裡
const townUp=(async()=>{
  BLDS.season=seasonKey();
  const L=MC.LANDMARKS,FAR=[L.deck.file,L.lighthouse.file,L.windmill.file,L.pond.file];OPEN.all=PROP_FILES.length+MC.BUILDINGS.length+FAR.length+Object.keys(CHAR_INFO).length;
  // 1. 道具
  const props=PROP_FILES.map(async n=>{try{const g=await fetchGLTF(n);if(g)PROP_LIB[n]=prepModel(g.scene);}catch(e){console.warn('道具模型',n,e);}OPEN.n++;});
  [...MC.BUILDINGS.map(c=>c.file),...FAR].forEach(pull);
  await Promise.all(props);
  try{swapCafeInside();}catch(e){console.warn('咖啡店擺設模型',e);}
  try{swapSmall();}catch(e){console.warn('小東西模型',e);}
  // 路燈：換成 lantern_post，燈罩晚上會亮
  if(PROP_LIB.lantern_post){addGlow(matsOf(PROP_LIB.lantern_post),LAMP_M);
    LAMP_G.forEach(L=>{const m=PROP_LIB.lantern_post.clone(true);m.position.set(L.x,0,L.z);m.rotation.y=Math.atan2(-L.x,-L.z);scene.add(m);L.g.removeFromParent();});}
  // 廣場長椅（模型的座位朝 +Z，原本的長椅朝 −Z，所以轉半圈）
  if(PROP_LIB.bench){const m=PROP_LIB.bench.clone(true);m.position.copy(BENCH.g.position);m.rotation.y=BENCH.g.rotation.y+Math.PI;m.scale.setScalar(1.2);scene.add(m);BENCH.g.removeFromParent();}
  // 2. 建築（一棟一棟載，檔案比較大）。檔名、位置在 model-config.js 的 BUILDINGS；這裡只放各棟額外要做的事
  const BLD_HOOKS={
    // 咖啡店一樓：原點在正面邊緣中央，放在 z=−3，後牆內側剛好在 −9.7（原本後牆上的擺設不會陷進牆裡）
    bld_cafe:[{fade:false},r=>{
      cafeShell.removeFromParent();
      cafeWallL.position.x=1.5;cafeWallR.position.x=-1.0;   // 模型的後牆在 x=±3 有窗，把招牌、杯架、黑板往中間挪
      [-1.6,1.6].forEach(x=>addCol(x,-3.15,0.42,0.25,3.6));  // 拱門之間的柱子
      [-4.75,4.75].forEach(x=>addCol(x,-3.15,0.3,0.25,3.6));
      // 正面牆（含拱門、遮陽棚、壁燈）會擋住店裡的櫃台：切出來，玩家走進店裡時和二樓一起淡出
      const front=splitFront(r,(x,y,z)=>z>-0.42&&y>0.21);
      addFader(front);Object.assign(FADERS.at(-1),{zone:inCafe,min:0.12});addGlow(FADERS.at(-1).mats);}],
    // 咖啡店二樓與屋頂：玩家走進店裡就淡出；點擊會穿過它，才點得到店裡的東西
    // 二樓好幾層牆疊在一起，半透明還是會擋住，所以進店時整個淡到看不見（min:0）
    bld_cafe_upper:[{noPick:true,zone:inCafe,min:0,
      before:r=>sign([_t('小小儀式咖啡')],640,196,'#f4ecdc','#4b3d30',96,1.46,0.44,0,4.47,0.1,0,r)}],
    bld_bakery:[{},r=>{CRATES.g.removeFromParent();CRATES.col.h=-1;}]};   // 模型門口自己有一箱麵包
  for(const c of MC.BUILDINGS){const [opt,after]=BLD_HOOKS[c.file]||[];OPEN.n++;
    try{const o={...(opt||{})};if(c.pos)o.pos=c.pos;if(c.ry!=null)o.ry=c.ry*DEG;
      const r=await swapBuilding(c.at?BLD[c.at]:null,c.file,o);if(!r)continue;
      if(after)after(r);
      if(c.smoke){const p=r.localToWorld(new THREE.Vector3(...c.smoke));SMOKE.forEach(s=>s.o.copy(p));}}   // 炊煙改從模型的煙囪冒出
    catch(e){console.warn('建築模型',c.file,e);}}
  // 3. 外圈的地標與場景物件（缺檔就保留程式畫的）
  try{await swapLandmarks();}catch(e){console.warn('地標模型',e);}
})();

// 複製一個道具模型放到 parent 裡（座標是 parent 自己的座標）；沒有這個模型就回傳 null
function putProp(name,x,y,z,ry=0,parent=scene,shadow=true){const L=PROP_LIB[name];if(!L)return null;
  const m=L.clone(true);m.position.set(x,y,z);m.rotation.y=ry;if(!shadow)m.traverse(o=>{if(o.isMesh)o.castShadow=false;});parent.add(m);return m;}
// 托盤、杯子、收集物、裝飾換成模型；缺哪個就保留哪個程式畫的
function swapSmall(){
  MC.GLOW_PROPS.forEach(n=>{if(PROP_LIB[n])addGlow(matsOf(PROP_LIB[n]));});
  dressTrays();
  const D=MC.DECO;
  // 燈串：模型是沿 +x 的一段（長度見設定檔），依每段的長度拉長、轉向
  if(PROP_LIB[D.stringLights.file]){lightsGroup.children.forEach(o=>o.visible=false);
    LIGHT_RUNS.forEach(([a,b])=>{const dx=b[0]-a[0],dz=b[2]-a[2];const m=putProp(D.stringLights.file,a[0],a[1],a[2],-Math.atan2(dz,dx),lightsGroup,false);m.scale.x=Math.hypot(dx,dz)/D.stringLights.length;});}
  // 星光石燈（廣場四角）
  if(PROP_LIB[D.starLamp.file]){const pts=stoneLamps.children.filter(o=>!o.userData.spin).map(o=>o.position.clone());stoneLamps.children.forEach(o=>o.visible=false);
    pts.forEach(p=>putProp(D.starLamp.file,p.x,0,p.z,Math.atan2(-p.x,-p.z),stoneLamps));}
  // 落葉花環：模型背面在 z≈0；原本的位置被模型轉角柱子的藤蔓擋住，改掛在門左邊的柱子上
  if(PROP_LIB[D.wreath.file]){wreath.children.forEach(o=>o.visible=false);wreath.position.set(...D.wreath.pos);wreath.scale.setScalar(D.wreath.scale);putProp(D.wreath.file,0,0,0,0,wreath,false);}
  // 羽毛風鈴：模型從頂端往下掛，整串一起搖
  if(PROP_LIB[D.chime.file]){chime3.children.forEach(o=>o.visible=false);const m=putProp(D.chime.file,0,D.chime.y,0,0,chime3,false);chime3.userData.fe=[m];}
  reskinItems();renderTray();carryKey=null;
  [P,...NPCS].forEach(o=>{if(o.glbInfo)setupCharProps(o);});}   // 角色先載好、道具後到時補掛手上的道具
// 咖啡店裡的擺設換成模型（位置在 model-config.js 的 CAFE_INSIDE）；缺哪個就保留哪個程式畫的
function swapCafeInside(){const CF=MC.CAFE_INSIDE;
  // key＝CI 裡對應的程式畫版本；有模型就把它藏起來
  const swap=(key,parent=cafe)=>{const c=CF[key];const m=putProp(c.file,...c.pos,(c.ry||0)*DEG,parent);if(m&&CI[key])CI[key].visible=false;return m;};
  const swapList=key=>{const c=CF[key];if(!PROP_LIB[c.file])return false;c.list.forEach(p=>putProp(c.file,...p.pos,(p.ry||0)*DEG,cafe));CI[key].visible=false;return true;};
  ['counter','pastry','grinder','tops','table'].forEach(k=>swap(k));
  swapList('stools');
  if(PROP_LIB[CF.sconce.file]){addGlow(matsOf(PROP_LIB[CF.sconce.file]),LAMP_M);swapList('sconce');}
  showCase();swap('shelf',cafeWallL);
  // 黑板：板面在模型高度 0.2～1.1，右下角本來就有畫，字寫在左上，背景透明
  {const m=swap('chalk',cafeWallR);
   if(m){const t=sign([_t('今日推薦'),_t('燕麥拿鐵')],256,180,'rgba(0,0,0,0)','#f3ead8',46,0.62,0.44,-0.22,0.82,0.095,0,m);t.material.transparent=true;}}
  // 咖啡機：放在檯面上；要沖咖啡時閃的提示燈移到機器頂上
  if(putProp(CF.espresso.file,...CF.espresso.pos,0,machine)){machBody.visible=false;beacon.position.y=CF.espresso.beaconY;}
  // 門口的立牌：前面那片板子往後斜，字貼在上面
  if(PROP_LIB[CF.aframe.file]){const g=CI.aframe;g.children.slice().forEach(o=>o.visible=false);putProp(CF.aframe.file,0,0,0,0,g);
    const t=sign([_t('咖啡'),_t('往這裡')],256,320,'#2f3b33','#f3ead8',60,0.62,0.78,0,0.7,0.175,0,g);t.rotation.x=CF.aframe.tilt;}
  // 開店牌：模型的板子掛在柱子右邊；改成繞板子中心轉半圈（和原本一樣），正面「準備中」、背面「營業中」
  const OS=CF.openSign;
  if(PROP_LIB[OS.file]){const m=putProp(OS.file,0,0,0,0,signG);
    signG.children.forEach(o=>{if(o!==m)o.visible=false;});
    const flip=m.getObjectByName(OS.flip);
    const piv=new THREE.Group();piv.position.set(...OS.pivot);m.add(piv);
    if(flip){piv.add(flip);flip.position.set(0,OS.flipY-OS.pivot[1],0);}
    const face=(txt,c,b,z,r)=>{const f=new THREE.Mesh(new THREE.PlaneGeometry(0.5,0.28),new THREE.MeshStandardMaterial({map:textTex([txt],256,144,'#f4ecdc',c,64,b),roughness:0.9}));f.position.set(0,0,z);f.rotation.y=r;piv.add(f);};
    face(_t('準備中'),'#8a6242','#c9b28c',0.045,0);face(_t('營業中'),'#5f8466','#8fae92',-0.045,Math.PI);
    piv.rotation.y=OPEN_SIGN.board.rotation.y;OPEN_SIGN.board=piv;}
}
// 路牌模型：板子在 1.0～1.5 m 高，正反面都貼上字
function signPost(text,x,z,ry,parent=scene){const m=putProp('sign_post',x,0,z,ry,parent);if(!m)return null;
  Parts.spawnProps(m,PROP_LIB,BLDS.season);prepModel(m);
  for(const [zz,r] of [[0.155,0],[-0.075,Math.PI]])sign([text],320,96,'#f4ecdc','#5b4a3a',46,0.86,0.28,-0.03,1.24,zz,r,m);
  return m;}
const _v3=new THREE.Vector3();
async function swapLandmarks(){
  // 觀景台：木棧道、兩盞燈籠、望遠鏡、長椅、入口路牌
  const L=MC.LANDMARKS;   // 檔名與位置在 model-config.js
  const deck=await swapBuilding(null,L.deck.file,{pos:[0,0,0],ry:0,fade:false});
  if(deck){DECK.g.add(deck);DECK.base.removeFromParent();}
  if(PROP_LIB[L.deck.lantern]){addGlow(matsOf(PROP_LIB[L.deck.lantern]),LAMP_M);
    [DECK.hw,-DECK.hw].forEach(v=>putProp(L.deck.lantern,DECK.len-0.15,0.08,v,0,DECK.g));DECK.lamps.removeFromParent();}
  if(putProp(L.deck.telescope,DECK.len-0.9,0.08,0,Math.PI/2,DECK.g))DECK.scope.removeFromParent();
  if(putProp(L.deck.bench,DECK.bench.position.x,0.08,0,DECK.bench.rotation.y+Math.PI,DECK.g))DECK.bench.removeFromParent();
  {const [sx,sz,ry]=DECK.signAt;if(signPost(_t('雲邊觀景台'),sx,sz,ry))DECK.sign.forEach(o=>o.removeFromParent());}
  // 遠方的燈塔：換掉本體，雲海和光暈留著（燈塔群組本身放大 1.35 倍）
  const lh=await swapBuilding(null,L.lighthouse.file,{pos:[0,0,0],ry:0,fade:false,noPick:true});
  if(lh){LH.model=lh;LH.g.add(lh);LH.body.removeFromParent();lh.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;}});}
  // 風車：位置方向照舊；葉片由 movable.js 轉（模型門口自己有推車、木桶和麻袋）
  if(await swapBuilding(MILL,L.windmill.file,{}))MILL.blades=null;
  // 池塘：模型的水面在高度 0，和地面一樣高會被地面蓋住，所以抬高 5 公分
  {const c=POND.g.position,d=L.pond.offset;await swapBuilding(POND,L.pond.file,{pos:[c.x+d[0],d[1],c.z+d[2]],ry:0,fade:false});}
  // 花田：每排 4 塊花圃（每塊 2.6 m 長），左右交錯翻面看起來比較自然
  const FL=L.field;
  if(FL.kinds.every(k=>PROP_LIB[FL.prefix+k])){const fg=new THREE.Group();fg.position.copy(FIELD.g.position);scene.add(fg);
    FIELD.rows.forEach(([z,k],ri)=>FL.dx.forEach((dx,i)=>putProp(FL.prefix+k,FL.x+dx,0,z,(ri+i)%2?Math.PI:0,fg,false)));
    FIELD.g.removeFromParent();FIELD.g=fg;const ms=new Set();fg.traverse(o=>{if(o.isMesh)[o.material].flat().forEach(m=>ms.add(m));});ms.forEach(m=>Alive.bend(m,{y0:0.18,y1:0.55,amp:0.24,n:4}));}   // 沿著花田走，花會讓一讓
  // 檸檬果園：檸檬箱、路牌
  {const o=ORCH.crate.position,c=L.lemonCrate;if(putProp(c.file,o.x+c.offset[0],c.offset[1],o.z+c.offset[2],c.ry*DEG))ORCH.crate.removeFromParent();}
  {const o=ORCH.sign.position,c=L.orchardSign;if(signPost(_t('檸檬果園'),o.x+c.offset[0],o.z+c.offset[1],c.ry*DEG))ORCH.sign.removeFromParent();}
  // 果園旁的小市集：賣檸檬的攤位，旁邊放木桶和麻袋
  {const c=L.market,[x,z]=M(...c.at);const st=putProp(c.file,x,0,z,c.ry*DEG);
   if(st){addCol(x,z,1.2,0.6,2.6);
     c.extras.forEach(e=>{const m=putProp(e.file,...e.pos,(e.ry||0)*DEG,st);if(m){m.getWorldPosition(_v3);addCol(_v3.x,_v3.z,0.32,0.32,0.8);}});}}
}


/* ---------- 客人在小鎮裡走動 ---------- */
const ROUTES={
  mori:[[4.9,9.6,6],[3.6,4.4,0],[0,3.0,0],[0,-1.8,6],[0,3.0,0],[-3.4,5.0,0],[-3.3,9.2,0],[-2,13.2,6],[0,11.3,0],[3.4,11.1,0],[13,13.7,0],[23.5,16.3,0],[29.16,20.17,9],[23.5,16.3,0],[13,13.7,0],[3.4,11.1,0]],
  pip:[[-9.2,-2.6,12],[-7,-0.8,0],[-3,-0.8,0],[-1.3,1.6,0],[-1.2,4.3,5],[-1.3,1.6,0],[-3,-0.8,0],[-9.8,0.8,0],[-16,2.3,0],[-21.5,3.9,7],[-16,2.3,0],[-9.8,0.8,0]],
  vega:[[11.4,-10.6,7],[10.2,-10.2,0],[10.2,-13.8,6],[10.2,-10.2,0],[12,-9.5,0],[12,-3.8,5],[12,-9.5,0]],
  juno:[[-10.3,16.6,8],[-11.2,18.7,0],[-12,19.4,9],[-11.2,18.7,0],[-7.5,15.3,0],[-3.4,11.6,6],[-7.5,15.3,0]],
  lulu:[[11.0,5.0,8],[9.2,3.0,0],[8.7,1.6,6],[9.2,3.0,0],[10.2,7.6,7]],
  pom:[[18.5,-2.5,4],[12.6,-1.4,0],[6,-1.4,0],[0,-1.6,3],[0,3,0],[3.6,4.4,0],[4.4,8.4,4],[3.6,4.4,0],[0,3,0],[0,-1.6,0],[6,-1.4,0],[12.6,-1.4,0]]};
for(const k in ROUTES)ROUTES[k]=MP(ROUTES[k]);   // 放大前的座標換算
function npcSync(n){n.g.position.set(n.pos[0],n.pos[1],n.pos[2]);if(n.sh)n.sh.position.set(n.pos[0],n.pos[1]+0.03,n.pos[2]);
  if(n.col){n.col.x=n.pos[0];n.col.z=n.pos[2];n.col.h=n.pos[1]+2.5;}
  if(n.top)n.top.set(n.pos[0],n.pos[1]+5,n.pos[2]);
  const px=pos.x-n.pos[0],pz=pos.z-n.pos[2],pd=Math.hypot(px,pz)||1,k=Math.min(gapOf('player',n.id)+0.05,pd);n.ip.set(n.pos[0]+px/pd*k,n.pos[1],n.pos[2]+pz/pd*k);}
// 客人在路上遇到時停下來聊兩句（台詞在 data.js 的 PAIR_TALK）。玩家在旁邊時不聊，客人會先跟玩家打招呼
const PAIR_CD={};let chatCD=8;
// 居民聊小鎮裝飾（台詞在 data.js 的 DECO_TALK／DECO_PAIR，買了才說）
function newsTalk(id){return id==='letter'?LETTER.news:id==='isle'?ISLE.news:id==='oven'?OVEN.news:id==='hue'?HUE.news:id==='bud'?BUD.news:id==='milk'?MILK.news:LIGHT.news[id]?LIGHT.news[id]:UP[id]?DECO_TALK[id]:null;}   // 舊信送到的消息也用同一套（id 是 letter）
function decoNews(n){if(NIGHT.on&&n.id==='mori')return '';   // Mori 晚上在睡覺
  const say=e=>{const t=newsTalk(e.id)?.[n.id];return t?.new||(typeof t==='string'?t:'');},e=NEWS.find(e=>DAY.n-e.day<2&&!e.told.includes(n.id)&&say(e));if(!e)return '';
  e.told.push(n.id);return say(e);}
// 不連續講同一句。只剩上次講過的那句時這次先跳過，同時把紀錄清掉，下次就能再講（只買一種裝飾時才不會講一次就再也不提）
function decoLine(n){const k=NIGHT.on?['night']:DAY.over||envT>0.8?['dusk','say']:['say'];
  const L=Object.keys(DECO_TALK).filter(id=>UP[id]).flatMap(id=>k.flatMap(k=>DECO_TALK[id][n.id]?.[k]||[])).filter(t=>t!==n.lastDeco);
  return n.lastDeco=L.length?pick(L):'';}
function npcChat(dt){chatCD-=dt;if(chatCD>0)return;
  const out=NPCS.filter(n=>n.state==='resident'&&npcOut(n)&&!n.order&&!n.say&&Math.hypot(pos.x-n.pos[0],pos.z-n.pos[2])>3);
  for(let i=0;i<out.length;i++)for(let j=i+1;j<out.length;j++){
    const a0=out[i],b0=out[j];if(Math.abs(a0.pos[1]-b0.pos[1])>0.5||Math.hypot(a0.pos[0]-b0.pos[0],a0.pos[2]-b0.pos[2])>gapOf(a0.id,b0.id)+0.7)continue;
    const [a,b]=a0.id<b0.id?[a0,b0]:[b0,a0],key=a.id+'+'+b.id,T=PAIR_TALK[key];if(!T||(PAIR_CD[key]||0)>time)continue;
    const DT=(DECO_PAIR[key]||[]).filter(t=>UP[t[0]]).map(t=>t.slice(1));   // 有買的裝飾才聊，大約一半的機會
    const [la,lb]=pick(DT.length&&Math.random()<0.5?DT:T);PAIR_CD[key]=time+90;chatCD=20;
    for(const [n,o] of [[a,b],[b,a]]){n.wait=Math.max(n.wait||0,6);n.faceTo=[o.pos[0],o.pos[2]];n.faceT=6;}
    say(a,la,4.4);setTimeout(()=>say(b,lb,3.8),1700);return;}}
/* 避讓：客人之間、客人和主角之間不重疊 */
// 照每個人的身體寬度（gapOf）保持距離：客人之間、客人和主角之間、還有來鎮上的 Faro
const PLAYER_MIN=1.05;   // 路太窄、真的過不去時，主角最多可以擠到離客人這麼近（公尺）
const crowd=()=>FARO&&FARO.here?[...NPCS,FARO]:NPCS;
const npcNear=(n,o)=>o!==n&&(o===FARO||npcOut(o))&&Math.abs(o.pos[1]-n.pos[1])<0.6;
const canStand=(x,z)=>Math.hypot(x,z)<=WALK_R||onDeck(x,z);
const inWall=(x,z,y)=>COL.some(b=>!b.npc&&y<b.h&&Math.abs(x-b.x)<b.hw+0.3&&Math.abs(z-b.z)<b.hd+0.3);
// 客人可以被推到（或繞到）這裡嗎：不掉下高台或樓梯、不走出島外、不進到房子或樹裡（本來就在裡面的不管）
const npcFree=(n,x,z)=>Math.abs(heightAt(x,z)-n.pos[1])<0.3&&(canStand(x,z)||!canStand(n.pos[0],n.pos[2]))&&(!inWall(x,z,n.pos[1])||inWall(n.pos[0],n.pos[2],n.pos[1]));
// 走路方向微調：前面有人擋住，就提早往旁邊偏（迎面時兩人都往自己的右手邊閃，像路上的行人一樣錯身）
function npcSteer(n,vx,vz){let sx=0,sz=0;const rx=-vz,rz=vx;   // (rx,rz)＝右手邊
  for(const o of crowd()){if(!npcNear(n,o))continue;
    const g=gapOf(n.id,o.id),ox=o.pos[0]-n.pos[0],oz=o.pos[2]-n.pos[2],od=Math.hypot(ox,oz);if(od>g+1.4||od<1e-3)continue;
    const ahead=(ox*vx+oz*vz)/od,lat=ox*rx+oz*rz;if(ahead<0.1||Math.abs(lat)>g+0.1)continue;   // 在後面，或照直走也碰不到
    const side=lat/od>0.15?-1:1;   // 對方在右邊就往左閃，其他情況往右閃
    const k=Math.min(1,(g+1.4-od)/1.4)*ahead*2;sx+=rx*side*k;sz+=rz*side*k;}
  const x=vx+sx,z=vz+sz,l=Math.hypot(x,z)||1;return [x/l,z/l];}
// 每幀最後把靠太近的客人輕輕推開：走路的那位讓，站著的不動（讓不開才換站著的讓）
function npcSeparate(dt){const C=crowd();
  C.forEach(n=>{n.blocked=0;});
  const go=(n,s,ux,uz,p)=>{const x=n.pos[0]+ux*p*s,z=n.pos[2]+uz*p*s;if(n===FARO||!npcFree(n,x,z))return false;n.pos[0]=x;n.pos[2]=z;n.pos[1]=heightAt(x,z);npcSync(n);return true;};
  for(let i=0;i<C.length;i++)for(let j=i+1;j<C.length;j++){const a=C[i],b=C[j];if(!npcOut(a)||!npcNear(a,b))continue;
    let dx=b.pos[0]-a.pos[0],dz=b.pos[2]-a.pos[2],d=Math.hypot(dx,dz);const g=gapOf(a.id,b.id);if(d>=g)continue;
    a.blocked=b.blocked=g;if(d<1e-3){dx=1;dz=0;d=1;}else{dx/=d;dz/=d;}
    const p=Math.min(g-d,dt*2.5),wa=a.walking===b.walking?0.5:a.walking?1:0;
    const A=wa>0&&go(a,-1,dx,dz,p*wa),B=wa<1&&go(b,1,dx,dz,p*(1-wa));
    if(!A&&wa>0)go(b,1,dx,dz,p*wa);if(!B&&wa<1)go(a,-1,dx,dz,p*(1-wa));}
  NPCS.forEach(n=>{n.blockT=n.blocked&&n.walking?(n.blockT||0)+dt:0;});}
// 主角碰到客人：隔著身體的寬度停住，正面撞上時順著旁邊繞過去（穿牆時可以直接穿過）。
// 路太窄繞不過去（觀景台、樓梯、店門口）時，按住方向一下下就能慢慢擠過去（SQ.k：0＝保持距離，1＝擠到最近）
const SQ={k:0,on:false,touch:false,t:0,w:0,x:0,z:0,mx:0,mz:0};
function playerVsNPC(p,dt,mx,mz,v){SQ.touch=false;SQ.mx=mx;SQ.mz=mz;
  for(const n of crowd()){if(n!==FARO&&!npcOut(n)||Math.abs(p.y-n.pos[1])>1.2||n===FARO&&LGT.s===5&&!SCN.on&&!n.pinned)continue;   // Faro 跟著走的時候是他讓
    const full=gapOf('player',n.id),dx=p.x-n.pos[0],dz=p.z-n.pos[2],d=Math.hypot(dx,dz);if(d>=full+0.05)continue;SQ.touch=true;
    if(d<1e-3){p.x+=0.05;continue;}const ux=dx/d,uz=dz/d,to=g=>{const s=Math.min(g-d,(speed+3)*dt);if(s<=0)return true;
      const into=v>0?-(mx*ux+mz*uz):0,slip=into>0.3?v*into*0.6*(mz*ux-mx*uz>=0?1:-1):0,x=p.x+ux*s-uz*slip,z=p.z+uz*s+ux*slip;
      if(p.y-heightAt(x,z)>0.35||!canStand(x,z)&&canStand(p.x,p.z))return false;p.x=x;p.z=z;return true;};   // 不把主角推下高台
    if(!to(full+(PLAYER_MIN-full)*SQ.k))to(PLAYER_MIN);}}
function squeezeStep(dt,want){   // want＝這一格想走多遠。每 0.3 秒看一次：碰著客人又幾乎沒有前進，就是被擋住了
  if(!(want>0&&SQ.touch)){SQ.on=false;SQ.t=SQ.w=0;SQ.x=pos.x;SQ.z=pos.z;}
  else{SQ.t+=dt;SQ.w+=want;if(SQ.t>0.3){if(Math.hypot(pos.x-SQ.x,pos.z-SQ.z)<SQ.w*0.35)SQ.on=true;SQ.t=SQ.w=0;SQ.x=pos.x;SQ.z=pos.z;}}
  SQ.k=SQ.on?Math.min(1,SQ.k+dt*3):Math.max(0,SQ.k-dt*1.2);}
// 居民現在該播哪個動作（模型沒有的就往下一個找，最後是 idle）：
// 走路 walk → 閒聊 chat → 有訂單 idle → 有送信委託 letter（Pom 找信）→ 黃昏與晚上 night（打瞌睡、望遠鏡、發光）→ 職業動作 busy
function npcClip(n){const A=n.glb.acts;
  if(LGT.eve)return SCN.sp===n&&A.chat?'chat':'idle';
  if(n.walking)return A.walk?'walk':'idle';
  if(n.faceT>0&&A.chat)return 'chat';
  if(n.order)return 'idle';
  if(A.letter&&REQS.some(r=>!r.done&&r.type==='letter'))return 'letter';
  if(A.night&&(NIGHT.on||DAY.over||envT>0.8))return 'night';
  if(n.station&&!atStation(n))return 'idle';   // 有工作台的（Pip）只在工作台揉麵
  return A.busy?'busy':'idle';}
function npcMove(n,dt){
  const R=ROUTES[n.id];let face=null;
  if(LGT.eve){n.walking=false;const to=SCN.on&&n.evRy!==undefined?n.evRy:Math.atan2(pos.x-n.pos[0],pos.z-n.pos[2]);let da=to-n.g.rotation.y;da=Math.atan2(Math.sin(da),Math.cos(da));n.g.rotation.y+=da*Math.min(1,dt*3);npcSync(n);return;}
  const pdx=pos.x-n.pos[0],pdz=pos.z-n.pos[2],pd=Math.hypot(pdx,pdz);
  const nearP=pd<2.8&&Math.abs(pos.y-n.pos[1])<1.6;
  const stay=nearP||(NIGHT.on&&!NIGHT_WALK.includes(n.id))||DAY.overT>0||n.state!=='resident'||SCN.on&&SCN.hold.includes(n.id);
  n.walking=false;
  if(R&&!stay){
    if(n.wait>0)n.wait-=dt*(n.order?2.5:1);
    else if(FARO.here&&onDeck(R[n.ri][0],R[n.ri][1]))n.ri=(n.ri+1)%R.length;   // Faro 來的日子，Mori 不去觀景台（還沒介紹他們認識；之後也不會擋住雲橋的入口）
    else{const t=R[n.ri],dx=t[0]-n.pos[0],dz=t[1]-n.pos[2],d=Math.hypot(dx,dz);
      // 目的地被別的客人站著時，走到旁邊一段時間就算到了，不會一直擠
      if(d<0.06||(n.blockT>1.2&&d<n.blocked*1.4)){n.wait=t[2]?t[2]*(0.7+Math.random()*0.6):0;if(t[2]&&n.glb&&!n.glb.lock)oneShot(n,'stop');   // 走到停留點：急停（Pom）
        n.ri=(n.ri+1)%R.length;n.blockT=0;}
      else{const st=Math.min(d,(n.order?0.85:1.25)*(n.spd||1)*dt);let [vx,vz]=npcSteer(n,dx/d,dz/d);if(!npcFree(n,n.pos[0]+vx*st,n.pos[2]+vz*st)){vx=dx/d;vz=dz/d;}   // 旁邊沒路就照直走
        n.pos[0]+=vx*st;n.pos[2]+=vz*st;n.pos[1]=heightAt(n.pos[0],n.pos[2]);n.walking=true;face=Math.atan2(vx,vz);}}}
  if(face===null&&n.faceT>0){n.faceT-=dt;face=Math.atan2(n.faceTo[0]-n.pos[0],n.faceTo[1]-n.pos[2]);}   // 閒聊時看著對方
  if(face===null&&!n.order&&atStation(n))face=n.station.face;   // 在工作台：看著桌子
  if(face===null&&pd<6)face=Math.atan2(pdx,pdz);
  if(face!==null){let da=face-n.g.rotation.y;da=Math.atan2(Math.sin(da),Math.cos(da));n.g.rotation.y+=da*Math.min(1,dt*(n.walking?6:3));}
  if(n.body&&!n.glb)n.body.rotation.x+=((n.walking?0.14:0)-n.body.rotation.x)*Math.min(1,dt*5);
  npcSync(n);}

/* ---------- 作客：打烊後走進居民家（房間長相在 rooms.js，文字在 data.js 的 VISITS） ----------
   流程：打烊小結選「去 Mori 家作客」→ VISIT.id＝他（他先回家、箭頭帶路）→ 到門口敲門 → enterRoom（VISIT.room＝房間）→ leaveRoom → 回到小結。
   在屋裡時主角和居民的模型搬進房間的場景，小鎮整個暫停、不畫（step 只跑 roomStep）；出門再搬回來。 */
Rooms.init(THREE,{rbox,cyl,sph,mesh,mat,canvasTex,prop:glbItem});Rooms.PICS.far=Isle.drawFar;Rooms.PICS.fire=Oven.drawFire;Rooms.PICS.old=Hue.drawOld;Rooms.PICS.pond=Bud.drawPond;Rooms.PICS.milkwin=Milk.drawWindow;Rooms.PICS.milknote=Milk.drawNote;
function npcOf(id){return NPCS.find(n=>n.id===id);}   // 讀檔時（打烊後重新整理）就會用到，所以寫成 function
function canVisit(id){const n=npcOf(id);return !DAY1&&Rooms.has(id)&&n.state==='resident'&&n.served>=VISITS[id].need;}
// 門在哪裡：[BLD 的哪一棟, 門偏右多少（房子自己的 x）, 站在前方幾公尺]
const DOORS={},DOOR_AT={mori:['mori',0,3.75],pip:['bakery',1.3,3.9],vega:['vega',0,2.75],juno:['juno',0,4.0],lulu:['lulu',0,3.75],pom:['post',0,3.4]};
for(const id of Object.keys(VISITS)){const [bk,side,ahead]=DOOR_AT[id],h=BLD[bk].g,a=h.rotation.y,at=d=>new THREE.Vector3(h.position.x+Math.sin(a)*d+Math.cos(a)*side,0,h.position.z+Math.cos(a)*d-Math.sin(a)*side);
  DOORS[id]={kind:'door',id,name:VISITS[id].home,act:_t`進 ${VISITS[id].home}`,range:1.9,house:h.position.clone(),ip:at(ahead),top:at(2.4).setY(4.3+h.position.y),run:()=>enterRoom(id)};INTER.push(DOORS[id]);
  DOORS[id].ip.y=heightAt(DOORS[id].ip.x,DOORS[id].ip.z);}   // Vega 家在高台上
$('visitRow').addEventListener('click',e=>{const id=e.target.closest('[data-who]')?.dataset.who;if(!id)return;unlockAudio();VISIT.id=id;$('day').classList.add('hidden');toast(`${npcOf(id).name} ${VISITS[id].go}`,3.2);});
$('visitBack').addEventListener('click',()=>{if(VISIT.room||VISIT.busy)return;if(VISIT.id==='deck')eveEnd(false);else VISIT.id=null;});
// 屋裡和島上的人物都照 PS 縮小（空間就顯得寬敞，家具大小也才對），離開時還原。INR＝屋裡小泡離家具多近；身體半徑 BODY、倍率 PS 寫在 makeNPC 前面，兩個人中心最近的距離＝兩人半徑相加，才不會互相穿過
const INR=0.6;
function roomSize(n,on){const k=on?PS:1/PS;for(const o of [P,n])if(o){o.g.scale.multiplyScalar(k);o.sh.scale.multiplyScalar(k);}if(on)P.sh.scale.set(PS,PS,1);}
function keepApart(n){const dx=pos.x-n.pos[0],dz=pos.z-n.pos[2],d=Math.hypot(dx,dz),g=BODY.player+BODY[n.id];if(d<g&&d>0.001){pos.x=n.pos[0]+dx/d*g;pos.z=n.pos[2]+dz/d*g;}}
// 畫面淡出 → 換場景 → 淡入
function fadeTo(fn){VISIT.busy=true;target=null;targetIt=null;$('fade').classList.add('on');
  setTimeout(()=>{try{fn();}finally{requestAnimationFrame(()=>requestAnimationFrame(()=>{$('fade').classList.remove('on');VISIT.busy=false;}));}},420);}
// 房間布置和圖片用的進度：送過幾杯、完成幾次委託、季節、天氣、已經搬來的居民
function visitState(n){n=n||{served:0,reqN:0};return {use:HS.use,gifts:HS.gifts,served:n.served,req:n.reqN,season:CLOCK.season,weather:CLOCK.weather,night:NIGHT.on,letter:MAIL.day>0,crooked:V.oven.s>=3,bud:V.bud.s,milk:V.milk.s,lampOut:lampOut(),who:residents().map(o=>o.id),up:UP,dusk:envT>0.8,dim:NIGHT.on||ISL.dim};}
function enterRoom(id){if(VISIT.busy||VISIT.room)return;fadeTo(()=>{
  const L=LAND[id],isle=!!L,R=isle?L.get():Rooms.get(id),home=id==='home';if(!R.items){if(isle)landItems(R,id,L.items(R));else roomItems(R,id);}if(isle)VISIT.id=id;   // isle＝走雲橋去的小島
  if(LGT.s===5&&Math.hypot(DOORS[id].ip.x-pos.x,DOORS[id].ip.z-pos.z)>4)faroSync();   // Faro 正跟著走：走到橋邊才去的話，他在橋邊等小泡回來；從打烊小結直接過去的話，他先回觀景台等
  if(home){VISIT.id=id;homeCome();}const n=hostOf(id);
  R.dress(visitState(n));R.peek=new Set();
  VISIT.back={yaw,pitch,dist,stamp:passDone(id),tray:P.tray.visible,...(n?{pos:[...n.pos],ry:n.g.rotation.y,ctable:n.ctable,station:n.station}:{})};
  roomSize(n,true);R.scene.add(P.g,P.sh,ring,mark);P.tray.visible=isle&&P.tray.visible;
  pos.copy(R.start);vy=0;onGround=true;facing=Math.PI/2;yaw=0.12;pitch=0.6;dist=camera.aspect<1?13.5:10;camT.set(-0.8,1.1,0);
  if(n){R.scene.add(n.g,n.sh);R.over.add(n.bubble);if(home)n.station=null;
  [n.pos[0],n.pos[1],n.pos[2]]=[R.host.x,0,R.host.z];n.g.rotation.y=R.host.ry;n.g.visible=n.sh.visible=true;n.walking=false;n.faceT=0;n.joy=0;hush(n);
  if(R.work?.dough)n.station=R.work;   // 屋裡自己的揉麵桌（Pip）
  n.ctable=R.hostTable?{top:R.hostTable,near:9}:null;if(n.cprops)n.cprops.clip=null;}   // 茶杯、書改放屋裡的桌上
  PANELS.forEach(k=>$(k).classList.add('hidden'));$('edge').classList.add('hidden');$('visitBack').classList.add('hidden');$('planBtn').classList.add('hidden');document.body.classList.add('inroom');
  if(phaseHold){phaseHold=false;updPhaseBtn();}phasing=wasPhasing=false;P.gmat.opacity=0.94;TALK.on=false;moveYaw=null;nearest=null;VISIT.room=R;if(isle)L.enter(R);});}
function leaveRoom(after){if(VISIT.busy||!VISIT.room)return;fadeTo(()=>{
  const id=VISIT.id,n=hostOf(id),B=VISIT.back,D=DOORS[id];TALK.on=TALK.wait=false;if(TALK.fly){TALK.fly.removeFromParent();TALK.fly=null;}moveYaw=null;
  roomSize(n,false);scene.add(P.g,P.sh,ring,mark);P.tray.visible=B.tray;({yaw,pitch,dist}=B);
  if(n){hush(n);scene.add(n.g,n.sh);overlay.add(n.bubble);
  [n.pos[0],n.pos[1],n.pos[2]]=B.pos;n.g.rotation.y=B.ry;n.ctable=B.ctable;n.station=B.station;if(n.cprops)n.cprops.clip=null;
  // 進屋時模型還在下載的話，鎮上的小桌、揉麵桌還沒擺，出門時補上
  if(n.glbModel){if(n.glbInfo.table&&!n.ctable&&n.cprops){Object.values(n.cprops.items).forEach(it=>it.m.removeFromParent());n.cprops=null;}setupCharProps(n);}
  npcSync(n);n.bkey='x';if(n.col)n.col.h=-10;}
  pos.copy(D.ip);vy=0;onGround=true;facing=Math.atan2(D.ip.x-D.house.x,D.ip.z-D.house.z);
  // 他平常就站在門口的話（Pom、Juno），你站到他前面一點，才不會疊在一起（Lulu 白天不在外面，Pom、Juno 晚上不在）
  if(id!=='home'&&(NIGHT.on?id!=='juno'&&id!=='pom':id!=='lulu')&&Math.hypot(n.pos[0]-pos.x,n.pos[2]-pos.z)<gapOf('player',id)){const g=gapOf('player',id)+0.05;pos.x=n.pos[0]+Math.sin(facing)*g;pos.z=n.pos[2]+Math.cos(facing)*g;pos.y=heightAt(pos.x,pos.z);}
  camT.set(pos.x,pos.y+1.2,pos.z);
  LAND[id]?.leave?.(VISIT.room);
  $('look').classList.add('hidden');$('furn').classList.add('hidden');$('furnBtn').classList.add('hidden');FURN.open=false;P.g.visible=P.sh.visible=true;document.body.classList.remove('inroom');nearest=null;VISIT.room=null;VISIT.id=null;VISIT.guest=null;renderer.shadowMap.needsUpdate=true;
  if(typeof after==='function')after();else toast(placeOf(id).bye,3);
  if(B.stamp===false&&passDone(id)){PASS_NEW.add(id);BOOK.who='pass';BOOK.half=0;toast(PASS.stamped(placeOf(id).name),3.4);}save();});}   // 這一趟剛蓋了章：下次翻開咖啡簿就是護照那一頁
// 屋裡可以互動的東西：主人、門口、小物（還沒看過的上方有小星星：金色加白邊，牆是亮色或深色都看得清楚）
const lookTex=canvasTex(96,96,g=>{const star=(r,c)=>{g.fillStyle=c;g.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4-Math.PI/2,k=i%2?r*0.34:r;g.lineTo(48+Math.cos(a)*k,48+Math.sin(a)*k);}g.closePath();g.fill();};g.shadowColor='rgba(110,70,30,.55)';g.shadowBlur=10;star(42,'#fffdf4');g.shadowBlur=0;star(31,'#ffc94a');});
function roomItems(R,id){
  R.items=[{id:'host',ip:R.seat.clone(),range:1.1,host:true,run:()=>talkTo(id)},{id:'door',ip:R.door.clone(),range:0.95,act:id==='home'?_t('下樓'):_t('回小鎮'),run:()=>leaveRoom()},...(id==='home'?[{id:'bed',ip:R.bed.clone(),range:0.95,label:()=>DAY.closed?_t`睡覺，開始第 ${DAY.n+1} 天`:_t('躺一下'),run:homeSleep}]:[]),
    ...R.spots.map(s=>({...s,look:s.id,run:()=>openLook(id,s.id)}))];
  R.items.forEach(it=>{if(!it.star)return;const m=new THREE.Sprite(new THREE.SpriteMaterial({map:lookTex,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));m.scale.setScalar(0.52);it.sp=m;R.over.add(m);});}
// 這樣小物現在看到的內容：條件還沒到就用 alt
function lookOk(id,c){if(id==='home')return !c||!c.gift||HS.gifts.length>0;if(id==='isle')return !c||V.isle.n>=(c.n||0)&&(!c.lit||V.isle.lit>0);if(id==='oven')return !c||V.oven.s>=(c.s||0);if(id==='hue')return !c||V.hue.s>=(c.s||0)&&(!c.met||V.hue.met);if(id==='bud'||id==='milk')return !c||V[id].s>=(c.s||0);const n=npcOf(id);return !c||(n.served>=(c.served||0)&&n.reqN>=(c.req||0)&&(!c.letter||MAIL.day>0)&&(!c.light||LGT.s>=4));}
function memoOf(id,k){const it=VISITS[id].items[k];return it.next&&lookOk(id,it.next)?it.next.memo:it.memo;}
function lookOf(id,k){const it=placeOf(id).items[k],ok=c=>lookOk(id,c);
  if(id==='home'&&k==='gifts'&&ok(it.alt))return {name:it.name,text:HS.gifts.map(g=>HOME.guests[g].gift.text).join('\n'),full:true};
  if(id==='lulu'&&k==='nightlight'&&lampOut())return {...BUD.away,full:false};   // 小夜燈跟小泡出門了
  if(it.next&&ok(it.next))return {name:it.next.name,text:it.next.text,img:it.next.img,full:true};
  if(!ok(it.alt))return {name:it.alt.name,text:it.alt.text,img:it.alt.img,full:false};
  return {name:it.name,text:it.text+(it.more&&ok(it.more)?'\n'+it.more.text:'')+(id==='lulu'&&k==='fort'&&V.bud.s>0?'\n'+BUD.fort:''),img:it.img,full:true};}
function showLook(L,n){$('lookName').textContent=L.name;$('lookText').textContent=L.text;$('lookImg').classList.toggle('hidden',!L.img);
  if(L.img){const c=$('lookImg');Rooms.PICS[L.img](c.getContext('2d'),c.width,c.height,visitState(n));}
  toggle('look',true);}
function openLook(id,k){if(!$('look').classList.contains('hidden')){$('look').classList.add('hidden');return;}
  const L=lookOf(id,k),v=V[id];showLook(L,hostOf(id));
  VISIT.room?.peek.add(k);if(L.full&&!v.seen.includes(k)){v.seen.push(k);renderBook();save();}}
// 咖啡店外的畫架：Juno 收到第 12 杯時送的畫。fresh＝剛送的（冒一陣煙）；回傳 true 表示這次才擺出來
const EASEL={kind:'easel',name:_t('畫架'),act:_t('看看 Juno 的畫'),range:1.6,ip:Decor.easelSpot(),on:false,run(){if(!$('look').classList.contains('hidden')){$('look').classList.add('hidden');return;}
  showLook({name:_t('門口的小幽靈'),img:'portrait',text:_t('Juno 送的畫，擺在咖啡店門口。\n經過的人都會停下來看一眼，再看看你。\n背面寫著：「顏色會褪，可是畫下來的那天不會。」')},npcOf('juno'));}};INTER.push(EASEL);
function setEasel(fresh){const n=npcOf('juno');if(EASEL.on||n.state!=='resident'||n.served<12)return false;EASEL.on=true;Decor.set('easel',1);if(fresh)poof(Decor.where('easel'));return true;}
setEasel();   // 讀檔時已經送過的
// 聊天：一句一句說，按一下可以直接聽下一句
const TALK={on:false,L:[],i:0,t:0,fresh:false,wait:false,fly:null,flyT:0};   // wait＝正在看信（關掉才繼續）、fly＝飄在空中的舊信
function talkTo(id){const n=hostOf(id),v=V[id],D=placeOf(id);$('look').classList.add('hidden');if(TALK.on){talkNext(id);return;}
  if(mailHere(id)){Object.assign(TALK,{on:true,i:-1,fresh:false,L:LETTER.scene});target=VISIT.room.seat.clone();targetIt=null;stuck=0;talkNext(id);return;}
  TALK.fresh=v.last!==DAY.n;const G=id==='home'&&HOME.guests[n.id];
  Object.assign(TALK,{on:true,i:-1,L:G?(!TALK.fresh?[pick(D.again)]:HS.gifts.includes(n.id)?pick(G.later):G.first):TALK.fresh?D.talks[v.n]||pick(D.later):pick(D.again)});
  target=VISIT.room.seat.clone();targetIt=null;stuck=0;talkNext(id);}
// 舊信可以在 Mori 家交給他了嗎（第一次來要先聊過天）
function mailHere(id){return id==='mori'&&V.mori.n>0&&mailReady();}
function mailStep(k,n){const R=VISIT.room;
  if(k==='give'){const g=TALK.fly=specialMesh('letter');g.traverse(o=>{o.userData.noPick=true;});R.scene.add(g);TALK.flyT=0;}
  if(k==='read'){TALK.wait=true;target=null;targetIt=null;openLook('mori','letter');}
  if(k==='clock'){MAIL.day=DAY.n;mailDone();NEWS=[...NEWS,{id:'letter',day:DAY.n+1,told:[]}];R.clock.start(NIGHT.on?11.2:8.25);if(TALK.fly){TALK.fly.removeFromParent();TALK.fly=null;}R.mail.visible=true;npcThanks(n);n.joy=2;rewardHearts(LETTER.reward);toast(`${LETTER.done} +${LETTER.reward} ♥`,4);renderBook();save();}}
function talkNext(id){const n=hostOf(id),v=V[id];let t=TALK.L[++TALK.i];hush(n);TALK.wait=false;
  if(t?.do){mailStep(t.do,n);t=t.say;if(!t){TALK.t=1e9;return;}}
  if(t){say(n,t,99);TALK.t=2.4+t.length*0.17;return;}
  TALK.on=false;n.bkey='';npcThanks(n);n.joy=1.2;if(TALK.fresh){v.n++;v.last=DAY.n;if(id==='home')homeGift(n);renderBook();save();}}
function roomPick(){const R=VISIT.room,n=hostOf(VISIT.id),shown=o=>{for(;o;o=o.parent)if(!o.visible||o===P.g||o===ring||o===mark)return false;return true;};
  const h=ray.intersectObjects(R.scene.children,true).find(h=>!h.object.isSprite&&shown(h.object));if(!h)return;
  let k=null;for(let o=h.object;o&&!k;o=o.parent)k=n&&o===n.g?'host':o.userData.spot||null;
  const it=k&&R.items.find(i=>i.id===k);if(it&&it===nearest){interact(it);return;}
  target=it?it.ip.clone():h.point.clone();targetIt=it||null;stuck=0;
  target.x=Math.max(-R.w+0.6,Math.min(R.w-0.6,target.x));target.z=Math.max(R.back+0.6,Math.min(R.front-0.5,target.z));mark.position.set(target.x,0.07,target.z);mark.material.opacity=0.9;}
// 在屋裡時每一格畫面做的事
function roomStep(dt){const R_=VISIT.room,id=VISIT.id,n=hostOf(id),home=id==='home',{mx,mz,moveK,moving}=TALK.wait?{moving:false}:readMove(dt),px=pos.x,pz=pos.z;
  if(TALK.wait&&$('look').classList.contains('hidden'))talkNext(id);   // 信看完、關掉了，接著聊
  if(moving){$('look').classList.add('hidden');pos.x+=mx*4.2*moveK*dt;pos.z+=mz*4.2*moveK*dt;}
  if(n)keepApart(n);collide(pos,R_.col,INR);pos.x=Math.max(-R_.w+INR,Math.min(R_.w-INR,pos.x));pos.z=Math.max(R_.back+INR,Math.min(R_.front-0.35,pos.z));
  if(target&&moving){if(Math.hypot(pos.x-px,pos.z-pz)<0.012)stuck+=dt;else stuck=0;if(stuck>0.5){const it=targetIt;target=null;targetIt=null;stuck=0;if(it&&it===nearest)interact(it);}}
  const was=onGround;vy-=18*dt;pos.y+=vy*dt;if(pos.y<=0){if(!was&&vy<-4)squash=1;pos.y=0;vy=0;onGround=true;}else onGround=false;
  const turn=(from,to,k)=>{const d=Math.atan2(Math.sin(to-from),Math.cos(to-from));return from+d*Math.min(1,dt*k);};
  if(moving)facing=turn(facing,Math.atan2(mx,mz),12);else if(TALK.on)facing=turn(facing,Math.atan2(n.pos[0]-pos.x,n.pos[2]-pos.z),5);
  P.g.position.copy(pos);P.g.rotation.y=facing;P.sh.position.set(pos.x,0.055,pos.z);P.sh.material.opacity=1;squash=Math.max(0,squash-dt*4);animPlayer(dt,moving);blinkPlayer(dt);
  // 主人：坐在椅子上的（Mori）只稍微轉過來；有工作的（R.work：揉麵、畫畫、看星星…）沒人在旁邊時忙自己的，你靠近或聊天時停下來、整個轉過來
  if(n){const near=Math.hypot(pos.x-n.pos[0],pos.z-n.pos[2]),to=Math.atan2(pos.x-n.pos[0],pos.z-n.pos[2]),off=Math.atan2(Math.sin(to-R_.host.ry),Math.cos(to-R_.host.ry));
   const work=R_.work&&!TALK.on&&near>2.3,lim=R_.work?3.2:0.5;
   n.g.rotation.y=turn(n.g.rotation.y,work?R_.work.face:R_.host.ry+(near<3.6?Math.max(-lim,Math.min(lim,off)):0),3);n.g.position.set(n.pos[0],R_.host.y,n.pos[2]);n.sh.position.set(n.pos[0],0.05,n.pos[2]);
   n.joy=Math.max(0,n.joy-dt);n.blinkT-=dt;if(n.blinkT<-0.12)n.blinkT=2+Math.random()*3;if(n.face)drawFace(n.face,n.joy>0?'love':'happy',n.blinkT<0);
   if(n.glb){if(!n.glb.lock)playClip(n,TALK.on&&n.glb.acts.chat?'chat':work&&n.glb.acts[R_.work.act]?R_.work.act:n.glb.acts.busy&&!home&&(work||!R_.work)?'busy':'idle');npcPause(n);charPropState(n);propSteam(n,dt);stationTick(n,dt);n.glb.mixer.update(dt);}
   else n.body.position.y=(n.float?n.float+Math.sin(time*2.2)*0.05:0);
   if(TALK.on&&(TALK.t-=dt)<=0)talkNext(id);
   if(TALK.fly){const k=Math.min(1,(TALK.flyT+=dt)/1.3),e=k*k*(3-2*k),a=n.g.rotation.y,x0=pos.x-0.55,z0=pos.z+0.5;   // 信從小泡手上飄到 Mori 面前，正面朝著鏡頭
     TALK.fly.position.set(x0+(n.pos[0]+Math.sin(a)*1.35-x0)*e,1.2+Math.sin(k*Math.PI)*0.4+0.55*e+Math.sin(time*2.2)*0.04,z0+(n.pos[2]+Math.cos(a)*1.35-z0)*e);TALK.fly.rotation.set(1.05,Math.sin(time*1.1)*0.12,Math.sin(time*1.6)*0.07);TALK.fly.scale.setScalar(1.5);}
   drawBubble(n);n.bubble.position.set(n.pos[0]+0.25,R_.host.y+(R_.host.top-R_.host.y)*PS+0.3+Math.sin(time*2.5)*0.05,n.pos[2]);}
  for(const f of R_.tick)f(dt,time);
  if(frame%26===0)for(const [v,sc] of [[R_.kettle,0.45],[R_.cup,0.26]])if(v){const m=new THREE.Mesh(steamG,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.3,depthWrite:false}));m.position.set(v.x+(Math.random()-0.5)*0.05,v.y,v.z);m.userData.noPick=true;R_.scene.add(m);fx.push({o:m,t:0,life:1.4,vy:0.3,delay:0,grow:true,sc,op:0.3});}
  tickFx(dt);
  // 離哪樣東西最近
  nearest=null;let best=1e9,left=0;for(const it of R_.items){if(it.host&&!n)continue;if(it.label)it.act=it.label();if(it.look){const L=placeOf(id).items[it.look];if(!lookOk(id,L.only)){it.sp.visible=false;continue;}it.act=_t`看看${(id==='lulu'&&it.look==='nightlight'&&lampOut()?BUD.away:L.next&&lookOk(id,L.next)?L.next:home&&L.alt&&!lookOk(id,L.alt)?L.alt:L).name}`;}
    let d=Math.hypot(it.ip.x-pos.x,it.ip.z-pos.z),ok=d<it.range;
    if(it.host){const h=Math.hypot(n.pos[0]-pos.x,n.pos[2]-pos.z);if(h<2.1){ok=true;d=Math.min(d,h-0.9);}if(TALK.on){ok=true;d=-1;}it.act=TALK.wait?_t('看完了'):TALK.on?_t('繼續聽'):mailHere(id)?LETTER.act:V[id].last===DAY.n&&(!home||HS.gifts.includes(n.id))?_t`再和 ${n.name} 聊聊`:_t`和 ${n.name} 坐坐`;}
    if(it.sp){const nw=!V[id].seen.includes(it.id)&&!R_.peek.has(it.id);if(nw)left++;it.sp.visible=nw;it.sp.position.copy(it.star);it.sp.position.y+=Math.sin(time*2.4+it.ip.x)*0.07;it.sp.material.opacity=0.7+Math.sin(time*3+it.ip.x)*0.3;}
    if(ok&&d<best){best=d;nearest=it;}}
  const act=nearest&&!shown('furn')?$('look').classList.contains('hidden')||nearest.host?nearest.act:_t('看好了'):'';
  if(act!==lastAct){lastAct=act;$('act').classList.toggle('hidden',!act);$('actTxt').textContent=act;}
  const hint=TALK.wait?_t`看完之後，${PRESS}繼續聊`:TALK.on?_t`${PRESS}聽下一句`:mailHere(id)?_t`把舊信親手交給 <b>${n.name}</b> 吧`:n&&V[id].last!==DAY.n?_t`走到 <b>${n.name}</b> 旁邊坐坐`:left?_t`屋裡還有 <b>${left}</b> 樣發亮的東西可以看看`:home?_t`按「<b>布置房間</b>」換換樣子${DAY.closed?_t('，想睡了就到床邊'):''}`:_t('想回去的話，走到左邊的<b>門口</b>');
  if(hint!==lastHint){lastHint=hint;$('hint').innerHTML=hint;}
  ring.visible=!!nearest&&!TALK.on;if(nearest){const it=nearest;ring.position.set(it.ip.x,0.065,it.ip.z);const s=0.62+Math.sin(time*4)*0.04;ring.scale.set(s,s,1);}
  mark.material.opacity=Math.max(0,mark.material.opacity-dt*1.2);
  tickToast(dt);
  // 鏡頭：一半跟著主角、一半看著房間中間，聊天時對準兩人中間；左右只能轉一點，才不會被牆擋住
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),tall=camera.aspect<1;yaw=clamp(yaw,-0.42,0.42);pitch=clamp(pitch,0.36,0.95);dist=clamp(dist,7,tall?15:12.5);
  if(!(home&&shown('furn')))camT.lerp(tmpV.set(TALK.on?(pos.x+n.pos[0])/2:pos.x*(tall?0.8:0.5),1.15,pos.z*0.45-0.35),Math.min(1,dt*4));
  if(home)furnCam(dt,tall);
  camera.position.set(camT.x+Math.sin(yaw)*Math.cos(pitch)*dist,camT.y+Math.sin(pitch)*dist,camT.z+Math.cos(yaw)*Math.cos(pitch)*dist);camera.lookAt(camT);R_.wallsFor(camera);if(home)$('furnBtn').classList.toggle('hidden',TALK.on||shown('furn'));
  renderer.toneMappingExposure=1.05;if(!hq&&frame%2===0)renderer.shadowMap.needsUpdate=true;
  renderer.render(R_.scene,camera);renderer.autoClear=false;renderer.clearDepth();renderer.render(R_.over,camera);renderer.autoClear=true;}

/* ---------- 小泡的房間：咖啡店樓上（家具長相在 home.js，名稱、價格、對話在 data.js 的 HOME） ----------
   進出和走動共用上面「作客」那一套（VISIT.id＝'home'），差別是主人可能沒有，或是今晚來坐坐的朋友（VISIT.guest） */
{const g=new THREE.Group(),w=0xa9794f,d=0x7a5438;g.position.set(-4.42,0.15,-6.1);g.rotation.z=0.09;cafe.add(g);   // 靠在左牆的小梯子
 [-0.3,0.3].forEach(z=>rbox(0.09,3.1,0.09,w,0,0,z,g,0.03));for(let i=0;i<8;i++)rbox(0.16,0.055,0.56,d,0,0.28+i*0.36,0,g,0.02);
 const t=canvasTex(256,96,q=>{q.fillStyle='#5f8a6c';q.beginPath();q.roundRect(0,0,256,96,26);q.fill();q.fillStyle='#fffaf0';q.font='700 46px "Noto Sans TC",sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText(_t('樓上 ↑'),128,51);});
 const m=mesh(new THREE.PlaneGeometry(0.62,0.235),new THREE.MeshStandardMaterial({map:t,roughness:0.85,transparent:true}),0.07,1.62,0,g);m.rotation.y=Math.PI/2;m.castShadow=false;
 addCol(-4.45,-6.1,0.2,0.34,3.2);}
DOORS.home={kind:'stairs',id:'home',name:_t('樓梯'),act:_t('上樓，回自己的房間'),range:0.95,ip:new THREE.Vector3(-3.62,0,-6.0),house:new THREE.Vector3(-4.6,0,-6.0),get on(){return !VISIT.id;},run:()=>enterRoom('home')};INTER.push(DOORS.home);
$('homeGo').addEventListener('click',()=>{unlockAudio();enterRoom('home');});
function hostOf(id){return id==='home'?VISIT.guest||null:id==='isle'?FARO:id==='oven'?RYE:id==='hue'?NIB:id==='bud'?WICK:id==='milk'?PUFF:npcOf(id);}
// 今晚誰會來坐坐：打烊後才有，一晚一位。還沒來過、喜歡的位置布置好了的先來；都來過以後，偶爾有人再來
function homeGuest(){if(!DAY.closed)return null;if(HS.g.day===DAY.n)return HS.g.id;
  const ok=id=>{const G=HOME.guests[id],n=npcOf(id);return G.first&&n.state==='resident'&&n.served>=HOME.need&&HS.use[G.slot]>0&&(!G.night||NIGHT.on);},all=Object.keys(HOME.guests).filter(ok),fresh=all.find(id=>!HS.gifts.includes(id));
  if(fresh)return fresh;return all.length&&rand01(DAY.n*13+5)<0.55?all[Math.floor(rand01(DAY.n*29+7)*all.length)]:null;}
function homeCome(){const id=homeGuest();VISIT.guest=id?npcOf(id):null;if(id)HS.g={day:DAY.n,id};
  if(!V.home.inv){V.home.inv=true;toast(_t('這是你的房間。用愛心慢慢布置，朋友會來坐坐'),4.2);}save();}
function homeGift(n){const G=HOME.guests[n.id];if(HS.gifts.includes(n.id))return;HS.gifts.push(n.id);const p=Rooms.get('home').keep(HS.gifts,n.id);V.home.seen=V.home.seen.filter(k=>k!=='gifts');VISIT.room.peek.delete('gifts');
  if(p)roomPoof(p);toast(_t`${n.name} 送你「${G.gift.name}」，擺在層板上了`,3.8);}
function roomPoof(v){for(let i=0;i<10;i++){const m=new THREE.Mesh(steamG,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.8,depthWrite:false}));m.position.set(v.x+(Math.random()-0.5)*0.7,v.y+Math.random()*0.5,v.z+0.25+Math.random()*0.3);m.userData.noPick=true;VISIT.room.scene.add(m);fx.push({o:m,t:0,life:0.9,vy:0.5,delay:i*0.03,grow:true,sc:0.55,op:0.7});}}
function homeSleep(){if(!DAY.closed){toast(pick(HOME.nap),2.6);squash=1;return;}leaveRoom(()=>newDay(false));}
// 布置：點位置 → 點樣式（先看看，還沒買）→ 買下來／換上／收起來
const FURN={slot:'bed',pre:0};
function openStore(){if(VISIT.room&&VISIT.id==='home')toggle('furn');else toggle('shop');}
function furnPut(){if(VISIT.id==='home'&&VISIT.room)for(const k in HS.use)VISIT.room.put(k,shown('furn')&&k===FURN.slot?FURN.pre:HS.use[k]);}
function renderFurn(){const s=FURN.slot,D=HOME.slots[s],i=FURN.pre,use=HS.use[s],own=HS.own.includes(s+i),cost=D.cost[i-1],cnt=[1,2,3].map(k=>Object.values(HS.use).filter(v=>v===k).length);
  $('furnInfo').innerHTML=_t`你有 <b>${hearts}</b> ♥ · ${HOME.style.map((n,k)=>`${n} ${cnt[k]}/8`).join(' · ')}`;
  $('furnSlots').innerHTML=Object.entries(HOME.slots).map(([k,o])=>`<button type="button" data-slot="${k}" class="${k===s?'on':''}">${o.name}${HS.use[k]?' ✓':''}</button>`).join('');
  $('furnCards').innerHTML=D.items.map((n,k)=>`<button type="button" data-st="${k+1}" class="${k+1===i?'on':''}"><small>${HOME.style[k]}</small><b>${n}</b><span>${use===k+1?_t('使用中'):HS.own.includes(s+(k+1))?_t('已擁有'):D.cost[k]+' ♥'}</span></button>`).join('');
  const w=Object.entries(HOME.guests).find(([id,G])=>G.slot===s&&!HS.gifts.includes(id)&&npcOf(id).state==='resident');$('furnNote').textContent=w?_t`${npcOf(w[0]).name}：${w[1].wish}`:'';$('furnNote').classList.toggle('hidden',!w);
  const b=$('furnGo');b.disabled=!i||!own&&hearts<cost;b.className='act wide'+(own&&use===i?' alt':'');
  b.textContent=!i?_t('點一個樣式，先看看'):own?use===i?(D.none?_t`換回${D.none}`:_t('收起來')):_t('換上這個'):hearts<cost?_t`還差 ${cost-hearts} ♥`:_t`買下來（${cost} ♥）`;furnPut();}
$('furnSlots').addEventListener('click',e=>{const k=e.target.closest('[data-slot]')?.dataset.slot;if(k){FURN.slot=k;FURN.pre=HS.use[k];renderFurn();}});
$('furnCards').addEventListener('click',e=>{const k=e.target.closest('[data-st]')?.dataset.st;if(k){FURN.pre=+k;renderFurn();}});
$('furnGo').addEventListener('click',()=>{const s=FURN.slot,i=FURN.pre,D=HOME.slots[s];if(!i)return;unlockAudio();
  if(HS.use[s]===i){HS.use[s]=0;FURN.pre=0;}
  else{if(!HS.own.includes(s+i)){const c=D.cost[i-1];if(hearts<c)return;hearts-=c;$('hearts').textContent=hearts;HS.own.push(s+i);toast(_t`買到了：${D.items[i-1]}`);chime([523,659,784,1047]);roomPoof(VISIT.room.focus[s]);}HS.use[s]=i;}
  renderFurn();const st=VISIT.room.set();if(st&&HS.use[s]===st)toast(HOME.sets[st-1],3.6);save();});
$('furnBtn').addEventListener('click',()=>{unlockAudio();toggle('furn');});
// 布置時鏡頭靠近正在換的位置，並讓開面板（電腦面板在左邊、手機在下面）
const FCAM={bed:[0.68,0.35,-0.15],rug:[0.85,0,0],wall:[0.38,0.75,0],curtain:[0.38,0.75,0],lamp:[0.42,0.4,0],shelf:[0.45,0.15,0.42],desk:[0.48,0.2,0]};   // 每個位置的鏡頭：[俯角, 看高一點, 往旁邊轉]
function furnCam(dt,tall){const on=shown('furn'),n=VISIT.guest;P.g.visible=P.sh.visible=!on;if(n)n.g.visible=n.sh.visible=n.bubble.visible=!on;ring.visible=ring.visible&&!on;for(const it of VISIT.room.items)if(it.sp&&on)it.sp.visible=false;   // 布置時人先讓開，才看得清楚
  if(!on){if(FURN.open){FURN.open=false;furnPut();dist=FURN.d;pitch=FURN.p;}return;}
  if(!FURN.open){FURN.open=true;FURN.d=dist;FURN.p=pitch;}const f=VISIT.room.focus[FURN.slot],[fp,fy,fa]=FCAM[FURN.slot]||[0.5,0,0],k=Math.min(1,dt*5);dist+=((tall?9.5:7.6)-dist)*k;pitch+=(fp-pitch)*k;yaw+=(fa-yaw)*k;
  camT.lerp(tmpV.set(f.x*(tall?0.95:1)-(tall?0:1.4),f.y+fy-(tall?2.1:0.2),f.z*0.6+0.4),k);}

/* ---------- 燈塔篇（對話在 data.js 的 LIGHT；大燈、雲橋、Faro 的長相在 lighthouse.js） ----------
   舊信送到兩天後開始：Vega 問閃光的意思 → Mori 解開 → 向四位居民收集大燈的東西 → 打烊後大家去觀景台回答（eve）
   → 隔天雲橋出現，Faro 來了，帶他去找 Mori → 之後每季第 5 天再來。進度在 LGT（存檔欄位 light） */
const deckAt=(u,v)=>{const c=Math.cos(DECK.ang),s=Math.sin(DECK.ang);return [DECK.x+u*c-v*s,DECK.z+u*s+v*c];},deckRy=Math.PI/2-DECK.ang;   // 觀景台的座標：u 往外、v 往右；deckRy＝面向燈塔
LAMPS=Light.build(THREE,{scene,mesh,rbox,cyl,sph,mat,glowT:LH.glow,DECK,at:deckAt,LH:LH_POS});LAMPS.parts(LGT.p);
DOORS.deck={kind:'door',id:'deck',name:LIGHT.place,range:0,house:new THREE.Vector3(...[deckAt(9,0)].map(([x,z])=>[x,0,z])[0]),ip:new THREE.Vector3(deckAt(2.2,0.05)[0],0,deckAt(2.2,0.05)[1]),top:new THREE.Vector3(deckAt(2.2,0)[0],3.4,deckAt(2.2,0)[1])};

// 演一段對話：L＝[[誰,句子]…]，誰寫 'lulu|pip' 表示 Lulu 還沒搬來就換 Pip；'@…' 是同時發生的事
function scnStart(L,hold,end){Object.assign(SCN,{on:true,L,i:-1,hold,end,mode:'',lock:0,sp:null});target=null;targetIt=null;hold.forEach(id=>hush(who(id)));scnNext();}
function who(id){return id==='faro'?FARO:id==='rye'?RYE:id==='nib'?NIB:id==='wick'?WICK:id==='puff'?PUFF:npcOf(id);}
function scnNext(){if(SCN.sp){hush(SCN.sp);SCN.sp.bkey='';}SCN.sp=null;SCN.mode='';let e=SCN.L[++SCN.i];
  if(!e){SCN.on=false;const f=SCN.end;SCN.end=null;f&&f();return;}
  if(e[0][0]==='@'){lightDo(e[0].slice(1));return;}
  const n=e[0].split('|').map(who).find(n=>n&&(!NPCS.includes(n)||n.state==='resident'));if(!n){scnNext();return;}
  hush(n);SCN.sp=n;n.say=e[1];n.sayT=99;n.keep=true;n.bkey='';SCN.t=2.4+e[1].length*0.17;}
function scnAct(){return SCN.lock>0?'':SCN.mode==='press'?SCN.btn[SCN.n]:_t('繼續聽');}
// 輪到玩家按：btn＝每一下按鈕上的字、tap(第幾下)＝按了會怎樣，回傳等幾秒才能按下一下
function scnPress(btn,tap){Object.assign(SCN,{mode:'press',n:0,t:1e9,btn,tap});}
function scnLamp(lamp,last){return n=>{lamp.light(1);chime([784+n*88]);setTimeout(()=>lamp.light(0),420);return n<3?0.55:last;};}   // 按亮大燈（觀景台、燈塔島）
function scnTap(){if(SCN.lock>0)return;if(SCN.mode==='press'){SCN.n++;SCN.lock=SCN.tap(SCN.n);if(SCN.n>=SCN.btn.length)SCN.mode='sent';return;}scnNext();}
function lightDo(k){if(VISIT.room){LAND[VISIT.id].act(k);return;}
  if(k==='press'){LGT.force=0;scnPress(LIGHT.press,scnLamp(LAMPS,2.6));return;}
  if(k==='give'){ovenGive();return;}   // 把師傅的可頌交給 Pip
  if(k==='draw'){hueGive();return;}   // 把 Nib 的線稿交給 Juno
  if(k==='lamp'){budGive();return;}   // 把小夜燈和燈籽交給 Lulu
  if(k==='mug'){milkGive();return;}   // 把一杯雲交給 Mori
  if(k==='nod'){squash=1;P.blinkT=0;chime([523,659]);SCN.mode='pause';SCN.lock=1;return;}   // 小泡點點頭
  if(k==='answer'){SCN.mode='answer';SCN.lock=5.2;SCN.t=0;SCN.n=0;return;}   // 燈塔閃四下
  if(k==='joy'){LGT.s=4;LGT.d=DAY.n;lightDone();NEWS=[...NEWS,{id:'light',day:DAY.n+1,told:[]}];residents().forEach(n=>{n.joy=2.4;if(n.glb)oneShot(n,'happy');});oneShot(P,'happy');rewardHearts(LIGHT.reward);chime([523,659,784,1047,1319]);toast(`${LIGHT.done} +${LIGHT.reward} ♥`,4);save();SCN.lock=2.2;SCN.mode='pause';return;}
  if(k==='meet'){[npcOf('mori'),FARO].forEach(n=>{n.joy=2.2;if(n.glb)oneShot(n,'happy');});rewardHearts(LIGHT.reward2);chime([523,659,784,988]);toast(_t`Faro 和 Mori 見到面了 +${LIGHT.reward2} ♥`,4);SCN.lock=1.8;SCN.mode='pause';return;}
  if(k==='gift'){if(!HS.gifts.includes('faro'))HS.gifts.push('faro');V.home.seen=V.home.seen.filter(x=>x!=='gifts');toast(_t`Faro 送你「${HOME.guests.faro.gift.name}」，擺在你房間的層板上了`,4);save();scnNext();}}
// 找居民說話時，有燈塔篇的事就先說（他有點單而且手上有他的飲料時，先送飲料）
function lightTalk(n){if(!lightWant(n.id))return false;if(ovenWant(n.id))return ovenPip(n);if(hueWant(n.id))return hueJuno(n);if(budWant(n.id))return budLulu(n);if(milkWant(n.id))return milkMori(n);const L=t=>t.map(x=>[n.id,x]);n.faceT=0;
  if(LGT.s===0)scnStart(L(LIGHT.vega),[n.id],()=>{LGT.s=1;LGT.d=DAY.n;renderReqs();save();});
  else if(LGT.s===1)scnStart(L(LIGHT.mori),[n.id],()=>{LGT.s=2;LGT.d=DAY.n;npcThanks(n);toast(LIGHT.solved,5);renderReqs();save();});
  else{const Q=LIGHT.parts[n.id];scnStart(L(Q.say),[n.id],()=>{LGT.p.push(n.id);LAMPS.parts(LGT.p);npcThanks(n);n.joy=1.2;chime([659,784,988]);toast(_t`${LIGHT.got}：${Q.name}`,3);
    if(!lightNeed().length){LGT.s=3;LGT.d=DAY.n;toast(LIGHT.ready,4.6);}renderReqs();save();});}
  return true;}
function lightHint(list){const H=LIGHT.hint;
  if(LGT.s===0)return lightReady()?H.ask:'';if(LGT.s===1)return H.mori;
  if(LGT.s===2){const L=lightNeed();return list?_t`大燈還要 ${L.length} 樣東西：${L.map(id=>_t`${npcOf(id).name}（${LIGHT.parts[id].ask}）`).join(_t('、'))}`:_t`問問 <b>${L.map(id=>npcOf(id).name).join(_t('、'))}</b>，有沒有大燈能用的東西`;}
  if(LGT.s===3)return H.eve;if(LGT.s===4)return faroDay()?H.bridge:'';return LGT.s===5?H.lead:isleOpen()&&(list||!V.isle.lit)?ISLE.hint:'';}
// 打烊後大家到觀景台
const EVE_AT={mori:[4.05,-0.75,0.4],pip:[2.3,2.75,-0.35],juno:[0.9,4.2,-0.45],pom:[2.0,-2.9,0.35],vega:[0.5,-4.6,0.45],lulu:[0.1,2.4,-0.2]},EVE_ME=[2.2,0.6];   // [往外, 往右, 轉一點面向中間]；EVE_ME＝小泡站的位置。彼此至少隔 gapOf 那麼遠
$('lightGo').addEventListener('click',()=>{unlockAudio();$('day').classList.add('hidden');VISIT.id='deck';fadeTo(()=>{LGT.eve=true;LGT.back=NPCS.map(n=>[...n.pos]);
  for(const n of residents()){const [u,v,a]=EVE_AT[n.id],[x,z]=deckAt(u,v);n.pos[0]=x;n.pos[2]=z;n.pos[1]=heightAt(x,z);n.evRy=deckRy+a*0.8;n.g.rotation.y=n.evRy;hush(n);n.bkey='x';npcSync(n);}
  envT=2;LAMPS.parts(LIGHT.need);toast(LIGHT.walk,3.4);});});
function eveEnd(ok){fadeTo(()=>{LGT.eve=false;NPCS.forEach((n,i)=>{[n.pos[0],n.pos[1],n.pos[2]]=LGT.back[i];hush(n);n.bkey='x';npcSync(n);});LGT.force=-1;VISIT.id=null;envT=NIGHT.on?2:1;
  if(ok)[pos.x,pos.z]=deckAt(-1.6,0);LAMPS.parts(LGT.p);renderReqs();save();});}
// 點燈時的鏡頭：從大家左後方高一點的地方，看得到小泡、大燈和遠方的燈塔（手機畫面窄，退遠一點）
function eveCam(dt){const tall=camera.aspect<1,[cx,cz]=deckAt(tall?-14:-10,tall?-2.6:-5),[tx,tz]=deckAt(tall?6:7.9,tall?-0.6:-1.5);LGT.cam=Math.min(1,LGT.cam+dt*0.5);const k=LGT.cam*LGT.cam*(3-2*LGT.cam);
  camera.position.lerp(_fv.set(cx,tall?10.5:8,cz),k);_ft.copy(camT).lerp(tmpV.set(tx,tall?0.6:-0.1,tz),k);camera.lookAt(_ft);}
function lightStep(dt){LAMPS.tick(dt,time);windStep(dt);hueWind(dt);budWind(dt);milkWind(dt);faroStep(dt);
  if(LGT.eve&&!SCN.on&&!VISIT.busy&&LGT.s===3&&Math.hypot(DOORS.deck.ip.x-pos.x,DOORS.deck.ip.z-pos.z)<1.1){facing=deckRy;scnStart(LIGHT.eve,[],()=>eveEnd(true));}
  if(!SCN.on)return;
  if(LGT.eve){target=null;const [x,z]=deckAt(...EVE_ME),k=Math.min(1,dt*2);pos.x+=(x-pos.x)*k;pos.z+=(z-pos.z)*k;let d=deckRy-facing;d=Math.atan2(Math.sin(d),Math.cos(d));facing+=d*Math.min(1,dt*4);}   // 點燈時小泡站在大家中間
  if(SCN.mode==='answer'){SCN.t+=dt;const a=[0.8,1.6,2.4,3.6],i=a.findIndex(x=>SCN.t>=x&&SCN.t<x+0.5);LGT.force=i>=0?1:0;if(i>=0&&SCN.n===i){SCN.n=i+1;toast(LIGHT.flash4[i],i<3?0.7:1.4);}}
  scnTick(dt);}
function scnTick(dt){if(SCN.lock>0){SCN.lock-=dt;if(SCN.lock<=0&&SCN.mode!=='press')scnNext();return;}
  if(SCN.mode!=='press'&&(SCN.t-=dt)<=0)scnNext();}

/* Faro：不是客人，不點單；在觀景台等 → 跟著小泡走 → 待在噴泉邊 */
FARO=makeNPC({id:'faro',name:'Faro',pos:[0,0,0],look:[0,1],first:1e9,cfg:{ghost:{col:0xf3ead8,extra:(b,h)=>{const c=Light.hat(THREE,{rbox,cyl,sph,mesh,mat},0.52);h.add(c);const w=Light.beard(THREE,{sph});w.position.set(0,-0.12,0.6);h.add(w);}}}});
Object.assign(FARO,{kind:'faro',range:1,say:'',sayT:0,keep:false,sayQ:[],trail:[],top:new THREE.Vector3(),said:[],here:false,run:()=>faroTalk()});Object.defineProperties(FARO,{act:{get(){return LGT.s===4?_t('和 Faro 打招呼'):_t('和 Faro 聊聊');}},on:{get(){return FARO.here;}}});rigFor(FARO,FARO.cfg);INTER.push(FARO);
{const i=COL.indexOf(FARO.col);if(i>=0)COL.splice(i,1);FARO.col=null;}   // 不用碰撞箱：靠近時由 faroStep 輕輕推開
function faroTalk(){if(LGT.s===4){scnStart(LIGHT.faro.map(t=>['faro',t]),[],()=>{LGT.s=5;FARO.trail=[];toast(LIGHT.lead,4);renderReqs();});return;}
  const L=LGT.s===5?LIGHT.follow:LGT.s===6&&DAY.n>LGT.d&&!FARO.met?(FARO.met=true,LIGHT.hello):LIGHT.idle,f=L.filter(t=>!FARO.said.includes(t));hush(FARO);say(FARO,pick(f.length?f:L),4);FARO.said=[...FARO.said,FARO.say].slice(-4);FARO.joy=0.8;}
// 換日、開始夜間營業、讀檔後：Faro 和雲橋今天在不在、在哪裡
function faroSync(){if(!FARO)return;if(LGT.s===5&&!SCN.on)LGT.s=4;const on=faroDay(),n=FARO;LAMPS.bridge(on,LGT.s===6||saveReady===false);n.here=on;n.met=false;n.trail=[];hush(n);n.bkey='x';n.g.visible=n.sh.visible=on;n.bubble.visible=false;if(!on)return;
  const [x,z]=LGT.s===6?M(2.3,10.3):deckAt(1.2,0);n.pos[0]=x;n.pos[2]=z;n.pos[1]=0;n.g.rotation.y=LGT.s===6?Math.atan2(0-x,7-z):deckRy+Math.PI;n.home=[...n.pos];npcSync(n);if(!n.glb&&!n.asked)faroModel();}
async function faroModel(){const n=FARO;n.asked=true;   // Faro 來的時候才下載模型；讀不到就用程式畫的
  for(const f of MC.FARO.files)try{const q=await fetch(`models/${f}.glb`,{cache:'no-cache'});if(!q.ok)continue;const ld=await gltfLoader(),gl=await new Promise(async(a,b)=>ld.parse(await q.arrayBuffer(),'',a,b));fixVertexColors(gl.scene);const hatG=Light.dressFaro(THREE,{rbox,cyl,sph,mesh,mat},gl.scene);
    attachGLB(n,gl,MC.FARO);const md=n.glbModel,hb=md.getObjectByName('head');hatG.position.y+=MC.FARO.hat[1];hatG.position.z=MC.FARO.hat[2];hatG.scale.setScalar(MC.FARO.hat[3]);md.add(hatG);const w=Light.beard(THREE,{sph});w.position.set(...MC.FARO.beard);md.add(w);if(hb){hb.attach(hatG);hb.attach(w);}n.rig.scale.setScalar(MC.FARO.scale);return;}catch(e){console.warn('Faro 模型',e);}}
function faroStep(dt){const n=FARO;if(!n.here)return;const pd=Math.hypot(pos.x-n.pos[0],pos.z-n.pos[2]);n.walking=false;let face=null;const F=gapOf('player','faro');
  if(LGT.s===5){const T=n.trail,l=T.at(-1);if(!l||Math.hypot(l[0]-pos.x,l[1]-pos.z)>0.4)T.push([pos.x,pos.z]);if(T.length>400)T.splice(0,T.length-400);   // 踩著小泡走過的路，慢慢跟上
    if(pd>F+0.35&&!SCN.on){while(T.length>1&&Math.hypot(T[0][0]-n.pos[0],T[0][1]-n.pos[2])<0.3)T.shift();const dx=T[0][0]-n.pos[0],dz=T[0][1]-n.pos[2],d=Math.hypot(dx,dz)||1,st=Math.min(d,Math.max(2.2,Math.min(speed*1.15,(pd-F)*2.5))*dt);n.pos[0]+=dx/d*st;n.pos[2]+=dz/d*st;n.pos[1]=heightAt(n.pos[0],n.pos[2]);n.walking=true;face=Math.atan2(dx,dz);}
    else if(pd<F&&pd>0.01&&!SCN.on&&!phasing){let ux=(n.pos[0]-pos.x)/pd,uz=(n.pos[2]-pos.z)/pd;const k=Math.min(F-pd,speed*1.15*dt),l=uz*SQ.mx-ux*SQ.mz>=0?1:-1;   // 小泡走回來時，Faro 往旁邊讓
      const lx=-SQ.mz*l,lz=SQ.mx*l,ax=ux*0.6+lx,az=uz*0.6+lz,al=Math.hypot(ax,az)||1,at=[[ax/al,az/al],[ux,uz]].map(([a,b])=>[n.pos[0]+a*k,n.pos[2]+b*k]).find(([a,b])=>npcFree(n,a,b));n.pinned=!at;if(at){[n.pos[0],n.pos[2]]=at;n.pos[1]=heightAt(...at);T.length=0;T.push([pos.x,pos.z]);}}   // 讓開以後不用再走回原本的腳印
    else if(pd>F+0.1)n.pinned=false;
    const m=npcOf('mori');if(!SCN.on&&!DAY.over&&Math.hypot(m.pos[0]-n.pos[0],m.pos[2]-n.pos[2])<4.2&&Math.hypot(m.pos[0]-pos.x,m.pos[2]-pos.z)<4.6){m.faceT=60;m.faceTo=[n.pos[0],n.pos[2]];
      scnStart(LIGHT.meet,['mori'],()=>{LGT.s=6;LGT.d=DAY.n;m.faceT=0;n.home=[...n.pos];lightDone();NEWS=[...NEWS,{id:'bridge',day:DAY.n+1,told:[]}];toast(ISLE.invite,4.6);renderReqs();save();});}}
  if(SCN.on&&SCN.hold.includes('mori')){const m=npcOf('mori'),dx=m.pos[0]-n.pos[0],dz=m.pos[2]-n.pos[2],d=Math.hypot(dx,dz);face=Math.atan2(dx,dz);if(d>gapOf('mori','faro')+0.05){n.pos[0]+=dx/d*dt*1.3;n.pos[2]+=dz/d*dt*1.3;n.walking=true;}m.faceTo=[n.pos[0],n.pos[2]];}   // 見面時走到 Mori 旁邊
  if(face===null&&pd<6)face=Math.atan2(pos.x-n.pos[0],pos.z-n.pos[2]);
  if(face!==null){let da=face-n.g.rotation.y;da=Math.atan2(Math.sin(da),Math.cos(da));n.g.rotation.y+=da*Math.min(1,dt*(n.walking?6:3));}
  npcSync(n);n.top.set(n.pos[0],n.pos[1]+4.6,n.pos[2]);
  n.joy=Math.max(0,n.joy-dt);n.blinkT-=dt;if(n.blinkT<-0.12)n.blinkT=2+Math.random()*3;if(n.sayT>0&&(n.sayT-=dt)<=0)n.say='';
  if(n.face)drawFace(n.face,n.joy>0?'love':'happy',n.blinkT<0);
  if(n.glb){if(pd<4.5&&!n.near){n.near=true;if(!n.glb.lock)oneShot(n,'wave');}else if(pd>6)n.near=false;if(!n.glb.lock)playClip(n,n.walking&&n.glb.acts.walk?'walk':'idle');n.glb.mixer.update(dt);}
  else n.body.position.y=(n.float?n.float+Math.sin(time*2.2)*0.08:0)+(n.joy>0?Math.abs(Math.sin(n.joy*9))*0.35:0);
  if(LGT.s===4&&!n.say&&!SCN.on){n.say=_t('你好？');n.sayT=1e9;n.bkey='';}
  drawBubble(n);n.bubble.position.set(n.pos[0],n.pos[1]+3.7+Math.sin(time*2.5)*0.08,n.pos[2]);}
faroSync();   // 讀檔時

/* ---------- 雲橋小島共用：島上的走路、人、可以互動的東西、按鈕和提示（燈塔島、烤爐島、三色島、燈芽島、奶泡雲都用這一套） ----------
   每座島在 LAND 登記：get 蓋好的場景、items 專屬的互動、enter 上島、leave 離開、step 每一格畫面、act 對話裡的 '@…'、cast 要等誰的模型（試玩入口用）、S 這座島的狀態（mate＝一起來的居民） */
const LAND={isle:{get:isleGet,items:isleItems,enter:isleEnter,step:isleStep,act:isleDo},oven:{get:ovenGet,items:ovenItems,enter:ovenEnter,leave:ovenLeave,step:ovenStep,act:ovenDo,cast:()=>[RYE,npcOf('pip')],get S(){return OVS;}},
  hue:{get:hueGet,items:hueItems,enter:hueEnter,leave:hueLeave,step:hueStep,act:hueDo,cast:()=>[NIB,npcOf('juno')],get S(){return HUES;}},
  bud:{get:budGet,items:budItems,enter:budEnter,leave:budLeave,step:budStep,act:budDo,cast:()=>[WICK,npcOf('lulu')],get S(){return BUDS;}},
  milk:{get:milkGet,items:milkItems,enter:milkEnter,leave:milkLeave,step:milkStep,act:milkDo,cast:()=>[npcOf('mori')],get S(){return MILKS;}}};
const _isleN=new THREE.Color(0x6c7398);
// 互動項目：label＝按鈕上的字會變（空字串＝現在不能互動）、on＝現在有沒有、at＝位置會變、near＝自己決定算多近；spots 的小物上面有小星星
function landItems(I,id,list){I.items=[...list,...I.spots.map(s=>({...s,look:s.id,run:()=>{openLook(id,s.id);I.poke?.(s.id);}}))];
  I.items.forEach(it=>{if(!it.star)return;const m=new THREE.Sprite(new THREE.SpriteMaterial({map:lookTex,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));m.scale.setScalar(0.6);it.sp=m;I.over.add(m);});}
// 走回小鎮以後：鏡頭遠近、跟在後面的托盤恢復
function landBye(place){camera.fov=42;camera.updateProjectionMatrix();P.extra.forEach(t=>{t.userData.init=false;});toast(place.bye,3);}
// 請島上的人喝一杯：一天一次，只拿沒有客人在等的杯子，最想喝的（什麼都不加）優先。回傳第幾杯，-1＝沒有
function landCup(v,ok,fav){if(v.cup===DAY.n||!ok||!tray.length)return -1;const keep=Plan.reserved(tray,allWants()),L=tray.map((c,i)=>i).filter(i=>!keep.has(i));return L.find(i=>tray[i].d===fav&&!tray[i].top)??L[0]??-1;}
function landPick(){const I=VISIT.room,n=hostOf(VISIT.id),mate=LAND[VISIT.id].S?.mate?.g,skip=o=>{for(let p=o;p;p=p.parent)if(!p.visible||p===P.g||p===ring||p===mark)return true;return o.isSprite||o.isPoints||o.material.opacity<0.5&&!o.userData.spot;};
  const h=ray.intersectObjects(I.scene.children,true).find(h=>!skip(h.object)&&h.distance<70);if(!h||SCN.on)return;
  let k=null;for(let o=h.object;o&&!k;o=o.parent)k=o===n.g?'host':mate&&o===mate?'mate':o.userData.spot||null;
  if(k==='fire'&&OVS.stage==='load')k='mouth';   // 端著可頌時點磚窯＝走去送進窯
  const it=k&&I.items.find(i=>i.id===k&&(!i.zone||i.zone===I.zone));if(it&&it===nearest){interact(it);return;}
  target=it?it.ip.clone():h.point.clone();targetIt=it&&it.id!=='lamp'?it:null;stuck=0;I.clamp(target,INR,I.zone);mark.position.set(target.x,I.floor(target.x,target.z,I.zone,time)+0.08,target.z);mark.material.opacity=0.9;}
// 小泡走路（說話時不能走）→ 島上的人動完以後 landStand 站好、轉身、播動作。look＝說話時要看的方向，lift＝坐在椅子上時墊高多少
function landMove(I,dt,solid=true){const m=SCN.on?{moving:false}:readMove(dt);m.px=pos.x;m.pz=pos.z;
  if(m.moving){$('look').classList.add('hidden');pos.x+=m.mx*speed*m.moveK*dt;pos.z+=m.mz*speed*m.moveK*dt;}
  if(solid)collide(pos,I.col,INR);I.clamp(pos,INR,I.zone);return m;}
function landStand(I,dt,m,look,lift=0){
  if(target&&m.moving){if(Math.hypot(pos.x-m.px,pos.z-m.pz)<0.012)stuck+=dt;else stuck=0;if(stuck>0.5){const it=targetIt;target=null;targetIt=null;stuck=0;if(it&&it===nearest)interact(it);}}
  const fl=I.floor(pos.x,pos.z,I.zone,time)+lift,was=onGround;vy-=18*dt;pos.y+=vy*dt;if(pos.y<=fl||was&&vy<=0&&pos.y<fl+0.3){if(!was&&vy<-4)squash=1;pos.y=fl;vy=0;onGround=true;}else onGround=false;
  const turn=(from,to,k)=>{const d=Math.atan2(Math.sin(to-from),Math.cos(to-from));return from+d*Math.min(1,dt*k);};
  if(m.moving)facing=turn(facing,Math.atan2(m.mx,m.mz),12);else if(SCN.on)facing=turn(facing,look,4);
  P.g.position.copy(pos);P.g.rotation.y=facing;P.sh.position.set(pos.x,fl+0.06,pos.z);P.sh.material.opacity=Math.max(0.2,1-(pos.y-fl)*0.6);squash=Math.max(0,squash-dt*4);animPlayer(dt,m.moving);blinkPlayer(dt);if(P.anchor&&P.tray.visible)holdTray(time);}
// 島上的人：照 n.path 一個點一個點走過去、看著小泡、說話。o：face＝固定看哪裡、busy＝小泡不在旁邊時面向哪裡忙自己的、lift＝坐著時墊高、top＝泡泡多高、still＝不要讓開
function landFolk(n,I,dt,o={}){const dx=pos.x-n.pos[0],dz=pos.z-n.pos[2],pd=Math.hypot(dx,dz);let face=null;n.walking=false;
  const to=n.path?.[0];if(to){const a=to[0]-n.pos[0],b=to[1]-n.pos[2],d=Math.hypot(a,b);if(d<0.1||n.path.length>1&&(d<0.4||pd<BODY.player+BODY[n.id]+0.4&&d<2.2))n.path.shift();else{const st=Math.min(d,2.5*dt),G=BODY.player+BODY[n.id];let ux=a/d,uz=b/d;n.walking=true;
    if(!o.still&&pd<G+1.1&&dx*ux+dz*uz>0&&d>0.3){const s=dz*ux-dx*uz>0?-1:1,q=Math.min(1,(G+1.1-pd)/0.9)*1.5,vx=ux-uz*s*q,vz=uz+ux*s*q,l=Math.hypot(vx,vz);ux=vx/l;uz=vz/l;}   // 小泡站在路上：提早往旁邊繞
    n.pos[0]+=ux*st;n.pos[2]+=uz*st;face=Math.atan2(ux,uz);const ex=n.pos[0]-pos.x,ez=n.pos[2]-pos.z,e=Math.hypot(ex,ez);n.blk=e<G?(n.blk||0)+dt:0;
    if(e<G&&n.blk<0.9&&e>0.01){n.pos[0]=pos.x+ex/e*G;n.pos[2]=pos.z+ez/e*G;}}}   // 碰到了先自己退開；一直過不去（小泡站在他要去的地方）才請小泡讓一讓
  const busy=!n.walking&&o.busy!=null&&!SCN.on&&pd>2.7&&!n.say;
  if(o.face!=null&&!n.walking)face=o.face;else if(face===null)face=busy?o.busy:pd<9?Math.atan2(dx,dz):null;
  if(face!==null){let d=face-n.g.rotation.y;d=Math.atan2(Math.sin(d),Math.cos(d));n.g.rotation.y+=d*Math.min(1,dt*(n.walking?6:3));}
  if(!o.still&&Math.abs(pos.y-n.pos[1])<2)keepApart(n);
  const y=(n.pos[1]>1?n.pos[1]:I.floor(n.pos[0],n.pos[2],'ground',time))+(o.lift||0);n.g.position.set(n.pos[0],y,n.pos[2]);n.sh.position.set(n.pos[0],y+0.05,n.pos[2]);
  n.joy=Math.max(0,n.joy-dt);n.blinkT-=dt;if(n.blinkT<-0.12)n.blinkT=2+Math.random()*3;if(n.sayT>0&&(n.sayT-=dt)<=0)n.say='';if(n.face)drawFace(n.face,n.joy>0?'love':'happy',n.nap||n.shut||n.blinkT<0);   // nap＝打瞌睡、shut＝閉著眼睛
  if(n.glb){if(pd<5&&!n.near&&!n.nap){n.near=true;if(!n.glb.lock)oneShot(n,'wave');}if(!n.glb.lock)playClip(n,n.walking&&n.glb.acts.walk?'walk':busy&&n.glb.acts.busy?'busy':'idle');charPropState(n);n.glb.mixer.update(dt);}
  else n.body.position.y=(n.float?n.float+Math.sin(time*2.2)*0.08:0)+(n.joy>0?Math.abs(Math.sin(n.joy*9))*0.35:0);
  drawBubble(n);n.bubble.visible=n.bubble.visible&&(n.pos[1]>1)===(I.zone==='top');n.bubble.position.set(n.pos[0],y+(o.top||2.85)+Math.sin(time*2.5)*0.08,n.pos[2]);return pd;}
// 離哪樣東西最近（回傳還有幾樣小物沒看過）
function landNear(I,id){const v=V[id],place=placeOf(id);nearest=null;let best=1e9,left=0;for(const it of I.items){if(it.zone&&it.zone!==I.zone){if(it.sp)it.sp.visible=false;continue;}
    it.at?.(it);
    if(it.look){const L=place.items[it.look];it.act=_t`看看${(L.next&&lookOk(id,L.next)?L.next:L).name}`;const nw=!v.seen.includes(it.id)&&!I.peek.has(it.id);if(nw)left++;it.sp.visible=nw&&!SCN.on;it.sp.position.copy(it.star);it.sp.position.y+=Math.sin(time*2.4+it.ip.x)*0.07;it.sp.material.opacity=0.7+Math.sin(time*3+it.ip.x)*0.3;}
    const on=!it.on||it.on();if(it.sp&&!it.look){it.sp.visible=on&&!SCN.on;it.sp.position.copy(it.star);it.sp.position.y+=Math.sin(time*3)*0.12;}   // 劇情下一步要去的地方，上面也有星星
    if(!on)continue;if(it.label)it.act=it.label();if(!it.act)continue;
    const d=it.near?it.near():Math.hypot(it.ip.x-pos.x,it.ip.z-pos.z);if(d<it.range&&d<best){best=d;nearest=it;}}
  if(SCN.on)nearest=SCN;return left;}
// 按鈕、下方提示、腳下的圈圈
function landUI(I,dt,hint){const act=SCN.on?scnAct():nearest?$('look').classList.contains('hidden')?nearest.act:_t('看好了'):'';
  if(act!==lastAct){lastAct=act;$('act').classList.toggle('hidden',!act);$('actTxt').textContent=act;}
  if(hint!==lastHint){lastHint=hint;$('hint').innerHTML=hint;}
  ring.visible=!!nearest&&!SCN.on&&nearest.id!=='lamp';if(ring.visible){const it=nearest;ring.position.set(it.ip.x,I.floor(it.ip.x,it.ip.z,I.zone,time)+0.09,it.ip.z);const s=0.75+Math.sin(time*4)*0.04;ring.scale.set(s,s,1);}
  mark.material.opacity=Math.max(0,mark.material.opacity-dt*1.2);tickToast(dt);}
// 一段照時間發生的事 S.tl＝{t, L:[[幾秒後, 做什麼]…]}
function landTL(S,dt){if(!S.tl)return;const L=S.tl;L.t+=dt;while(L.L.length&&L.t>=L.L[0][0])L.L.shift()[1]();if(!L.L.length&&S.tl===L)S.tl=null;}
function landSmoke(I,sc,vy=0.75){const m=new THREE.Mesh(steamG,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.5,depthWrite:false}));m.position.copy(I.chimney);I.scene.add(m);fx.push({o:m,t:0,life:3,vy,delay:0,grow:true,sc,op:0.5});}   // 炊煙
// 說話時鏡頭轉到兩個人的側後方，都看得到
function landSide(n,k){const a=Math.atan2(pos.x-n.pos[0],pos.z-n.pos[2]),off=v=>Math.atan2(Math.sin(v-yaw),Math.cos(v-yaw)),p=off(a+0.95),q=off(a-0.95);yaw+=(Math.abs(p)<Math.abs(q)?p:q)*k;}
// 說話的泡泡一定要看得到：太靠近鏡頭（會變得很大）就沿著視線推遠一點，快超出畫面的就往中間靠
function landBubble(){const n=SCN.on?SCN.sp:VISIT.id==='bud'&&BUDS.stage==='sprout'&&WICK.say&&!WICK.nap&&WICK,b=n&&n.bubble;   // 找燈芽時 Wick 的提醒也要看得到
  if(!b||!b.visible)return;camera.updateMatrixWorld();const v=tmpV.copy(b.position).applyMatrix4(camera.matrixWorldInverse);if(v.z>-0.3)v.z=-0.3;
  const far=camera.aspect<1?7.5:7;if(-v.z<far)v.multiplyScalar(far/-v.z);const h=-v.z*Math.tan(camera.fov*Math.PI/360),w=h*camera.aspect,X=Math.max(0,w*0.97-b.scale.x/2),up=h*(camera.aspect<1?0.8:0.76)-b.scale.y/2;
  v.x=Math.max(-X,Math.min(X,v.x));v.y=Math.max(-h*0.2,Math.min(up,v.y));b.position.copy(v.applyMatrix4(camera.matrixWorld));}
// 英文的泡泡比較寬：客人在畫面邊邊時往中間推一點，才不會被切掉
function wideBubbles(){for(const n of NPCS){const b=n.bubble;if(!b.visible||!n.bw)continue;const v=tmpV.copy(b.position).applyMatrix4(camera.matrixWorldInverse);if(v.z>-2)continue;
  const w=-v.z*Math.tan(camera.fov*Math.PI/360)*camera.aspect,X=Math.max(0,w*0.97-b.scale.x*n.bw/BW/2),k=Math.max(0,Math.min(1,(1.3-Math.abs(v.x)/w)/0.3));   // 人已經在畫面外就不推
  v.x+=(Math.max(-X,Math.min(X,v.x))-v.x)*k;b.position.copy(v.applyMatrix4(camera.matrixWorld));}}
function landDraw(I,night){landBubble();renderer.toneMappingExposure=1.05+night*0.12;if(!hq&&frame%2===0)renderer.shadowMap.needsUpdate=true;
  renderer.render(I.scene,camera);renderer.autoClear=false;renderer.clearDepth();renderer.render(I.over,camera);renderer.autoClear=true;}
// 島上的鏡頭：平常可以自由轉；演的時候轉到看得清楚的角度 C（{at 看哪裡, yaw, pitch, dist, tall＝手機直的時候多遠}），自己拖曳時不搶。沒有 C 就看著說話的兩個人
function landCam(I,dt,n,C){const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),tall=camera.aspect<1,k=Math.min(1,dt*1.7);pitch=clamp(pitch,C?Math.min(0.2,C.pitch):0.2,1.15);dist=clamp(dist,C?Math.min(6.5,C.dist):SCN.on?6.5:8,20);
  if(SCN.on&&!(down&&down.drag)){if(C){yaw+=Math.atan2(Math.sin(C.yaw-yaw),Math.cos(C.yaw-yaw))*k;pitch+=(C.pitch+(tall?0.06:0)-pitch)*k;dist+=((tall?C.tall:C.dist)-dist)*k;}else{landSide(n,k);if(dist<8)dist+=(8.5-dist)*k;}}
  camT.lerp(C?tmpV.set(...C.at):SCN.on?tmpV.set((pos.x+n.pos[0])/2,pos.y+1.5,(pos.z+n.pos[2])/2):tmpV.set(pos.x,pos.y+1.4,pos.z),Math.min(1,dt*(SCN.on?2.2:6)));
  camera.position.set(camT.x+Math.sin(yaw)*Math.cos(pitch)*dist,Math.max(0.7,camT.y+Math.sin(pitch)*dist),camT.z+Math.cos(yaw)*Math.cos(pitch)*dist);
  _ft.copy(camT);_ft.y+=clamp((pos.z-12.5)/7,0,1)*(tall?2.6:1.7);camera.lookAt(_ft);I.see(camera,pos,I.zone,SCN.on);}   // 剛走上橋時抬頭看整座島
// ---- 小鎮這一側和島上的人（烤爐島、三色島、燈芽島、奶泡雲共用） ----
const landV=(x,y,z)=>new THREE.Vector3(x,y,z),landH={rbox,cyl,sph,mesh,mat,canvasTex};
// 雲橋的入口，加上打烊小結的按鈕（#島名Go）。W＝那座島的 gate、D＝文字、open()＝現在有沒有雲橋
function landDoor(id,W,D,open){const [x,z]=W.ip,[a,b]=W.out;DOORS[id]={kind:'bridge',id,name:D.name,act:D.act,range:1.3,ip:landV(x,0,z),top:landV(x,3.3,z),house:landV(a,0,b),get on(){return !VISIT.id&&open();},run:()=>enterRoom(id)};INTER.push(DOORS[id]);$(id+'Go').addEventListener('click',()=>{unlockAudio();enterRoom(id);});}
// 住在島上的人：不是客人，沒有訂單和碰撞，只在島上出現
function landNew(id,name,ghost){const n=makeNPC({id,name,pos:[0,0,0],look:[0,1],first:1e9,cfg:{ghost}});Object.assign(n,{kind:id,say:'',sayT:0,keep:false,sayQ:[],said:[],path:[]});rigFor(n,n.cfg);n.g.visible=n.sh.visible=n.bubble.visible=false;
  const i=COL.indexOf(n.col);if(i>=0)COL.splice(i,1);n.col=null;return n;}
// 下載他的模型：dress＝貼上表情以前先換裝、after＝裝好以後。讀不到就留著程式畫的樣子
async function landModel(n,cfg,dress,after){n.asked=true;
  for(const f of cfg.files)try{const q=await fetch(`models/${f}.glb`,{cache:'no-cache'});if(!q.ok)continue;const ld=await gltfLoader(),gl=await new Promise(async(a,b)=>ld.parse(await q.arrayBuffer(),'',a,b));fixVertexColors(gl.scene);dress?.(gl.scene);
    attachGLB(n,gl,cfg);after?.(n.glbModel);n.rig.scale.setScalar(cfg.scale);return;}catch(e){console.warn(n.name+' 模型',e);}}
// 打烊後居民也來了：人暫時搬進島的場景（S.mate），離開時送回小鎮原本的地方
function landMateIn(S,I,p,[x,z]){S.mate=p;S.home={pos:[...p.pos],ry:p.g.rotation.y,ctable:p.ctable,station:p.station};p.ctable=p.station=null;if(p.cprops)p.cprops.clip=null;hush(p);p.near=false;p.path=[];p.walking=false;p.faceT=0;p.bkey='x';
  p.pos[0]=x;p.pos[1]=0;p.pos[2]=z;p.g.rotation.y=0;p.g.scale.multiplyScalar(PS);p.sh.scale.multiplyScalar(PS);p.g.visible=p.sh.visible=true;I.scene.add(p.g,p.sh);I.over.add(p.bubble);}
function landMateOut(S){const p=S.mate,B=S.home;if(!p)return;S.mate=null;hush(p);[p.pos[0],p.pos[1],p.pos[2]]=B.pos;p.g.rotation.y=B.ry;p.ctable=B.ctable;p.station=B.station;if(p.cprops)p.cprops.clip=null;p.g.scale.multiplyScalar(1/PS);p.sh.scale.multiplyScalar(1/PS);scene.add(p.g,p.sh);overlay.add(p.bubble);p.near=false;npcSync(p);p.bkey='x';if(p.col)p.col.h=-10;}
function landHand(v){if(P.anchor){P.g.updateMatrixWorld(true);P.anchor.getWorldPosition(v);v.y+=0.04;}else v.set(pos.x+Math.sin(facing)*0.72,pos.y+0.72,pos.z+Math.cos(facing)*0.72);return v;}   // 小泡手上：放托盤的那個位置
function landSay(n,L){const f=L.filter(t=>!(n.said||[]).includes(t));hush(n);say(n,pick(f.length?f:L),4.4);n.said=[...(n.said||[]),n.say].slice(-5);n.joy=0.8;}   // 隨口說一句，盡量不重複
// 在小鎮上把帶回來的東西交給居民：飄到他面前（spin＝慢慢轉給他看；不轉的面向小泡這邊）
function landFly(S,id,dt){const f=S.fly;if(!f)return;const p=npcOf(id),a=p.g.rotation.y,k=Math.min(1,dt*2.6);f.t+=dt;f.g.position.lerp(tmpV.set(p.pos[0]+Math.sin(a)*1.25,p.pos[1]+1.35+Math.sin(time*2.4)*0.05,p.pos[2]+Math.cos(a)*1.25),k);if(f.spin!==false)f.g.rotation.y+=dt*0.7;else f.g.rotation.y=yaw;}
function landFlyEnd(S){if(S.fly){S.fly.g.removeFromParent();S.fly=null;}}

/* ---------- 燈塔島（長相在 isle.js，對話和文字在 data.js 的 ISLE） ----------
   有雲橋的日子，走到觀景台盡頭（或打烊小結的按鈕）→ enterRoom('isle')，進出共用作客那一套，走動和鏡頭是自己的 isleStep。
   第一次：Faro 在橋頭迎接 greet → 走到燈塔門口 door → 上瞭望台 up → 叫醒小雲 wake、按三下、小鎮回答 → 下樓 down → Faro 說小雲的來歷 half → 自由逛 free。
   點過燈以後每次上島都是 free：可以聊天、請 Faro 喝一杯沒人要的咖啡、再點一次燈。紀錄在 V.isle（存檔欄位 visit.isle） */
const ISL={room:null,stage:'free',tl:null,tf:0,zm:0,dim:false,T:0,hi:false};
function isleGet(){return ISL.room||(ISL.room=Isle.build(THREE,{rbox,cyl,sph,mesh,mat,canvasTex}));}
{const [x,z]=deckAt(DECK.len-0.45,0.8),[a,b]=deckAt(DECK.len+3,0.8);DOORS.isle={kind:'bridge',id:'isle',name:ISLE.name,act:ISLE.act,range:1.2,ip:new THREE.Vector3(x,0,z),house:new THREE.Vector3(a,0,b),get on(){return !VISIT.id&&isleOpen();},run:()=>enterRoom('isle')};INTER.push(DOORS.isle);}
$('isleGo').addEventListener('click',()=>{unlockAudio();enterRoom('isle');});
function isleItems(I){const [dx,dz]=I.at(I.down),n=FARO,met=()=>ISL.stage!=='greet';return [
    {id:'host',zone:'',ip:new THREE.Vector3(),at:it=>it.ip.set(...n.pos),on:()=>met()&&Math.abs(n.pos[1]-pos.y)<=2,range:2,label:()=>{const i=isleCup();return i>=0?`${ISLE.give}${DRINKS[tray[i].d].name}`:ISLE.talk;},run:isleTalk},
    {id:'door',zone:'ground',ip:I.exit,range:1.3,act:ISLE.back,run:()=>leaveRoom(()=>{ISL.zm=0;landBye(ISLE);})},
    {id:'up',zone:'ground',ip:I.door,range:1.3,on:met,act:ISLE.up,run:()=>isleZone('top')},{id:'down',zone:'top',ip:new THREE.Vector3(dx,Isle.TOP,dz),range:0.95,act:ISLE.down,run:()=>isleZone('ground')},
    {id:'lamp',zone:'top',ip:new THREE.Vector3(),at:it=>it.ip.set(pos.x,Isle.TOP,pos.z),near:()=>ISL.stage==='wake'?0.2:1.05,range:9,label:()=>ISL.tl||I.cloud.mode==='yawn'?'':I.cloud.mode==='sleep'?ISLE.wake:ISLE.light,run:isleLamp}];}
function isleEnter(I){const v=V.isle,n=FARO,tall=camera.aspect<1;I.model(LH.model);I.season(SEASONS[CLOCK.season]);I.quality(hq?2048:1024);I.zone='ground';I.snap=true;I.lamp.light(0);I.lamp.beam(false);I.windows(v.lit&&envT>0.8?1:0);
  Object.assign(ISL,{T:envT,dim:false,tl:null,tf:0,hi:false,stage:!v.lit?'greet':v.told?'free':'half'});I.cloud.mode=ISL.stage==='half'?'follow':'sleep';I.cloud.g.position.set(0,ISL.stage==='half'?2.5:Isle.TOP+2.12,0);
  if(v.last!==DAY.n){v.n++;v.last=DAY.n;}n.walking=false;n.near=false;n.path=[];pos.set(I.start.x,0,I.start.z);facing=Math.PI;yaw=0;pitch=0.36;dist=tall?16:14;camT.set(0,1.4,17.5);save();}
// 上瞭望台、下來
function isleZone(z){fadeTo(()=>{const I=VISIT.room,n=FARO,top=z==='top',tall=camera.aspect<1;I.zone=z;I.snap=true;vy=0;onGround=true;ISL.tl=null;n.path=[];
  if(top){const [x,zz]=I.at(I.stand);pos.set(x,Isle.TOP,zz);facing=I.stand;isleView(1);
    if(ISL.stage==='door'||ISL.stage==='greet'){ISL.stage='up';const [a,b]=I.at(I.hostTop);n.pos[0]=a;n.pos[1]=Isle.TOP;n.pos[2]=b;n.g.rotation.y=I.stand;hush(n);scnStart(ISLE.up1,[],()=>{ISL.stage='wake';});}}
  else{pos.set(I.door.x,0,I.door.z+0.7);facing=0;yaw=0.3;pitch=0.42;dist=tall?15:11.5;
    if(n.pos[1]>1){n.pos[0]=1.7;n.pos[1]=0;n.pos[2]=7.6;}
    if(ISL.stage==='down')isleHalf();else if(ISL.stage==='free')ISL.dim=false;}
  camT.set(pos.x,pos.y+1.3,pos.z);});}
// 瞭望台的鏡頭：從大燈後面看過去，小泡和 Faro 站在兩邊，中間是遠方的小鎮。k＝這次靠近多少（1＝直接換過去）
function isleView(k){const tall=camera.aspect<1,d=Math.PI-0.06-yaw;yaw+=Math.atan2(Math.sin(d),Math.cos(d))*k;pitch+=((tall?0.5:0.46)-pitch)*k;dist+=((tall?14:10.2)-dist)*k;}
function isleHalf(){scnStart(ISLE.half,[],()=>{V.isle.told=true;ISL.stage='free';ISL.dim=false;save();});}
function isleYawn(){const c=VISIT.room.cloud;c.mode='yawn';c.k=0;const [x,z]=VISIT.room.at(0,3.9);c.goal.set(x,Isle.TOP+1.3,z);ISL.dim=true;toast(ISLE.yawn,3);}
// 一段照時間發生的事：[幾秒後, 做什麼]
const isleTL=(...L)=>{ISL.tl={t:0,L};};
function isleAnswer(t0){return [...ISLE.flash3.map((s,i)=>[t0+i*0.8,()=>{ISL.tf=1;if(!V.isle.lit)toast(s,i<2?0.7:1.8);}]),[t0+2.4,()=>VISIT.room.windows(1,V.isle.lit?160:330)]];}   // 小鎮亮三下，窗戶再一扇一扇亮
function isleDo(k){const I=VISIT.room,n=FARO,pause=t=>{SCN.mode='pause';SCN.lock=t;};
  if(k==='wake'){isleYawn();pause(3.1);return;}
  if(k==='press'){I.windows(0);scnPress(ISLE.press,scnLamp(I.lamp,1.4));return;}
  if(k==='town'){isleTL(...isleAnswer(0.8));pause(6.2);return;}
  if(k==='joy'){V.isle.lit=DAY.n;isleDone();NEWS=[...NEWS,{id:'isle',day:DAY.n+1,told:[]}];n.joy=2.4;I.cloud.joy=2.4;I.lamp.beam(true);if(n.glb)oneShot(n,'happy');oneShot(P,'happy');rewardHearts(ISLE.reward);chime([523,659,784,1047,1319]);toast(`${ISLE.done} +${ISLE.reward} ♥`,4);renderReqs();save();pause(2.2);return;}
  if(k==='gift'){if(!HS.gifts.includes('cloud'))HS.gifts.push('cloud');V.home.seen=V.home.seen.filter(x=>x!=='gifts');I.cloud.joy=2;const c=I.cloud.g.position;roomPoof(tmpV.set(c.x,c.y-0.3,c.z-0.2));toast(ISLE.gift,4);save();scnNext();return;}
  scnNext();}
function isleLamp(){const I=VISIT.room,c=I.cloud;if(ISL.tl||c.mode==='yawn')return;
  if(ISL.stage==='wake'){scnStart(ISLE.wake1,[],()=>{ISL.stage='down';});return;}
  if(c.mode==='sleep'){isleYawn();return;}
  ISL.dim=true;const on=i=>[i*0.75,()=>{I.lamp.light(1);chime([784+i*88]);setTimeout(()=>I.lamp.light(0),420);}];   // 再點一次燈：三下，小鎮回三下
  isleTL(on(0),on(1),on(2),[2.3,()=>I.windows(0)],...isleAnswer(3),[5.2,()=>toast(ISLE.relit[0],2.6)],[7,()=>{}]);}
function isleCup(){return landCup(V.isle,ISL.stage==='free','latte');}   // 請 Faro 喝一杯：最想喝什麼都不加的拿鐵
function isleTalk(){const n=FARO,i=isleCup();if(i>=0){const [c]=tray.splice(i,1),k=c.top?'top':c.d==='latte'?'latte':'other',C=VISIT.room.cloud;renderTray();V.isle.cup=DAY.n;n.joy=1.6;if(n.glb)oneShot(n,'happy');if(k==='latte')C.mode='cup';
    rewardHearts(ISLE.cupHeart);chime([659,784,988]);toast(`${ISLE.cupT} +${ISLE.cupHeart} ♥`,3.4);scnStart(ISLE.cup[k].map(t=>['faro',t]),[],()=>{if(C.mode==='cup')C.mode='follow';});save();return;}
  const f=ISLE.talks.filter(t=>!n.said.includes(t));hush(n);say(n,pick(f.length?f:ISLE.talks),4.2);n.said=[...n.said,n.say].slice(-5);n.joy=0.8;}
// 在島上時每一格畫面做的事
function isleStep(dt){const I=VISIT.room,v=V.isle,n=FARO,top=I.zone==='top',m=landMove(I,dt,!top);
  landFolk(n,I,dt,{face:SCN.on&&top&&!SCN.sp?0:null});I.clamp(pos,INR,I.zone);   // 等小鎮回答的時候，大家看著小鎮
  landStand(I,dt,m,top&&!SCN.sp?0:Math.atan2(n.pos[0]-pos.x,n.pos[2]-pos.z));
  // 劇情往前走
  const fd=Math.hypot(pos.x-n.pos[0],pos.z-n.pos[2]);
  if(!SCN.on&&!VISIT.busy&&!top&&fd<4){
    if(ISL.stage==='greet'){const go=()=>{ISL.stage='door';n.path=[[2.4,6.6]];};if(v.inv){say(n,ISLE.wait,3.6);go();}else scnStart(ISLE.first,[],()=>{v.inv=true;go();save();});}
    else if(ISL.stage==='half')isleHalf();
    else if(ISL.stage==='free'&&!ISL.hi){ISL.hi=true;say(n,pick(ISLE.hello),4);}}
  if(SCN.on&&top){const a=Math.atan2(pos.x,pos.z);let d=I.stand-a;if(a<I.hostTop)d-=Math.PI*2;const k=Math.min(1,dt*2.2),q=Math.hypot(pos.x,pos.z),[x,z]=I.at(a+d*k,q+(Isle.RING-q)*k);pos.x=x;pos.z=z;}   // 在瞭望台說話時，小泡繞到 Faro 旁邊站好（不穿過他）
  if(SCN.on)scnTick(dt);
  landTL(ISL,dt);
  ISL.tf=Math.max(0,ISL.tf-dt*2.1);I.townFlash(Math.min(1,ISL.tf*1.4));
  // 小雲：打完呵欠就跟著小泡；小泡上橋時停在島邊看著
  const c=I.cloud;if(c.mode==='yawn'&&c.k>3.1){c.mode='follow';if(!SCN.on)I.lamp.beam(true);}
  if(c.mode==='follow'){if(top){const [a,b]=SCN.on?I.at(0,3.9):I.at(Math.atan2(pos.x,pos.z)+0.5,3.9);c.goal.set(a,Isle.TOP+(SCN.on?1.15:1.6),b);}   // 待在旁邊低一點的地方，才不會擋到遠方的小鎮
    else if(pos.z>12)c.goal.set(1.1,1.5,11.4);else c.goal.set(pos.x+Math.sin(facing+2.3)*1.35,1.95,pos.z+Math.cos(facing+2.3)*1.35);}
  if(c.mode==='cup'){const a=n.g.rotation.y;c.goal.set(n.pos[0]+Math.sin(a)*1.05,1.35,n.pos[2]+Math.cos(a)*1.05);}
  I.model(LH.model);for(const f of I.tick)f(dt,time,camera);   // 模型如果上島後才下載好，這時換上（換過就不再做）
  if(frame%34===0)landSmoke(I,1.1);   // 小屋的炊煙
  tickFx(dt);const left=landNear(I,'isle');
  const S=ISL.stage,hint=SCN.on?SCN.mode==='press'?ISLE.pressHint:SCN.lock>0?'……':_t`${PRESS}聽下一句`:S==='greet'?ISLE.walk:S==='door'?ISLE.door:S==='wake'||top&&c.mode==='sleep'?`${PRESS}${ISLE.wakeHint}`:S==='down'?ISLE.downHint:top?ISL.tl||c.mode==='yawn'?'……':ISLE.lampHint:left?ISLE.left(left):ISLE.home;
  landUI(I,dt,hint);
  // 光線：跟著小鎮今天的時間；小雲打呵欠時暗下來
  ISL.T+=((ISL.dim?2:Math.min(envT,1))-ISL.T)*Math.min(1,dt*(ISL.dim?1.1:0.55));envAt(ISL.T);const night=Math.max(0,Math.min(1,ISL.T-1));I.env(ENV,night,_isleN);
  // 鏡頭：和鎮上一樣可以自由轉；瞭望台上演的時候自動擺好
  const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),tall=camera.aspect<1;pitch=clamp(pitch,0.2,1.15);dist=clamp(dist,top?6.5:8,top?tall?16:13:20);if(SCN.on&&!(down&&down.drag))top?isleView(Math.min(1,dt*1.8)):landSide(n,Math.min(1,dt*1.8));
  camT.lerp(SCN.on?tmpV.set((pos.x+n.pos[0])/2,pos.y+1.5,(pos.z+n.pos[2])/2):tmpV.set(pos.x,pos.y+1.4,pos.z),Math.min(1,dt*(SCN.on?2.5:6)));
  camera.position.set(camT.x+Math.sin(yaw)*Math.cos(pitch)*dist,Math.max(top?Isle.TOP+0.6:0.7,camT.y+Math.sin(pitch)*dist),camT.z+Math.cos(yaw)*Math.cos(pitch)*dist);
  // 剛走上橋時抬頭看整座燈塔；小鎮回答的時候往小鎮靠近一點
  ISL.zm+=((SCN.on&&ISL.tl?1:0)-ISL.zm)*Math.min(1,dt*1.6);if(ISL.zm<0.004)ISL.zm=0;const fov=42-ISL.zm*(tall?6:13);if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
  _ft.copy(camT);if(!top)_ft.y+=clamp((pos.z-12.5)/7,0,1)*(tall?4.4:3);else if(ISL.zm)_ft.lerp(tmpV.set(0,Isle.TOP-1.6,14),ISL.zm*0.8);camera.lookAt(_ft);I.see(camera,pos,I.zone,SCN.on);
  landDraw(I,night);}

/* ---------- 烤爐島（長相在 oven.js，文字在 data.js 的 OVEN） ----------
   從麵包店後面的雲橋走過去，Pip 的師傅 Rye 住在那裡。第一次：把紙袋交給他（greet）→ 大木桌揉麵、捲可頌（knead）→ 端進大磚窯（load）→ 長椅上坐著等（bench）→ 出爐 → 自由逛（free）。
   回小鎮把可頌拿給 Pip（V.oven.s 從 2 變 3）以後，橋來的日子打烊再去，Pip 會一起在島上。 */
const OVS={room:null,stage:'free',tl:null,hi:false,T:0,warm:false,sit:false,me:null,cam:null,hold:'',to:null,mate:null,fly:null};   // me＝說話時小泡站哪裡、cam＝鏡頭看哪裡、hold＝手上拿的（bag／bread）、to＝那樣東西要飄去哪裡、mate＝一起來的 Pip、fly＝拿給 Pip 的可頌
const OVEN_CAM={table:{at:[-5.9,1.15,3.0],yaw:0.85,pitch:0.42,dist:7.6,tall:10.5},oven:{at:[0.9,1.5,-0.8],yaw:-0.3,pitch:0.24,dist:9,tall:13},bench:{at:[5.6,1.1,0.6],yaw:-0.95,pitch:0.3,dist:8,tall:11.5},
  back:{at:[3.2,1.4,-0.8],yaw:1.0,pitch:0.42,dist:11,tall:15.5},quick:{at:[-3,1.2,0.6],yaw:0.25,pitch:0.42,dist:12,tall:17},duo:{at:[-6.8,1.2,2.3],yaw:0.15,pitch:0.34,dist:8.4,tall:12}};
function ovenGet(){return OVS.room||(OVS.room=Oven.build(THREE,landH));}
WIND=Oven.gate(THREE,landH,{scene,rails:FGATE,radius:WALK_R});
landDoor('oven',WIND,OVEN,ovenOpen);
// 師傅 Rye：不是客人，只在島上出現；第一次有雲橋時才下載模型，讀不到就用程式畫的
RYE=landNew('rye','Rye',{col:0xe3bd8a,extra:(b,h)=>{chefHat(h,0.5);const w=Oven.beard(THREE,{sph,rbox});w.position.set(0,-0.08,0.56);h.add(w);}});
function ryeModel(){return landModel(RYE,MC.RYE,g=>Oven.dressRye(THREE,landH,g),md=>{const w=Oven.beard(THREE,{sph,rbox});w.position.set(...MC.RYE.beard);md.add(w);md.getObjectByName('head')?.attach(w);});}
// 換日、開始夜間營業、讀檔後：遠方看不看得到島、雲橋在不在。grow＝雲橋一朵一朵長出來（Pip 剛說完的時候）
function ovenSync(grow){if(!WIND)return;const on=ovenOpen();WIND.show(V.oven.s>0||ovenReady());WIND.bridge(on,!grow);if(on&&!RYE.asked)ryeModel();}
ovenSync();   // 讀檔時雲橋已經在的
function windStep(dt){if(!WIND.g.visible)return;WIND.tick(dt,time);
  if(frame%46===0){const m=new THREE.Mesh(steamG,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.5,depthWrite:false,fog:false}));m.position.copy(WIND.smoke);m.userData.noPick=true;scene.add(m);fx.push({o:m,t:0,life:5,vy:0.9,delay:0,grow:true,sc:3,op:0.5});}
  landFly(OVS,'pip',dt);}
function ovenHint(list){const H=OVEN.hint,v=V.oven;if(NIGHT.on)return '';return v.s===0?ovenReady()?H.ask:'':v.s===1?H.go:v.s===2?DAY.over?'':H.give:list&&ovenOpen()&&!DAY.over?H.again:'';}
// 在小鎮上和 Pip 說：一開始請小泡帶可頌去；烤好以後把師傅的可頌拿給她
function ovenPip(n){const L=t=>t.map(x=>x[0]==='@'?[x]:['pip',x]),v=V.oven;n.faceT=0;
  if(v.s===0)scnStart(L(OVEN.ask),['pip'],()=>{v.s=1;npcThanks(n);n.joy=1.4;toast(OVEN.got,3.6);toast(OVEN.bridge,4);ovenSync(true);renderReqs();save();});
  else scnStart(L(OVEN.give),['pip'],()=>{v.s=3;ovenDone();landFlyEnd(OVS);NEWS=[...NEWS,{id:'oven',day:DAY.n+1,told:[]}];npcThanks(n);n.joy=2;rewardHearts(OVEN.reward2);chime([523,659,784,1047]);toast(`${OVEN.given} +${OVEN.reward2} ♥`,4);if(TRY)toast(TRY.D.done,5.5);renderReqs();save();});
  return true;}
function ovenGive(){const p=npcOf('pip'),g=new THREE.Group();Oven.croissant(landH,g,new THREE.MeshStandardMaterial({color:0xd58a3c,roughness:0.62}),1.5,1.5);g.position.set(pos.x,pos.y+1.3,pos.z);g.userData.noPick=true;scene.add(g);OVS.fly={g,t:0};
  p.joy=2.2;if(p.glb)oneShot(p,'happy');chime([659,784,988]);SCN.mode='pause';SCN.lock=1.7;}

// ---- 島上 ----
function ovenItems(I){const n=RYE,A=I.at,free=()=>OVS.stage==='free',v3=([x,z])=>landV(x,0,z),far=o=>Math.hypot(o.pos[0]-pos.x,o.pos[2]-pos.z)-0.8;return [
    {id:'host',ip:landV(0,0,0),at:it=>it.ip.set(n.pos[0],0,n.pos[2]),on:free,near:()=>far(n),range:2.5,label:()=>{const i=ovenCup();return i>=0?`${OVEN.give2}${DRINKS[tray[i].d].name}`:OVEN.talk;},run:ovenTalk},
    {id:'mate',ip:landV(0,0,0),at:it=>{if(OVS.mate)it.ip.set(OVS.mate.pos[0],0,OVS.mate.pos[2]);},on:()=>free()&&!!OVS.mate,near:()=>far(OVS.mate),range:2.5,act:OVEN.talkPip,run:()=>landSay(OVS.mate,OVEN.pipTalks)},
    {id:'door',ip:I.exit,range:1.3,act:OVEN.back,run:()=>leaveRoom(()=>landBye(OVEN))},
    {id:'table',ip:v3(A.table),range:1.7,on:()=>OVS.stage==='knead',star:landV(A.table[0],2.15,A.table[1]-1.55),act:OVEN.table,run:ovenKnead},
    {id:'more',ip:v3(A.more),range:1.05,on:()=>free()&&V.oven.bake!==DAY.n,act:OVEN.more,run:ovenMore},
    {id:'mouth',ip:I.mouth.clone(),range:1.5,on:()=>OVS.stage==='load',star:landV(0,2.5,I.mouth.z-1.1),act:OVEN.mouth,run:()=>ovenScn(OVEN.load,'oven',[I.mouth.x,I.mouth.z],()=>ovenTo('bench'))},
    {id:'bench',ip:A.bench0.clone(),range:1.6,on:()=>OVS.stage==='bench',star:landV(A.bench[0],2.1,A.bench[1]-0.2),act:OVEN.bench,run:()=>ovenScn(OVEN.sit,'bench',null,()=>{const [x,z]=A.getUp;pos.x=x;pos.z=z;OVS.sit=false;OVS.warm=false;ovenTo('free');})}];}
function ovenEnter(I){const v=V.oven,n=RYE,A=I.at,tall=camera.aspect<1,S=OVS;I.quality(hq?2048:1024);I.snap=true;if(!n.asked)ryeModel();
  if(v.s>1&&!HS.gifts.includes('oven'))HS.gifts.push('oven');   // 上次在拿到之前就關掉遊戲的話，這裡補上
  Object.assign(S,{T:envT,warm:false,sit:false,me:null,cam:null,tl:null,to:null,hi:false,stage:v.s>1?'free':'greet',hold:v.s>1||v.inv?'':'bag',mate:null});
  I.bag.g.visible=S.hold==='bag';I.bag.g.scale.setScalar(1);I.bag.good.visible=I.bag.bad.visible=false;I.bread.g.visible=false;I.fire.goal=0;I.dough.set('ball');n.path=[];n.near=false;
  if(S.stage==='free'){const p=mateAlong('oven')&&npcOf('pip').state==='resident'?npcOf('pip'):null,[x,z]=p?A.hostSide:A.hostTable;n.pos[0]=x;n.pos[2]=z;n.g.rotation.y=p?1.2:0;if(p)landMateIn(OVS,I,p,A.hostTable);}
  if(v.last!==DAY.n){v.n++;v.last=DAY.n;}pos.set(I.start.x,0,I.start.z);facing=Math.PI;yaw=0;pitch=0.34;dist=tall?16:14;camT.set(0,1.4,17.5);if(S.hold)landHand(I.bag.g.position);save();}
function ovenLeave(I){const S=OVS;I.bag.g.visible=I.bread.g.visible=false;RYE.g.visible=RYE.sh.visible=RYE.bubble.visible=false;S.stage='free';S.tl=null;landMateOut(S);}
// 換下一段：Rye 先走去那裡等
function ovenTo(k){const A=VISIT.room.at,n=RYE;OVS.stage=k;OVS.cam=null;OVS.me=null;
  n.path=k==='knead'?[[0.2,5.6],A.via,A.hostTable]:k==='load'?[A.via,A.hostOven]:k==='bench'?[A.hostUp,A.hostBench]:[A.hostUp,[2.4,2.0],A.via,A.hostTable];n.path=n.path.map(p=>[...p]);}
// 演一段：cam＝鏡頭、me＝小泡站到哪裡，演完鏡頭回到小泡身上
function ovenScn(L,cam,me,end){OVS.cam=OVEN_CAM[cam]||null;OVS.me=me;scnStart(L,OVS.mate?['pip']:[],()=>{OVS.cam=null;OVS.me=null;end();});}
const ovenTL=(...L)=>{OVS.tl={t:0,L};};
function ovenKnead(){ovenScn(OVEN.knead,'table',VISIT.room.at.table,()=>{const I=VISIT.room;I.dough.set('none');ovenBread(I);OVS.hold='bread';ovenTo('load');});}
function ovenMore(){ovenScn(OVEN.bake,'table',VISIT.room.at.table,()=>{const I=VISIT.room;I.dough.set('ball');OVS.stage='free';});}
function ovenMeet(){ovenScn(OVEN.together,'duo',null,()=>{V.oven.met=true;save();});}
function ovenBread(I){const b=I.bread;b.bake=b.goal=0;b.s=b.sGoal=1;b.board.visible=true;b.g.scale.setScalar(1);b.g.position.copy(I.dough.g.position);b.g.position.y+=0.1;b.g.rotation.set(0,0,0);b.g.visible=true;}   // 桌上捲好的那個變成端著走的
// 三下：揉麵、捲可頌（第三下按完多等一下）
function ovenRoll(I){I.dough.set('flat');scnPress(OVEN.rollBtn,n=>{I.dough.rollUp(n);chime([587+n*70]);return n<3?0.6:1.3;});}
function ovenPuff(x,y,z){roomPoof(tmpV.set(x,y,z-0.3));}
function ovenDo(k){const I=VISIT.room,n=RYE,S=OVS,v=V.oven,D=I.dough,b=I.bread,wait=t=>{SCN.mode='pause';SCN.lock=t;},happy=o=>{o.joy=1.8;if(o.glb)oneShot(o,'happy');},Z=I.mouth.z,front=()=>{const a=n.g.rotation.y;return landV(n.pos[0]+Math.sin(a)*0.95,0.62,n.pos[2]+Math.cos(a)*0.95);};
  if(k==='bag'){S.hold='';S.to=front();ovenTL([0.9,()=>{I.bag.good.visible=true;}],[1,()=>{}]);wait(1.7);return;}
  if(k==='under'){I.bag.good.visible=false;I.bag.bad.visible=true;I.bag.g.rotation.z=0;wait(1.3);return;}
  if(k==='eat'){const p=I.bag.g.position;I.bag.bad.visible=false;ovenPuff(p.x,p.y+0.8,p.z);happy(n);ovenTL([1.2,()=>{I.bag.g.visible=false;S.to=null;}]);wait(1.7);return;}
  if(k==='knead'){D.set('ball');scnPress(OVEN.kneadBtn,i=>{D.press();chime([440+i*50]);squash=0.5;return i<3?0.6:1.2;});return;}
  if(k==='rise'){D.set('cover');ovenTL([0.9,()=>{D.goal=1.8;}]);wait(3.4);return;}
  if(k==='roll'){ovenRoll(I);return;}
  if(k==='in'){S.hold='';S.to=landV(-0.1,1.45,Z-1.0);I.fire.goal=1;ovenTL([0.8,()=>{b.board.visible=false;S.to=landV(0,1.12,Z-2.9);}],[1.6,()=>{chime([523,659]);}],[4,()=>{I.fire.goal=0.35;}]);wait(2.4);return;}
  if(k==='sit'){S.sit=true;wait(1.5);return;}
  if(k==='smell'){S.warm=true;S.cam=OVEN_CAM.back;b.goal=0.75;b.sGoal=1.2;I.fire.goal=0.7;toast(OVEN.smell,3);wait(4);return;}
  if(k==='ready'){I.fire.goal=1;b.goal=1;b.sGoal=1.38;const y=0.9;ovenTL([1.3,()=>{b.board.visible=true;S.to=landV(0,1.5,Z-0.9);ovenPuff(0,1.6,Z-1.0);chime([523,659,784,1047]);toast(OVEN.done,3);}],[2.6,()=>{S.to=landV(4.55,y,0.6);S.cam=OVEN_CAM.bench;I.fire.goal=0.3;}],[3.8,()=>ovenPuff(4.55,y+0.2,0.6)]);wait(4.6);return;}
  if(k==='joy'){v.s=2;v.d=v.bake=DAY.n;if(!HS.gifts.includes('oven'))HS.gifts.push('oven');V.home.seen=V.home.seen.filter(x=>x!=='gifts');happy(n);oneShot(P,'happy');rewardHearts(OVEN.reward);chime([523,659,784,1047,1319]);toast(_t`烤好了第一個可頌 +${OVEN.reward} ♥`,3.6);renderReqs();save();wait(2);return;}
  if(k==='pack'){S.hold='pack';ovenTL([1.1,()=>{b.g.visible=false;S.hold='';S.to=null;}]);toast(OVEN.packed,3.6);wait(1.4);return;}
  if(k==='gift'){ovenPuff(pos.x-0.6,0.9,pos.z);toast(OVEN.gift,4);wait(1);return;}
  if(k==='both'){happy(n);if(S.mate)happy(S.mate);rewardHearts(OVEN.reward2);chime([523,659,784,988]);toast(`${OVEN.met} +${OVEN.reward2} ♥`,4);wait(1.8);return;}
  if(k==='quick'){D.set('none');ovenBread(I);b.board.visible=false;S.to=landV(-3.2,2.1,1.6);S.cam=OVEN_CAM.quick;S.warm=true;I.fire.goal=1;ovenTL([0.8,()=>{S.to=landV(-0.1,1.5,Z-0.9);}],[2,()=>{S.to=landV(0,1.12,Z-2.9);b.goal=1;b.sGoal=1.35;}]);wait(3.6);return;}
  if(k==='mine'){S.to=landV(-0.1,1.5,Z-0.8);ovenPuff(0,1.6,Z-1.0);chime([523,659,784]);ovenTL([1,()=>{S.to=landV(-3.4,1.7,2.6);}],[1.8,()=>{S.cam=OVEN_CAM.table;S.warm=false;I.fire.goal=0;S.hold='bread';}],[3.4,()=>{ovenPuff(b.g.position.x,b.g.position.y,b.g.position.z);b.g.visible=false;S.hold='';S.to=null;oneShot(P,'happy');v.bake=DAY.n;rewardHearts(OVEN.again2);toast(`${OVEN.bakeT} +${OVEN.again2} ♥`,3.4);save();}]);wait(4.6);return;}
  scnNext();}
function ovenCup(){return landCup(V.oven,OVS.stage==='free',OVEN.like);}   // 請 Rye 喝一杯：最想喝熱可可
function ovenTalk(){const n=RYE,i=ovenCup();if(i<0){landSay(n,OVEN.talks);return;}
  const [c]=tray.splice(i,1);renderTray();V.oven.cup=DAY.n;n.joy=1.6;if(n.glb)oneShot(n,'happy');rewardHearts(OVEN.cupHeart);chime([659,784,988]);toast(`${OVEN.cupT} +${OVEN.cupHeart} ♥`,3.4);ovenScn(OVEN.cup[c.top?'top':c.d===OVEN.like?'like':'other'].map(t=>['rye',t]),'',null,()=>{});save();}
// 在島上時每一格畫面做的事
function ovenStep(dt){const I=VISIT.room,v=V.oven,n=RYE,S=OVS,A=I.at,pip=S.mate,C=SCN.on?S.cam:null;
  if(SCN.on&&(S.me||S.sit)){const [x,z]=S.sit?A.bench:S.me,k=Math.min(1,dt*3.2);pos.x+=(x-pos.x)*k;pos.z+=(z-pos.z)*k;}
  const m=landMove(I,dt,!S.sit),bench=S.stage==='bench'&&!n.path.length&&Math.hypot(n.pos[0]-A.hostBench[0],n.pos[2]-A.hostBench[1])<0.3,home=S.stage==='free'&&!n.path.length,duo=C===OVEN_CAM.duo;
  // Rye：坐在長椅上看火；平常在桌邊揉麵，Pip 來的時候讓給她，自己在旁邊看
  const pd=landFolk(n,I,dt,{face:bench?A.face:duo?0.95:pip&&home&&!SCN.on&&Math.hypot(pos.x-n.pos[0],pos.z-n.pos[2])>2.9?1.2:null,busy:pip||S.stage!=='free'&&S.stage!=='knead'?null:0,lift:bench?I.seatY:0,still:bench||S.sit});
  if(pip)landFolk(pip,I,dt,{face:duo?-0.8:null,busy:0});
  landStand(I,dt,m,S.sit?A.face:C===OVEN_CAM.oven?Math.PI:C===OVEN_CAM.table||C===OVEN_CAM.quick?Math.PI:Math.atan2(n.pos[0]-pos.x,n.pos[2]-pos.z),S.sit?I.seatY:0);
  P.tray.visible=!!VISIT.back.tray&&S.stage==='free'&&!C;   // 端著可頌、揉麵、坐著的時候，咖啡托盤先收起來
  // 劇情往前走
  if(!SCN.on&&!VISIT.busy){
    if(S.stage==='greet'&&pd<4){if(v.inv){say(n,OVEN.again,3.6);ovenTo('knead');}else ovenScn(OVEN.first,'',null,()=>{v.inv=true;I.bag.g.visible=false;S.to=null;ovenTo('knead');save();});}
    else if(S.stage==='free'&&!S.hi&&pd<6){S.hi=true;if(pip&&!v.met)ovenMeet();else say(n,pick(pip?OVEN.helloBoth:OVEN.hello),4);}}
  if(SCN.on)scnTick(dt);
  landTL(S,dt);
  // 手上拿的東西跟著小泡；放開以後飄到 S.to
  const b=I.bread,o=b.g.visible?b.g:I.bag.g;if(o.visible){if(S.hold)landHand(tmpV);const g=S.hold?tmpV:S.to;if(g){const k=Math.min(1,dt*(S.hold==='bag'||S.hold==='bread'&&!SCN.on?16:3.4));o.position.lerp(g,k);}
    const ry=S.hold?facing:o===I.bag.g?n.g.rotation.y:0,d=Math.atan2(Math.sin(ry-o.rotation.y),Math.cos(ry-o.rotation.y));o.rotation.y+=d*Math.min(1,dt*6);if(S.hold==='pack')o.scale.multiplyScalar(Math.exp(-dt*2.2));}
  if(Math.hypot(pos.x+2.35,pos.z-4.15)<1.7)I.jar.k=Math.max(I.jar.k,0.45);   // 靠近老麵，它就冒得比較高興
  for(const f of I.tick)f(dt,time,camera);
  if(frame%(S.warm?14:34)===0)landSmoke(I,S.warm?2:1.5,0.9);
  if(b.g.visible&&b.bake>0.6&&frame%20===0){const m=new THREE.Mesh(steamG,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.3,depthWrite:false}));m.position.copy(b.g.position);m.position.y+=0.35;I.scene.add(m);fx.push({o:m,t:0,life:1.4,vy:0.35,delay:0,grow:true,sc:0.4,op:0.3});}   // 剛出爐的熱氣
  tickFx(dt);const left=landNear(I,'oven');
  landUI(I,dt,SCN.on?SCN.mode==='press'?OVEN.slow:SCN.lock>0?'……':_t`${PRESS}聽下一句`:S.stage==='greet'?OVEN.walk:S.stage==='knead'?OVEN.toTable:S.stage==='load'?OVEN.toOven:S.stage==='bench'?OVEN.toBench:left?OVEN.left(left):OVEN.home);
  // 光線：跟著小鎮今天的時間；聞到香味的時候，天色慢慢變成蜂蜜色
  S.T+=((S.warm?envT>0.8?1.35:0.95:Math.min(envT,1))-S.T)*Math.min(1,dt*0.7);envAt(S.T);const night=Math.max(0,Math.min(1,S.T-1));I.env(ENV,night,_isleN);
  landCam(I,dt,n,C);landDraw(I,night);}

/* ---------- 三色島（長相在 hue.js，文字在 data.js 的 HUE） ----------
   從花田旁邊的雲橋走過去，Juno 的老朋友 Nib 住在那裡。第一次：交顏料盒（greet）→ 自己選兩桶顏料，調出橘、綠、紫，每調出一種島上就漫開一種顏色（mix）→ 打開跑腿粉，大樹開花（tree）→ 看第一張畫、拿到要給 Juno 的線稿（old）→ 自由逛（free）。
   調過的顏色記在 V.hue.col，中途離開下次接著調。回小鎮把線稿拿給 Juno（s 從 2 變 3）以後，橋來的日子打烊再去，Juno 會一起在島上，第一次會幫 Nib 的帽子塗色（met）。 */
const HUES={room:null,stage:'free',tl:null,hi:false,T:0,me:null,cam:null,hold:'',to:null,mate:null,fly:null,a:'',m:'',wait:0};   // hold＝手上拿的（kit 顏料盒／jar 跑腿粉／paper 線稿）、a＝碗裡的第一勺、m＝調出來的是哪一種（MIX 的 key）、其他和 OVS 一樣
const HUE_CAM={dish:{at:[0,0.9,1.7],yaw:0.1,pitch:0.42,dist:9,tall:16.5},wide:{at:[0,1.0,-0.4],yaw:0.1,pitch:0.46,dist:18.5,tall:20},tree:{at:[8.0,2.4,3.2],yaw:-0.5,pitch:0.2,dist:11,tall:17},far:{at:[3.4,2.6,-1.2],yaw:-0.2,pitch:0.26,dist:19,tall:20},
  old:{at:[-4.2,1.5,8.4],yaw:0.32,pitch:0.24,dist:8,tall:12.5},close:{at:[-4.6,1.42,8.1],yaw:0.62,pitch:0.1,dist:3.9,tall:4.8},flag:{at:[0,2.3,13],yaw:3.0,pitch:0.16,dist:8.6,tall:13},duo:{at:[-0.6,1.3,4.5],yaw:-0.12,pitch:0.28,dist:8.4,tall:11.5}};
const HUE_OF={ry:'o',by:'g',br:'p'},HUE_KIT={o:'leaf',g:'mint',p:'flower'},HUE_NOTE={o:[523,659],g:[587,740],p:[659,831],k:[523,659,784,1047,1319]};
function hueGet(){return HUES.room||(HUES.room=Hue.build(THREE,landH));}
HUEW=Hue.gate(THREE,landH,{scene,rails:HGATE,radius:WALK_R});
landDoor('hue',HUEW,HUE,hueOpen);
// Nib：不是客人，只在島上出現；第一次有雲橋時才下載模型（戴貝雷帽的麻糬版 Juno 換成線稿的樣子），讀不到就用程式畫的
NIB=landNew('nib','Nib',{col:0xf7f4ec,extra:(b,h)=>{const m=sph(0.4,0xf7f4ec,0.05,0.5,0,h,18);m.scale.set(1.15,0.34,1.05);}});
function nibModel(){return landModel(NIB,MC.NIB,g=>{NIB.paint=Hue.dressNib(THREE,g);Hue.inkBody(THREE,g);},()=>NIB.paint.hat(V.hue.met?1:0));}
// 換日、開始夜間營業、讀檔後：遠方看不看得到島（有顏色了沒）、雲橋在不在
function hueSync(grow){if(!HUEW)return;const on=hueOpen();HUEW.show(V.hue.s>0||hueReady());HUEW.color(V.hue.s>1);HUEW.bridge(on,!grow);if(on&&!NIB.asked)nibModel();}
hueSync();
function hueWind(dt){if(HUEW.g.visible)HUEW.tick(dt,time);landFly(HUES,'juno',dt);}
function hueHint(list){const H=HUE.hint,v=V.hue;if(NIGHT.on)return '';return v.s===0?hueReady()?H.ask:'':v.s===1?H.go:v.s===2?DAY.over?'':H.give:list&&hueOpen()&&!DAY.over?H.again:'';}
// 在小鎮上和 Juno 說：一開始拿到顏料盒；回來以後把 Nib 的線稿交給她
function hueJuno(n){const L=t=>t.map(x=>x[0]==='@'?[x]:['juno',x]),v=V.hue;n.faceT=0;
  if(v.s===0)scnStart(L(HUE.ask),['juno'],()=>{v.s=1;npcThanks(n);n.joy=1.4;toast(HUE.got,4.4);toast(HUE.bridge,4);hueSync(true);renderReqs();save();});
  else scnStart(L(HUE.give),['juno'],()=>{v.s=3;hueDone();landFlyEnd(HUES);NEWS=[...NEWS,{id:'hue',day:DAY.n+1,told:[]}];npcThanks(n);n.joy=2;rewardHearts(HUE.reward2);chime([523,659,784,1047]);toast(`${HUE.given} +${HUE.reward2} ♥`,4);if(TRY)toast(TRY.D.done,5.5);renderReqs();save();});
  return true;}
function hueGive(){const g=Hue.sheet(THREE,landH,scene);g.position.set(pos.x,pos.y+1.3,pos.z);HUES.fly={g,t:0,spin:false};const n=npcOf('juno');n.joy=2.2;if(n.glb)oneShot(n,'happy');chime([659,784,988]);SCN.mode='pause';SCN.lock=1.7;}

// ---- 島上 ----
const hueLeft=()=>['o','g','p'].filter(k=>!V.hue.col.includes(k)),hueCan=()=>!SCN.on&&HUES.wait<=0&&(HUES.stage==='mix'||HUES.stage==='free'&&(V.hue.mix!==DAY.n||!!HUES.a));
function hueItems(I){const n=NIB,A=I.at,S=HUES,free=()=>S.stage==='free',v3=([x,z])=>landV(x,0,z),far=o=>Math.hypot(o.pos[0]-pos.x,o.pos[2]-pos.z)-0.8,C=HUE.color;I.spots.find(s=>s.id==='old').on=()=>S.stage!=='old';return [
    {id:'host',ip:landV(0,0,0),at:it=>it.ip.set(n.pos[0],0,n.pos[2]),on:free,near:()=>far(n),range:2.5,label:()=>{const i=hueCup();return i>=0?`${HUE.give2}${DRINKS[tray[i].d].name}`:HUE.talk;},run:hueTalk},
    {id:'mate',ip:landV(0,0,0),at:it=>{if(S.mate)it.ip.set(S.mate.pos[0],0,S.mate.pos[2]);},on:()=>free()&&!!S.mate,near:()=>far(S.mate),range:2.5,act:HUE.talkMate,run:()=>landSay(S.mate,HUE.mateTalks)},
    {id:'door',ip:I.exit,range:1.3,act:HUE.back,run:()=>leaveRoom(()=>landBye(HUE))},
    ...['r','y','b'].map(k=>({id:'tub'+k,ip:v3(I.tubs[k].ip),range:1.45,star:I.tubs[k].star,on:hueCan,label:()=>(S.a?HUE.scoop2:HUE.scoop)(C[k]),run:()=>hueScoop(k)})),
    {id:'tree',ip:v3(A.tree),range:1.8,on:()=>S.stage==='tree',star:landV(A.treeTop.x-1.9,2.4,A.treeTop.z-0.3),act:HUE.tree,run:()=>hueScn(HUE.jar,'tree',A.tree,()=>hueTo('old'))},
    {id:'first',ip:v3(A.old),range:1.8,on:()=>S.stage==='old',star:landV(A.easel[0],2.75,A.easel[1]),act:HUE.first2,run:()=>hueScn(HUE.old,'old',A.old,()=>hueTo('free'))}];}
function hueStage(v){return !v.inv?'greet':v.s>1?'free':hueLeft().length?'mix':v.col.includes('k')?'old':'tree';}
function hueEnter(I){const v=V.hue,n=NIB,A=I.at,S=HUES,tall=camera.aspect<1;I.quality(hq?2048:1024);I.snap=true;if(!n.asked)nibModel();
  if(v.s>1&&!HS.gifts.includes('hue'))HS.gifts.push('hue');
  I.reset();[...v.col].forEach(k=>I.paint(k,true));I.flag(v.flag);n.paint?.hat(v.met?1:0);
  Object.assign(S,{T:envT,me:null,cam:null,tl:null,to:null,hi:false,mate:null,a:'',m:'',wait:0,stage:hueStage(v)});S.hold=S.stage==='greet'?'kit':'';
  Object.assign(I.kit,{open:0,goal:0,show:'',noJar:false});I.kit.g.visible=S.stage!=='free';I.kit.g.rotation.y=0;I.jar.g.visible=I.paper.visible=false;I.paper.scale.setScalar(1);
  if(S.stage!=='free'&&S.stage!=='greet'){I.kit.g.position.set(...A.kit);I.kit.goal=I.kit.open=1;I.kit.noJar=S.stage!=='mix';}
  n.path=[];n.near=false;const m=v.s>=3&&mateAlong('hue')&&npcOf('juno').state==='resident'?npcOf('juno'):null,[x,z]=m?v.met?A.hostOld:A.duo:S.stage==='greet'?A.greet:S.stage==='tree'?A.hostTree:S.stage==='old'?A.hostOld:A.host;n.pos[0]=x;n.pos[2]=z;n.g.rotation.y=0;
  if(m)landMateIn(S,I,m,v.met?A.old:A.duoB);
  if(v.last!==DAY.n){v.n++;v.last=DAY.n;}pos.set(I.start.x,0,I.start.z);facing=Math.PI;yaw=0;pitch=0.34;dist=tall?16:14;camT.set(0,1.4,17.5);if(S.hold)landHand(I.kit.g.position);save();}
function hueLeave(I){const S=HUES;I.kit.g.visible=I.jar.g.visible=I.paper.visible=false;NIB.g.visible=NIB.sh.visible=NIB.bubble.visible=false;S.stage='free';S.tl=null;S.a='';landMateOut(S);}
function hueTo(k){const A=VISIT.room.at,n=NIB,p=VISIT.room.kit,mate=HUES.mate;HUES.stage=k;HUES.cam=null;HUES.me=null;if(k==='free')p.g.visible=false;if(k==='tree')p.noJar=true;
  n.path=(k==='mix'?[A.host]:k==='tree'?[A.via,A.hostTree]:k==='old'?[A.via,A.viaOld,A.hostOld]:mate?[A.hostOld]:[A.host]).map(q=>[...q]);}
function hueScn(L,cam,me,end){HUES.cam=HUE_CAM[cam]||null;HUES.me=me&&(Array.isArray(me[0])?me:[me]);scnStart(L,HUES.mate?['juno']:[],()=>{HUES.cam=null;HUES.me=null;end();});}
const hueTL=(...L)=>{HUES.tl={t:0,L};};
// 舀一勺：第一勺先倒進碗裡；第二勺倒下去就開始攪（兩種一樣、或調過了也沒關係，一樣好看）
function hueScoop(k){const S=HUES,I=VISIT.room,v=V.hue;$('look').classList.add('hidden');facing=Math.atan2(I.tubs[k].top.x-pos.x,I.tubs[k].top.z-pos.z);chime([S.a?587:523]);
  if(!S.a){S.a=k;S.wait=1;I.scoop(k,false);if(S.stage==='mix')say(NIB,HUE.one[k],3);else if(S.mate)NIB.path=[[...I.at.via],[...I.at.host]];return;}
  const m=S.m=Hue.mixKey(S.a,k),c=HUE_OF[m],fresh=S.stage==='mix'&&c&&!v.col.includes(c),nib=t=>['nib',t],L=[['@pour2'],['@stir']];S.a='';I.scoop(k,true);
  if(S.stage==='free')L.push(['@flag'],nib(HUE.day[m]));
  else if(!c)L.push(nib(HUE.same[m]),nib(HUE.same2));else if(!fresh)L.push(nib(HUE.dup(HUE.color[c])));
  else L.push(['@paint'],['@show'],...HUE.mix[m],...HUE.after[3-hueLeft().length]);
  hueScn(L,'dish',[...(pos.z<1.4&&pos.x<2?[I.at.dishBack]:pos.x<0.4?[I.at.dishFront]:[]),I.at.dish],()=>{I.dish.empty();I.kit.show='';if(S.stage==='mix'&&!hueLeft().length)hueTo('tree');else if(S.stage==='free')hueTo('free');});}
function hueDo(k){const I=VISIT.room,n=NIB,S=HUES,v=V.hue,A=I.at,K=I.kit,wait=t=>{SCN.mode='pause';SCN.lock=t;},happy=o=>{o.joy=1.8;if(o.glb)oneShot(o,'happy');},front=(y=0.75)=>{const a=n.g.rotation.y;return landV(n.pos[0]+Math.sin(a)*0.95,y,n.pos[2]+Math.cos(a)*0.95);},c=HUE_OF[S.m];
  if(k==='kit'){S.hold='';S.to=front();wait(1.3);return;}
  if(k==='open'){K.goal=1;hueTL([0.5,()=>{K.show='leaf';chime([659]);}]);wait(1.6);return;}
  if(k==='rest'){K.show='';S.to=landV(...A.kit);wait(0.4);return;}
  if(k==='pour2'){wait(1.1);return;}
  if(k==='stir'){scnPress(HUE.stir,i=>{I.dish.stir(i,c,Hue.MIX[S.m]);chime([440+i*60]);squash=0.4;return i<3?0.7:1.5;});return;}
  if(k==='paint'){v.col+=c;S.cam=HUE_CAM.wide;I.paint(c);I.splash(c);chime(HUE_NOTE[c]);oneShot(P,'happy');hueTL([1.6,()=>happy(n)]);toast(HUE.got2(HUE.color[c]),3);save();wait(4.4);return;}
  if(k==='show'){S.cam=HUE_CAM.dish;K.show=HUE_KIT[c];wait(0.5);return;}   // 盒子裡一樣顏色的東西飄起來
  if(k==='flag'){v.flag=[...v.flag,S.m].slice(-HUE.flags);v.mix=DAY.n;I.dish.empty();S.cam=HUE_CAM.flag;hueTL([0.5,()=>I.splash(null,null,14,Hue.MIX[S.m],A.flags)],[1.5,()=>{I.flag(v.flag);chime([523,659,784]);}],[3,()=>{S.cam=HUE_CAM.dish;}]);oneShot(P,'happy');happy(n);rewardHearts(HUE.again2);toast(`${HUE.dayT} +${HUE.again2} ♥`,3.4);save();wait(4);return;}
  if(k==='jar'){K.noJar=true;I.jar.g.visible=true;S.hold='jar';landHand(I.jar.g.position);chime([784]);wait(1);return;}
  if(k==='pour'){scnPress(HUE.pour,i=>{const p=I.jar.g.position;I.splash('k',p,5+i*4,null,A.treeTop);chime([659+i*88]);squash=0.4;return i<3?0.8:0.9;});return;}
  if(k==='bloom'){v.col+='k';S.hold='';I.jar.g.visible=false;I.paint('k');I.splash('k',A.treeTop,34);chime(HUE_NOTE.k);hueTL([1.8,()=>{S.cam=HUE_CAM.far;happy(n);oneShot(P,'happy');}],[2.2,()=>toast(HUE.done,3.4)],[5.4,()=>{S.cam=HUE_CAM.tree;}]);save();wait(6.2);return;}
  if(k==='look'){S.cam=HUE_CAM.close;wait(1.4);return;}
  if(k==='back'){S.cam=HUE_CAM.old;wait(0.8);return;}
  if(k==='draw'){I.paper.visible=true;I.paper.scale.setScalar(0.3);I.paper.position.copy(front(1));S.to=landV((n.pos[0]+pos.x)/2,1.9,(n.pos[2]+pos.z)/2+0.5);chime([659,784]);wait(1.4);return;}
  if(k==='joy'){v.s=2;v.d=v.mix=DAY.n;if(!HS.gifts.includes('hue'))HS.gifts.push('hue');V.home.seen=V.home.seen.filter(x=>x!=='gifts');HUEW.color(true);S.hold='paper';hueTL([1.0,()=>{I.paper.visible=false;S.hold='';S.to=null;}]);happy(n);oneShot(P,'happy');rewardHearts(HUE.reward);chime([523,659,784,1047,1319]);toast(`${HUE.pack} +${HUE.reward} ♥`,4);renderReqs();save();wait(2);return;}
  if(k==='gift'){roomPoof(tmpV.set(pos.x+0.6,0.9,pos.z));toast(HUE.gift,4);wait(1);return;}
  if(k==='hat'){hueTL([0.5,()=>{S.mate.joy=1.5;if(S.mate.glb)oneShot(S.mate,'busy');}],[1.6,()=>{S.hat=0.01;I.splash('r',landV(n.pos[0],2.1,n.pos[2]),9);chime([587,740,880]);}]);wait(3.4);return;}
  if(k==='both'){v.met=true;happy(n);if(S.mate)happy(S.mate);rewardHearts(HUE.reward2);chime([523,659,784,988]);toast(`${HUE.met} +${HUE.reward2} ♥`,4);save();wait(1.8);return;}
  scnNext();}
function hueCup(){return landCup(V.hue,HUES.stage==='free',HUE.like);}
function hueTalk(){const n=NIB,i=hueCup();if(i<0){landSay(n,HUE.talks);return;}
  const [c]=tray.splice(i,1);renderTray();V.hue.cup=DAY.n;n.joy=1.6;if(n.glb)oneShot(n,'happy');rewardHearts(HUE.cupHeart);chime([659,784,988]);toast(`${HUE.cupT} +${HUE.cupHeart} ♥`,3.4);hueScn(HUE.cup[c.top?'top':c.d===HUE.like?'like':'other'].map(t=>['nib',t]),'',null,()=>{});save();}
// 在島上時每一格畫面做的事
function hueStep(dt){const I=VISIT.room,v=V.hue,n=NIB,S=HUES,A=I.at,mate=S.mate,C=SCN.on?S.cam:null,toEasel=o=>Math.atan2(A.easel[0]-o.pos[0],A.easel[1]-o.pos[2]);S.wait=Math.max(0,S.wait-dt);
  if(SCN.on&&S.me){const L=S.me,[x,z]=L[0],a=x-pos.x,b=z-pos.z,d=Math.hypot(a,b);if(d<0.5&&L.length>1)S.me=L.slice(1);else if(d>0.01){const k=Math.min(d,Math.min(6,1+d*3.2)*dt)/d;pos.x+=a*k;pos.z+=b*k;}}   // 自己走過去站好，不會穿過調色碗
  const m=landMove(I,dt),duo=C===HUE_CAM.duo,atDish=C===HUE_CAM.dish||C===HUE_CAM.wide,atTree=C===HUE_CAM.tree||C===HUE_CAM.far,atOld=C===HUE_CAM.old||C===HUE_CAM.close,home=S.stage==='free'&&!n.path.length;
  // Nib：平常在碗旁邊畫線；Juno 來的時候，兩個人一起在畫架前面，一個畫線、一個上色
  const pd=landFolk(n,I,dt,{face:duo?1.1:atDish?1.05:C===HUE_CAM.close?toEasel(n):atOld?-0.8:atTree&&C===HUE_CAM.far?Math.atan2(A.treeTop.x-n.pos[0],A.treeTop.z-n.pos[2]):null,busy:mate?toEasel(n):home?1.3:null});
  if(mate){landFolk(mate,I,dt,{face:duo?-1.1:null,busy:toEasel(mate)});if(home&&!SCN.on&&v.met&&!S.a&&Math.hypot(n.pos[0]-A.hostOld[0],n.pos[2]-A.hostOld[1])>1)n.path=[[...A.hostOld]];if(home&&!SCN.on&&v.met&&!mate.path.length&&Math.hypot(mate.pos[0]-A.old[0],mate.pos[2]-A.old[1])>1)mate.path=[...(Math.hypot(mate.pos[0]-A.old[0],mate.pos[2]-A.old[1])>4?A.matePath:[]),A.old].map(q=>[...q]);}
  landStand(I,dt,m,atDish?Math.atan2(-pos.x,1.2-pos.z):C===HUE_CAM.tree||C===HUE_CAM.far?Math.atan2(A.treeTop.x-pos.x,A.treeTop.z-pos.z):C===HUE_CAM.close?Math.atan2(A.easel[0]-pos.x,A.easel[1]-pos.z):Math.atan2(n.pos[0]-pos.x,n.pos[2]-pos.z));
  P.tray.visible=!!VISIT.back.tray&&S.stage==='free'&&!C;
  if(S.hat){S.hat=Math.min(1,S.hat+dt*0.9);n.paint?.hat(S.hat);if(S.hat>=1)S.hat=0;}
  // 劇情往前走
  if(!SCN.on&&!VISIT.busy){
    if(S.stage==='greet'&&pd<4)hueScn(HUE.first,'',null,()=>{v.inv=true;hueTo('mix');save();});
    else if(!S.hi&&S.stage!=='greet'&&pd<6.5){S.hi=true;if(mate&&!v.met)hueScn(HUE.together,'duo',A.duoMe,()=>save());else say(n,S.stage==='free'?pick(mate?HUE.helloBoth:HUE.hello):HUE.again,4);}}
  if(SCN.on)scnTick(dt);
  landTL(S,dt);
  // 手上拿的東西跟著小泡；放開以後飄到 S.to
  for(const [k,o] of [['kit',I.kit.g],['jar',I.jar.g],['paper',I.paper]])if(o.visible){const hold=S.hold===k;if(hold){landHand(tmpV);if(k==='jar')tmpV.y+=0.35;if(k==='paper'){tmpV.y+=0.2;o.scale.multiplyScalar(Math.exp(-dt*2.4));}o.position.lerp(tmpV,Math.min(1,dt*(k==='paper'?5:16)));}else if(k==='kit'&&S.stage!=='greet')o.position.lerp(tmpV.set(...A.kit),Math.min(1,dt*3.2));else if(S.to&&k!=='jar')o.position.lerp(S.to,Math.min(1,dt*3.2));
    if(k==='paper'){if(!hold)o.scale.lerp(tmpV.set(1.35,1.35,1.35),Math.min(1,dt*3));o.rotation.y+=Math.atan2(Math.sin(yaw-o.rotation.y),Math.cos(yaw-o.rotation.y))*Math.min(1,dt*5);}else if(k==='kit'){const ry=hold?facing:S.stage==='greet'?n.g.rotation.y:0.7;o.rotation.y+=Math.atan2(Math.sin(ry-o.rotation.y),Math.cos(ry-o.rotation.y))*Math.min(1,dt*6);}else o.rotation.set(0,0,-0.5-Math.sin(time*7)*0.12);}
  for(const f of I.tick)f(dt,time,camera);
  tickFx(dt);const left=landNear(I,'hue');
  landUI(I,dt,SCN.on?SCN.mode==='press'?HUE.slow:SCN.lock>0?'……':_t`${PRESS}聽下一句`:S.stage==='greet'?HUE.walk:S.a?HUE.toMix2(HUE.color[S.a]):S.stage==='mix'?HUE.toMix:S.stage==='tree'?HUE.toTree:S.stage==='old'?HUE.toOld:left?HUE.left(left):v.mix!==DAY.n?HUE.daily:HUE.home);
  S.T+=(Math.min(envT,1)*0.9-S.T)*Math.min(1,dt*0.7);envAt(S.T);const night=Math.max(0,Math.min(1,S.T-1));I.env(ENV,night,_isleN);
  landCam(I,dt,n,C);landDraw(I,night);}

/* ---------- 燈芽島（長相在 bud.js，文字在 data.js 的 BUD） ----------
   從 Lulu 家後面的雲橋走過去，種小夜燈的園丁 Wick 住在那裡，永遠是晚上。雲橋只有打烊後和夜間營業時才在。
   第一次：帶小夜燈回去（greet）→ 走到五叢燈芽旁邊，停下來等，它自己會醒（sprout）→ 中間那盞不敢亮的，大家一起閉上眼睛等它（shy）→ 自由逛（free）。
   醒來的燈芽記在 V.bud.up，中途離開下次接著等。回小鎮把小夜燈和一顆燈籽交給 Lulu（s 從 2 變 3）以後，橋來的日子打烊再去，Lulu 會一起在島上，第一次會和 Wick 說那條毯子的事（met）。 */
const BUDS={room:null,stage:'free',tl:null,hi:false,me:null,cam:null,hold:'',to:null,mate:null,fly:null,near:-1,go:-1,still:0,cd:0,dark:false,away:0,key:''};   // hold＝手上拿的（lamp 小夜燈）、near＝停在哪一叢旁邊、still＝停了幾秒、go＝Wick 走去哪一叢旁邊、dark＝大家正閉著眼睛、away＝小泡走開多久了（Wick 會打瞌睡）、其他和 HUES 一樣
const BUD_CAM={shy:{at:[0,1.2,1.0],yaw:0.12,pitch:0.26,dist:9,tall:15},look1:{at:[0,1.1,0.3],yaw:0.1,pitch:0.2,dist:6.6,tall:9.5},look2:{at:[0,1.0,0],yaw:0.05,pitch:0.15,dist:4.6,tall:6.6},dark:{at:[0.15,1.25,1.5],yaw:0.1,pitch:0.17,dist:8.2,tall:14.6},wide:{at:[0,1.0,0],yaw:0.14,pitch:0.5,dist:20,tall:20},
  sky:{at:[1.6,4.3,-2],yaw:-0.16,pitch:-0.14,dist:13,tall:15},bed:{at:[0,0.9,-11.5],yaw:0.22,pitch:0.42,dist:8,tall:11},duo:{at:[0.5,1.35,5.7],yaw:0.08,pitch:0.24,dist:8.8,tall:15.5}};
const budLeft=()=>[0,1,2,3,4].filter(i=>!V.bud.up.includes(i));
function budGet(){return BUDS.room||(BUDS.room=Bud.build(THREE,landH));}
BUDW=Bud.gate(THREE,landH,{scene,rails:LGATE,radius:WALK_R});
landDoor('bud',BUDW,BUD,budOpen);
// Wick：不是客人，只在島上出現；第一次有雲橋時才下載模型（戴睡帽的麻糬版 Lulu 換色，加上長長的白眉毛），讀不到就用程式畫的
WICK=landNew('wick','Wick',{col:0xf3e8dc,extra:(b,h)=>{const m=mesh(new THREE.ConeGeometry(0.5,0.75,20),mat(0x6d5fa6),0,0.62,0,h);m.rotation.z=-0.2;const w=Bud.brows(THREE,{sph});w.position.set(0,0,0.58);h.add(w);}});WICK.g.rotation.order='YXZ';
function wickModel(){return landModel(WICK,MC.WICK,g=>Bud.dressWick(THREE,g),g=>g.traverse(o=>{if(o.isMesh&&o.material.map===WICK.face?.t)WICK.brow=o.parent;})).then(()=>WICK.brow?.add(Bud.brows(THREE,{sph})));}
// 打烊、開始夜間營業、換日、讀檔後：遠方看不看得到島（亮起來了沒）、雲橋在不在
function budSync(grow){const on=budOpen();BUDW.show((NIGHT.on||DAY.over)&&(V.bud.s>0||budReady()));BUDW.color(V.bud.s>1);BUDW.bridge(on,!grow);if(on&&!WICK.asked)wickModel();}
budSync();
function budWind(dt){const k=`${NIGHT.on||DAY.over}${budOpen()}${V.bud.s}${budReady()}`;if(k!==BUDS.key){const first=!BUDS.key;BUDS.key=k;budSync(!first);}BUDW.tick(dt,time);landFly(BUDS,'lulu',dt);}
// 白天 Lulu 不在外面、雲橋也看不到，只在委託清單裡提醒一聲
function budHint(list){const H=BUD.hint,v=V.bud,s=v.s===0?budReady()?'ask':'':v.s===1?'go':v.s===2?'give':list&&budOpen()?'again':'';if(!s)return '';if(s==='again')return H.again;
  const now=s==='go'?budOpen():NIGHT.on&&!DAY.over;return now?H[s]:list?H[s+'Day']:'';}
// 晚上在小鎮和 Lulu 說：一開始拿到小夜燈；回來以後把小夜燈和燈籽交給她
function budLulu(n){const L=t=>t.map(x=>x[0]==='@'?[x]:['lulu',x]),v=V.bud;n.faceT=0;
  if(v.s===0)scnStart(L(BUD.ask),['lulu'],()=>{v.s=1;npcThanks(n);n.joy=1.4;toast(BUD.got,4.4);toast(BUD.bridge,4);renderReqs();save();});
  else scnStart(L(BUD.give),['lulu'],()=>{v.s=3;budDone();landFlyEnd(BUDS);NEWS=[...NEWS,{id:'bud',day:DAY.n+1,told:[]}];npcThanks(n);n.joy=2;rewardHearts(BUD.reward2);chime([523,659,784,1047]);toast(`${BUD.given} +${BUD.reward2} ♥`,4);if(TRY)toast(TRY.D.done,5.5);renderReqs();save();});
  return true;}
function budGive(){const g=Bud.present(THREE,landH,scene);g.position.set(pos.x,pos.y+1.3,pos.z);BUDS.fly={g,t:0};const n=npcOf('lulu');n.joy=2.2;if(n.glb)oneShot(n,'happy');chime([659,784,988]);SCN.mode='pause';SCN.lock=1.7;}

// ---- 島上 ----
// 繞著中間那盞燈走的路線（人和小泡都用），才不會從它身上穿過去
function budRing([x0,z0],[x1,z1]){const [cx,cz]=VISIT.room?.at.shyAt||[0,-0.4],R=4.3,a=Math.atan2(x0-cx,z0-cz),b=Math.atan2(x1-cx,z1-cz),d=Math.atan2(Math.sin(b-a),Math.cos(b-a)),n=Math.ceil(Math.abs(d)/0.5),L=[];
  if(Math.abs(d)>0.4)for(let i=0;i<=n;i++)L.push([cx+Math.sin(a+d*i/n)*R,cz+Math.cos(a+d*i/n)*R]);L.push([x1,z1]);return L;}
const wickTo=to=>{WICK.path=budRing([WICK.pos[0],WICK.pos[2]],to);};
function budItems(I){const n=WICK,A=I.at,S=BUDS,free=()=>S.stage==='free',v3=([x,z])=>landV(x,0,z),far=o=>Math.hypot(o.pos[0]-pos.x,o.pos[2]-pos.z)-0.8,[cx,cz]=A.shyAt;return [
    {id:'host',ip:landV(0,0,0),at:it=>it.ip.set(n.pos[0],0,n.pos[2]),on:free,near:()=>far(n),range:2.5,label:()=>{const i=budCup();return i>=0?`${BUD.give2}${DRINKS[tray[i].d].name}`:BUD.talk;},run:budTalk},
    {id:'mate',ip:landV(0,0,0),at:it=>{if(S.mate)it.ip.set(S.mate.pos[0],0,S.mate.pos[2]);},on:()=>free()&&!!S.mate,near:()=>far(S.mate),range:2.5,act:BUD.talkMate,run:()=>landSay(S.mate,BUD.mateTalks)},
    {id:'door',ip:I.exit,range:1.3,act:BUD.back,run:()=>leaveRoom(()=>landBye(BUD))},
    // 睡著的燈芽：沒有按鈕，走過去停下來就好；上面的星星告訴你還有哪幾叢
    ...Bud.BUDS.map(([x,z],i)=>{const d=Math.hypot(x-cx,z-cz),k=(d-2.1)/d;return {id:'bud'+i,ip:landV(cx+(x-cx)*k,0,cz+(z-cz)*k),range:0,on:()=>S.stage==='sprout'&&budLeft().includes(i)&&S.near!==i,star:landV(x,2.3,z)};}),
    {id:'shy',ip:v3(A.shy),near:()=>Math.hypot(cx-pos.x,cz-pos.z)-1.6,range:3,on:()=>S.stage==='shy',star:landV(cx,2.7,cz),act:BUD.sit,run:()=>budScn(BUD.shy,'shy',A.shy,()=>budTo('free'))},
    {id:'bed',ip:v3(A.bed),range:1.9,on:()=>free()&&V.bud.plant!==DAY.n,star:landV(0,1.9,-12.6),act:BUD.plant,run:budPlant}];}
function budStage(v){return !v.inv?'greet':v.s>1?'free':budLeft().length?'sprout':'shy';}
function budEnter(I){const v=V.bud,n=WICK,A=I.at,S=BUDS,tall=camera.aspect<1,grown=v.bed.length&&v.last!==DAY.n&&v.plant===v.last;I.quality(hq?2048:1024);I.snap=true;if(!n.asked)wickModel();
  if(v.s>1&&!HS.gifts.includes('bud'))HS.gifts.push('bud');   // 上次在拿到之前就關掉遊戲的話，這裡補上
  const on=v.s>1;I.reset();I.awake(on?[0,1,2,3,4]:v.up,true);Object.assign(I.shy,{k:on?1:0.22,goal:on?1:0.22,lit:on?1:0,litGoal:on?1:0});I.plant(v.bed,v.plant===DAY.n,true);I.tag(v.s>2);
  Object.assign(S,{me:null,cam:null,tl:null,to:null,hi:false,mate:null,near:-1,go:-1,still:0,cd:0,dark:false,away:0,stage:budStage(v),hold:v.s<3?'lamp':''});P.shut=n.shut=false;I.hold.g.visible=!!S.hold;I.seed.visible=false;
  n.path=[];n.near=false;n.nod=0;n.nap=S.stage==='greet';const m=v.s>=3&&mateAlong('bud')&&npcOf('lulu').state==='resident'?npcOf('lulu'):null,[x,z]=S.stage==='greet'?A.greet:m&&!v.met?A.duo:S.stage==='shy'?A.hostShy:A.host;n.pos[0]=x;n.pos[2]=z;n.g.rotation.y=0;
  if(n.nap){n.say='Zz…';n.sayT=1e9;n.bkey='';}
  if(m)landMateIn(S,I,m,v.met?A.mate:A.duoB);
  if(v.last!==DAY.n){v.n++;v.last=DAY.n;}pos.set(I.start.x,0,I.start.z);facing=Math.PI;yaw=0;pitch=0.32;dist=tall?16:14;camT.set(0,1.4,17.5);if(S.hold)landHand(I.hold.g.position);if(grown)toast(BUD.grown(BUD.kinds[v.bed.at(-1)]),3.6);save();}
function budLeave(I){const S=BUDS,n=WICK;I.hold.g.visible=I.seed.visible=false;P.shut=n.shut=n.nap=false;n.g.rotation.x=0;n.g.visible=n.sh.visible=n.bubble.visible=false;S.stage='free';S.tl=null;S.dark=false;landMateOut(S);}
function budTo(k){const A=VISIT.room.at;BUDS.stage=k;BUDS.cam=null;BUDS.me=null;BUDS.still=0;BUDS.near=BUDS.go=-1;wickTo(k==='shy'?A.hostShy:A.host);}
function budScn(L,cam,me,end){const S=BUDS;S.cam=BUD_CAM[cam]||null;S.me=me&&budRing([pos.x,pos.z],me);$('look').classList.add('hidden');WICK.nap=false;scnStart(L,S.mate?['lulu']:[],()=>{S.cam=null;S.me=null;end();});}
const budTL=(...L)=>{BUDS.tl={t:0,L};};
// 等到它醒了
function budWake(i){const S=BUDS,I=VISIT.room,v=V.bud,n=WICK,[x,z]=Bud.BUDS[i];v.up=[...v.up,i].sort();S.still=0;S.near=-1;I.awake(v.up);I.fly(16,x,z);oneShot(P,'happy');n.joy=1.2;chime([[523,659],[587,740],[659,831],[698,880],[784,1047,1319]][v.up.length-1]);toast(BUD.woke(BUD.kinds[i]),2.6);hush(n);say(n,BUD.wake[i],4.2);save();
  if(!budLeft().length)budTL([3.6,()=>budScn([['wick',BUD.all]],'',null,()=>budTo('shy'))]);}
// 種一顆燈籽：一天一次，種下去是小芽，下次來就開花了
function budPlant(){const v=V.bud,k=Math.floor(rand01(DAY.n*17+3)*5),kind=k===v.bed.at(-1)?(k+2)%5:k;BUDS.kind=kind;wickTo([-2.6,-8.0]);budScn([['@dig'],['wick',pick(BUD.planted)]],'bed',VISIT.room.at.bed,()=>budTo('free'));}
function budDo(k){const I=VISIT.room,n=WICK,S=BUDS,v=V.bud,A=I.at,wait=t=>{SCN.mode='pause';SCN.lock=t;},happy=o=>{o.joy=1.8;if(o.glb)oneShot(o,'happy');},front=(y=1)=>{const a=n.g.rotation.y;return landV(n.pos[0]+Math.sin(a)*0.9,y,n.pos[2]+Math.cos(a)*0.9);};
  if(k==='doze'){n.nap=true;S.away=14;wait(1.2);return;}   // away：小泡站在旁邊也先睡一會兒，才慢慢醒來
  if(k==='up'){n.nap=false;wait(0.6);return;}
  if(k==='look'){scnPress(BUD.look,i=>{S.cam=i<2?BUD_CAM.look1:BUD_CAM.look2;I.shy.slow=3;I.shy.goal=i<2?0.1:0;chime([i<2?440:392]);return i<2?1.5:1.9;});return;}   // 靠得越近，它縮得越小
  if(k==='set'){S.cam=BUD_CAM.shy;S.hold='';S.to=landV(...A.lamp);chime([523]);wait(1.7);return;}
  if(k==='close'){scnPress(BUD.close,()=>{I.close();S.dark=true;P.shut=n.shut=true;S.cam=BUD_CAM.dark;chime([440,349]);return 4.2;});return;}
  if(k==='glow'){Object.assign(I.shy,{slow:0.6,goal:0.42,litGoal:0.4});chime([392,523]);wait(3.4);return;}   // 在小泡背後，悄悄亮了一點點
  if(k==='wait'){Object.assign(I.shy,{slow:0.7,goal:1,litGoal:1});chime([523,659]);wait(3.6);return;}
  if(k==='see'){S.dark=false;P.shut=n.shut=false;S.cam=BUD_CAM.look1;budTL([0.7,()=>{n.joy=1.6;P.blinkT=2;chime([659,784]);}]);wait(2.4);return;}
  if(k==='all'){S.cam=BUD_CAM.wide;budTL([0.5,()=>{I.openAll();chime([523,659,784,1047]);}],[2.2,()=>{I.fly();happy(n);oneShot(P,'happy');chime([784,988,1175,1568]);toast(BUD.done,3.6);}],[6.2,()=>{S.cam=BUD_CAM.shy;}]);wait(7);return;}
  if(k==='far'){S.cam=BUD_CAM.sky;I.milk.goal=1;wait(3.2);return;}   // 很高的地方，有一扇亮著的小窗
  if(k==='back'){S.cam=BUD_CAM.shy;S.hold='lamp';budTL([0.8,()=>{I.milk.goal=0;I.seed.visible=true;I.seed.scale.setScalar(0.3);I.seed.position.copy(front(1.1));S.to=landV((n.pos[0]+pos.x)/2,1.75,(n.pos[2]+pos.z)/2+0.4);chime([659,784]);}]);wait(2);return;}
  if(k==='joy'){v.s=2;v.d=DAY.n;if(!HS.gifts.includes('bud'))HS.gifts.push('bud');V.home.seen=V.home.seen.filter(x=>x!=='gifts');S.to=null;budTL([1.2,()=>{I.seed.visible=false;}]);happy(n);oneShot(P,'happy');rewardHearts(BUD.reward);chime([523,659,784,1047,1319]);toast(`${BUD.pack} +${BUD.reward} ♥`,4);renderReqs();save();wait(2);return;}
  if(k==='gift'){roomPoof(tmpV.set(pos.x+0.6,0.9,pos.z));toast(BUD.gift,4);wait(1);return;}
  if(k==='dig'){const i=Math.min(v.bed.length,BUD.beds-1),[x,z]=A.bedAt(i);scnPress(BUD.dig,j=>{squash=0.4;chime([440+j*82]);if(j===1){roomPoof(tmpV.set(x,0.1,z-0.2));return 0.8;}
      if(j===2){I.seed.visible=true;I.seed.scale.setScalar(1);landHand(I.seed.position);S.to=landV(x,0.2,z);return 1.2;}
      I.seed.visible=false;S.to=null;v.bed=[...v.bed,S.kind].slice(-BUD.beds);v.plant=DAY.n;I.plant(v.bed,true);oneShot(P,'happy');happy(n);rewardHearts(BUD.again2);toast(`${BUD.plantT} +${BUD.again2} ♥`,3.4);save();return 2.6;});return;}
  if(k==='both'){v.met=true;happy(n);if(S.mate)happy(S.mate);rewardHearts(BUD.reward2);chime([523,659,784,988]);toast(`${BUD.met} +${BUD.reward2} ♥`,4);save();wait(1.8);return;}
  if(k==='hush'){I.soft(true);chime([523,440]);wait(1.6);return;}   // 燈暗一點點，讓他睡
  if(k==='up2'){I.soft(false);n.nap=true;wait(1);return;}
  scnNext();}
function budCup(){return landCup(V.bud,BUDS.stage==='free',BUD.like);}
function budTalk(){const n=WICK,i=budCup();n.nap=false;BUDS.away=0;if(i<0){landSay(n,BUD.talks);return;}
  const [c]=tray.splice(i,1);renderTray();V.bud.cup=DAY.n;n.joy=1.6;if(n.glb)oneShot(n,'happy');rewardHearts(BUD.cupHeart);chime([659,784,988]);toast(`${BUD.cupT} +${BUD.cupHeart} ♥`,3.4);const kind=c.top?'top':c.d===BUD.like?'like':'other';budScn([...BUD.cup[kind].map(t=>['wick',t]),['@doze']],'',null,()=>{});save();}
// 在島上時每一格畫面做的事
function budStep(dt){const I=VISIT.room,v=V.bud,n=WICK,S=BUDS,A=I.at,mate=S.mate,C=SCN.on?S.cam:null,[cx,cz]=A.shyAt,shyOf=o=>Math.atan2(cx-(o.x??o.pos[0]),cz-(o.z??o.pos[2]));
  if(SCN.on&&S.me){const L=S.me,[x,z]=L[0],a=x-pos.x,b=z-pos.z,d=Math.hypot(a,b);if(d<0.5&&L.length>1)S.me=L.slice(1);else if(d>0.01){const k=Math.min(d,Math.min(6,1+d*3.2)*dt)/d;pos.x+=a*k;pos.z+=b*k;}}   // 自己走過去站好，繞著中間那盞燈走
  const m=landMove(I,dt),duo=C===BUD_CAM.duo,atShy=C&&!duo&&C!==BUD_CAM.bed,sky=C===BUD_CAM.sky,up=o=>Math.atan2(13-(o.x??o.pos[0]),-66-(o.z??o.pos[2]));
  const pd=landFolk(n,I,dt,{face:duo?1.35:S.dark?-0.5:sky?up(n):atShy?shyOf(n)+0.7:null,busy:null});
  n.nod=(n.nod||0)+((n.nap?0.17+Math.sin(time*1.3)*0.04:0)-(n.nod||0))*Math.min(1,dt*3);n.g.rotation.x=n.nod;   // 打瞌睡：頭一點一點
  if(mate)landFolk(mate,I,dt,{face:duo?-1.35:null});
  landStand(I,dt,m,S.dark?0.35:sky?up(pos):C===BUD_CAM.bed?Math.PI:atShy?shyOf(pos):Math.atan2(n.pos[0]-pos.x,n.pos[2]-pos.z));
  P.tray.visible=!!VISIT.back.tray&&S.stage==='free'&&!C&&!S.hold;
  // 劇情往前走
  S.cd=Math.max(0,S.cd-dt);
  if(!SCN.on&&!VISIT.busy){
    if(S.stage==='greet'&&pd<4.2)budScn(BUD.first,'',null,()=>{v.inv=true;budTo('sprout');save();});
    else if(!S.hi&&S.stage!=='greet'&&pd<6.5){S.hi=true;n.nap=false;S.away=0;if(mate&&!v.met)budScn(BUD.together,'duo',A.duoMe,()=>{n.nap=true;S.away=9;save();});else say(n,S.stage==='free'?pick(mate?BUD.helloBoth:BUD.hello):BUD.again[S.stage==='shy'?'shy':'wake'],4);}
    if(S.stage==='sprout'&&v.inv){   // 停在燈芽旁邊等：走動會讓它縮一點，跳起來會嚇到它，不會失敗
      let b=-1,bd=3.1,g=-1,gd=5.6;for(const i of budLeft()){const d=Math.hypot(Bud.BUDS[i][0]-pos.x,Bud.BUDS[i][1]-pos.z);if(d<bd){bd=d;b=i;}if(d<gd){gd=d;g=i;}}
      if(b!==S.near){if(S.near>=0&&budLeft().includes(S.near))I.buds[S.near].goal=0;S.near=b;S.still=0;}
      if(g>=0&&g!==S.go){S.go=g;const [x,z]=Bud.BUDS[g],a=Math.atan2(x-cx,z-cz)+(Math.atan2(Math.sin(Math.atan2(n.pos[0]-cx,n.pos[2]-cz)-Math.atan2(x-cx,z-cz)),Math.cos(Math.atan2(n.pos[0]-cx,n.pos[2]-cz)-Math.atan2(x-cx,z-cz)))>=0?0.5:-0.5);wickTo([cx+Math.sin(a)*5.2,cz+Math.cos(a)*5.2]);}   // Wick 走到旁邊，一起等
      if(b>=0){if(!onGround){if(S.cd<=0){hush(n);say(n,BUD.scare,3);S.cd=3;}S.still=0;}else if(!m.moving)S.still+=dt;else S.still=Math.max(0,S.still-dt*1.6);
        I.buds[b].goal=Math.min(0.6,S.still*0.27);if(S.still>=2.3)budWake(b);}}
    if(S.stage==='free'){if(!n.path.length&&!n.say&&pd>4.6){S.away+=dt;if(S.away>4)n.nap=true;}else if(pd<3.4&&n.nap&&!n.say){S.away-=dt*3;if(S.away<=0||S.away>99)n.nap=false;}else if(pd<4.6)S.away=Math.min(S.away,2);}}
  if(SCN.on)scnTick(dt);
  landTL(S,dt);
  // 小夜燈：拿在手上，或放在地上；燈籽飄到 S.to
  const h=I.hold.g;if(h.visible){if(S.hold==='lamp'){landHand(tmpV);tmpV.y-=0.02;h.position.lerp(tmpV,Math.min(1,dt*16));h.rotation.y=facing;}else if(S.to&&!I.seed.visible)h.position.lerp(S.to,Math.min(1,dt*3));}
  if(I.seed.visible){const o=I.seed;if(S.to)o.position.lerp(S.to,Math.min(1,dt*2.6));else{landHand(tmpV);tmpV.y+=0.3;o.position.lerp(tmpV,Math.min(1,dt*3.4));o.scale.multiplyScalar(Math.exp(-dt*1.6));}if(S.to&&C!==BUD_CAM.bed)o.scale.lerp(tmpV.set(2.4,2.4,2.4),Math.min(1,dt*2.4));o.rotation.y+=dt*0.8;}
  I.follow(pos,h.visible?h.position:null);
  for(const f of I.tick)f(dt,time,camera);
  tickFx(dt);const left=landNear(I,'bud');
  landUI(I,dt,SCN.on?S.dark?BUD.dark:SCN.mode==='press'?BUD.slow:SCN.lock>0?'……':_t`${PRESS}聽下一句`:S.stage==='greet'?BUD.walk:S.stage==='sprout'?S.tl?'……':S.near>=0?m.moving?BUD.wakeNear:BUD.hush:BUD.toWake(budLeft().length):S.stage==='shy'?BUD.toShy:left?BUD.left(left):v.plant!==DAY.n?BUD.daily:BUD.home);
  envAt(2);I.env(ENV,1,_isleN);
  landCam(I,dt,n,C);landDraw(I,1);}

/* ---------- 奶泡雲（長相和拉花在 milk.js，文字在 data.js 的 MILK） ----------
   最後一座島，沒有雲橋：坐著停在噴泉邊的小雲飛上去。小雲不會說話，泡泡裡寫的是它的（動作）。
   第一次：坐小雲上去、降落（greet）→ 去看亮著燈的窗子（house）→ 在大杯子裡跟著亮點走三張拉花（draw）→ 第四張小雲只畫一半，剩下的讓玩家自己畫（half）→ 坐在雲邊跟底下揮手（wave）→ 自由逛（free）。
   做到哪記在 V.milk.pic，中途離開下次接著來。回小鎮把滿滿的一杯雲拿給 Mori（s 從 2 變 3）以後，每季第 1 天小雲再來；打烊後去，Mori 會一起回到以前的家（met）。 */
const MILKS={room:null,stage:'free',tl:null,hi:false,me:null,cam:null,mate:null,fly:null,ride:null,draw:null,orbit:null,high:0,low:0,turn:false,still:0,cup:false,tilt:0,fill:0,tint:'',stir:0,rip:0,key:''};   // ride＝坐著小雲飛、draw＝小雲正在畫左半邊、orbit＝小雲正繞著 Mori 轉圈、high＝小雲從大家頭上飛過去時多高、low＝陪在旁邊時低多少、turn＝輪到玩家畫、cup＝小泡在大杯子裡、tilt＝走進杯子時鏡頭抬高幾秒、fill＝舊杯子裝了多少雲、tint＝小雲喝了什麼顏色、stir＝走開多久了（咖啡會自己變乾淨）
const MILK_CAM={ride:{at:[0,1.3,11.6],yaw:0.5,pitch:0.2,dist:12,tall:17},land:{at:[-0.6,1.5,8.5],yaw:0.42,pitch:0.2,dist:12.5,tall:18},win:{at:[-6.4,1.6,-2.3],yaw:0.95,pitch:0.17,dist:8.4,tall:12.5},cup:{at:[0,0.2,1.7],yaw:0,pitch:1.08,dist:14.5,tall:20},half:{at:[0,0.4,2.0],yaw:0.1,pitch:0.82,dist:14.5,tall:20},
  seat:{at:[2.9,0.9,-14],yaw:0.03,pitch:0.28,dist:8.8,tall:11.5},seatT:{at:[2.2,0.9,-14],yaw:0.03,pitch:0.28,dist:8.8,tall:12},seatL:{at:[-0.6,0.9,-14.2],yaw:0.46,pitch:0.28,dist:8.8,tall:11.5},seatR:{at:[3.2,0.9,-14.2],yaw:-0.36,pitch:0.28,dist:8.8,tall:11.5},duo:{at:[-4.4,1.4,-3.8],yaw:0.5,pitch:0.24,dist:9.4,tall:15}};
function milkGet(){return MILKS.room||(MILKS.room=Milk.build(THREE,landH));}
{const [x,z]=[8.1,8.2];MILKW=Milk.above(THREE,landH,{scene,at:[-58,40,-92],park:[x,z,-0.95]});addCol(x,z,0.95,0.7,-10);MILKW.col=COL.at(-1);}
landDoor('milk',MILKW,MILK,()=>milkOpen()||milkReady());
Object.defineProperty(DOORS.milk,'act',{get(){return milkOpen()?MILK.act:MILK.pokeAct;}});
DOORS.milk.run=()=>{MILKW.joy();if(milkOpen())enterRoom('milk');else toast(MILK.poke,2.6);};   // 還沒問過 Mori 以前，先打個招呼
// 小雲：不是客人，也沒有模型檔，長相和燈塔島的那朵一樣（skyland.js 的 puff）
PUFF=landNew('puff',_t('小雲'),{col:0xffffff});
{const old=[...PUFF.rig.children],p=Milk.puff(THREE,landH,PUFF.rig);old.forEach(o=>o.removeFromParent());p.g.scale.setScalar(2.1);Object.assign(PUFF,{puff:p,face:null,body:p.g,float:1.62});}
// 換日、讀檔後：小雲今天在不在噴泉邊
function milkSync(now){if(!MILKW)return;const on=milkOpen()||milkReady();MILKW.stay(on,now);MILKW.col.h=on?3:-10;}
milkSync(true);
function milkWind(dt){const k=`${milkOpen()}${milkReady()}`;if(k!==MILKS.key){const first=!MILKS.key;MILKS.key=k;milkSync(first);}MILKW.tick(dt,time,Math.max(0,Math.min(1,envT-1)),Math.hypot(MILKW.park[0]-pos.x,MILKW.park[1]-pos.z));landFly(MILKS,'mori',dt);}
function milkHint(list){const H=MILK.hint,s=V.milk.s,late=NIGHT.on||DAY.over;return s===0?milkReady()?late?H.askNight:H.ask:'':s===1?H.go:s===2?late?H.giveNight:H.give:list&&milkOpen()?H.again:'';}
// 白天在小鎮和 Mori 說：一開始拿到舊杯子；回來以後把滿滿的一杯雲給他
function milkMori(n){const L=t=>t.map(x=>x[0]==='@'?[x]:['mori',x]),v=V.milk;n.faceT=0;
  if(v.s===0)scnStart(L(MILK.ask),['mori'],()=>{v.s=1;npcThanks(n);n.joy=1.2;MILKW.joy();toast(MILK.got,4.4);toast(MILK.ready,4);renderReqs();save();});
  else scnStart(L(MILK.give),['mori'],()=>{v.s=3;milkDone();landFlyEnd(MILKS);NEWS=[...NEWS,{id:'milk',day:DAY.n+1,told:[]}];npcThanks(n);n.joy=2;rewardHearts(MILK.reward2);chime([523,659,784,1047]);toast(`${MILK.given} +${MILK.reward2} ♥`,4);if(TRY)toast(TRY.D.done,5.5);renderReqs();save();});
  return true;}
function milkGive(){const m=Milk.mugOf(THREE,landH,scene);m.fill(1);m.g.scale.setScalar(2.1);m.g.position.set(pos.x,pos.y+1.3,pos.z);MILKS.fly={g:m.g,t:0};const n=npcOf('mori');n.joy=2.2;if(n.glb)oneShot(n,'happy');chime([659,784,988]);SCN.mode='pause';SCN.lock=1.7;}

// ---- 島上 ----
function milkItems(I){const n=PUFF,A=I.at,S=MILKS,free=()=>S.stage==='free',v3=([x,z])=>landV(x,0,z),far=o=>Math.hypot(o.pos[0]-pos.x,o.pos[2]-pos.z)-0.8,dist=([x,z])=>()=>Math.hypot(x-pos.x,z-pos.z)-1;return [   // dist 減 1：劇情下一步要看的東西，比同一個地方的小物優先
    {id:'host',ip:landV(0,0,0),at:it=>it.ip.set(n.pos[0],0,n.pos[2]),on:free,near:()=>far(n),range:2.5,label:()=>{const i=milkCup();return i>=0?`${MILK.give2}${DRINKS[tray[i].d].name}`:MILK.talk;},run:milkTalk},
    {id:'mate',ip:landV(0,0,0),at:it=>{if(S.mate)it.ip.set(S.mate.pos[0],0,S.mate.pos[2]);},on:()=>free()&&!!S.mate,near:()=>far(S.mate),range:2.5,act:MILK.talkMate,run:()=>landSay(S.mate,MILK.mateTalks)},
    {id:'door',ip:I.exit,range:1.3,act:MILK.back,run:()=>leaveRoom(()=>landBye(MILK))},
    {id:'peek',ip:v3(A.window),near:dist(A.window),range:1.2,on:()=>S.stage==='house',star:landV(A.window[0]-0.6,3.4,A.window[1]-1),act:MILK.peek,run:()=>milkScn(MILK.look,'win',A.window,()=>{V.milk.pic=1;save();milkTo('draw');})},
    {id:'sit',ip:v3(A.seat),near:dist(A.seat),range:0.9,on:()=>S.stage==='wave',star:landV(A.seat[0],2.1,A.seat[1]),act:MILK.sit,run:()=>milkScn(MILK.wave,'seat',A.seat,()=>milkTo('free'))},
    {id:'cup',ip:v3([I.art.center[0],I.art.center[1]]),range:0,on:()=>(S.stage==='draw'||S.stage==='half'||free()&&V.milk.art!==DAY.n)&&!S.cup,star:landV(I.art.center[0],2.6,I.art.center[1])}];}
function milkStage(v){return !v.inv?'greet':v.s>1?'free':v.pic<1?'house':v.pic<4?'draw':v.pic<5?'half':'wave';}
const milkKind=()=>{const L=Object.keys(MILK.arts),i=Math.floor(rand01(DAY.n*19+5)*L.length);return L[i]===V.milk.arts.at(-1)?L[(i+1)%L.length]:L[i];};   // 今天要拉哪一種花
function milkRack(I){I.rack(V.milk.s>1?['mine',...V.milk.arts.slice(1-Milk.RACKS)]:[]);}
function milkEnter(I){const v=V.milk,n=PUFF,A=I.at,S=MILKS,tall=camera.aspect<1,on=v.s>1;I.quality(hq?2048:1024);I.snap=true;
  if(on&&!HS.gifts.includes('milk'))HS.gifts.push('milk');   // 上次在拿到之前就關掉遊戲的話，這裡補上
  Object.assign(S,{me:null,cam:null,tl:null,hi:false,mate:null,draw:null,orbit:null,high:0,low:0,turn:false,still:0,cup:false,tilt:0,stir:0,rip:0,fill:on?1:0,stage:milkStage(v),tint:v.cup===DAY.n?S.tint:''});
  Milk.setMine(v.mine);const a=I.art;a.show(null);a.rec=null;a.len=0;a.settle(on?v.art===DAY.n&&v.arts.length?v.arts.at(-1):v.art===DAY.n?'mine':'':v.pic>4?'mine':v.pic>1?MILK.pics[v.pic-2]:'',true);if(S.stage==='draw')milkGuide(true);else if(on&&v.art!==DAY.n)a.show(milkKind());
  I.kids.wake(on);I.veil(on?1:0,true);for(const k in I.ans)I.ans[k].goal=0;milkRack(I);I.mug.g.visible=v.s<3;I.mug.g.scale.setScalar(1.35);I.mug.fill(S.fill);
  const m=v.s>=3&&mateAlong('milk')&&npcOf('mori').state==='resident'?npcOf('mori'):null;if(m)landMateIn(S,I,m,v.met?A.mate:A.duoMate);
  if(v.last!==DAY.n){v.n++;v.last=DAY.n;}n.path=[];n.near=false;pos.set(I.start.x,-9,I.start.z+9);facing=Math.PI;yaw=0.62;pitch=0.24;dist=tall?16:12;camT.set(0,0.4,13);
  const first=S.stage==='greet';milkScn([['@ride'],...(first?MILK.first:[])],'ride',null,()=>{if(first){v.inv=true;milkTo('house');}save();});}
function milkLeave(I){const S=MILKS,n=PUFF;I.mug.g.visible=false;I.ride=null;I.art.rec=null;n.g.visible=n.sh.visible=n.bubble.visible=false;Object.assign(S,{stage:'free',tl:null,ride:null,draw:null,orbit:null,turn:false});P.sh.visible=true;landMateOut(S);}
const milkSpot=k=>{const A=VISIT.room.at;return k==='house'?A.hostWindow:k==='draw'||k==='half'?A.hostCup:k==='wave'?A.hostSeat:MILKS.mate&&!V.milk.met?A.duoHost:A.host;};   // 小雲在哪裡等
function milkTo(k){const S=MILKS;Object.assign(S,{stage:k,cam:null,me:null,still:0});PUFF.path=[milkSpot(k)];if(k==='draw')milkGuide();}
// 攪一攪變回咖啡，再放上下一張的亮點
function milkGuide(now){const a=VISIT.room.art,k=MILK.pics[V.milk.pic-1];if(now){a.show(k);return;}a.settle('');MILKS.tl={t:0,L:[[1.4,()=>a.show(k)]]};}
function milkScn(L,cam,me,end){const S=MILKS;hush(PUFF);S.cam=MILK_CAM[cam]||null;S.me=me;$('look').classList.add('hidden');scnStart(L,S.mate?['mori']:[],()=>{S.cam=null;S.me=null;end();});}
const milkTL=(...L)=>{MILKS.tl={t:0,L};};
const a_tip=I=>I.art.toW([0.14,0.84]);
// 走完一張拉花
function milkDrawn(){const v=V.milk,S=MILKS,I=VISIT.room,A=I.at,i=v.pic-1;
  if(S.stage==='free'){const k=milkKind();I.art.settle(k);v.arts=[...v.arts,k].slice(1-Milk.RACKS);v.art=DAY.n;milkScn([['@art'],['puff',pick(MILK.artSay)]],'cup',A.cup,()=>{milkRack(I);});rewardHearts(MILK.again2);toast(`${MILK.artDone(MILK.arts[k])} +${MILK.again2} ♥`,3.6);save();return;}
  I.art.settle(MILK.pics[i]);toast(MILK.drawn[i],2.6);milkScn([['@art'],...MILK.told[i]],'cup',A.cup,()=>{v.pic++;save();milkTo(v.pic<4?'draw':'half');});}
function milkDo(k){const I=VISIT.room,n=PUFF,S=MILKS,v=V.milk,A=I.at,wait=t=>{SCN.mode='pause';SCN.lock=t;},happy=o=>{o.joy=1.8;if(o.glb)oneShot(o,'happy');};
  if(k==='ride'){S.ride={t:0};n.path=[];chime([392,523]);wait(3.1);return;}
  if(k==='peek'){openLook('milk','window');scnPress([_t('看好了')],()=>{$('look').classList.add('hidden');return 0.5;});return;}
  if(k==='art'){n.joy=1.4;chime([523,659,784]);wait(1.9);return;}
  if(k==='half'){I.art.settle('');milkTL([1.3,()=>{S.draw={t:0};}]);wait(8);return;}
  if(k==='tip'){S.me=a_tip(I);wait(1.2);return;}   // 走到愛心的尖尖，從那裡接著畫
  if(k==='spin'){S.orbit={t:0};happy(n);if(S.mate)S.mate.joy=1.4;wait(3.3);return;}
  if(k==='part'){S.cam=MILK_CAM.seat;I.veil(1);chime([392,494]);wait(3.2);return;}
  if(k==='wave'){scnPress(MILK.waves,i=>{const a=I.ans;oneShot(P,'wave');happy(n);S.cam=[MILK_CAM.seat,MILK_CAM.seatL,MILK_CAM.seatR][i-1];toast(MILK.answer[i-1],3);if(i>1)n.path=[A.hostBack,i===2?A.hostSeatR:A.hostSeat];   // 小雲換到另一邊，才不會擋住要看的島
      if(i===1){milkTL([0.8,()=>{a.town.goal=a.light.goal=1;a.light.beat=2.4;}],...[0.8,1.6,2.4].map(t=>[t,()=>chime([784])]));return 3.8;}
      if(i===2){milkTL([1,()=>{a.oven.goal=1;chime([523,659]);}],[1.9,()=>{a.hue.goal=1;chime([587,740,880]);}]);return 4;}
      milkTL([1,()=>{a.bud.goal=1;chime([659,784,988]);}],[2.8,()=>{S.cam=MILK_CAM.seat;}]);return 4.4;});return;}
  if(k==='joy'){v.s=2;v.d=v.art=DAY.n;v.pic=5;if(!HS.gifts.includes('milk'))HS.gifts.push('milk');V.home.seen=V.home.seen.filter(x=>x!=='gifts');I.kids.wake(true);milkRack(I);happy(n);oneShot(P,'happy');rewardHearts(MILK.reward);chime([523,659,784,1047,1319]);toast(`${MILK.done} +${MILK.reward} ♥`,4);renderReqs();save();wait(2.2);return;}
  if(k==='gift'){S.fill=1;roomPoof(I.mug.g.position);chime([659,784]);toast(MILK.pack,3);toast(MILK.gift,4);wait(1.4);return;}
  if(k==='both'){v.met=true;happy(n);if(S.mate)happy(S.mate);rewardHearts(MILK.reward2);chime([523,659,784,988]);toast(`${MILK.met} +${MILK.reward2} ♥`,4);save();wait(1.8);return;}
  scnNext();}
function milkCup(){return landCup(V.milk,MILKS.stage==='free',MILK.like);}
function milkTalk(){const n=PUFF,i=milkCup();if(i<0){landSay(n,MILK.talks);return;}
  const [c]=tray.splice(i,1);renderTray();V.milk.cup=DAY.n;MILKS.tint=DRINKS[c.d].band;n.joy=1.6;rewardHearts(MILK.cupHeart);chime([659,784,988]);toast(`${MILK.cupT} +${MILK.cupHeart} ♥`,3.4);const kind=c.top?'top':c.d===MILK.like?'like':'other';milkScn(MILK.cup[kind],'',null,()=>{});save();}
const MILK_CUP={at:[0,0,0],yaw:0,pitch:0.2,dist:8,tall:8},_mc=new THREE.Color(),_mw=new THREE.Color(0xffffff);
// 在島上時每一格畫面做的事
function milkStep(dt){const I=VISIT.room,v=V.milk,n=PUFF,S=MILKS,A=I.at,a=I.art,mate=S.mate,C=SCN.on?S.cam:null,ride=S.ride,[cx,cz]=a.center,to=(o,x,z)=>Math.atan2(x-(o.x??o.pos[0]),z-(o.z??o.pos[2]));
  if(SCN.on&&S.me&&!ride){const [x,z]=S.me,p=x-pos.x,q=z-pos.z,d=Math.hypot(p,q);if(d>0.01){const k=Math.min(d,Math.min(6,1+d*3.2)*dt)/d;pos.x+=p*k;pos.z+=q*k;}}   // 自己走過去站好
  const m=landMove(I,dt),atCup=C===MILK_CAM.cup||C===MILK_CAM.half,seat=C===MILK_CAM.seat||C===MILK_CAM.seatL||C===MILK_CAM.seatR,win=C===MILK_CAM.win,duo=C===MILK_CAM.duo;
  // 坐小雲：從雲海底下繞上來，輕輕放在軟墊上
  if(ride){ride.t=Math.min(1,ride.t+dt/2.9);const k=ride.t,e=k*k*(3-2*k);pos.x=Math.sin((1-e)*2.2)*1.6;pos.z=12.3+(1-e)*9;I.ride=0.95*e-9*Math.pow(1-e,1.5)+Math.sin(e*Math.PI)*1.5;pos.y=I.ride;n.pos[0]=pos.x;n.pos[2]=pos.z;if(k>=1){S.ride=null;I.ride=null;S.cam=MILK_CAM.land;n.path=[milkSpot(S.stage==='greet'?'free':S.stage)];n.joy=1;roomPoof(tmpV.set(pos.x,0.4,pos.z));}}
  // 小雲自己畫左半邊的愛心
  if(S.draw){const L=Milk.ARTS.half.p,k=S.draw.t=Math.min(1,S.draw.t+dt/5.2),f=k*(L.length-1),i=Math.min(L.length-2,Math.floor(f)),[p,q]=a.toW(L[i]),[r,s]=a.toW(L[i+1]),x=p+(r-p)*(f-i),z=q+(s-q)*(f-i);if(S.draw.x!=null)a.stroke(S.draw.x,S.draw.z,x,z);S.draw.x=x;S.draw.z=z;n.path=[];n.pos[0]+=(x-n.pos[0])*Math.min(1,dt*9);n.pos[2]+=(z-n.pos[2])*Math.min(1,dt*9);if(k>=1){S.draw=null;a.settle('half');n.path=[A.hostCup];}}
  if(S.orbit&&mate){const k=S.orbit.t=Math.min(1,S.orbit.t+dt/3.1),t=k*Math.PI*6,r=0.8*Math.min(1,k*6,(1-k)*6);n.path=[];n.pos[0]+=(mate.pos[0]+Math.sin(t)*r-n.pos[0])*Math.min(1,dt*9);n.pos[2]+=(mate.pos[2]+Math.cos(t)*r-n.pos[2])*Math.min(1,dt*9);if(k>=1){S.orbit=null;n.path=[A.duoHost];}}
  {const L=n.path.at(-1),far=L&&Math.hypot(L[0]-n.pos[0],L[1]-n.pos[2]),nearBy=[pos,mate].some(o=>o&&Math.hypot((o.x??o.pos[0])-n.pos[0],(o.z??o.pos[2])-n.pos[2])<1.55);   // 要飛遠一點時從大家頭上過去；底下有人就先不要降下來
   S.high+=((!ride&&(S.orbit||far>2.6||S.high>0.3&&nearBy&&!S.draw)?1.05:0)-S.high)*Math.min(1,dt*3);S.low+=((S.draw?0.3:seat?0.5:0)-S.low)*Math.min(1,dt*2);}
  const pd=landFolk(n,I,dt,{face:ride?facing:seat?to(n,2,-60):atCup?to(n,cx,cz):win?to(n,...A.window):duo?to(n,mate?.pos[0]??0,mate?.pos[2]??0):null,still:!!ride||!!S.draw||S.high>0.3,top:2.5+S.low*1.2+S.high*0.8,lift:S.high-S.low});
  if(ride)n.g.position.set(pos.x,I.ride-1.62*PS-0.42,pos.z);P.sh.visible=n.sh.visible=!ride;
  {const b=Math.sin(time*2.1)*0.03,p=n.puff;p.body.scale.set(1+b,1-b,1+b);p.body.rotation.z=n.joy>0?Math.sin(time*9)*0.1:0;p.face(n.joy>0||pd<2.6?'happy':time%4.7<0.14?'sleep':'open');p.mat.color.lerp(_mc.set(S.tint||'#ffffff').lerp(_mw,S.tint?0.18:0),Math.min(1,dt*1.2));}   // 喝了什麼，就變成什麼顏色
  if(mate)landFolk(mate,I,dt,{face:duo?to(mate,n.pos[0],n.pos[2]):null});
  landStand(I,dt,m,ride?Math.PI:seat?Math.PI:atCup?to(pos,cx,cz):win?to(pos,-9.2,-4.4):duo&&mate?to(pos,mate.pos[0],mate.pos[2]):to(pos,n.pos[0],n.pos[2]));if(ride)facing=Math.PI;
  P.tray.visible=!!VISIT.back.tray&&S.stage==='free'&&!C&&!I.mug.g.visible;
  // 走在咖啡上：腳下冒出奶泡，跟著亮點走
  const cup=a.inside(pos.x,pos.z,0);if(cup!==S.cup){S.cup=cup;S.tilt=cup&&(a.guide||S.turn)?1.5:0;}
  if(cup&&!SCN.on&&!VISIT.busy&&onGround){const d=Math.hypot(pos.x-m.px,pos.z-m.pz);if(!a.an)a.stroke(m.px,m.pz,pos.x,pos.z);S.rip+=d;if(S.rip>0.7){S.rip=0;a.ripple(pos.x,pos.z);}
    if(a.guide&&!a.an){const r=a.touch(pos.x,pos.z);if(r)chime([[523,587,659,698,784,880,988,1047,1175,1319][Math.min(9,a.i-1)]]);if(r==='done')milkDrawn();}
    if(S.turn){S.still=m.moving?0:S.still+dt;if(a.len>7&&S.still>0.7||a.len>17){S.turn=false;v.mine=a.rec;a.rec=null;Milk.setMine(v.mine);v.pic=5;save();chime([523,659,784,1047]);milkScn([['@art'],...MILK.full],'cup',A.cup,()=>milkTo('wave'));}}}
  else if(S.stage==='free'&&!a.guide&&!SCN.on&&a.len>26&&!cup&&(S.stir+=dt)>3){S.stir=0;a.settle('');}   // 踩得滿滿都是奶泡，走開一會兒就變回咖啡
  if(S.tilt>0&&!SCN.on&&!(down&&down.drag)){S.tilt-=dt;const k=Math.min(1,dt*2);pitch+=(0.95-pitch)*k;dist+=((camera.aspect<1?18:13)-dist)*k;}else S.tilt=0;   // 走進大杯子：鏡頭抬高，看得到整張拉花
  // 劇情往前走
  if(!SCN.on&&!VISIT.busy){
    if(S.stage==='half'&&!S.turn&&Math.hypot(cx-pos.x,cz-pos.z)<7.2)milkScn([['@half'],...MILK.mid],'half',A.cup,()=>{S.turn=true;S.still=0;a.len=0;a.rec=[];a.last=[99,99];});
    else if(!S.hi&&S.stage!=='greet'&&pd<9){S.hi=true;if(mate&&!v.met){n.path=[A.duoHost];}else say(n,S.stage==='free'?pick(mate?MILK.helloBoth:MILK.hello):MILK.again[S.stage==='half'?'draw':S.stage],4);}
    if(mate&&!v.met&&Math.hypot(mate.pos[0]-pos.x,mate.pos[2]-pos.z)<5)milkScn(MILK.together,'duo',A.duoMe,()=>{n.path=[A.host];mate.path=[A.mate];save();});}
  if(SCN.on)scnTick(dt);
  landTL(S,dt);
  if(I.mug.g.visible){landHand(tmpV);I.mug.g.position.lerp(tmpV,ride?1:Math.min(1,dt*18));I.mug.g.rotation.y=facing;S.fk=(S.fk??0)+(S.fill-(S.fk??0))*Math.min(1,dt*2);I.mug.fill(S.fk);}
  if(mate&&frame%36===0)landSmoke(I,0.9);   // 家裡有人的時候，煙囪會冒煙
  for(const f of I.tick)f(dt,time,camera);
  tickFx(dt);const left=landNear(I,'milk'),more=a.guide?Milk.ARTS[a.guide].p.length-a.i:0;
  landUI(I,dt,ride?MILK.ride:SCN.on?S.draw?MILK.watch:SCN.mode==='press'&&seat?MILK.slow:SCN.mode==='press'?_t`${PRESS}繼續`:SCN.lock>0?'……':_t`${PRESS}聽下一句`:S.stage==='house'?MILK.toHouse:S.stage==='draw'?a.guide&&cup?MILK.next(more):a.guide?MILK.toCup:'……':S.stage==='half'?S.turn?MILK.half:MILK.toCup:S.stage==='wave'?MILK.toSeat:a.guide&&cup?MILK.next(more):left?MILK.left(left):a.guide?MILK.daily:MILK.home);
  const night=Math.max(0,Math.min(1,envT-1));if(S.stage==='free'&&!SCN.on)for(const k in I.ans)I.ans[k].goal=k==='hue'?0.1:0.12+night*0.7;
  envAt(envT);I.env(ENV,night,_isleN);
  const look=C||(S.cup&&!SCN.on&&(a.guide||S.turn)?Object.assign(MILK_CUP,{at:[pos.x*0.4+cx*0.6,pos.y+0.8,pos.z*0.4+cz*0.6]}):null);   // 在大杯子裡走拉花時，鏡頭看著小泡和杯子中間，兩邊都看得到
  landCam(I,dt,n,C===MILK_CAM.seat&&camera.aspect<1?MILK_CAM.seatT:look);landDraw(I,night);}

// 要去的那家門在房子背面時（Mori 家），走近就把鏡頭轉到看得到門的那一側，走遠再轉回來。自己拖曳過鏡頭就不再幫忙轉
const DCAM={door:null,back:0,on:false};
function doorCam(dt){const D=VISIT.id?DOORS[VISIT.id]:null,far=o=>Math.hypot(o.ip.x-pos.x,o.ip.z-pos.z),off=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
  if(D&&DCAM.door!==D&&far(D)<9){const a=Math.atan2(D.ip.x-D.house.x,D.ip.z-D.house.z);if(!DCAM.door)DCAM.back=yaw;DCAM.door=D;DCAM.on=Math.abs(off(a,yaw))>2.2;DCAM.goal=a;DCAM.used=DCAM.on;if(DCAM.on)moveYaw=yaw;}
  if(!DCAM.door)return;
  if(down&&down.drag){DCAM.on=false;DCAM.used=false;moveYaw=null;}
  const leave=far(DCAM.door)>11,goal=leave?DCAM.back:DCAM.goal,d=off(goal,yaw),lim=leave?0.03:0.6;
  if(leave&&!DCAM.used){DCAM.door=null;return;}
  if(leave&&!DCAM.on){DCAM.on=true;moveYaw=yaw;}
  if(!DCAM.on)return;
  if(Math.abs(d)<=lim){DCAM.on=false;if(leave){DCAM.used=false;DCAM.door=null;}return;}
  yaw+=Math.sign(d)*Math.min(Math.abs(d)-lim+0.01,dt*Math.min(1.3,0.25+(Math.abs(d)-lim)*1.4));}

const _fv=new THREE.Vector3(),_ft=new THREE.Vector3(),_fray=new THREE.Ray();
/* ---------- 坐下來休息：廣場長椅、觀景台長椅、鞦韆（說的話在 data.js 的 REST）；小鎮的回應（長相和動作在 alive.js，話在 ALIVE） ----------
   走到前面按互動鍵坐下，按方向鍵（或再按一次）就站起來。沒有時間限制，坐著時客人和訂單照常。不存檔。 */
const SIT={on:null,k:0,up:false,t:0,said:0,cam:0,turn:false,tilt:0,from:new THREE.Vector3(),p:new THREE.Vector3(),last:new THREE.Vector3()},SIT_SAID=[];
const outside=()=>crowd().filter(n=>n===FARO||npcOut(n));   // 現在看得到、在外面的人
// x、z、y＝坐下時小泡的位置，face＝面向，yaw＝鏡頭轉到哪個角度（沒寫就不轉），ip＝站在哪裡可以坐
function seatAt(id,[x,z],[ix,iz],face,yaw,free=()=>true){const s={kind:'seat',id,name:REST.name[id],act:REST.act[id],range:1.25,x,z,y:0.21,face,yaw,ip:new THREE.Vector3(ix,0,iz),top:new THREE.Vector3(x,3,z),
  get on(){return !SIT.on&&!VISIT.id&&!LGT.eve&&!SCN.on&&free()&&!outside().some(n=>Math.hypot(n.pos[0]-x,n.pos[2]-z)<1.7);},run(){sitDown(s);}};INTER.push(s);return s;}
const SEATS=[(()=>{const b=BENCH.g.position,a=BENCH.g.rotation.y,c=Math.cos(a),n=Math.sin(a),at=(u,v)=>[b.x+u*c-v*n,b.z-u*n-v*c];return seatAt('plaza',at(0.55,0.32),at(0.35,1.45),Math.atan2(-n,-c),1.9);})(),   // u＝沿著椅子（往 Mori 的另一邊坐）、v＝往前
  seatAt('deck',deckAt(DECK.len-2.7,-0.15),deckAt(DECK.len-1.85,-0.15),Math.atan2(Math.cos(DECK.ang),Math.sin(DECK.ang))),
  (()=>{const [x,,z]=Decor.where('swing').toArray();return seatAt('swing',[x,z],[x,z+1.35],0,0.4,()=>UP.swing>0);})()];
const SIT_UP={kind:'seat',id:'up',name:'',act:REST.up,ip:pos,run:()=>standUp()};
function sitDown(s){if(SIT.on)return;autoYield();if(phaseHold)togglePhase();target=null;targetIt=null;Object.assign(SIT,{on:s,k:0,up:false,t:0,said:0,turn:s.yaw!=null});SIT.from.copy(pos);SIT.last.copy(pos);vy=0;}
function standUp(){if(SIT.on&&!SIT.up){SIT.up=true;SIT.from.copy(SIT.on.ip);SIT.from.y=heightAt(SIT.on.ip.x,SIT.on.ip.z);}}
// 坐著（或正要坐下、站起來）時回傳 true，這一格就不走平常的移動
function sitStep(dt,moving){const s=SIT.on;if(!s){SIT.tilt=0;return false;}
  if(pos.distanceTo(SIT.last)>1.2||VISIT.id||LGT.eve){SIT.on=null;SIT.tilt=0;return false;}   // 換了一天、進屋：人已經在別的地方
  if(moving||!onGround||SCN.on)standUp();onGround=true;vy=0;
  SIT.k=Math.max(0,Math.min(1,SIT.k+dt*(SIT.up?-3.6:2.4)));SIT.t+=dt;const e=SIT.k*SIT.k*(3-2*SIT.k);
  SIT.p.set(s.x,s.y,s.z);SIT.tilt=0;if(s.id==='swing'){const a=Decor.swingAngle();SIT.p.set(s.x,2.36-2.31*Math.cos(a),s.z-2.31*Math.sin(a));SIT.tilt=a*e;}   // 繩子長 1.99，小泡的身體比腳底高 0.32
  pos.copy(SIT.from).lerp(SIT.p,e);pos.y+=Math.sin(SIT.k*Math.PI)*0.28;SIT.last.copy(pos);
  if(!SIT.up){const d=Math.atan2(Math.sin(s.face-facing),Math.cos(s.face-facing));facing+=d*Math.min(1,dt*7);}
  else if(SIT.k<=0){SIT.on=null;pos.y=heightAt(pos.x,pos.z);return true;}
  if(!SIT.up&&(SIT.t>3.2&&!SIT.said||SIT.t>19&&SIT.said===1)&&!toastQ.length&&toastT<=0){SIT.said++;const t=restLine(s.id);if(t)toast(t,4.6);}
  return true;}
// 坐著時浮現的一句話：看地點、時段、天氣，挑最久沒出現過的
function restLine(id){const R=REST.say[id],w=CLOCK.weather,L=[...(NIGHT.on?R.night:DAY.over||envT>0.8?R.dusk:R.day),...(NIGHT.on?[]:R[w]||[])];
  const own=!NIGHT.on&&R[w]?.filter(t=>!SIT_SAID.includes(t));const t=own?.length?pick(own):pick(L.filter(t=>!SIT_SAID.includes(t)))||L.sort((a,b)=>SIT_SAID.indexOf(a)-SIT_SAID.indexOf(b))[0];
  if(t){const i=SIT_SAID.indexOf(t);if(i>=0)SIT_SAID.splice(i,1);SIT_SAID.push(t);}return t;}
// 坐下時鏡頭慢慢放低、靠近一點，廣場的長椅還會轉到看得到噴泉的那一側（玩家自己拖曳過就不轉）
function sitCam(dt){const on=SIT.on&&!SIT.up;SIT.cam+=((on?1:0)-SIT.cam)*Math.min(1,dt*(on?1.1:2.4));if(!on)return;if(down&&down.drag)SIT.turn=false;
  if(SIT.turn){const d=Math.atan2(Math.sin(SIT.on.yaw-yaw),Math.cos(SIT.on.yaw-yaw));yaw+=d*Math.min(1,dt*0.9);if(Math.abs(d)<0.02)SIT.turn=false;}}
// 小鎮的回應：把這一格需要知道的事交給 alive.js
const _hb={m:null,b:null};
Alive.init(THREE,{scene,heightAt,onPath,solid:(x,z,r)=>COL.some(b=>b.h>0.1&&Math.abs(x-b.x)<b.hw+r&&Math.abs(z-b.z)<b.hd+r),
  head(out){const md=P.glbModel||P.g;if(_hb.m!==md){_hb.m=md;_hb.b=md.getObjectByName('head')||null;}if(!_hb.b)return out.set(pos.x,pos.y+2.1,pos.z);_hb.b.updateWorldMatrix(true,false);return out.setFromMatrixPosition(_hb.b.matrixWorld).setY(out.y+0.82);},   // 小泡頭頂（鴿子會停上來）
  event(k){const mori=npcOf('mori'),by=mori&&mori.state==='resident'&&!NIGHT.on&&!mori.keep&&!mori.order&&Math.hypot(mori.pos[0]-pos.x,mori.pos[2]-pos.z)<9;
    if(k==='splash'){const n=NPCS.filter(n=>npcOut(n)&&n.state==='resident'&&!n.keep&&!n.order&&!n.splashed&&Math.hypot(n.pos[0]-pos.x,n.pos[2]-pos.z)<5.5)[0];if(n){n.splashed=DAY.n;say(n,ALIVE.splash[n.id],3.6);}}
    else if(k==='head')toast(ALIVE.head,4);
    else if(by)say(mori,pick(ALIVE.mori[k]),4);else if(k==='calm')toast(ALIVE.calm,3.6);}});
Alive.bend(GRASS_IM.material,{y0:-0.02,y1:0.36,amp:0.3});Alive.bend(FLOWER_IM.material,{y0:-0.1,y1:0.14,amp:0.27});
function aliveStep(dt,moving,landed,far=false){const mori=npcOf('mori');if(frame%120===0)NPCS.forEach(n=>{if(n.splashed!==DAY.n)n.splashed=0;});
  Alive.update(dt,{time,day:DAY.n,night:NIGHT.on||LGT.eve,season:CLOCK.season,weather:CLOCK.weather,sky:ENV.bot,pos,moving,landed,face:facing,seat:SIT.on&&!SIT.up?SIT.on.id:null,
    folks:outside().map(n=>[...n.pos,n.id||'faro']),mori:mori&&npcOut(mori)&&!NIGHT.on&&!mori.walking?mori.pos:null,extra:EVENT.kind==='pigeon'&&EVENT.done,calm:CALM,far});}

/* ---------- 主迴圈 ---------- */
// 同時站在好幾樣東西旁邊時，按互動鍵先做哪一個（數字小的先，一樣就選近的）：
// 還沒開店的牌子一定最先，不然門口人多時會一直打招呼、開不了店；單純打招呼的居民和看畫排在有事要做的後面
const JUST_LOOK=new Set(['easel','faro','seat']);
function hasBiz(n){return n.state==='arriving'||!!n.order&&tray.some(c=>c.d===n.order)||!!CARRY&&CARRY.target===n.id||EVENT.kind==='smoke'&&!EVENT.done&&n.id==='pip'||!n.order&&!!lightWant(n.id)||
  REQS.some(r=>!r.done&&(r.type==='letter'?r.stage===0?n.id==='pom':r.stage===1&&n.id===r.to:r.who===n.id&&(r.type==='fetch'?r.got>=r.need:r.type==='visit'?r.seen:r.type==='multi'&&r.parts.every(q=>q.got>=q.need))));}
function actRank(it){return it===OPEN_SIGN?0:it.kind==='seat'&&Math.hypot(it.ip.x-pos.x,it.ip.z-pos.z)<0.85?1.5:it.kind==='npc'?(hasBiz(it)?1:2):it===FARO&&LGT.s===4?1:JUST_LOOK.has(it.kind)?2:1;}
const R=0.5;let nearest=null,lastAct='',lastHint='';
function collide(p,list=COL,rr=R){for(const b of list){if(p.y>=b.h)continue;const dx=p.x-b.x,dz=p.z-b.z,ox=b.hw+rr-Math.abs(dx),oz=b.hd+rr-Math.abs(dz);
  if(ox>0&&oz>0){if(ox<oz)p.x+=Math.sign(dx||1)*ox;else p.z+=Math.sign(dz||1)*oz;}}}
const camT=new THREE.Vector3(pos.x,pos.y+1.2,pos.z);
const clock=new THREE.Clock();let time=0,frame=0;
const dm=new THREE.Matrix4(),dropState=[...Array(36)].map((_,i)=>({t:i/36*1.2,a:i*0.7}));
const tmpV=new THREE.Vector3();
// 蒸氣、愛心、煙霧
function tickFx(dt){
  for(let i=fx.length-1;i>=0;i--){const p=fx[i];if(p.delay>0){p.delay-=dt;p.o.visible=false;continue;}p.o.visible=true;
    p.t+=dt;p.o.position.y+=p.vy*dt;if(p.grow)p.o.scale.setScalar((p.sc||1)*(1+p.t*1.5));const a=1-p.t/p.life;p.o.material.opacity=Math.max(0,a)*(p.op||(p.grow?0.7:1));
    if(p.t>=p.life){p.o.removeFromParent();p.o.material.dispose();fx.splice(i,1);}}}
// 主角的動作：有模型就播動作，沒有就用程式擺動（小鎮和屋裡共用）
function animPlayer(dt,moving){
  const walk=moving&&onGround;const ph=time*11;
  if(P.glb){if(!P.glb.lock)playClip(P,moving?'move':tray.length&&P.glb.acts.carry?'carry':'idle');P.glb.mixer.update(dt);   // 托盤上有飲料、站著時播端盤
    if(P.glbMats){const op=P.gmat.opacity;P.glbMats.forEach(m=>{m.transparent=op<0.9;m.opacity=op;});}}
  else if(P.float){P.body.position.y=P.float+Math.sin(time*2.4)*0.09;P.body.rotation.x+=((walk?0.16:0)-P.body.rotation.x)*Math.min(1,dt*6);P.body.rotation.z=walk?Math.sin(time*5)*0.05:0;}
  else{P.body.rotation.x=0;P.body.position.y=walk?Math.abs(Math.sin(ph))*0.12:Math.sin(time*2)*0.03;P.body.rotation.z=walk?Math.sin(ph)*0.04:0;
    P.feet[0].position.z=0.08+(walk?Math.sin(ph)*0.2:0);P.feet[1].position.z=0.08-(walk?Math.sin(ph)*0.2:0);
    P.feet[0].position.y=0.2+(walk?Math.max(0,Math.sin(ph))*0.1:0);P.feet[1].position.y=0.2+(walk?Math.max(0,-Math.sin(ph))*0.1:0);}
  if(!P.glb)P.body.scale.set(1+squash*0.1,1-squash*0.15+(walk?0:Math.sin(time*2)*0.01),1+squash*0.1);}
function blinkPlayer(dt){P.blinkT-=dt;if(P.blinkT<-0.12)P.blinkT=2+Math.random()*3;
  if(P.face)drawFace(P.face,onGround||P.float?'happy':'love',P.shut||P.blinkT<0);}
// 讀按鍵、搖桿或點擊的目的地，換成移動方向（小鎮和屋裡共用）
function readMove(dt){
  let mx=0,mz=0;if(VISIT.busy)return {mx,mz,moveK:1,moving:false};   // 進出門淡入淡出時不動
  const f=(keys.has('KeyW')||keys.has('ArrowUp'))-(keys.has('KeyS')||keys.has('ArrowDown'));
  const s=(keys.has('KeyD')||keys.has('ArrowRight'))-(keys.has('KeyA')||keys.has('ArrowLeft'));
  let moveK=1;const jm=Math.hypot(JOY.x,JOY.y);
  if(!(f||s||jm>0.18))moveYaw=null;else autoYield();const yw=moveYaw??yaw;   // 鏡頭自動轉的時候，按住的方向照舊，放開再按才換成新的方向
  if(f||s){mx=-Math.sin(yw)*f+Math.cos(yw)*s;mz=-Math.cos(yw)*f-Math.sin(yw)*s;}
  else if(jm>0.18){const jf=-JOY.y,js=JOY.x;mx=-Math.sin(yw)*jf+Math.cos(yw)*js;mz=-Math.cos(yw)*jf-Math.sin(yw)*js;moveK=Math.min(1,0.35+jm*0.8);
    if(moveYaw===null)yaw+=JOY.x*Math.abs(JOY.x)*dt*0.9;}
  else if(target){const dx=target.x-pos.x,dz=target.z-pos.z,d=Math.hypot(dx,dz);
    if(d<(targetIt?0.35:0.25)){if(targetIt){const it=targetIt;target=null;targetIt=null;interact(it);}else target=null;}
    else{mx=dx/d;mz=dz/d;}}
  else if(AUTO.on)[mx,mz]=autoMove(dt);
  const len=Math.hypot(mx,mz);const moving=len>0.01;if(moving){mx/=len;mz/=len;}
  return {mx,mz,moveK,moving};}
function step(){
  const dt=Math.min(clock.getDelta(),0.05);time+=dt;frame++;
  if(OPEN.on){coverStep(dt);requestAnimationFrame(step);return;}   // 還在開場畫面：遊戲先不動
  if(VISIT.room){(VISIT.room.isle?LAND[VISIT.id].step:roomStep)(dt);requestAnimationFrame(step);return;}   // 在屋裡：小鎮暫停，只跑房間
  const {mx,mz,moveK,moving}=readMove(dt);if(moving)$('look').classList.add('hidden');
  const prev=pos.clone();
  const wantPhase=phaseHold;
  if(exhausted&&spirit>=0.3*spiritMax)exhausted=false;
  phasing=wantPhase&&!exhausted&&spirit>0;
  if(phasing){spirit-=dt*0.4;if(spirit<=0){spirit=0;exhausted=true;phasing=false;if(phaseHold){phaseHold=false;updPhaseBtn();}toast(_t('靈力用完了，休息一下再穿牆'));}}
  else spirit=Math.min(spiritMax,spirit+dt*0.18);
  if(phasing&&!wasPhasing)chime([392,587]);wasPhasing=phasing;
  P.gmat.opacity+=((phasing?0.35:0.94)-P.gmat.opacity)*Math.min(1,dt*10);P.gmat.emissiveIntensity=phasing?0.7:0.22;
  let landed=false;if(!sitStep(dt,moving)){
  pos.x+=mx*speed*moveK*dt;pos.z+=mz*speed*moveK*dt;if(!phasing){playerVsNPC(pos,dt,mx,mz,moving?speed*moveK*dt:0);collide(pos);}else SQ.touch=false;
  const rr=Math.hypot(pos.x,pos.z);if(rr>WALK_R&&!onDeck(pos.x,pos.z)){if(Math.hypot(prev.x,prev.z)<=WALK_R||onDeck(prev.x,prev.z)){pos.x=prev.x;pos.z=prev.z;}else{pos.x*=WALK_R/rr;pos.z*=WALK_R/rr;}}
  if(heightAt(pos.x,pos.z)>pos.y+0.55){pos.x=prev.x;pos.z=prev.z;}
  squeezeStep(dt,moving?speed*moveK*dt:0);
  if(target&&moving){if(prev.distanceTo(pos)<0.01)stuck+=dt;else stuck=0;if(stuck>0.5){const it=targetIt;target=null;targetIt=null;if(it&&it===nearest)interact(it);else toast(_t('這條路走不過去，換個方向試試'));}}   // 有人擋著走不到正前方，但已經搆得到：直接互動
  const was=onGround,gH=heightAt(pos.x,pos.z);
  vy-=18*dt;pos.y+=vy*dt;
  if(pos.y<=gH||(onGround&&vy<=0&&pos.y-gH<0.35)){if(!was&&vy<-4){squash=1;landed=true;}pos.y=gH;vy=0;onGround=true;}else onGround=false;
  if(moving){const want=Math.atan2(mx,mz);let da=want-facing;da=Math.atan2(Math.sin(da),Math.cos(da));facing+=da*Math.min(1,dt*12);}
  }
  if(moving)TUT.walked+=Math.hypot(pos.x-prev.x,pos.z-prev.z);tutStep(dt);
  P.g.position.copy(pos);P.g.rotation.set(SIT.tilt,facing,0);
  squash=Math.max(0,squash-dt*4);
  animPlayer(dt,moving);
  if(P.anchor)followTrays(dt,time);else{P.tray.rotation.z=moving&&onGround?Math.sin(time*11)*0.03:0;TRAY_DOTS.forEach(d=>{d.visible=false;});}
  blinkPlayer(dt);
  const gy=heightAt(pos.x,pos.z);P.sh.position.set(pos.x,gy+0.03,pos.z);const hs=1/(1+(pos.y-gy)*0.4);P.sh.scale.set(hs,hs,1);

  if(EVENT.armed&&!NIGHT.on&&DAY.done>=2&&!DAY.over)triggerEvent();
  if(!LGT.eve&&!SCN.on){npcChat(dt);npcSeparate(dt);}lightStep(dt);
  for(const n of NPCS){
    if(!npcOut(n)){if(n.g.visible){n.g.visible=false;n.bubble.visible=false;if(n.sh)n.sh.visible=false;n.bkey='x';}if(n.col)n.col.h=-10;n.order=null;continue;}
    if(!n.g.visible){n.g.visible=true;if(n.sh)n.sh.visible=true;n.bkey='x';}
    npcMove(n,dt);
    if(!n.order&&!DAY.over&&DAY.spawned<DAY.total&&canOrder(n)&&(DAY.open||NIGHT.on)){n.cool-=dt;if(n.cool<=0){n.order=orderFor(n);DAY.spawned++;n.ono=DAY.spawned;chime([880,1175]);say(n,lineOf(n,'order'),2.4);}}
    n.joy=Math.max(0,n.joy-dt);n.blinkT-=dt;if(n.blinkT<-0.12)n.blinkT=2+Math.random()*3;
    if(n.sayT>0){n.sayT-=dt;if(n.sayT<=0){n.say='';n.keep=false;const q=n.sayQ.shift();if(q)sayKeep(n,...q);}}
    {const dN=Math.hypot(pos.x-n.pos[0],pos.z-n.pos[2]);n.chatT-=dt;
     if(dN<5&&!n.say&&n.chatT<=0&&!SCN.on&&!LGT.eve&&Math.abs(pos.y-n.pos[1])<1.6){const L=LINES[n.id];let t='';
       if(!n.greeted){n.greeted=true;t=(!NIGHT.on&&CLOCK.doy===BIRTH[n.id])?L.birthday:decoNews(n)||lineOf(n,NIGHT.on?'nightNear':'greet');}
       else if(!n.order)t=decoNews(n)||(Math.random()<0.35&&decoLine(n))||lineOf(n,NIGHT.on?'nightNear':(DAY.over||envT>0.8)&&L.dusk?'dusk':'idle');
       if(t){say(n,t,t.length>14?4.4:3.2);n.chatT=9+Math.random()*6;}}}
    if(n.face)drawFace(n.face,n.joy>0?'love':'happy',(NIGHT.on&&n.id==='mori'&&!LGT.eve)||n.blinkT<0);
    if(n.glb){
      const near=Math.hypot(pos.x-n.pos[0],pos.z-n.pos[2]);
      // 主角靠近：今天第一次見面播 greet（Lulu 害羞縮小），之後揮手
      if(near<4.5&&!n.near){n.near=true;if(!n.glb.lock)oneShot(n,!n.metToday&&n.glb.acts.greet?'greet':'wave');n.metToday=true;}else if(near>6)n.near=false;
      if(!n.glb.lock)playClip(n,npcClip(n));
      npcPause(n);charPropState(n);propSteam(n,dt);stationTick(n,dt);
      n.glb.mixer.update(dt);}
    else n.body.position.y=(n.float?n.float+Math.sin(time*2.2+n.pos[2])*0.08:0)+(n.joy>0?Math.abs(Math.sin(n.joy*9))*0.35:Math.sin(time*2+n.pos[0])*0.04);
    // 頭轉向玩家
    const dx=pos.x-n.pos[0],dz=pos.z-n.pos[2];let want=0;
    if(Math.hypot(dx,dz)<7){want=Math.atan2(dx,dz)-n.g.rotation.y;want=Math.atan2(Math.sin(want),Math.cos(want));want=Math.max(-0.8,Math.min(0.8,want));}
    n.head.rotation.y+=(want-n.head.rotation.y)*Math.min(1,dt*5);
    drawBubble(n);n.bubble.position.set(n.pos[0],n.pos[1]+3.6+Math.sin(time*2.5)*0.08,n.pos[2]);}

  nearest=null;let best=1e9,bestR=9;
  for(const it of INTER){if(it.kind==='npc'&&!npcOut(it))continue;if(it.kind==='door'&&it.id!==VISIT.id||it.on===false)continue;if(it.kind==='opensign'&&(DAY.open||NIGHT.on))continue;let d=Math.hypot(it.ip.x-pos.x,it.ip.z-pos.z);if(d>=it.range||Math.abs(it.ip.y-pos.y)>=1.2)continue;
    if(it.pos){const x=it.pos[0]-pos.x,z=it.pos[2]-pos.z;d+=0.3*(1-(Math.sin(facing)*x+Math.cos(facing)*z)/(Math.hypot(x,z)||1));}   // 同時站在兩個人旁邊時，選面向的那一位
    const rk=actRank(it);if(rk<bestR||rk===bestR&&d<best){best=d;bestR=rk;nearest=it;}}
  if(SIT.on&&!(nearest?.kind==='npc'&&bestR<=1))nearest=SIT_UP;
  if(SCN.on)nearest=SCN;
  let act='';
  if(nearest){if(nearest===SCN)act=scnAct();else if(nearest.act)act=nearest===EASEL&&!$('look').classList.contains('hidden')?_t('看好了'):nearest.act;else if(nearest.kind==='opensign')act=_t('翻牌開店');else if(nearest.kind==='machine'){const n=Math.min(needed().length,cap-tray.length);act=n?_t`沖煮 ${n} 杯`:trayStuck()?_t('喝掉一杯，重新沖煮'):_t('看看咖啡機');}
    else if(nearest.kind==='tops')act=_t('加配料');else if(nearest.kind==='snack')act=!snackMax?_t('甜點櫃'):snacks.length<snackMax?_t('拿點心'):_t('換點心');
    else act=nearest.order?(tray.some(c=>c.d===nearest.order)?_t`把${DRINKS[nearest.order].name}交給 ${nearest.name}`:_t`${nearest.name} 想要${DRINKS[nearest.order].name}`):_t`和 ${nearest.name} 打招呼`;}
  if(act!==lastAct){lastAct=act;$('act').classList.toggle('hidden',!act);$('actTxt').textContent=act;}

  if(frame%10===0){const far=!atMach(),show=canPlan()&&(!far||PLAN.length>0);$('planBtn').classList.toggle('hidden',!show);if(show)$('planTxt').textContent=PLAN.length?_t('調整這趟'):_t('安排這趟');autoShow();
    if(!far&&!SET.autoTip&&SET.auto===undefined&&autoOk()&&show&&!PLAN.length&&!SCN.on&&!VISIT.id&&!toastQ.length&&!$('toast').classList.contains('on')){saveSet('autoTip',1);toast(_t('小泡認得路了。在「安排這趟」可以打開「讓小泡自己走」'),4.6);}
    $('visitBack').classList.toggle('hidden',!VISIT.id||VISIT.busy||SCN.on);
    if(!$('plan').classList.contains('hidden'))renderPlan();}
  // 導航
  const obj=objective();
  const objDist=obj?Math.hypot(obj.ip.x-pos.x,obj.ip.z-pos.z):0;
  const objName=obj?(obj.kind==='opensign'?_t('翻牌開店'):obj.kind==='machine'?_t('咖啡機'):obj.kind==='tops'?_t('配料台'):obj.kind==='door'||!obj.order?obj.name:_t`${obj.name}・${DRINKS[obj.order].name}`):'',lead=obj&&!obj.order&&(obj.kind==='bridge'||obj.kind==='npc');   // lead＝不是送飲料，是帶路去雲橋、或去找有話要說的居民
  let hint;
  if(SCN.on||obj&&obj.kind==='opensign')hint='';else if(VISIT.id==='deck')hint=_t`走到<b>${obj.name}</b>（${Math.round(objDist)} 公尺），大家在等你`;else if(VISIT.id)hint=objDist<2.2?_t`${PRESS}敲門進去`:_t`走到 <b>${obj.name}</b>門口（${Math.round(objDist)} 公尺）`;else if(DAY.over)hint=NIGHT.on?_t('今晚的訂單都送完了'):_t('今天的訂單都送完了，準備打烊');else if((!obj||lead)&&reqHint())hint=reqHint();else if(lead)hint=_t`去找 <b>${obj.name}</b>（${Math.round(objDist)} 公尺）`;else if(!obj)hint=tray.length?_t('托盤上的飲料暫時沒人點，等等看'):NIGHT.on?_t`今晚還有 ${DAY.total-DAY.spawned} 張訂單，高台上可能有流星屑`:_t`今天還有 ${DAY.total-DAY.spawned} 張訂單會來，四處逛逛、撿點東西吧`;
  else if(obj.kind==='machine')hint=objDist<2.2?PRESS+_t('沖煮飲料'):_t`跟著綠色箭頭走到<b>咖啡機</b>（${Math.round(objDist)} 公尺）`;
  else if(obj.kind==='snack')hint='';   // 只有自動走會去，文字在下面
  else if(obj.kind==='tops')hint=objDist<1.3?PRESS+_t('加委託要的配料'):_t('有人指定配料，先到右邊的<b>配料台</b>');
  else hint=objDist<obj.range?_t`${PRESS}把飲料交給 ${obj.name}`:_t`${planNo(obj)?_t`這趟還有 ${PLAN.length} 站：`:''}把<b>${DRINKS[obj.order].name}</b>送給 ${obj.name}（${Math.round(objDist)} 公尺）`;
  if(obj&&obj.kind==='opensign')hint=objDist<2.2?PRESS+_t('翻牌開店'):(reqHint()||_t`準備中：想逛就逛，準備好了到咖啡店門口<b>翻牌開店</b>（${Math.round(objDist)} 公尺）`);
  if(AUTO.on&&obj&&!DAY.over)hint=obj.kind==='tops'?_t('自動走：先去<b>配料台</b>'):obj.kind==='snack'?_t('自動走：去<b>甜點櫃</b>選點心'):obj.kind==='machine'?_t`自動走：回<b>咖啡機</b>${PLAN.length?_t('補沖一杯'):''}`:obj.order?_t`自動走：<b>${DRINKS[obj.order].name}</b>給 ${obj.name}（剩 ${PLAN.length} 站）`:hint;
  if(SIT.on&&nearest===SIT_UP)hint=isTouch?REST.tipTouch:REST.tip;
  if(SCN.on)hint=SCN.mode==='press'?LIGHT.pressHint:SCN.lock>0?'……':_t`${PRESS}聽下一句`;
  if(hint!==lastHint){lastHint=hint;$('hint').innerHTML=hint;}
  marker.visible=label.visible=!!obj;
  if(obj){marker.position.set(obj.top.x,obj.top.y+Math.sin(time*3)*0.18,obj.top.z);marker.rotation.y=time*1.5;
    label.position.set(obj.top.x,obj.top.y+1.05+Math.sin(time*3)*0.18,obj.top.z);drawLabel(objName);
    if(obj.kind==='npc'){marker.position.y+=0.1;label.visible=false;}}
  // 地面箭頭
  const showChev=obj&&objDist>2.6;
  if(showChev){const dx=(obj.ip.x-pos.x)/objDist,dz=(obj.ip.z-pos.z)/objDist,ang=Math.atan2(dx,dz);
    chevs.forEach((c,i)=>{const d=1.4+i*1.1,q=AUTO.on?autoAt(d):[pos.x+dx*d,pos.z+dz*d,ang];if(d>objDist-1&&!AUTO.on||!q){c.visible=false;return;}c.visible=true;
      const [x,z,ry]=q;c.position.set(x,(AUTO.on?heightAt(x,z):Math.max(heightAt(x,z),pos.y>1?pos.y:0))+0.08,z);c.rotation.y=ry;
      c.material.opacity=0.85*(1-i/6)*(0.6+0.4*Math.sin(time*6-i*0.9));});}
  else chevs.forEach(c=>c.visible=false);
  const ringAt=SCN.on||nearest===SIT_UP?null:nearest||null;
  ring.visible=!!ringAt;if(ringAt){ring.position.set(ringAt.ip.x,ringAt.ip.y+0.06,ringAt.ip.z);const sc=1+Math.sin(time*4)*0.08;ring.scale.set(sc,sc,1);}
  const needM=obj===MACH||obj===OPEN_SIGN;const pulse=needM?0.7+Math.sin(time*4)*0.5:0.2;
  glowMat.emissiveIntensity=pulse+0.4;beacon.material.emissiveIntensity=needM?1.5+Math.sin(time*4):0.4;mLight.intensity=3+(needM?pulse*6:0);
  mark.material.opacity=Math.max(0,mark.material.opacity-dt*1.2);
  // 畫面外提示
  if(obj){tmpV.copy(obj.top).project(camera);const behind=tmpV.z>1;let x=tmpV.x,y=tmpV.y;if(behind){x=-x;y=-y;}
    const off=behind||Math.abs(x)>0.92||Math.abs(y)>0.85;const el=$('edge');
    if(off){const a=Math.atan2(y,x);const k=Math.min(0.82/Math.abs(Math.cos(a)||1e-6),0.72/Math.abs(Math.sin(a)||1e-6));
      const W=stage.clientWidth,H=stage.clientHeight;let ex=(Math.cos(a)*k+1)/2*W;if(EN){const h=el.offsetWidth/2+8;ex=Math.max(h,Math.min(W-h,ex));}el.style.left=ex+'px';el.style.top=((1-Math.sin(a)*k)/2*H)+'px';
      el.querySelector('svg').style.transform=`rotate(${-a}rad)`;$('edgeTxt').textContent=obj.kind==='machine'?_t('咖啡機'):obj.name;el.classList.remove('hidden');}
    else el.classList.add('hidden');}
  else $('edge').classList.add('hidden');
  if(frame%2===0)drawMap(obj);

  // 環境動畫
  clouds.rotation.y+=dt*0.01;
  dropState.forEach((d,i)=>{d.t=(d.t+dt)%1.2;const k=d.t/1.2,r=0.15+k*0.75,y=2.45+k*1.2-k*k*2.4;dm.makeTranslation(Math.cos(d.a)*r,y,7+Math.sin(d.a)*r);   /* drops 本身已整組移到廣場新位置 */drops.setMatrixAt(i,dm);});
  drops.instanceMatrix.needsUpdate=true;
  if(frame%40===0)steam(2,true);
  tickFx(dt);
  tickToast(dt);

  if(frame%15===0)updateCarry();CARRY_G.position.y=0.95+Math.sin(time*2)*0.05;CARRY_G.children.forEach((g,i)=>{g.rotation.y=Math.sin(time*1.2+i)*0.5;});
  tray.forEach((c,i)=>{if(c.wisp)c.wisp.position.y=(c.wy||0.4)+((time*0.7+i*0.37)%1)*0.25;});
  // 收集物
  for(let i=ITEMS.length-1;i>=0;i--){const it=ITEMS[i];it.g.rotation.y+=dt*1.5;it.g.position.y=it.base+Math.sin(time*2.5+i)*0.12;
    if(it.star){it.star.material.opacity=0.6+Math.sin(time*3+i)*0.35;it.star.position.y=it.y+6.2+Math.sin(time*2+i)*0.2;}
    if(Math.hypot(pos.x-it.x,pos.z-it.z)<1.1&&Math.abs(pos.y-it.y)<1.2){oneShot(P,'pickup');if(it.type==='special'){scene.remove(it.g);if(it.star)overlay.remove(it.star);ITEMS.splice(i,1);onSpecial(it);continue;}INV[it.type]++;DAY.items++;scene.remove(it.g);if(it.star)overlay.remove(it.star);ITEMS.splice(i,1);
      if(it.type==='stone')STATS.stoneToday=true;toast(_t`撿到${ITEMN[it.type]}（${INV[it.type]}）`);chime([988,1319]);poof(it.g.position);save();}}
  stoneLamps.children.forEach(o=>{if(o.userData.spin){o.rotation.y+=dt;o.rotation.x+=dt*0.5;}});
  if(chime3.visible)chime3.userData.fe.forEach((g,i)=>{g.rotation.z=Math.sin(time*1.6+i)*0.12;});
  updateEnv(dt);updateParticles(dt);aliveStep(dt,moving&&!SIT.on,landed);
  Decor.update(dt,{time,pos,glow:Math.max(Math.min(1,Math.max(0,envT-1)),Math.min(1,Math.max(0,(envT-0.75)/0.25))*0.6)});   // 黃昏開始亮，晚上最亮
  if(flipT>0&&OPEN_SIGN.board){flipT=Math.max(0,flipT-dt*2);OPEN_SIGN.board.rotation.y=Math.PI*(1-flipT*flipT);}
  if(MILL.blades)MILL.blades.rotation.z-=dt*0.6;
  for(const sm of SMOKE){sm.t+=dt*0.16;if(sm.t>1)sm.t-=1;const k=sm.t;sm.sp.position.set(sm.o.x+Math.sin(k*5+sm.o.z)*0.25+k*0.7,sm.o.y+k*3.2,sm.o.z+k*0.3);sm.sp.scale.setScalar(0.45+k*1.7);sm.sp.material.opacity=Math.sin(k*Math.PI)*0.5;}
  if(OBS.scope)OBS.scope.rotation.z=Math.sin(time*0.25)*0.25;
  // 建築模型：靠近就開門；吊牌、風向標、觀星塔圓頂（晚上）會動
  for(const b of GLB_BLD)Parts.autoDoor(b.root,pos);
  Parts.update(dt,{wind:CLOCK.weather==='rain'?1.7:CLOCK.weather==='snow'?1.3:1,night:NIGHT.on});
  if(LH.light){const n_=Math.max(0,Math.min(1,envT-1)),pl=LGT.k+=((LGT.force>=0?LGT.force:Light.flash(time))-LGT.k)*Math.min(1,dt*13);LH.light.material.opacity=0.25+0.75*pl;LH.light.scale.setScalar(6+n_*8+pl*5);LH.dots.forEach((d,i)=>{d.material.opacity=(0.15+0.25*n_)*(0.5+0.5*Math.sin(time*2-i*0.6));});}
  if(DAY.over&&DAY.overT>0){DAY.overT-=dt;if(DAY.overT<=0)showDaySummary();}
  if(DAY.closed&&!VISIT.id&&!VISIT.busy&&frame%15===0&&PANELS.every(k=>$(k).classList.contains('hidden')))showDaySummary();   // 選好下一步之前，小結不會不見
  autoSaveT-=dt;if(autoSaveT<=0){autoSaveT=5;save();}
  if(frame%10===0){$('dayPill').textContent=_t`${SEASONS[CLOCK.season].name}・第 ${DAY.n} 天 · ${NIGHT.on?_t('夜'):(envT<0.2?_t('清晨'):envT<0.5?_t('上午'):envT<0.8?_t('午後'):_t('黃昏'))+' · '+WEATHER[CLOCK.weather]} · ${DAY.open||NIGHT.on?DAY.done+'/'+DAY.total:_t('準備中')}`;$('spiritBar').style.width=(spirit/spiritMax*100)+'%';document.querySelector('.spirit').classList.toggle('full',spirit>=spiritMax&&!phasing);document.querySelector('.spirit').classList.toggle('low',exhausted);}
  camT.lerp(SIT.on===SEATS[2]?tmpV.set(SIT.on.x,1.5,SIT.on.z):tmpV.set(pos.x,pos.y+1.2,pos.z),Math.min(1,dt*(SIT.on?3:6)));sitCam(dt);
  {const on=onDeck(pos.x,pos.z)&&pos.y<1.5;scenic+=((on?1:0)-scenic)*Math.min(1,dt*1.2);if(on&&!wasDeck)deckTurn=true;wasDeck=on;if(down&&down.drag)deckTurn=false;
   if(on&&!deckToast&&!LGT.eve){deckToast=true;toast(LGT.s>=4?LIGHT.deck:MAIL.day?LETTER.after.deck:_t('雲海裡的燈塔……浮島就是繫在那裡。Mori 等的信，就是從那邊寄出來的'),4.5);}
   if(on&&deckTurn){const ty=Math.atan2(-Math.cos(DECK.ang),-Math.sin(DECK.ang))+(SIT.on&&!SIT.up?0.5:0);   // 坐著時偏一點，燈塔才不會被小泡擋住
    let da=Math.atan2(Math.sin(ty-yaw),Math.cos(ty-yaw));yaw+=da*Math.min(1,dt*0.9);}}
  doorCam(dt);
  const pe=(pitch*(1-scenic)+0.42*scenic)*(1-SIT.cam)+Math.min(pitch,0.44)*SIT.cam,de=dist*(1-scenic*0.15)*(1-SIT.cam*0.2);
  camera.position.set(camT.x+Math.sin(yaw)*Math.cos(pe)*de,camT.y+Math.sin(pe)*de,camT.z+Math.cos(yaw)*Math.cos(pe)*de);
  if(LGT.eve&&SCN.on)eveCam(dt);else{LGT.cam=0;camera.lookAt(camT);landBubble();if(EN){camera.updateMatrixWorld();wideBubbles();}}
  sunStep();if(OPEN.k<1)coverGlide(dt);
  {_fv.set(pos.x,pos.y+1.1,pos.z);const dist=camera.position.distanceTo(_fv);_fray.origin.copy(camera.position);_fray.direction.copy(_fv).sub(camera.position).normalize();
   for(const f of FADERS){const inside=f.box.containsPoint(_fv)||(f.zone&&f.zone(_fv));const hit=!inside&&_fray.intersectBox(f.box,_ft);const occ=inside||(hit&&camera.position.distanceTo(_ft)<dist-0.8);
     const tgt=occ?(f.min??0.22):1;if(Math.abs(f.op-tgt)<0.004)continue;f.op+=(tgt-f.op)*Math.min(1,dt*7);if(Math.abs(f.op-tgt)<0.01)f.op=tgt;f.g.visible=f.op>0.02;
     const tr=f.op<0.98;for(const m of f.mats){if(m.transparent!==tr){m.transparent=tr;m.depthWrite=!tr;m.needsUpdate=true;}m.opacity=f.op;}}}
  drawTown(dt);
  requestAnimationFrame(step);}
// 太陽跟著一天的進度走：清晨從東邊低低的升起，中午最高，黃昏落到西邊（影子早晚比較長）
function sunStep(){const t=Math.min(1,envT),az=-0.5+t*2.4,h=13+21*Math.sin(Math.PI*(0.12+t*0.76));sun.position.set(camT.x+Math.cos(az)*22,h,camT.z+Math.sin(az)*22);sun.target.position.set(camT.x,0,camT.z);}
function drawTown(dt){
  if(!hq&&frame%2===0)renderer.shadowMap.needsUpdate=true;
  if(hq&&composer)composer.render(dt);else renderer.render(scene,camera);
  renderer.autoClear=false;renderer.clearDepth();renderer.render(overlay,camera);renderer.autoClear=true;}
document.fonts?.ready.then(()=>{NPCS.forEach(n=>n.bkey='redraw');labelTxt='';signs.forEach(s=>{s.m.material.map=textTex(...s.args);s.m.material.needsUpdate=true;});});
window.__game={SIT,SEATS,sitDown,standUp,Alive,coverGo,OPEN,Backup,TRY,EN,passDone,storyNow,reqHint,objective,Snack,SNACKS,SNACK_LOVE,snackKinds,snackGuests,pickSnack,CASE_G,trayPlan,takeSnack,get snacks(){return snacks;},get snackMax(){return snackMax;},AUTO,Walk,canPlan,autoStart,autoStop,autoToggle,autoCost,autoOk,SET,walk(x,z){target=new THREE.Vector3(x,0,z);targetIt=null;stuck=0;},MILK,MILKS,Milk,MILK_CAM,get MILKW(){return MILKW;},get PUFF(){return PUFF;},milkOpen,milkReady,milkWant,milkSync,milkTo,milkHint,BUD,BUDS,Bud,BUD_CAM,get BUDW(){return BUDW;},LGATE,budOpen,budReady,budWant,budSync,budTo,budHint,get WICK(){return WICK;},HUE,HUES,Hue,HUE_CAM,get HUEW(){return HUEW;},HGATE,hueOpen,hueReady,hueWant,hueSync,get NIB(){return NIB;},hueTo,OVEN,OVS,LAND,Oven,WIND,FGATE,ovenOpen,ovenSync,ovenWant,ovenReady,get RYE(){return RYE;},gapOf,SQ,inWall,canStand,onDeck,heightAt,OUT_SPOTS,IN_SPOTS,NIGHT_SPOTS,DEW_SPOTS,FETCH_SPOTS,ISL,ISLE,V,isleOpen,isleZone,LH,INR,BODY,get FX(){return fx;},P,LGT,SCN,LIGHT,get FARO(){return FARO;},LAMPS,Light,faroSync,lightWant,deckAt,set envT(v){envT=v;},setHearts(v){hearts=v;$('hearts').textContent=v;},HS,FURN,homeGuest,homeSleep,newDay,TUT,lineOf,CLOCK,showLook,MAIL,EASEL,DCAM,mailReady,view(p,d){pitch=p;dist=d;},get yaw(){return yaw;},set yaw(v){yaw=v;},VISIT,V,DOORS,TALK,enterRoom,leaveRoom,lookOf,Rooms,showDaySummary,interact,get nearest(){return nearest;},renderer,camera,bubbleLines,get NEWS(){return NEWS;},buy,decoNews,decoLine,wrapText,npcChat,npcOut,PLAN,openPlan,planState,handleSpecial,onSpecial,reqCredit,renderBook,PAIR_CD,openShop,OPEN_SIGN,REQS,EVENT,STATS,genReqs,triggerEvent,checkArrivals,residents,COL,ROUTES,NEWPATHS,TREES,DECK,pos,NPCS,tray,MACH,objective,UP,DAY,INV,ITEMS,CLOCK,NIGHT,startNight,newDay,setClock,applySeason,deliver,brew,TOPS};
/* ---------- 試玩入口：選一段，直接上島（TRY 在程式最前面，文字與進度在 data.js 的 TRIAL） ---------- */
function tryPanel(end){$('tryTitle').textContent=end?TRY.D.end.title:TRY.D.title;$('tryText').textContent=end?TRY.D.end.text:TRY.D.text;$('tryParts').classList.remove('hidden');toggle('trial',true);}
// 同一頁只開始一次；要換一段或重玩，就用乾淨的進度重新載入
function tryStart(k){if(TRY.used||k!==TRY.part){history.replaceState(null,'',`?try=${TRY.id}&at=${k}`);location.reload();return;}
  TRY.used=true;
  if(DAY1){$('trial').classList.add('hidden');toastQ.length=0;toastT=0;toast(_t('《雲泊週報》')+newsFor(),4.8);return;}   // 不去島上，直接從第一天早上開始
  toggle('trial',true);$('tryText').textContent=TRY.D.wait;$('tryParts').classList.add('hidden');const t0=performance.now();
  const go=()=>{if(VISIT.room)return;if(VISIT.busy||(!P.glb||LAND[TRY.id].cast().some(n=>!n.glb))&&performance.now()-t0<15000){setTimeout(go,150);return;}   // 等人物的模型下載好；太久就先上島
    toastQ.length=0;toastT=0;enterRoom(TRY.id);};go();}
if(TRY){const D=TRY.D;document.title+=_t('（試玩）');$('tryBtn').classList.remove('hidden');$('tryBack').textContent=D.back;
  for(const [k,p] of Object.entries(D.parts)){const b=document.createElement('button'),s=document.createElement('small');b.type='button';b.className='act wide';b.textContent=p.name;s.textContent=p.note;b.append(s);b.addEventListener('click',()=>{unlockAudio();tryStart(k);});$('tryParts').append(b);}
  $('tryBtn').addEventListener('click',()=>shown('trial')?$('trial').classList.add('hidden'):tryPanel(DAY1&&DAY.closed));$('tryBack').addEventListener('click',()=>{location.href=location.pathname;});
  if(TRY.go)tryStart(TRY.part);else tryPanel();}

/* ---------- 開場畫面：標題＋小鎮，按「開始」遊戲才動起來（試玩入口沒有） ---------- */
// 載好以前不畫小鎮，把時間留給下載；載好以後小鎮在標題後面慢慢晃，小泡站在店門口揮手
function coverStep(dt){
  OPEN.t+=dt;
  if(!OPEN.ready){const i=Math.floor(OPEN.t/2.6)%COVER.wait.length;if(i!==OPEN.say){OPEN.say=i;$('loadTxt').textContent=COVER.wait[i];}
    $('loadBar').firstElementChild.style.width=Math.min(100,4+96*OPEN.n/OPEN.all)+'%';if(OPEN.t>6)$('goNow').classList.remove('hidden');return;}
  for(const n of NPCS){const on=npcOut(n);n.g.visible=on;if(n.sh)n.sh.visible=on;n.bubble.visible=false;if(!on)continue;
    n.blinkT-=dt;if(n.blinkT<-0.12)n.blinkT=2+Math.random()*3;if(n.face)drawFace(n.face,'happy',NIGHT.on&&n.id==='mori'||n.blinkT<0);
    if(n.glb){if(!n.glb.lock)playClip(n,npcClip(n));charPropState(n);n.glb.mixer.update(dt);}}
  P.g.position.copy(pos);P.g.rotation.y=0;P.sh.position.set(pos.x,heightAt(pos.x,pos.z)+0.03,pos.z);animPlayer(dt,false);blinkPlayer(dt);if(P.anchor)followTrays(dt,time);
  if((OPEN.say-=dt)<0){OPEN.say=7;oneShot(P,'wave');}
  marker.visible=label.visible=ring.visible=false;chevs.forEach(c=>{c.visible=false;});
  clouds.rotation.y+=dt*0.01;tickFx(dt);updateEnv(dt);updateParticles(dt);aliveStep(dt,false,false,true);Parts.update(dt,{wind:1,night:NIGHT.on});if(MILL.blades)MILL.blades.rotation.z-=dt*0.6;
  Decor.update(dt,{time,pos,glow:Math.max(0,Math.min(1,envT-1))});
  const tall=camera.aspect<1,a=0.12+(CALM?0:Math.sin(OPEN.t*0.15)*0.08),d=tall?25:21;   // 角度再偏，噴泉旁的 Mori 或樹就會擋到鏡頭前面
  camT.set(0,tall?3.4:4.8,-1);camera.position.set(camT.x+Math.sin(a)*d,tall?7.2:6.2,camT.z+Math.cos(a)*d);camera.lookAt(camT);
  sunStep();drawTown(dt);if(OPEN.show&&!--OPEN.show)$('load').classList.add('show');}   // 先在底色後面畫兩張，第一張比較慢
function coverReady(){if(!OPEN.on)return;const old=DAY.n>1||DAY.open||NIGHT.on||hearts>0;   // old＝有玩過
  Object.assign(OPEN,{ready:true,show:2,say:1.2});$('goNow').classList.add('hidden');
  const b=$('goBtn');b.textContent=old?COVER.more:COVER.go;if(old){const s=document.createElement('small');s.textContent=`${dayName()} · ♥ ${hearts}`;b.append(s);}b.classList.remove('hidden');
  $('goKeep').textContent=old?COVER.keep:COVER.load;$('goKeep').classList.remove('hidden');}
function dayName(){return _t`${SEASONS[CLOCK.season].name}・第 ${DAY.n} 天`+(NIGHT.on?' · '+_t('夜'):'');}
// quick＝不要淡出、不要滑鏡頭（自動測試用）
function coverGo(quick){if(!OPEN.on)return;OPEN.on=false;$('keep').classList.add('hidden');document.body.classList.remove('cover');
  if(!quick&&OPEN.ready){facing=0;if(!CALM){OPEN.k=0;OPEN.pos.copy(camera.position);OPEN.q.copy(camera.quaternion);}}
  camT.set(pos.x,pos.y+1.2,pos.z);$('load').classList.add('out');setTimeout(()=>$('load').remove(),quick===true?0:600);}
// 鏡頭從開場的位置滑到小泡身後
function coverGlide(dt){OPEN.k=Math.min(1,OPEN.k+dt/1.7);const e=1-OPEN.k*OPEN.k*(3-2*OPEN.k);camera.position.lerp(OPEN.pos,e);camera.quaternion.slerp(OPEN.q,e);}
function coverKey(e){if(shown('keep')){if(e.code==='Escape')$('keep').classList.add('hidden');return;}
  if(OPEN.ready&&!e.repeat&&['Enter','Space','KeyE'].includes(e.code)&&!e.target.closest?.('button')){e.preventDefault();unlockAudio();coverGo();}}
if(TRY){document.body.classList.remove('cover');$('load').remove();}
else{$('goBtn').addEventListener('click',()=>{unlockAudio();coverGo();});
  $('goNow').textContent=COVER.now;$('goNow').title=COVER.nowTip;$('goNow').addEventListener('click',()=>{unlockAudio();coverGo();});
  $('goKeep').addEventListener('click',()=>toggle('keep',true));
  Promise.allSettled([charsUp,townUp]).then(coverReady);}

/* ---------- 備份進度：把存檔帶走、從備份讀回來（文字在 data.js 的 KEEP，格式在 rules/backup.js） ---------- */
// 換成備份以前，原本的進度先留在瀏覽器的 dl-save-prev，隨時換得回來
const HOLD={next:null};
function prevSave(){try{const j=localStorage.getItem('dl-save-prev');return j?{save:JSON.parse(j),json:j}:null;}catch(e){return null;}}
function saveName(s){return _t`第 ${s.day} 天・♥ ${s.hearts|0}`;}
function keepSay(t){$('keepMsg').textContent=t;$('keepAsk').classList.toggle('hidden',!HOLD.next);}
function renderKeep(){HOLD.next=null;keepSay('');$('keepText').value='';
  $('keepNow').textContent=_t`現在：${saveName({day:DAY.n,hearts})}`+(SET.bak?_t`　上次備份：第 ${SET.bak} 天`:'');
  const p=prevSave();$('keepUndo').classList.toggle('hidden',!p);if(p)$('keepUndo').textContent=_t`換回原本的進度（${saveName(p.save)}）`;}
function keepPack(){save();const j=localStorage.getItem('dl-save');return j&&Backup.pack(j);}
function kept(t){saveSet('bak',DAY.n);$('dayKeep').classList.add('hidden');renderKeep();keepSay(t);chime([659,880]);}
function keepLook(text){HOLD.next=null;if(!text.trim())return keepSay(KEEP.none);
  try{HOLD.next=Backup.unpack(text);keepSay(_t`這份備份是${saveName(HOLD.next.save)}。要換成它嗎？現在的進度會先幫你留著。`);}catch(e){keepSay(KEEP.bad[e.message]||KEEP.bad.cut);}
  if(HOLD.next)$('keep').scrollTop=9999;else $('keepMsg').scrollIntoView({block:'nearest'});}
function keepSwap(json){save();
  try{const now=localStorage.getItem('dl-save');if(now)localStorage.setItem('dl-save-prev',now);localStorage.setItem('dl-save',json);}catch(e){keepSay(KEEP.bad.cut);return;}
  saveReady=false;   // 重新整理以前別再存，不然會蓋回去
  SET.bak=0;saveSet('bak',0);location.reload();}
if(!TRY){
  $('keepBtn').addEventListener('click',()=>toggle('keep'));$('dayKeep').textContent=KEEP.day;$('dayKeep').addEventListener('click',()=>toggle('keep',true));
  $('keepFile').addEventListener('click',()=>{const t=keepPack();if(!t)return;const u=URL.createObjectURL(new Blob([KEEP.note+'\n\n'+t+'\n'],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');
    a.href=u;a.download=`${KEEP.file}-第${DAY.n}天.txt`;a.click();setTimeout(()=>URL.revokeObjectURL(u),20000);kept(KEEP.saved);});
  $('keepCopy').addEventListener('click',async()=>{const t=keepPack();if(!t)return;
    try{await navigator.clipboard.writeText(t);kept(KEEP.copied);}catch(e){kept(KEEP.copyBy);$('keepText').value=t;$('keepText').focus();$('keepText').select();}});
  $('keepRead').addEventListener('click',()=>keepLook($('keepText').value));
  $('keepPick').addEventListener('click',()=>$('keepIn').click());
  $('keepIn').addEventListener('change',async e=>{const f=e.target.files[0];e.target.value='';if(f)keepLook(f.size>2e6?'?':await f.text());});
  $('keepYes').addEventListener('click',()=>{if(HOLD.next)keepSwap(HOLD.next.json);});
  $('keepNo').addEventListener('click',()=>{HOLD.next=null;keepSay('');});
  $('keepUndo').addEventListener('click',()=>{const p=prevSave();if(p)keepSwap(p.json);});}
requestAnimationFrame(step);
}
