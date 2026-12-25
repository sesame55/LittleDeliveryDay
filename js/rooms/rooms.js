// 小小送貨日：居民家裡的房間（打烊後去作客時看到的）。
// 每間房間是獨立的小場景（自己的燈光、地板、牆），進屋時小鎮暫停、不畫，出門再回來。
// 這裡只管「長什麼樣子」；文字和對話在 data.js 的 VISITS，進出門與走動在 main.js 的「作客」區塊。
// 座標是房間自己的（公尺）：x 左負右正、z 負的是後牆、鏡頭在 +z 那一側；地板高度 0。
// 新增一間：BUILD 加一個函式，回傳 {seat, host, ...}，再到 data.js 的 VISITS 加文字、main.js 的 DOOR_AT 加門口位置。

import * as Home from './home.js';   // 小泡自己的房間
import {flash} from '../islands/lighthouse.js';   // 燈塔閃光的節奏（小鎮和每扇窗都一樣）
let T,H;
const DEG=Math.PI/180,made={};
export const PS=0.72;   // 屋裡（和燈塔島上）的人物縮成幾倍：角色直徑約 2.2 公尺，照原本大小兩個人就把房間塞滿了
export function init(three,helpers){T=three;H=helpers;}
// 取得某位居民的房間，第一次進門才蓋
export function get(id){return made[id]||(made[id]=BUILD[id]());}
export const has=id=>!!BUILD[id];

/* ---------- 共用：空房間、燈光 ---------- */
// w＝左右各多寬、back＝後牆、front＝前緣（開放，讓鏡頭看進來）；trim＝牆上木條、base＝底座顏色；light＝主燈顏色與亮度（hemi 整體、key 主燈，沒寫就是暖黃色）
function shell({w,back,front,h,wall,panel,groove=0x7d9c80,trim=0x9a6f4a,floor,tile,bg,base=0x8a6242,light={}}){
  const scene=new T.Scene(),over=new T.Scene();scene.background=new T.Color(bg);
  const d=front-back,cz=(front+back)/2,col=[],lights={};
  const g=new T.Group();scene.add(g);
  // 底座和木地板（一條一條，顏色略有深淺）
  H.rbox(w*2+0.7,0.5,d+0.6,base,0,-0.62,cz-0.05,g,0.12);
  if(tile){const t=H.canvasTex(128,128,q=>{for(let i=0;i<4;i++){q.fillStyle=tile[(i%2+(i>>1))%2];q.fillRect((i%2)*64,(i>>1)*64,64,64);}q.strokeStyle='rgba(120,84,60,.35)';q.lineWidth=3;q.strokeRect(0,0,64,64);q.strokeRect(64,64,64,64);});   // 廚房用的格子地磚
    t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(w*2/1.3,d/1.3);const m=H.mesh(new T.PlaneGeometry(w*2,d),new T.MeshStandardMaterial({map:t,roughness:0.85}),0,0,cz,g);m.rotation.x=-Math.PI/2;m.castShadow=false;m.userData.floor=true;}
  else{const n=11,pw=d/n;for(let i=0;i<n;i++){const p=H.rbox(w*2,0.12,pw-0.02,floor[i%floor.length],0,-0.12,back+pw*(i+0.5),g,0.02);p.castShadow=false;p.userData.floor=true;}}
  // 牆：後牆和左右牆各一組；鏡頭轉到牆外面時，那一面牆會先藏起來（wallsFor）
  const side=(len,x,z,ry)=>{const s=new T.Group();s.position.set(x,0,z);s.rotation.y=ry;scene.add(s);
    H.rbox(len,h,0.24,wall,0,0,-0.12,s,0.04);H.rbox(len,1.0,0.06,panel,0,0,0.03,s,0.02);H.rbox(len,0.1,0.12,trim,0,0.98,0.05,s,0.03);
    H.rbox(len+0.06,0.16,0.34,trim,0,h-0.04,-0.12,s,0.05);
    for(let i=0;i<=Math.round(len/0.9);i++)H.rbox(0.035,0.86,0.03,groove,-len/2+0.05+i*(len-0.1)/Math.round(len/0.9),0.06,0.06,s,0.01);
    return s;};
  const walls={back:side(w*2+0.48,0,back,0),left:side(d,-w,cz,Math.PI/2),right:side(d,w,cz,-Math.PI/2)};
  walls.right.traverse(o=>{o.castShadow=false;});   // 主燈從右前方照進來，右牆不擋光
  // 燈光：屋裡暖、外面涼
  scene.add(lights.hemi=new T.HemisphereLight(...(light.hemi||[0xffe9cf,0x7a6a5c,1.25])));
  const key=lights.key=new T.DirectionalLight(...(light.key||[0xffdcb0,1.55]));key.position.set(3.5,9,7);key.target.position.set(0,0,-0.4);key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-6.5,right:6.5,top:6.5,bottom:-6.5,near:1,far:22});key.shadow.mapSize.set(1024,1024);key.shadow.bias=-0.0004;key.shadow.normalBias=0.03;key.shadow.radius=4;
  scene.add(key,key.target);
  const wallsFor=cam=>{walls.left.visible=cam.position.x>-w-0.1;walls.right.visible=cam.position.x<w+0.1;};
  const box=(x,z,hw,hd,top=3)=>col.push({x,z,hw,hd,h:top});
  return {scene,over,walls,col,lights,box,w,back,front,wallsFor,tick:[],spots:[]};}
const glowMat=(c,e=1)=>new T.MeshStandardMaterial({color:c,emissive:c,emissiveIntensity:e,roughness:0.5});
function group(parent,x,y,z,ry=0){const g=new T.Group();g.position.set(x,y,z);g.rotation.y=ry;parent.add(g);return g;}
// 可以查看的東西：整組標上名稱，點它或走近（ip）都能看
function spot(R,id,g,ip,range,starY){g.traverse(o=>{o.userData.spot=id;});
  const p=g.getWorldPosition(new T.Vector3());R.spots.push({id,ip:new T.Vector3(ip[0],0,ip[1]),range,star:new T.Vector3(p.x,starY,p.z)});}

// 門（左牆前方）和踏墊：每家都在同一個位置，c＝門的顏色
function door(R,c){const {rbox,cyl,sph,mesh}=H,S=R.scene,x=-R.w+0.68,wood=0xa9794f;R.door=new T.Vector3(x,0,2.15);
  const g=group(R.walls.left,-(2.15-(R.front+R.back)/2),0,0.02);const dr=rbox(1.1,1.75,0.12,c,0,0,0.05,g,0.04);const a=cyl(0.55,0.55,0.12,c,0,0,0,g,28);a.rotation.x=Math.PI/2;a.position.set(0,1.75,0.05);[-0.62,0.62].forEach(x=>rbox(0.12,1.8,0.2,wood,x,0,0.05,g,0.03));const ar=mesh(new T.TorusGeometry(0.62,0.07,10,28,Math.PI),H.mat(wood),0,1.78,0.08,g);sph(0.06,0xe7c46b,0.38,0.95,0.16,g,10);const w=mesh(new T.CircleGeometry(0.22,24),new T.MeshBasicMaterial({color:0xb8a3b5}),0,1.75,0.118,g);w.castShadow=false;
     g.traverse(o=>{o.userData.spot='door';});const m=rbox(1.0,0.04,1.25,0xb98a5e,x,0.0,2.15,S,0.02);m.userData.spot='door';m.castShadow=false;const m2=rbox(0.78,0.045,1.02,0xd9c39c,x,0.002,2.15,S,0.02);m2.userData.spot='door';m2.castShadow=false;}

/* ---------- 明信片（房間裡和查看視窗用同一張圖） ---------- */
export function drawPostcard(g,w,h){
  const s=w/320;g.save();g.scale(s,h/220);
  g.fillStyle='#f6ecd6';g.fillRect(0,0,320,220);
  const k=g.createLinearGradient(0,12,0,150);k.addColorStop(0,'#9cc0cf');k.addColorStop(1,'#f3dcbf');g.beginPath();g.rect(12,12,296,196);g.clip();g.fillStyle=k;g.fillRect(12,12,296,196);
  g.fillStyle='#fffaf0';[[96,80,30],[130,64,40],[172,76,32],[70,92,18],[200,92,18],[110,90,20],[156,90,20]].forEach(([x,y,r])=>{g.beginPath();g.arc(x,y,r,0,7);g.fill();});   // 像奶泡的雲
  g.fillStyle='#eadfca';g.beginPath();g.ellipse(135,107,70,5,0,0,7);g.fill();
  g.fillStyle='#8fb0b8';g.fillRect(12,158,296,50);g.fillStyle='#a7c3c6';for(let i=0;i<7;i++){g.beginPath();g.ellipse(40+i*44,170+(i%3)*11,18,2.4,0,0,7);g.fill();}
  g.fillStyle='#8a7a66';g.beginPath();g.ellipse(248,166,46,14,0,0,7);g.fill();
  g.fillStyle='#fbf4e6';g.beginPath();g.moveTo(234,160);g.lineTo(239,78);g.lineTo(259,78);g.lineTo(264,160);g.fill();   // 燈塔
  g.fillStyle='#c97b63';[[236,128,26,14],[238,98,22,12]].forEach(([x,y,a,b])=>g.fillRect(x,y,a,b));
  g.fillStyle='#ffd98a';g.fillRect(241,64,16,14);g.fillStyle='#8a4a3a';g.beginPath();g.moveTo(236,64);g.lineTo(249,50);g.lineTo(262,64);g.fill();
  const b=g.createLinearGradient(241,0,140,0);b.addColorStop(0,'rgba(255,226,150,.65)');b.addColorStop(1,'rgba(255,226,150,0)');g.fillStyle=b;g.beginPath();g.moveTo(241,71);g.lineTo(140,44);g.lineTo(140,96);g.fill();
  g.restore();}
/* ---------- 歪度紀錄表（黑板和查看視窗用同一張圖）、可頌 ---------- */
export function drawCroissant(q,x,y,r,a){q.save();q.translate(x,y);q.rotate(a);
  [[-0.95,0.34,0.24],[0.95,0.34,0.24],[-0.62,0.08,0.36],[0.62,0.08,0.36],[0,-0.06,0.48]].forEach(([px,py,s],i)=>{q.fillStyle=['#c98a4b','#c98a4b','#d59a56','#d59a56','#e0aa66'][i];q.beginPath();q.ellipse(px*r,py*r,s*r,s*r*1.12,px*0.5,0,7);q.fill();q.strokeStyle='rgba(122,72,34,.55)';q.lineWidth=Math.max(1,r*0.05);q.stroke();});q.restore();}
export function drawChart(q,w,h){q.save();q.scale(w/320,h/220);q.fillStyle='#3f5148';q.fillRect(0,0,320,220);q.fillStyle='rgba(255,255,255,.05)';[[70,60,60,18],[220,170,80,22],[190,50,50,14]].forEach(([x,y,a,b])=>{q.beginPath();q.ellipse(x,y,a,b,-0.2,0,7);q.fill();});
  q.fillStyle='#fff6e2';q.font='700 22px "Noto Sans TC",sans-serif';q.textAlign='center';q.fillText('可頌歪度紀錄表',160,34);
  q.font='700 14px "Noto Sans TC",sans-serif';[['第 1 盤',12],['第 2 盤',21],['第 3 盤',47],['第 4 盤',-16],['第 5 盤',9],['第 6 盤',5]].forEach(([t,d],i)=>{const x=60+(i%3)*100,y=82+(i>>1>0&&i>2?82:0);
    q.strokeStyle='rgba(255,246,226,.55)';q.lineWidth=1.5;q.setLineDash([4,4]);q.beginPath();q.moveTo(x-36,y);q.lineTo(x+36,y);q.stroke();q.setLineDash([]);drawCroissant(q,x,y,21,d*Math.PI/180);
    q.fillStyle='#fff6e2';q.fillText(`${t}　${Math.abs(d)}°`,x,y+38);});
  q.strokeStyle='#f7dc6a';q.lineWidth=3;q.beginPath();q.ellipse(260,82,36,27,0.1,0,6.6);q.stroke();q.fillStyle='#f7dc6a';q.font='700 13px "Noto Sans TC",sans-serif';q.fillText('最好吃！',286,50);q.restore();}
// 立體的小可頌：k＝大小，ry＝轉的角度
function croissant(parent,x,y,z,k,ry){const g=group(parent,x,y,z,ry);g.scale.setScalar(k);
  [[-0.135,0.05,0.036,0xc4853f],[-0.08,0.012,0.052,0xd08f4a],[0,-0.005,0.066,0xdca05a],[0.08,0.012,0.052,0xd08f4a],[0.135,0.05,0.036,0xc4853f]].forEach(([px,pz,r,c])=>{const s=H.sph(r,c,px,r*0.85,pz,g,10);s.scale.set(0.95,0.85,1.15);s.rotation.y=-px*4;});return g;}

/* ---------- 畫：明信片以外的圖都在這裡（房間裡和查看視窗用同一張，s＝{served,req} 進度） ---------- */
const TXT=(q,t,x,y,px,c,al='center')=>{q.fillStyle=c;q.font=`700 ${px}px "Noto Sans TC",sans-serif`;q.textAlign=al;q.fillText(t,x,y);};
// 平面的小幽靈：k＝大小，who＝誰（帽子、圍巾不同），ghost＝true 只畫虛線輪廓
function ghost2d(q,x,y,k,who,ghost){q.save();q.translate(x,y);q.scale(k,k);
  const body=()=>{q.beginPath();q.moveTo(-15,0);q.quadraticCurveTo(-18,-36,0,-37);q.quadraticCurveTo(18,-36,15,0);q.quadraticCurveTo(10,-5,5,0);q.quadraticCurveTo(0,5,-5,0);q.quadraticCurveTo(-10,-5,-15,0);q.closePath();};
  if(ghost){body();q.strokeStyle='rgba(120,100,84,.6)';q.lineWidth=1.6;q.setLineDash([4,3]);q.stroke();q.restore();return;}
  body();q.fillStyle='#fdf8ec';q.fill();q.strokeStyle='rgba(120,100,84,.55)';q.lineWidth=1.4;q.stroke();
  q.fillStyle='#3b342c';[-5,5].forEach(a=>{q.beginPath();q.arc(a,-22,1.7,0,7);q.fill();});q.fillStyle='rgba(240,150,150,.6)';[-9,9].forEach(a=>{q.beginPath();q.arc(a,-18,2.4,0,7);q.fill();});
  q.strokeStyle='#3b342c';q.lineWidth=1.2;q.beginPath();q.arc(0,-20,2.6,0.4,2.7);q.stroke();
  const el=(c,a,b,rx,ry)=>{q.fillStyle=c;q.beginPath();q.ellipse(a,b,rx,ry,0,0,7);q.fill();};
  if(who==='mori'){el('#5f8466',0,-34,14,3);q.fillRect(-8,-43,16,9);q.strokeStyle='#b98a3a';q.lineWidth=1.3;[-5,5].forEach(a=>{q.beginPath();q.arc(a,-22,4,0,7);q.stroke();});}
  if(who==='pip'){[[-7,-41,6],[7,-41,6],[0,-45,7]].forEach(([a,b,r])=>el('#fffdf6',a,b,r,r));q.fillStyle='#f3e6cc';q.fillRect(-9,-39,18,5);}
  if(who==='vega'){q.fillStyle='#6a6cae';q.beginPath();q.moveTo(-12,-33);q.lineTo(3,-56);q.lineTo(12,-33);q.fill();el('#f2d27a',3,-56,2.6,2.6);}
  if(who==='juno'){el('#d9775f',-1,-37,12,5);el('#d9775f',2,-42,2,2);}
  if(who==='lulu'){el('#f2d78a',0,-9,5,5);q.fillStyle='#e6bd6a';q.beginPath();q.moveTo(-9,-34);q.lineTo(-5,-42);q.lineTo(5,-42);q.lineTo(9,-34);q.fill();}
  if(who==='pom'){q.fillStyle='#5a86a8';q.fillRect(-10,-41,20,7);el('#3f6480',4,-34,11,2.2);q.fillStyle='#b5764a';q.fillRect(6,-14,10,8);}
  if(who==='you'){q.fillStyle='#93a05a';q.fillRect(-13,-15,26,4.5);q.fillStyle='#a9794f';q.fillRect(10,-13,19,2.4);q.fillStyle='#fffaf0';q.fillRect(13,-20,5,7);q.fillRect(21,-20,5,7);}
  q.restore();}
const rnd=i=>{const v=Math.sin(i*12.9898+4.1)*43758.5453;return v-Math.floor(v);};   // 固定的亂數：每次畫都一樣
const scene2d=(q,w,h,fn)=>{q.save();q.scale(w/320,h/220);q.beginPath();q.rect(0,0,320,220);q.clip();fn();q.restore();};
const grad=(q,y0,y1,...c)=>{const k=q.createLinearGradient(0,y0,0,y1);c.forEach((v,i)=>k.addColorStop(i/(c.length-1),v));return k;};
// Vega 的星圖：完成她的委託後，角落多一個「你」
function drawStarmap(q,w,h,s){scene2d(q,w,h,()=>{q.fillStyle=grad(q,0,220,'#1f2550','#343c74');q.fillRect(0,0,320,220);q.strokeStyle='rgba(180,190,240,.22)';q.lineWidth=1;[40,72,104].forEach(r=>{q.beginPath();q.arc(160,112,r,0,7);q.stroke();});for(let i=0;i<8;i++){q.beginPath();q.moveTo(160,112);q.lineTo(160+Math.cos(i*Math.PI/4)*150,112+Math.sin(i*Math.PI/4)*150);q.stroke();}
  for(let i=0;i<70;i++){q.fillStyle=`rgba(255,246,221,${0.25+(i%5)*0.12})`;q.beginPath();q.arc(rnd(i)*316+2,rnd(i+200)*216+2,0.7+(i%3)*0.4,0,7);q.fill();}
  const line=(pts,name,x,y)=>{q.strokeStyle='rgba(255,226,160,.7)';q.lineWidth=1.4;q.beginPath();pts.forEach(([a,b],i)=>i?q.lineTo(a,b):q.moveTo(a,b));q.stroke();pts.forEach(([a,b])=>{q.fillStyle='#ffe9b0';q.beginPath();q.arc(a,b,3,0,7);q.fill();});TXT(q,name,x,y,12,'#cfd6ff');};
  line([[40,70],[58,50],[82,44],[104,54],[116,74]],'可頌座',78,88);line([[196,40],[214,52],[214,68],[232,68],[232,84],[250,84]],'樓梯座',226,104);line([[60,140],[78,126],[100,130],[110,148],[92,162],[68,158],[60,140]],'奶泡座',86,182);
  line([[176,142],[184,166],[206,160]],'還沒取名',192,184);
  if(s.req>=1){q.fillStyle='rgba(255,240,190,.28)';q.beginPath();q.arc(280,176,15,0,7);q.fill();q.fillStyle='#fffbe6';q.beginPath();q.arc(280,176,5,0,7);q.fill();TXT(q,'你。很亮。',272,206,12,'#ffe9b0');}
  else{q.strokeStyle='rgba(255,233,176,.8)';q.setLineDash([4,4]);q.beginPath();q.arc(280,176,13,0,7);q.stroke();q.setLineDash([]);TXT(q,'等一下',280,206,12,'#cfd6ff');}
  q.strokeStyle='#b99a5a';q.lineWidth=5;q.strokeRect(4,4,312,212);});}
// 小鎮的樣子（Juno 的兩張畫共用）
function townBack(q){q.fillStyle=grad(q,0,140,'#a8cbe0','#f8dcc4');q.fillRect(0,0,320,220);q.fillStyle='#fffaf0';[[50,34,15],[70,28,19],[92,36,14],[236,26,13],[254,22,16],[272,30,12]].forEach(([x,y,r])=>{q.beginPath();q.arc(x,y,r,0,7);q.fill();});
  q.fillStyle='#b9cf9f';q.beginPath();q.ellipse(160,190,210,90,0,0,7);q.fill();}
// 「全鎮的人都在」：完成 6 次委託前，人的位置只有虛線
const PIGEON=(q,x,y,k)=>{q.save();q.translate(x,y);q.scale(k,k);q.fillStyle='#b9b6b0';q.beginPath();q.ellipse(0,-10,13,9,-0.15,0,7);q.fill();q.beginPath();q.ellipse(-14,-9,8,3.4,0.25,0,7);q.fill();q.fillStyle='#8d9aa0';q.beginPath();q.arc(10,-20,6,0,7);q.fill();q.fillStyle='#e0a35a';q.fillRect(15,-21,5,2.4);q.fillRect(-3,-2,2,5);q.fillRect(3,-2,2,5);q.fillStyle='#3b342c';q.beginPath();q.arc(11.5,-21.5,1.1,0,7);q.fill();q.restore();};
function drawTown(q,w,h,s){scene2d(q,w,h,()=>{townBack(q);const done=s.req>=6,box=(x,y,a,b,c)=>{q.fillStyle=c;q.fillRect(x,y,a,b);},roof=(x,y,a,b,c)=>{q.fillStyle=c;q.beginPath();q.moveTo(x-6,y);q.lineTo(x+a/2,y-b);q.lineTo(x+a+6,y);q.fill();};
  box(24,88,58,44,'#d58c74');roof(24,88,58,26,'#8fae92');box(46,106,15,26,'#7a5438');   // 麵包店
  box(122,68,76,58,'#e0a878');roof(122,68,76,28,'#8a5a40');box(132,60,56,10,'#fff3dc');box(150,94,20,32,'#6f4a34');   // 咖啡店
  box(236,96,58,40,'#c9c2b6');for(let i=0;i<4;i++)box(222-i*7,126-i*0+0+(i*4),16,5,i%2?'#dcd5c8':'#b9cfa8');box(254,64,26,32,'#6a6f9c');q.fillStyle='#8f93c9';q.beginPath();q.arc(267,64,15,Math.PI,0);q.fill();   // 高台
  q.fillStyle='#e8dcc0';q.beginPath();q.ellipse(160,158,40,14,0,0,7);q.fill();q.fillStyle='#8fcbe0';q.beginPath();q.ellipse(160,155,28,8,0,0,7);q.fill();box(157,136,6,18,'#efe5d0');
  [['pip',66,166,0.86],['mori',112,176,0.92],['vega',268,96,0.62],['juno',210,178,0.9],['lulu',292,170,0.7],['pom',26,186,0.86],['you',160,204,1]].forEach(([id,x,y,k])=>{if(id==='you'||!s.who||s.who.includes(id))ghost2d(q,x,y,k,id,!done);});   // 還沒搬來的人不畫
  if(done)[[130,30],[196,36],[22,60],[300,52]].forEach(([x,y])=>{q.fillStyle='rgba(255,236,170,.9)';q.beginPath();q.arc(x,y,2.4,0,7);q.fill();});
  q.strokeStyle='#fdf6e6';q.lineWidth=8;q.strokeRect(2,2,316,216);});}
// Juno 畫的小泡：咖啡店門口，端著托盤
function drawPortrait(q,w,h){scene2d(q,w,h,()=>{q.fillStyle=grad(q,0,220,'#f7dcb8','#eebf98');q.fillRect(0,0,320,220);q.fillStyle='#c98f66';q.fillRect(56,18,208,176);q.fillStyle='#8a5a40';q.fillRect(56,18,208,16);q.fillStyle='#5f3f2e';q.fillRect(118,58,84,136);q.fillStyle='#ffdf9c';q.fillRect(128,68,64,126);
  [[70,72],[214,72]].forEach(([x,y])=>{q.fillStyle='#fff1cf';q.fillRect(x,y,36,44);q.strokeStyle='#7a5438';q.lineWidth=4;q.strokeRect(x,y,36,44);});q.fillStyle='#e8d3b4';q.fillRect(0,192,320,28);
  q.fillStyle='rgba(120,80,60,.2)';q.beginPath();q.ellipse(160,200,46,8,0,0,7);q.fill();ghost2d(q,156,200,2.9,'you');
  ['#e58f8f','#8fb8e0','#f7d46a','#9cc57a','#c7a2e0'].forEach((c,i)=>{q.fillStyle=c;q.globalAlpha=0.75;q.beginPath();q.arc(18+i*13,204-(i%2)*7,5+(i%3),0,7);q.fill();});q.globalAlpha=1;TXT(q,'Juno',292,210,13,'#8a5a40');});}
// Lulu 的打招呼練習表
function drawPractice(q,w,h,s){scene2d(q,w,h,()=>{q.fillStyle='#fffaf0';q.fillRect(0,0,320,220);q.strokeStyle='rgba(150,180,150,.35)';q.lineWidth=1;for(let y=62;y<215;y+=30){q.beginPath();q.moveTo(20,y+8);q.lineTo(300,y+8);q.stroke();}TXT(q,'打、打招呼練習',160,34,20,'#7d8f64');
  const L=[['第 1 天','躲起來',0],['第 2 天','對牆壁揮手',1],['第 3 天','從燈柱後面看三秒',1],['第 4 天','說「謝謝」！',2],[s.served>=8?'第 5 天':'下一次',s.served>=8?'先說「晚安」！':'先說「晚安」……？',s.served>=8?2:-1]];
  L.forEach(([a,b,n],i)=>{const y=64+i*30;TXT(q,a,28,y,14,'#a08a6a','left');TXT(q,b,94,y,15,n<0?'#b9b0a0':'#4d463b','left');for(let k=0;k<n;k++){const x=276+k*20-(n>1?10:0);q.fillStyle='#f2cf6a';q.beginPath();for(let j=0;j<10;j++){const r=j%2?3.6:8,t=j*Math.PI/5-Math.PI/2;q.lineTo(x+Math.cos(t)*r,y-5+Math.sin(t)*r);}q.fill();}});});}
// Pom 的送信地圖：完成 3 次委託後多一條紅色的「小幽靈線」
function drawRoute(q,w,h,s){scene2d(q,w,h,()=>{q.fillStyle='#e9dfc6';q.fillRect(0,0,320,220);q.fillStyle='#c5d6a8';q.beginPath();q.ellipse(160,108,146,94,0,0,7);q.fill();q.strokeStyle='#e8dcc0';q.lineWidth=9;[[160,60,160,128],[60,96,264,92],[160,128,96,170],[160,128,236,150]].forEach(([a,b,c,d])=>{q.beginPath();q.moveTo(a,b);q.lineTo(c,d);q.stroke();});
  q.fillStyle='#8fcbe0';q.beginPath();q.ellipse(250,176,24,12,0,0,7);q.fill();q.fillStyle='#e8dcc0';q.beginPath();q.arc(160,128,17,0,7);q.fill();q.fillStyle='#8fcbe0';q.beginPath();q.arc(160,128,9,0,7);q.fill();
  [[160,48,'#d99a66','咖啡店'],[62,88,'#c97b63','麵包店'],[250,56,'#8f93c9','高台'],[272,100,'#5a86a8','郵局'],[94,172,'#d98f7e','畫室'],[150,184,'#8fae92','Mori 家'],[232,132,'#e6c96a','小夜燈屋']].forEach(([x,y,c,t])=>{q.fillStyle=c;q.fillRect(x-11,y-9,22,16);TXT(q,t,x,y+20,11,'#5b4a3a');});
  q.setLineDash([5,5]);q.lineWidth=2;q.strokeStyle='#5a86a8';[[272,100,160,48,62,88],[272,100,250,176,150,184],[272,100,120,120,250,56],[272,100,246,178,94,172]].forEach(p=>{q.beginPath();q.moveTo(p[0],p[1]);q.quadraticCurveTo(p[2]+(p[3]%30),p[3]+10,p[4],p[5]);q.stroke();});q.setLineDash([]);
  TXT(q,'撲通×3',282,196,11,'#3f6480');
  if(s.req>=3){q.strokeStyle='#cf4a3c';q.lineWidth=4;q.lineJoin='round';q.beginPath();[[264,104],[228,98],[184,116],[168,78],[78,98],[108,164],[146,176],[178,142],[226,136],[258,108]].forEach(([x,y],i)=>i?q.lineTo(x,y):q.moveTo(x,y));q.stroke();TXT(q,'小幽靈線',126,116,14,'#cf4a3c');}
  TXT(q,'雲泊鎮送信地圖',84,24,14,'#5b4a3a');});}
// 燈塔寄來的舊信：信封放久了，邊邊有點捲、有點黃
function drawLetter(q,w,h){scene2d(q,w,h,()=>{q.fillStyle='#b98a5e';q.fillRect(0,0,320,220);q.strokeStyle='rgba(90,60,38,.25)';q.lineWidth=2;for(let y=30;y<220;y+=46){q.beginPath();q.moveTo(0,y);q.lineTo(320,y+3);q.stroke();}
  q.save();q.translate(166,104);q.rotate(0.05);q.fillStyle='rgba(70,45,30,.25)';q.fillRect(-124,-74,254,160);q.fillStyle='#fffaf0';q.fillRect(-118,-84,236,60);q.strokeStyle='rgba(120,130,150,.45)';q.lineWidth=1.4;for(let i=0;i<3;i++){q.beginPath();for(let x=-104;x<96-i*22;x+=5)q.lineTo(x,-72+i*13+Math.sin(x*0.9+i)*1.8);q.stroke();}   // 露出來的信紙
  q.fillStyle=grad(q,-46,84,'#f3e3bf','#e6cf9f');q.beginPath();q.moveTo(-126,-42);q.lineTo(126,-46);q.lineTo(128,80);q.lineTo(118,86);q.lineTo(-124,84);q.closePath();q.fill();q.strokeStyle='rgba(150,112,66,.55)';q.lineWidth=2;q.stroke();
  q.fillStyle='rgba(170,120,60,.16)';[[-96,66,26,14],[84,-22,30,12],[20,74,40,9]].forEach(([x,y,a,b])=>{q.beginPath();q.ellipse(x,y,a,b,0.2,0,7);q.fill();});
  TXT(q,'Mori 收',-14,30,32,'#5b4a3a');TXT(q,'雲泊鎮　噴泉邊',-14,56,14,'#7d6a55');TXT(q,'雲海燈塔　寄',-112,-20,12,'#7d6a55','left');
  q.fillStyle='#fffdf4';q.fillRect(76,-36,40,48);q.fillStyle='#9cc0cf';q.fillRect(80,-32,32,40);q.fillStyle='#fbf4e6';q.beginPath();q.moveTo(90,6);q.lineTo(93,-18);q.lineTo(100,-18);q.lineTo(103,6);q.fill();q.fillStyle='#c97b63';q.fillRect(91.5,-8,10,4);q.fillStyle='#ffd98a';q.fillRect(93,-24,7,6);   // 燈塔郵票
  q.strokeStyle='rgba(80,100,130,.6)';q.lineWidth=2;q.beginPath();q.arc(66,-10,18,0,7);q.stroke();q.beginPath();q.arc(66,-10,13,0,7);q.stroke();for(let i=0;i<3;i++){q.beginPath();for(let x=84;x<120;x+=4)q.lineTo(x,-16+i*7+Math.sin(x*0.5)*2);q.stroke();}   // 郵戳
  q.restore();});}
// Juno 的新畫布：畫像送出去以後，上面只有兩個淡淡的鉛筆輪廓
function drawCanvas(q,w,h){scene2d(q,w,h,()=>{q.fillStyle='#fbf6ea';q.fillRect(0,0,320,220);q.strokeStyle='rgba(190,175,150,.18)';q.lineWidth=1;for(let i=0;i<40;i++){q.beginPath();q.moveTo(i*8+2,0);q.lineTo(i*8,220);q.stroke();}
  const P=()=>{q.strokeStyle='rgba(112,102,96,.62)';q.lineWidth=2;q.lineCap='round';};[[118,184],[206,186]].forEach(([x,y],i)=>{ghost2d(q,x,y,2.9,'',true);P();[-14,14].forEach(a=>{q.beginPath();q.arc(x+a,y-64,3,0,7);q.stroke();});q.beginPath();q.arc(x,y-58,7,0.5,2.6);q.stroke();
    if(!i){q.beginPath();q.ellipse(x-3,y-108,37,13,-0.08,0,7);q.stroke();q.beginPath();q.arc(x+4,y-124,4,0,7);q.stroke();}else{q.beginPath();q.moveTo(x+24,y-38);q.lineTo(x+82,y-38);q.stroke();[34,58].forEach(a=>q.strokeRect(x+a,y-58,14,20));}});
  P();q.lineWidth=1.5;q.beginPath();q.moveTo(40,188);q.quadraticCurveTo(160,194,284,188);q.stroke();q.fillStyle='rgba(240,160,170,.5)';q.beginPath();q.arc(284,34,10,0,7);q.fill();});}
export const PICS={letter:drawLetter,canvas:drawCanvas,postcard:drawPostcard,chart:drawChart,starmap:drawStarmap,town:drawTown,portrait:drawPortrait,practice:drawPractice,route:drawRoute};
// 掛著或立著的一張畫：回傳 {m, draw(s)}，進度變了就重畫
function pic(parent,fn,w,h,x,y,z,o={}){const t=H.canvasTex(480,330,()=>{}),m=H.mesh(new T.PlaneGeometry(w,h),o.lit?new T.MeshBasicMaterial({map:t,toneMapped:false}):new T.MeshStandardMaterial({map:t,roughness:0.9}),x,y,z,parent);m.castShadow=false;
  return {m,draw(s){fn(t.image.getContext('2d'),480,330,s);t.needsUpdate=true;}};}

/* ---------- 共用的小家具 ---------- */
function stool(S,x,z,c){H.cyl(0.33,0.35,0.12,c,x,0.42,z,S,22);for(let i=0;i<4;i++)H.cyl(0.035,0.045,0.42,0x7a5438,x+Math.cos(i*1.57+0.8)*0.22,0,z+Math.sin(i*1.57+0.8)*0.22,S,8);}
function lamp(R,c,i,far,x,y,z){const l=new T.PointLight(c,i,far,1.6);l.position.set(x,y,z);R.scene.add(l);return l;}
function decal(S,rx,rz,c,x,y,z,op=1){const m=H.mesh(new T.CircleGeometry(1,24),new T.MeshStandardMaterial({color:c,roughness:1,transparent:op<1,opacity:op,depthWrite:op>=1}),x,y,z,S);m.rotation.x=-Math.PI/2;m.scale.set(rx,rz,1);m.castShadow=false;m.userData.floor=true;return m;}
// 有腳的小圓桌，上面一杯熱飲（冒煙）
function sideTable(R,x,z,c,cup,drink){const S=R.scene,{cyl}=H;cyl(0.4,0.4,0.06,c,x,0.62,z,S,28);cyl(0.05,0.07,0.6,0x7a5438,x,0.03,z,S,10);cyl(0.24,0.28,0.05,0x7a5438,x,0,z,S,20);cyl(0.075,0.06,0.13,cup,x+0.16,0.68,z-0.06,S,16);cyl(0.064,0.064,0.005,drink,x+0.16,0.8,z-0.06,S,16).castShadow=false;
  const h=H.mesh(new T.TorusGeometry(0.045,0.014,6,14),H.mat(cup),x+0.24,0.745,z-0.06,S);h.castShadow=false;R.cup=new T.Vector3(x+0.16,0.88,z-0.06);R.box(x,z,0.24,0.24);}
// 兩點之間拉一根圓棍（望遠鏡、腳架）
function rod(parent,a,b,r0,r1,c,seg=12){const A=new T.Vector3(...a),B=new T.Vector3(...b),m=H.mesh(new T.CylinderGeometry(r1,r0,A.distanceTo(B),seg),c.isMaterial?c:H.mat(c),0,0,0,parent);m.position.copy(A).lerp(B,0.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),B.sub(A).normalize());return m;}

/* ---------- 各家房間 ---------- */
const BUILD={
  // 小泡自己的房間（咖啡店樓上）：家具和紀念品都在 home.js
  home(){return Home.build(T,H,{shell,door,spot,group,glowMat,rod,lamp,drawView,flash});},
  // Mori 家：爐子、書桌、停住的大鐘、看得到燈塔的圓窗、床、放相框的矮櫃，中間是喝茶的小圓桌
  mori(){
    const R=shell({w:4.3,back:-3.8,front:3.2,h:3.3,wall:0xf1e6cf,panel:0x8fae92,floor:[0xc79a6c,0xbf9165,0xcda477,0xb98a5e],bg:0x4a4a5e});
    const S=R.scene,{rbox,cyl,sph,mesh}=H,wood=0xa9794f,woodD=0x7a5438,cream=0xf4ecdc,sage=0x7fa58a;

    // 雲朵地毯
    {const c=[0,0.25];[[0,0,1.95],[-1.5,0.35,1.0],[1.5,0.3,1.05],[-0.75,-0.95,1.05],[0.8,-0.95,1.1],[0.1,1.0,1.1]].forEach(([x,z,r],i)=>{const m=cyl(r,r,0.03,cream,c[0]+x,0.002+i*0.0015,c[1]+z,S,40);m.castShadow=false;m.userData.floor=true;});
     const m=mesh(new T.RingGeometry(1.35,1.45,48),H.mat(0xbfd3bd),c[0],0.045,c[1],S);m.rotation.x=-Math.PI/2;m.castShadow=false;m.userData.floor=true;}

    // 爐子：鑄鐵小爐，火光會晃
    {const g=group(S,-3.45,0,-3.0);cyl(0.52,0.56,0.95,0x4b5052,0,0.22,0,g,24);cyl(0.6,0.6,0.09,0x3d4143,0,1.15,0,g,24);[[-0.34,-0.3],[0.34,-0.3],[-0.34,0.3],[0.34,0.3]].forEach(([x,z])=>cyl(0.05,0.07,0.24,0x3d4143,x,0,z,g,8));
     cyl(0.13,0.13,2.1,0x4b5052,0,1.2,-0.18,g,14);
     const fire=glowMat(0xff9a4a,1.6);const f=rbox(0.46,0.34,0.08,fire,0,0.5,0.52,g,0.06);f.castShadow=false;for(let i=0;i<3;i++)rbox(0.04,0.38,0.05,0x3d4143,-0.14+i*0.14,0.48,0.57,g,0.01);
     // 水壺
     const k=group(g,0.14,1.24,0.12);sph(0.2,0x6f8fb0,0,0.15,0,k,16).scale.set(1,0.8,1);cyl(0.03,0.05,0.2,0x6f8fb0,0.2,0.14,0,k,8).rotation.z=-0.9;sph(0.035,0xe7c46b,0,0.33,0,k,8);
     const l=new T.PointLight(0xff9a50,9,6,1.7);l.position.set(-3.1,0.9,-2.2);S.add(l);
     R.tick.push((dt,t)=>{const v=0.85+Math.sin(t*7.3)*0.07+Math.sin(t*12.7)*0.08;fire.emissiveIntensity=1.7*v;l.intensity=9*v;});
     R.kettle=new T.Vector3(-3.1,1.55,-2.9);R.box(-3.45,-3.05,0.62,0.6);
     // 柴堆
     for(let i=0;i<5;i++){const c=cyl(0.1,0.1,0.62,i%2?0xb98a5e:0x9a6f4a,-3.75+(i%3)*0.21+(i>2?0.1:0),0.02+(i>2?0.19:0),-1.98,S,10);c.rotation.x=Math.PI/2;c.position.y=0.11+(i>2?0.18:0);}R.box(-3.55,-1.98,0.36,0.3);}

    // 書架（左牆）
    {const g=group(S,-4.02,0,-0.45,Math.PI/2);rbox(1.7,2.15,0.08,woodD,0,0,-0.16,g,0.02);[-0.83,0.83].forEach(x=>rbox(0.08,2.2,0.46,wood,x,0,0.02,g,0.03));[0,0.55,1.1,1.62,2.14].forEach(y=>rbox(1.7,0.07,0.46,wood,0,y,0.02,g,0.02));
     const cs=[0xc97b63,0x8fae92,0x7c9ec4,0xe7c46b,0xb58aa5,0xf4ecdc,0x6f8f73,0xd98f7e];let k=0;
     [0.07,0.62,1.17,1.69].forEach((y,r)=>{let x=-0.74;while(x<0.68){k++;if((k*7+r*3)%9===0){x+=0.16;continue;}const bw=0.09+(k%3)*0.022,bh=(r===3?0.32:0.38)+(k%4)*0.025,b=rbox(bw,bh,0.3,cs[(k*5+r)%cs.length],x+bw/2,y,0.02,g,0.015);if((k+r)%7===0)b.rotation.z=0.14;x+=bw+0.008;}});
     R.box(-4.0,-0.45,0.32,0.88);
     // 書架上睡著的鴿子
     const p=group(g,0.35,2.2,0.04,0.4),b=sph(0.17,0xe4e0d8,0,0.13,0,p,14);b.scale.set(1,0.85,1.35);sph(0.095,0xcfcac2,0,0.27,0.15,p,12);const bk=mesh(new T.ConeGeometry(0.025,0.07,8),H.mat(0xe0a35a),0,0.25,0.25,p);bk.rotation.x=Math.PI/2;sph(0.09,0xb9b4ac,0,0.13,-0.23,p,10).scale.set(0.8,0.4,1.5);
     R.tick.push((dt,t)=>{b.scale.y=0.85+Math.sin(t*1.6)*0.035;});}

    // 書桌（後牆左）：鴿子筆記本、墨水瓶和羽毛筆、檯燈；委託做到第 6 次會多一封寫好的回信
    {const g=group(S,-1.75,0,-3.36);rbox(1.75,0.09,0.82,wood,0,0.88,0,g,0.04);[[-0.78,-0.3],[0.78,-0.3],[-0.78,0.3],[0.78,0.3]].forEach(([x,z])=>rbox(0.09,0.88,0.09,woodD,x,0,z,g,0.02));rbox(1.6,0.24,0.7,woodD,0,0.64,0,g,0.03);[-0.4,0.4].forEach(x=>{rbox(0.7,0.17,0.04,wood,x,0.68,0.35,g,0.02);sph(0.035,0xe7c46b,x,0.765,0.4,g,8);});
     const nb=group(g,0.02,0.97,0.1,0.08);const page=H.canvasTex(128,96,(q,w,h)=>{q.fillStyle='#fffaf0';q.fillRect(0,0,w,h);q.strokeStyle='#8d8577';q.lineWidth=3;for(let i=0;i<6;i++){q.beginPath();for(let x=12;x<w-14-(i*13)%30;x+=6)q.lineTo(x,16+i*13+Math.sin(x*1.7+i)*2);q.stroke();}});
     [-1,1].forEach(s=>{const m=rbox(0.27,0.03,0.36,0xc97b63,s*0.138,0,0,nb,0.01);const p=mesh(new T.PlaneGeometry(0.25,0.33),new T.MeshStandardMaterial({map:page,roughness:0.9}),s*0.135,0.034,0,nb);p.rotation.x=-Math.PI/2;p.castShadow=false;});
     cyl(0.06,0.08,0.11,0x3a4a63,0.46,0.97,-0.08,g,14);{const f=sph(0.05,0xffffff,0.52,1.24,-0.08,g,10);f.scale.set(0.5,3.6,0.18);f.rotation.z=-0.35;}
     cyl(0.11,0.13,0.05,0xe7c46b,-0.55,0.97,-0.14,g,16);cyl(0.02,0.02,0.36,0xe7c46b,-0.55,1.0,-0.14,g,8);const sh=mesh(new T.CylinderGeometry(0.1,0.21,0.22,20),glowMat(0xffd99a,0.75),-0.55,1.45,-0.14,g);sh.castShadow=false;
     R.reply=group(g,0.34,0.975,0.2,-0.3);rbox(0.3,0.02,0.2,0xfffaf0,0,0,0,R.reply,0.008);sph(0.03,0xc0564a,0,0.025,0,R.reply,10).scale.y=0.4;
     // 桌子上方的小層板：果醬罐和小盆栽
     rbox(1.3,0.07,0.28,wood,0,1.95,-0.28,g,0.02);[[-0.45,0xc97b63],[-0.18,0xe7a94b],[0.09,0x8b6fa0]].forEach(([x,c])=>{cyl(0.1,0.1,0.22,c,x,2.02,-0.28,g,14);cyl(0.105,0.105,0.05,cream,x,2.24,-0.28,g,14);});cyl(0.1,0.08,0.16,0xc97b63,0.42,2.02,-0.28,g,14);for(let i=0;i<6;i++)sph(0.075,i%2?0x86a878:0x9fc58d,0.42+Math.cos(i*1.05)*0.09,2.26+(i%3)*0.05,-0.28+Math.sin(i*1.05)*0.07,g,8);
     R.box(-1.75,-3.36,0.9,0.42);spot(R,'notebook',nb,[-1.72,-2.35],1.05,1.75);
     // 椅凳
     cyl(0.3,0.32,0.09,0xd98f7e,-2.75,0.44,-2.55,S,20);[0,1,2].forEach(i=>cyl(0.035,0.045,0.45,woodD,-2.75+Math.cos(i*2.1)*0.2,0,-2.55+Math.sin(i*2.1)*0.2,S,8));}

    // 停住的大鐘（後牆中間）
    {const g=group(S,0.02,0,-3.5);rbox(0.86,0.34,0.5,woodD,0,0,0,g,0.05);rbox(0.66,1.35,0.4,wood,0,0.3,0,g,0.05);rbox(0.86,0.86,0.5,woodD,0,1.6,0,g,0.08);const top=cyl(0.43,0.43,0.48,woodD,0,0,0,g,28);top.rotation.x=Math.PI/2;top.position.set(0,2.46,0);sph(0.07,0xe7c46b,0,2.93,0,g,10);
     const face=H.canvasTex(160,160,(q)=>{q.fillStyle='#fffaf0';q.beginPath();q.arc(80,80,78,0,7);q.fill();q.strokeStyle='#c9b28c';q.lineWidth=6;q.stroke();q.fillStyle='#5b4a3a';for(let i=0;i<12;i++){const a=i*Math.PI/6;q.beginPath();q.arc(80+Math.sin(a)*60,80-Math.cos(a)*60,i%3?3:6,0,7);q.fill();}});
     const f=mesh(new T.CircleGeometry(0.33,36),new T.MeshStandardMaterial({map:face,roughness:0.8}),0,2.05,0.262,g);f.castShadow=false;
     // 指針和鐘擺：信送到以前停在三點十分，送到以後會走
     const hand=(len,w,z)=>{const p=group(g,0,2.05,z);rbox(w,len,0.012,0x3b342c,0,-0.02,0,p,0.004).castShadow=false;return p;},hh=hand(0.17,0.034,0.272),mh=hand(0.25,0.022,0.282);{const c=cyl(0.026,0.026,0.02,0x3b342c,0,0,0,g,14);c.rotation.x=Math.PI/2;c.position.set(0,2.05,0.285);}
     rbox(0.44,1.0,0.03,0x4a3527,0,0.46,0.195,g,0.03);const pd=group(g,0,1.38,0.225);cyl(0.012,0.012,0.6,0xe7c46b,0,-0.6,0,pd,6);sph(0.1,0xe7c46b,0,-0.64,0.01,pd,16).scale.z=0.35;const n=rbox(0.15,0.13,0.01,0xfff3c4,0.03,-0.7,0.05,pd,0.004);n.rotation.z=0.12;   // 鐘擺上的小紙條
     const C=R.clock={h:3+10/60,to:null,on:false,sw:0,start(to){this.on=true;this.to=to;},set(on,to){this.on=on;this.to=null;this.h=on?to:3+10/60;this.sw=on?1:0;}};
     R.tick.push((dt,t)=>{if(C.to!==null){const d=(C.to-C.h+12)%12;if(d<0.01){C.h=C.to;C.to=null;}else C.h=(C.h+Math.min(d,dt*Math.min(2.4,0.15+d*1.6)))%12;}else if(C.on)C.h=(C.h+dt/3600)%12;   // 上發條時轉到現在的時間，之後慢慢走
       C.sw+=((C.on?1:0)-C.sw)*Math.min(1,dt*0.8);pd.rotation.z=Math.sin(t*2.6)*0.17*C.sw;hh.rotation.z=-C.h*Math.PI/6;mh.rotation.z=-(C.h%1)*Math.PI*2;});
     R.box(0.02,-3.5,0.46,0.3);spot(R,'clock',g,[0.02,-2.55],1.0,3.15);}

    // 圓窗（後牆右）：看得到燈塔；窗台上的圓石頭是玩家撿來的
    {const g=group(S,1.6,0,-3.8);R.view=H.canvasTex(256,256,()=>{});
     const v=mesh(new T.CircleGeometry(0.8,40),new T.MeshBasicMaterial({map:R.view,toneMapped:false}),0,2.05,0.03,g);v.castShadow=v.receiveShadow=false;
     const fr=mesh(new T.TorusGeometry(0.82,0.085,12,44),H.mat(wood),0,2.05,0.06,g);rbox(0.05,1.6,0.05,wood,0,1.25,0.06,g,0.015);rbox(1.6,0.05,0.05,wood,0,2.03,0.06,g,0.015);
     R.beam=mesh(new T.CircleGeometry(0.075,16),new T.MeshBasicMaterial({color:0xffe6a0,transparent:true,toneMapped:false}),0.3,2.17,0.045,g);R.beam.castShadow=false;
     R.tick.push((dt,t)=>{const p=flash(t);R.beam.material.opacity+=(0.3+0.7*p-R.beam.material.opacity)*Math.min(1,dt*14);R.beam.scale.setScalar(p?1.45:0.75);});
     rbox(1.7,0.09,0.42,wood,0,1.1,0.2,g,0.03);[-0.6,0.6].forEach(x=>rbox(0.08,0.2,0.26,woodD,x,0.92,0.14,g,0.02));
     [-1,1].forEach(s=>{for(let i=0;i<3;i++){const c=cyl(0.085,0.12,1.75,0xd98f7e,s*(0.88+i*0.14),1.22,0.13,g,10);c.scale.z=0.6;}});cyl(0.03,0.03,2.6,0xe7c46b,0,0,0,g,8).rotation.z=Math.PI/2;g.children.at(-1).position.set(0,3.02,0.14);
     R.stones=group(g,0,1.19,0.24);[[-0.58,0.13],[-0.32,0.1],[-0.08,0.14],[0.2,0.11],[0.44,0.12],[0.64,0.09]].forEach(([x,r],i)=>{const s=sph(r,[0xe2dcd0,0xcfc8ba,0xf2eee4,0xd8d6d2][i%4],x,r*0.62,(i%2)*0.05,R.stones,16);s.scale.set(1.2,0.66,1);});
     const hit=mesh(new T.PlaneGeometry(1.8,1.9),new T.MeshBasicMaterial({visible:false}),0,2.0,0.3,g);hit.castShadow=false;
     spot(R,'window',g,[1.6,-2.95],1.0,3.05);}

    // 床（右後方）
    {const g=group(S,3.42,0,-2.0);rbox(1.55,0.34,2.7,woodD,0,0.1,0,g,0.08);rbox(1.65,1.15,0.14,wood,0,0,-1.36,g,0.07);rbox(1.65,0.7,0.14,wood,0,0,1.36,g,0.07);rbox(1.42,0.26,2.5,cream,0,0.4,0,g,0.11);rbox(1.52,0.2,1.65,sage,0,0.53,0.42,g,0.09);rbox(1.54,0.08,0.32,cream,0,0.67,-0.32,g,0.04);
     {const p=sph(0.4,0xfffaf0,0,0.76,-0.93,g,18);p.scale.set(1.35,0.42,0.72);}for(let i=0;i<4;i++)rbox(0.26,0.02,0.26,[0xf2d9a8,0xd98f7e,0xbfd3bd,0xf4ecdc][i],-0.45+i*0.3,0.72,0.5+(i%2)*0.34,g,0.008);
     // 床頭掛的帽子
     cyl(0.03,0.03,0.14,0xe7c46b,0,0,0,g,8).rotation.x=Math.PI/2;g.children.at(-1).position.set(0.1,2.0,-1.68);{const h=group(g,0.1,1.86,-1.62);h.rotation.x=0.95;cyl(0.4,0.42,0.05,0x5f8466,0,0,0,h,28);cyl(0.22,0.26,0.24,0x6f9273,0,0.04,0,h,24);cyl(0.265,0.265,0.06,0x3d5a44,0,0.05,0,h,24);}
     R.box(3.42,-2.0,0.8,1.42);}

    // 矮櫃（右前方）：相框、花瓶。送滿 8 杯前相框是蓋著的
    {const g=group(S,3.85,0,0.95,-Math.PI/2);rbox(1.7,0.95,0.7,wood,0,0.08,0,g,0.06);rbox(1.8,0.08,0.8,woodD,0,1.0,0,g,0.04);[-0.42,0.42].forEach(x=>[0.18,0.58].forEach(y=>{rbox(0.74,0.34,0.05,0xb98a5e,x,y,0.34,g,0.03);sph(0.04,0xe7c46b,x,y+0.17,0.39,g,8);}));
     const f=group(g,-0.44,1.08,0.05,0.62),tex=H.canvasTex(320,220,(q,w,h)=>drawPostcard(q,w,h));
     R.frameUp=group(f,0,0,0);{const p=group(R.frameUp,0,0.02,0);p.rotation.x=-0.16;rbox(0.82,0.6,0.05,woodD,0,0,0,p,0.03);const m=mesh(new T.PlaneGeometry(0.7,0.48),new T.MeshStandardMaterial({map:tex,roughness:0.85}),0,0.3,0.029,p);m.castShadow=false;rbox(0.06,0.4,0.04,woodD,0,0,-0.12,R.frameUp,0.01);}
     R.frameDown=group(f,0,0,0);{rbox(0.82,0.05,0.6,woodD,0,0,0,R.frameDown,0.02);rbox(0.62,0.012,0.4,0xc9b28c,0,0.05,0,R.frameDown,0.004);}
     // 花瓶：花的顏色跟著季節
     cyl(0.09,0.12,0.3,0x7c9ec4,0.58,1.08,0,g,18);R.flowers=[];for(let i=0;i<5;i++){const a=i*1.26,x=0.58+Math.cos(a)*0.12,z=Math.sin(a)*0.12,y=1.56+(i%2)*0.1;cyl(0.012,0.012,0.26,0x7a9a6c,0.58+Math.cos(a)*0.06,1.33,Math.sin(a)*0.06,g,5);const m=sph(0.085,new T.MeshStandardMaterial({roughness:0.8}),x,y,z,g,12);R.flowers.push(m.material);}
     // 燈塔來的信：送到以後立在相框和花瓶中間
     const ml=R.mail=group(g,0.17,1.08,0.1,0.6);{const p=group(ml,0,0.01,0);p.rotation.x=-0.2;rbox(0.42,0.3,0.02,0xe6cf9f,0,0,0,p,0.006);R.mailPic=pic(p,drawLetter,0.4,0.275,0,0.15,0.013);rbox(0.05,0.2,0.03,woodD,0,0,-0.07,ml,0.01);}
     R.box(3.85,0.95,0.42,0.92);spot(R,'postcard',f,[2.95,0.5],1.0,2.15);spot(R,'letter',ml,[2.95,1.3],0.8,1.8);}

    // 扶手椅（Mori 坐的）和旁邊的立燈
    const host={x:-1.55,z:0.15,ry:62*DEG,y:0.28,top:3.23};   // y＝坐在椅子上，離地高一點
    {const g=group(S,host.x-Math.sin(host.ry)*0.16,0,host.z-Math.cos(host.ry)*0.16,host.ry);rbox(1.9,0.44,1.4,0x6f9273,0,0.08,0,g,0.14);const b=rbox(2.1,2.15,0.4,0x7fa58a,0,0.12,-0.86,g,0.2);b.rotation.x=-0.12;[-1.02,1.02].forEach(x=>rbox(0.34,0.92,1.45,0x7fa58a,x,0.08,-0.05,g,0.16));[[-0.85,0.55],[0.85,0.55],[-0.85,-0.7],[0.85,-0.7]].forEach(([x,z])=>cyl(0.05,0.04,0.12,woodD,x,0,z,g,8));
     g.traverse(o=>{o.userData.spot='host';});R.box(host.x-0.2,host.z-0.1,0.9,0.95);}
    {const x=-2.75,z=-1.2;cyl(0.22,0.25,0.06,woodD,x,0,z,S,20);cyl(0.03,0.03,1.95,woodD,x,0.04,z,S,8);const s=mesh(new T.CylinderGeometry(0.2,0.4,0.42,24,1,true),new T.MeshStandardMaterial({color:0xffe2b0,emissive:0xffc67a,emissiveIntensity:0.95,roughness:0.6,side:T.DoubleSide}),x,2.12,z,S);s.castShadow=false;
     const l=new T.PointLight(0xffc888,8,6.5,1.6);l.position.set(x+0.1,2.0,z+0.05);S.add(l);R.box(x,z,0.1,0.1);}

    // 喝茶的小圓桌、客人的圓凳
    {const x=0.08,z=0.42;cyl(0.62,0.62,0.07,wood,x,0.72,z,S,36);cyl(0.07,0.09,0.7,woodD,x,0.03,z,S,12);cyl(0.32,0.36,0.06,woodD,x,0,z,S,24);{const m=cyl(0.42,0.42,0.012,0xf4ecdc,x,0.79,z,S,32);m.castShadow=false;}
     const p=group(S,x-0.02,0.8,z-0.2);sph(0.17,0xe9f0ea,0,0.14,0,p,18).scale.set(1.1,0.85,1);cyl(0.025,0.045,0.18,0xe9f0ea,0.2,0.1,0,p,8).rotation.z=-0.85;sph(0.035,0x7fa58a,0,0.31,0,p,8);{const h=mesh(new T.TorusGeometry(0.09,0.02,8,18,Math.PI),H.mat(0x7fa58a),-0.19,0.14,0,p);h.rotation.z=Math.PI/2;}
     const cup=(cx,cz)=>{cyl(0.12,0.1,0.015,0xfffaf0,cx,0.8,cz,S,20);cyl(0.075,0.055,0.1,0xfffaf0,cx,0.815,cz,S,18);const t=cyl(0.066,0.066,0.005,0xb9824e,cx,0.908,cz,S,18);t.castShadow=false;};cup(x+0.36,z+0.1);R.cup=new T.Vector3(x+0.36,1.0,z+0.1);
     R.hostTable=new T.Vector3(x-0.36,0.795,z+0.02);R.box(x,z,0.45,0.45);
     cyl(0.33,0.35,0.1,0xd98f7e,1.3,0.42,0.62,S,22);[0,1,2,3].forEach(i=>cyl(0.035,0.045,0.42,woodD,1.3+Math.cos(i*1.57+0.8)*0.22,0,0.62+Math.sin(i*1.57+0.8)*0.22,S,8));}

    door(R,0x5f8466);

    return Object.assign(R,{host,seat:new T.Vector3(1.3,0,0.62),start:new T.Vector3(-2.45,0,2.1),
      // 進門時依進度布置：s＝{served 送過幾杯, req 完成幾次委託, season 季節 0～3, weather 天氣}
      dress(s){this.stones.visible=s.req>=1;this.stones.children.forEach((o,i)=>{o.visible=i<Math.min(6,2+s.req);});this.reply.visible=s.req>=6;
        this.frameUp.visible=s.served>=8;this.frameDown.visible=!this.frameUp.visible;
        this.mail.visible=!!s.letter;this.mailPic.draw(s);this.clock.set(!!s.letter,s.night?11.2:8.25);   // 打烊後大約八點多，夜間營業後十一點多
       
        const fl=[[0xf6b8c8,0xf7e08f,0xffffff],[0xf08a78,0xf7d06a,0xb7a2dc],[0xe0894a,0xd8b04a,0xb8604a],[0xc8493f,0xf2f6f4,0xc8493f]][s.season]||[];this.flowers.forEach((m,i)=>m.color.setHex(fl[i%3]||0xffffff));
        drawView(this.view,s);this.beam.position.set(0.29,2.19,0.045);}});},

  // Pip 家（打烊後的麵包店廚房）：磚窯烤箱、麵包架、工作檯和窗邊的鈴鐺、樓中樓小床、歪度紀錄表，中間是揉麵桌
  pip(){
    const R=shell({w:4.5,back:-3.8,front:3.2,h:3.5,wall:0xf6e2c6,panel:0xdfa283,groove:0xc58566,tile:['#f3e4cc','#d9a583'],bg:0x4f4654});
    const S=R.scene,{rbox,cyl,sph,mesh}=H,wood=0xb07f52,woodD=0x7a5438,cream=0xf7efdf,peach=0xe3a77c,brick=0xb8705a,brickL=0xcf8d74,gold=0xe7c46b;
    const flat=(rx,rz,c,x,y,z,op)=>{const m=mesh(new T.CircleGeometry(1,24),new T.MeshStandardMaterial({color:c,roughness:1,transparent:op<1,opacity:op,depthWrite:op>=1}),x,y,z,S);m.rotation.x=-Math.PI/2;m.scale.set(rx,rz,1);m.castShadow=false;m.userData.floor=true;return m;};
    // 地上的麵粉和 Pip 踩出來的小腳印
    flat(1.25,0.95,0xfffaf0,-0.7,0.012,0.05,0.5);flat(0.5,0.35,0xfffaf0,0.5,0.013,-0.85,0.45);
    for(let i=0;i<7;i++)flat(0.1,0.14,0xfffaf0,-1.9-i*0.24+(i%2)*0.2,0.014,0.55+i*0.23,0.62-i*0.06);

    // 磚窯烤箱（左後方）：火光會晃，窯口留著一顆插小旗子的可頌
    {const g=group(S,-2.85,0,-2.95);rbox(2.2,1.0,1.5,brick,0,0,0,g,0.06);rbox(2.34,0.1,1.66,0x9a5a47,0,0.96,0,g,0.04);
     const v=cyl(1.02,1.02,1.4,brickL,0,0,0,g,32);v.rotation.x=Math.PI/2;v.scale.z=1.02;v.position.set(0,1.04,-0.02);
     rbox(0.62,1.5,0.62,brick,0,1.95,-0.25,g,0.05);rbox(0.76,0.12,0.76,0x9a5a47,0,2.2,-0.25,g,0.04);
     for(let i=0;i<11;i++){const a=(i/10)*Math.PI,b=rbox(0.2,0.24,0.1,i%2?0xc27a62:0xdc9d83,0,0,0,g,0.03);b.position.set(Math.cos(a)*0.72,1.08+Math.sin(a)*0.68,0.7);b.rotation.z=a-Math.PI/2;}   // 窯口一圈磚
     [[-0.8,0.2],[-0.35,0.62],[0.82,0.66],[0.75,0.24]].forEach(([x,y],i)=>rbox(0.34,0.15,0.04,i%2?0xc27a62:0xa9624e,x,y,0.75,g,0.02));
     const ft=H.canvasTex(128,128,(q,w,h)=>{const k=q.createRadialGradient(64,100,6,64,84,92);k.addColorStop(0,'#fff0b8');k.addColorStop(0.25,'#ffb14e');k.addColorStop(0.6,'#b8481f');k.addColorStop(1,'#3a1a14');q.fillStyle=k;q.fillRect(0,0,w,h);});
     const fire=new T.MeshBasicMaterial({map:ft,toneMapped:false}),m=mesh(new T.CircleGeometry(0.6,32,0,Math.PI),fire,0,1.06,0.695,g);m.castShadow=false;
     rbox(1.36,0.09,0.5,0x8a5342,0,0.98,0.86,g,0.03);
     rbox(0.95,0.5,0.06,0x4a2f26,0.05,0.16,0.735,g,0.03);for(let i=0;i<5;i++){const c=cyl(0.095,0.095,0.2,i%2?0xc79a6c:0xb98a5e,0,0,0,g,12);c.rotation.x=Math.PI/2;c.position.set(-0.24+(i%3)*0.24+(i>2?0.12:0),0.28+(i>2?0.18:0),0.74);}   // 底下的木柴
     const one=group(g,0.18,1.075,0.92);croissant(one,0,0,0,0.9,0.5);cyl(0.008,0.008,0.3,woodD,0.04,0.06,0,one,6);const fl=rbox(0.17,0.11,0.012,0xfffaf0,0.13,0.25,0,one,0.004);fl.rotation.z=-0.06;
     [-0.3].forEach(x=>croissant(g,x,1.075,0.9,0.75,-0.4));
     // 長柄木鏟靠在旁邊
     {const p=group(g,1.24,0,0.62);p.rotation.z=-0.1;cyl(0.03,0.03,1.75,wood,0,0.3,0,p,8);rbox(0.34,0.46,0.05,wood,0,0,0,p,0.03);}
     const l=new T.PointLight(0xff9a50,11,6.5,1.7);l.position.set(-2.75,1.35,-1.65);S.add(l);
     R.tick.push((dt,t)=>{const k=0.86+Math.sin(t*6.7)*0.07+Math.sin(t*11.9)*0.08;fire.color.setScalar(0.85+k*0.25);l.intensity=11*k;});
     R.box(-2.85,-2.95,1.18,0.82);spot(R,'oven',g,[-2.55,-1.55],1.0,2.75);}

    // 麵包架（左牆）
    {const g=group(S,-4.2,0,-0.55,Math.PI/2);[-0.83,0.83].forEach(x=>rbox(0.08,2.1,0.5,wood,x,0,0.02,g,0.03));[0.12,0.68,1.24,1.8].forEach((y,r)=>{const b=rbox(1.7,0.06,0.5,wood,0,y,0.02,g,0.02);b.rotation.x=0.1;
       if(r===0){[-0.45,0.4].forEach(x=>{const s=sph(0.3,cream,x,y+0.26,0.04,g,14);s.scale.set(1.05,0.85,0.7);cyl(0.1,0.16,0.1,cream,x,y+0.46,0.04,g,12);});return;}
       for(let i=0;i<(r===2?6:4);i++){const x=-0.62+i*(r===2?0.25:0.41);if((i+r*2)%7===5)continue;
         if(r===2)croissant(g,x,y+0.08,0.06,0.78,0.3+(i*37%10)*0.11);
         else if(r===1){const l=sph(0.19,0xb9743c,x,y+0.17,0.05,g,14);l.scale.set(1,0.7,0.85);[-0.07,0.05].forEach(d=>{const c=rbox(0.03,0.02,0.2,0xf0d5a6,x+d,y+0.29,0.05,g,0.008);c.rotation.y=0.35;});}
         else{const l=mesh(new T.CapsuleGeometry(0.085,0.2,6,12),H.mat(i%2?0xd59a56:0xc4853f),x,y+0.14,0.05,g);l.rotation.z=Math.PI/2;l.rotation.y=0.2;}}});
     R.box(-4.15,-0.55,0.35,0.9);
     // 靠牆的麥桿籃和長棍麵包
     {const x=-3.98,z=0.72;cyl(0.24,0.19,0.5,0xc79a5e,x,0,z,S,18);const k=mesh(new T.TorusGeometry(0.24,0.03,8,22),H.mat(0xa97c44),x,0.5,z,S);k.rotation.x=Math.PI/2;[[-0.08,0.02,0.1],[0.07,0.08,-0.12],[0.05,-0.09,-0.04],[-0.05,-0.08,0.16]].forEach(([dx,dz,a],i)=>{const b=mesh(new T.CapsuleGeometry(0.06,0.62,5,10),H.mat(i%2?0xd59a56:0xc4853f),x+dx,0.68,z+dz,S);b.rotation.set(a,0,-a);});R.box(x,z,0.26,0.26);}}

    // 工作檯（後牆）：食譜、秤、調味罐、一盤可頌；完成檸檬的委託後多一個檸檬塔
    {const g=group(S,0.42,0,-3.4);rbox(3.3,0.86,0.72,0xf1e2c8,0,0,0,g,0.05);rbox(3.42,0.09,0.82,wood,0,0.86,0.02,g,0.03);[-1.22,-0.41,0.41,1.22].forEach((x,i)=>{rbox(0.74,0.68,0.04,0xe9d3b2,x,0.09,0.36,g,0.03);sph(0.04,gold,x+(i%2?-0.26:0.26),0.5,0.41,g,8);});
     // 食譜：還沒給你看時是綁著緞帶的，之後攤開在架子上
     const rc=group(g,-1.1,0.95,0.06);
     R.bookShut=group(rc,0,0,0,0.2);rbox(0.5,0.11,0.38,0xa9543f,0,0,0,R.bookShut,0.03);rbox(0.46,0.07,0.36,cream,0.03,0.02,0.005,R.bookShut,0.01);rbox(0.06,0.125,0.4,gold,-0.02,-0.004,0,R.bookShut,0.01);{const b=group(R.bookShut,-0.02,0.13,0.02);[-1,1].forEach(s=>{const k=sph(0.055,gold,s*0.06,0.01,0,b,10);k.scale.set(1.2,0.5,0.7);});}
     R.bookOpen=group(rc,0,0,0);{rbox(0.62,0.05,0.26,woodD,0,0,0.06,R.bookOpen,0.02);const p=group(R.bookOpen,0,0.05,0.06);p.rotation.x=-0.55;const pg=H.canvasTex(256,176,(q,w,h)=>{q.fillStyle='#fffaf0';q.fillRect(0,0,w,h);q.fillStyle='#e8dcc4';q.fillRect(w/2-3,0,6,h);q.strokeStyle='#8d7a66';q.lineWidth=3;for(let i=0;i<8;i++){q.beginPath();for(let x=16;x<108-(i*17)%34;x+=6)q.lineTo(x,24+i*17+Math.sin(x+i)*1.6);q.stroke();}
         drawCroissant(q,192,62,34,0.5);for(let i=0;i<3;i++){q.beginPath();for(let x=148;x<236-(i*13)%26;x+=6)q.lineTo(x,116+i*18+Math.sin(x+i)*1.6);q.stroke();}q.fillStyle='rgba(222,208,184,.7)';[[96,150],[238,20],[226,34]].forEach(([x,y])=>{q.beginPath();q.arc(x,y,9,0,7);q.fill();});});
       rbox(0.72,0.5,0.035,0xa9543f,0,0,0,p,0.02);const m=mesh(new T.PlaneGeometry(0.66,0.45),new T.MeshStandardMaterial({map:pg,roughness:0.9}),0,0.25,0.02,p);m.castShadow=false;}
     // 天平秤、罐子
     {const s=group(g,-0.42,0.95,-0.06);cyl(0.13,0.15,0.05,0x7c9ec4,0,0,0,s,16);cyl(0.02,0.02,0.32,gold,0,0.05,0,s,8);rbox(0.44,0.025,0.03,gold,0,0.35,0,s,0.01).rotation.z=0.1;[-1,1].forEach(k=>{cyl(0.11,0.07,0.04,gold,k*0.2,0.2+k*0.03,0,s,16);});sph(0.07,0xfffaf0,-0.2,0.24,0,s,10).scale.y=0.6;}
     [[0.02,0xfffaf0,0.3],[0.22,0xc98a4b,0.25],[0.4,0x9a5a38,0.21]].forEach(([x,c,h])=>{cyl(0.09,0.09,h,c,x,0.95,-0.2,g,16);cyl(0.095,0.095,0.05,wood,x,0.95+h,-0.2,g,16);});
     // 一盤可頌
     {rbox(0.9,0.035,0.5,0x8c9196,1.02,0.95,0.06,g,0.02);[[-0.27,-0.11,0.1],[0.02,-0.12,-0.7],[0.29,-0.1,0.5],[-0.26,0.13,-0.3],[0.03,0.12,1.1],[0.3,0.13,0.05]].forEach(([x,z,a])=>croissant(g,1.02+x,0.99,0.06+z,0.72,a));}
     R.tart=group(g,0.3,0.95,0.16);cyl(0.21,0.17,0.07,0xd59a56,0,0,0,R.tart,24);cyl(0.18,0.18,0.02,0xf7dc6a,0,0.065,0,R.tart,24);[0,1,2,3,4].forEach(i=>sph(0.035,0xfffaf0,Math.cos(i*1.26)*0.12,0.095,Math.sin(i*1.26)*0.12,R.tart,8));cyl(0.06,0.06,0.012,0xf2c832,0,0.085,0,R.tart,16);
     R.box(0.42,-3.4,1.7,0.42);spot(R,'recipe',rc,[-0.68,-2.42],0.95,2.05);
     // 掛著的鍋鏟
     rbox(1.0,0.05,0.05,woodD,-1.02,1.9,-0.3,g,0.02);[[-1.38,0xc9805a],[-1.05,0xb9b4ac],[-0.72,0xc9805a]].forEach(([x,c],i)=>{cyl(0.012,0.012,0.22,c,x,1.68,-0.27,g,6);const p=cyl(i===1?0.07:0.13,i===1?0.05:0.12,0.05,c,0,0,0,g,18);p.rotation.x=Math.PI/2;p.position.set(x,1.6,-0.27);});}

    // 「最佳助手」的紙：完成 3 次委託後貼在牆上
    {const t=H.canvasTex(220,260,(q,w,h)=>{q.fillStyle='#fffaf0';q.fillRect(0,0,w,h);q.strokeStyle='#e3a77c';q.lineWidth=8;q.strokeRect(10,10,w-20,h-20);q.fillStyle='#8a5a3c';q.font='700 34px "Noto Sans TC",sans-serif';q.textAlign='center';q.fillText('最佳助手',w/2,58);
       q.fillStyle='#f1ece2';q.strokeStyle='#8a7a66';q.lineWidth=5;q.beginPath();q.moveTo(62,208);q.quadraticCurveTo(56,92,110,90);q.quadraticCurveTo(164,92,158,208);q.quadraticCurveTo(142,194,126,208);q.quadraticCurveTo(110,222,94,208);q.quadraticCurveTo(78,194,62,208);q.fill();q.stroke();q.fillStyle='#8aa06a';q.fillRect(66,152,88,14);q.fillStyle='#3b342c';[92,128].forEach(x=>{q.beginPath();q.arc(x,128,5,0,7);q.fill();});q.lineWidth=4;q.strokeStyle='#3b342c';q.beginPath();q.arc(110,134,8,0.3,2.8);q.stroke();q.fillStyle='#e7c46b';[[40,100],[182,120],[46,226],[178,230]].forEach(([x,y])=>{q.beginPath();q.arc(x,y,6,0,7);q.fill();});});
     R.poster=group(S,-0.62,2.62,-3.775);R.poster.rotation.z=0.05;const m=mesh(new T.PlaneGeometry(0.62,0.73),new T.MeshStandardMaterial({map:t,roughness:0.95}),0,0,0,R.poster);m.castShadow=false;sph(0.03,0xc0564a,0,0.33,0.02,R.poster,8);}

    // 窗戶（看得到風車），窗上掛一串鈴鐺：等材料找到了，鈴鐺就會亮
    {const g=group(S,1.18,0,-3.8);R.view=H.canvasTex(256,208,()=>{});const v=mesh(new T.PlaneGeometry(1.5,1.2),new T.MeshBasicMaterial({map:R.view,toneMapped:false}),0,2.02,0.03,g);v.castShadow=v.receiveShadow=false;
     R.sails=group(g,0.235,2.05,0.04);for(let i=0;i<4;i++){const a=mesh(new T.PlaneGeometry(0.045,0.25),new T.MeshBasicMaterial({color:0xfff3df,toneMapped:false,side:T.DoubleSide}),0,0,0,R.sails);a.castShadow=false;a.rotation.z=i*Math.PI/2;a.position.set(-Math.sin(i*Math.PI/2)*0.14,Math.cos(i*Math.PI/2)*0.14,0);}
     R.tick.push(dt=>{R.sails.rotation.z-=dt*0.5;});
     [[-0.79,0.09,1.36],[0.79,0.09,1.36],[0,0.05,1.2]].forEach(([x,w,h])=>rbox(w,h,0.12,wood,x,1.36,0.06,g,0.02));[1.36,2.62].forEach(y=>rbox(1.68,0.1,0.14,wood,0,y,0.07,g,0.02));rbox(1.5,0.05,0.1,wood,0,1.98,0.06,g,0.015);rbox(1.8,0.07,0.26,wood,0,1.31,0.13,g,0.02);
     const ck=H.canvasTex(64,64,q=>{q.fillStyle='#fff6e6';q.fillRect(0,0,64,64);q.fillStyle='rgba(222,120,92,.45)';q.fillRect(0,0,32,64);q.fillRect(0,0,64,32);});ck.wrapS=ck.wrapT=T.RepeatWrapping;const cm=new T.MeshStandardMaterial({map:ck,roughness:0.95});
     for(let i=0;i<8;i++){const c=cyl(0.12,0.14,0.36,cm,-0.84+i*0.24,2.5,0.17,g,10);c.scale.z=0.5;}[-1,1].forEach(s=>{for(let i=0;i<2;i++){const c=cyl(0.1,0.13,1.3,cm,s*(0.9+i*0.17),1.36,0.15,g,10);c.scale.z=0.55;}});
     // 鈴鐺串
     const n=7,A=new T.Vector3(-1.35,3.32,0.2),B=new T.Vector3(1.25,3.32,0.2),at=t=>{const p=A.clone().lerp(B,t);p.y-=Math.sin(t*Math.PI)*0.2;return p;};
     const cord=mesh(new T.TubeGeometry(new T.CatmullRomCurve3([...Array(13)].map((_,i)=>at(i/12))),32,0.012,5),H.mat(woodD),0,0,0,g);cord.castShadow=false;
     R.bells=[];const cs=[0xffb43a,0xff7f5a,0x5fc4b0],halo=H.canvasTex(64,64,q=>{const k=q.createRadialGradient(32,32,2,32,32,32);k.addColorStop(0,'rgba(255,255,255,.9)');k.addColorStop(0.35,'rgba(255,255,255,.35)');k.addColorStop(1,'rgba(255,255,255,0)');q.fillStyle=k;q.fillRect(0,0,64,64);});
     const bg=new T.LatheGeometry([[0,0.2],[0.035,0.195],[0.06,0.15],[0.075,0.07],[0.11,0]].map(([x,y])=>new T.Vector2(x,y)),16);
     for(let i=0;i<n;i++){const p=at((i+0.5)/n),b=group(g,p.x,p.y,p.z),m=new T.MeshStandardMaterial({color:0xcdbfa6,roughness:0.5,side:T.DoubleSide,emissive:cs[i%3],emissiveIntensity:0});b.scale.setScalar(1.25);mesh(bg,m,0,-0.22,0,b);sph(0.032,gold,0,-0.23,0,b,8);const s=new T.Sprite(new T.SpriteMaterial({map:halo,color:cs[i%3],transparent:true,depthWrite:false,blending:T.AdditiveBlending,opacity:0}));s.position.set(0,-0.12,0.1);s.scale.setScalar(0.62);b.add(s);R.bells.push({g:b,m,s});}   // 亮起來時外面多一圈光暈
     R.bellLight=new T.PointLight(0xffcf80,0,4.5,1.6);R.bellLight.position.set(1.18,2.6,-3.0);S.add(R.bellLight);
     R.tick.push((dt,t)=>R.bells.forEach((b,i)=>{b.g.rotation.z=Math.sin(t*1.3+i*0.8)*0.09;const k=R.lit?0.75+Math.sin(t*1.9+i*1.7)*0.25:0;b.m.emissiveIntensity=k*0.9;b.s.material.opacity=k*0.4;}));
     const hit=mesh(new T.PlaneGeometry(2.7,2.1),new T.MeshBasicMaterial({visible:false}),0,2.35,0.3,g);hit.castShadow=false;spot(R,'bells',g,[1.3,-2.42],0.95,3.45);}

    // 樓中樓小床（右後方）：上面睡覺，下面堆麵粉袋
    {const g=group(S,3.5,0,-2.5);[[-0.92,-1.2],[0.86,-1.2],[-0.92,1.15],[0.86,1.15]].forEach(([x,z])=>rbox(0.13,2.35,0.13,wood,x,0,z,g,0.03));rbox(1.98,0.12,2.55,wood,0,1.62,0,g,0.04);rbox(1.98,0.1,0.08,wood,0,2.12,1.17,g,0.03);rbox(0.08,0.1,2.5,wood,-0.94,2.12,-0.35,g,0.03).scale.z=0.62;
     rbox(1.66,0.2,2.25,cream,0.04,1.74,-0.02,g,0.09);rbox(1.74,0.17,1.35,0xf0b48c,0.04,1.86,0.42,g,0.08);rbox(1.76,0.07,0.28,cream,0.04,1.97,-0.2,g,0.03);{const p=group(g,0.04,2.02,-0.82);croissant(p,0,0,0,3.1,0);}   // 可頌抱枕
     for(let i=0;i<3;i++)rbox(0.24,0.02,0.24,[0xfff0cf,0xd98f7e,0x9fc0a4][i],-0.42+i*0.42,2.02,0.45+(i%2)*0.3,g,0.008);
     // 梯子
     {const l=group(g,-1.16,0,0.62);l.rotation.z=-0.13;[-0.24,0.24].forEach(z=>rbox(0.07,1.95,0.07,woodD,0,0,z,l,0.02));for(let i=0;i<5;i++)rbox(0.07,0.05,0.5,woodD,0,0.28+i*0.34,0,l,0.015);}
     // 麵粉袋
     [[-0.35,0,0.55,0.1],[0.38,0,0.5,-0.2],[0.05,0.5,0.5,0.35],[-0.3,0,-0.35,0]].forEach(([x,y,z,a])=>{const s=group(g,x,y,z,a);const b=sph(0.4,0xf2e8d5,0,0.28,0,s,16);b.scale.set(0.92,0.76,0.7);sph(0.13,0xf2e8d5,0,0.6,0,s,10).scale.set(1.3,0.7,0.8);rbox(0.36,0.17,0.04,0xe3a77c,0,0.2,0.27,s,0.015);});
     R.box(3.5,-2.5,1.05,1.32);R.box(2.3,-1.88,0.12,0.3);}

    // 歪度紀錄表（右前方的黑板）
    {const g=group(S,3.6,0,0.75,-58*DEG),b=group(g,0,0.32,0);b.rotation.x=-0.14;const t=H.canvasTex(320,220,(q,w,h)=>drawChart(q,w,h));rbox(1.62,1.18,0.07,wood,0,0,0,b,0.03);const m=mesh(new T.PlaneGeometry(1.46,1.0),new T.MeshStandardMaterial({map:t,roughness:0.95}),0,0.59,0.041,b);m.castShadow=false;
     [-0.62,0.62].forEach(x=>{rbox(0.08,1.7,0.08,woodD,x,-0.32,-0.03,b,0.02);const l=rbox(0.07,1.5,0.07,woodD,x,0,-0.45,g,0.02);l.rotation.x=0.2;});rbox(1.3,0.05,0.12,wood,0,0.02,0.07,b,0.015);[0,1,2].forEach(i=>cyl(0.02,0.02,0.11,[0xffffff,0xf7dc6a,0xf0a0a0][i],0,0,0,b,8).rotation.set(0,0,Math.PI/2));b.children.slice(-3).forEach((c,i)=>c.position.set(-0.3+i*0.16,0.09,0.09));
     R.box(3.6,0.75,0.5,0.7);spot(R,'chart',g,[2.62,1.3],0.95,2.35);}

    // 揉麵桌：Pip 沒客人時在這裡揉麵。有模型就用鎮上那組，沒有就用木桌
    const host={x:-1.3,z:-0.4,ry:62*DEG,y:0,top:3.25},f=[Math.sin(host.ry),Math.cos(host.ry)],ahead=d=>[host.x+f[0]*d*PS,host.z+f[1]*d*PS];   // 揉麵桌跟著人一起縮小，手才搆得到麵糰
    {const [bx,bz]=ahead(1.0),b=H.prop('prop_pip_kneadingbench_v6');let top=0.675;
     if(b){b.position.set(bx,0,bz);b.rotation.y=host.ry;b.scale.multiplyScalar(PS);b.traverse(o=>{if(o.isMesh)o.castShadow=true;});S.add(b);top*=PS;}
     else{const g=group(S,bx,0,bz,host.ry);g.scale.setScalar(PS);top*=PS;rbox(1.3,0.1,0.66,wood,0,0.575,0,g,0.03);[[-0.52,-0.24],[0.52,-0.24],[-0.52,0.24],[0.52,0.24]].forEach(([x,z])=>rbox(0.09,0.58,0.09,woodD,x,0,z,g,0.02));}
     const [dx,dz]=ahead(0.92);let d=H.prop('prop_pip_dough_v6');if(!d){d=new T.Group();sph(0.24,0xfbf0da,0,0.09,0,d,18).scale.set(1,0.6,1);}{const g=group(S,dx,top,dz);g.scale.setScalar(PS);d.position.set(0,0,0);d.rotation.y=host.ry+0.4;g.add(d);}
     const w=H.prop('prop_pip_flourbowl_v6');if(w){   // 麵粉碗放遠的那一側，才不會擋住麵糰
     w.position.set(bx+f[1]*0.42*PS,top,bz-f[0]*0.42*PS);w.scale.multiplyScalar(PS);S.add(w);}
     R.work={g:b,face:host.ry,clip:'Pip_Knead',top,dough:d,squash:0.18,sq:0,lo:null,hi:null};R.box(bx,bz,0.5*PS,0.6*PS);
     const pl=new T.PointLight(0xffd9a0,8,6.5,1.6);pl.position.set(bx,2.5,bz+0.2);S.add(pl);}

    // 客人的坐墊凳、放點心的小桌
    cyl(0.33,0.35,0.12,peach,1.15,0.42,0.95,S,22);[0,1,2,3].forEach(i=>cyl(0.035,0.045,0.42,woodD,1.15+Math.cos(i*1.57+0.8)*0.22,0,0.95+Math.sin(i*1.57+0.8)*0.22,S,8));
    {const x=1.75,z=-0.35;cyl(0.4,0.4,0.06,wood,x,0.62,z,S,28);cyl(0.05,0.07,0.6,woodD,x,0.03,z,S,10);cyl(0.24,0.28,0.05,woodD,x,0,z,S,20);cyl(0.19,0.15,0.02,0xfffaf0,x-0.1,0.68,z+0.06,S,22);croissant(S,x-0.1,0.7,z+0.06,0.95,0.6);
     cyl(0.075,0.06,0.13,0x7fa58a,x+0.2,0.68,z-0.08,S,16);const c=cyl(0.064,0.064,0.005,0x7a4a30,x+0.2,0.8,z-0.08,S,16);c.castShadow=false;const h=mesh(new T.TorusGeometry(0.045,0.014,6,14),H.mat(0x7fa58a),x+0.28,0.745,z-0.08,S);R.cup=new T.Vector3(x+0.2,0.88,z-0.08);R.box(x,z,0.24,0.24);}
    R.kettle=null;door(R,0xc9805a);

    return Object.assign(R,{host,seat:new T.Vector3(1.15,0,0.95),start:new T.Vector3(-2.45,0,2.1),
      dress(s){this.bookOpen.visible=s.served>=8;this.bookShut.visible=!this.bookOpen.visible;this.tart.visible=s.req>=1;this.poster.visible=s.req>=3;
        this.lit=s.served>=15;this.bellLight.intensity=this.lit?2.2:0;
        drawView(this.view,s,'mill');}});},

  // Vega 家（觀星台裡面）：深藍牆、大圓窗、望遠鏡、星圖、月牙床；窗外的燈塔照「三下、停、兩下」閃
  vega(){
    const R=shell({w:4.4,back:-3.8,front:3.2,h:3.8,wall:0x57618f,panel:0x3d4573,groove:0x6b76a6,trim:0x8a7560,floor:[0x8b7f9c,0x827694,0x9488a6,0x7b6f8e],base:0x5a4c62,bg:0x24273f,light:{hemi:[0xc6d0ff,0x5a5270,1.3],key:[0xd6deff,1.15]}});
    const S=R.scene,{rbox,cyl,sph,mesh}=H,wood=0x9a7a62,woodD=0x5f4a4a,navy=0x3a4378,gold=0xe7c46b,star=glowMat(0xffdf90,0.9);
    decal(S,2.0,2.0,0x3c4578,0.35,0.004,0.35);{const m=mesh(new T.RingGeometry(1.72,1.8,56),H.mat(gold),0.35,0.012,0.35,S);m.rotation.x=-Math.PI/2;m.castShadow=false;for(let i=0;i<8;i++){const a=i*Math.PI/4,d=mesh(new T.CircleGeometry(i%2?0.07:0.13,4),H.mat(gold),0.35+Math.cos(a)*1.4,0.013,0.35+Math.sin(a)*1.4,S);d.rotation.x=-Math.PI/2;d.castShadow=false;}}

    // 大圓窗：夜空、雲海、遠遠的燈塔
    {const g=group(S,0.95,0,-3.8);R.view=H.canvasTex(320,320,()=>{});const v=mesh(new T.CircleGeometry(1.32,48),new T.MeshBasicMaterial({map:R.view,toneMapped:false}),0,2.2,0.03,g);v.castShadow=v.receiveShadow=false;
     mesh(new T.TorusGeometry(1.35,0.11,12,56),H.mat(wood),0,2.2,0.06,g);mesh(new T.TorusGeometry(1.24,0.03,8,56),H.mat(gold),0,2.2,0.1,g);rbox(0.06,2.6,0.06,wood,0,0.9,0.06,g,0.02);rbox(2.6,0.06,0.06,wood,0,2.17,0.06,g,0.02);
     const [b,b2]=[0.05,0.17].map((r,i)=>{const m=mesh(new T.CircleGeometry(r,20),new T.MeshBasicMaterial({color:0xffe9ae,transparent:true,toneMapped:false}),-0.62,1.65,0.045+i*0.003,g);m.castShadow=false;return m;});
     R.tick.push((dt,t)=>{const on=flash(t);b.material.opacity+=((on?1:0.12)-b.material.opacity)*Math.min(1,dt*14);b.scale.setScalar(on?1.35:0.8);b2.material.opacity=Math.max(0,b.material.opacity-0.12)*0.42;});}

    // 望遠鏡：沒有對著星星，對著高台的樓梯
    {const g=group(S,0.95,0,-2.3);[[-0.42,0.3],[0.42,0.3],[0,-0.42]].forEach(([x,z])=>rod(g,[x,0,z],[0,1.25,0],0.045,0.035,woodD,8));sph(0.1,gold,0,1.27,0,g,12);
     const d=[0.78,-0.16,-0.42],at=k=>[d[0]*k,1.42+d[1]*k,d[2]*k];rod(g,at(-0.75),at(-0.1),0.09,0.11,0x4d5a96,18);rod(g,at(-0.12),at(0.95),0.13,0.17,0x5c6aac,20);[-0.78,-0.12,0.35,0.95].forEach(k=>rod(g,at(k-0.03),at(k+0.03),k<-0.5?0.1:0.185,k<-0.5?0.1:0.185,gold,20));rod(g,at(-0.95),at(-0.78),0.055,0.06,0x2f3350,12);
     R.box(0.95,-2.3,0.42,0.42);spot(R,'scope',g,[1.9,-1.6],0.95,2.35);}

    // 星圖和下面的矮書架
    {const g=group(S,-2.05,0,-3.8);rbox(2.06,1.46,0.06,wood,0,1.5,0.04,g,0.03);R.map=pic(g,drawStarmap,1.9,1.3,0,2.23,0.08,{lit:true});g.traverse(o=>{o.userData.spot='starmap';});
     const b=group(S,-2.05,0,-3.48);rbox(2.2,0.07,0.5,wood,0,0.88,0,b,0.02);rbox(2.2,0.07,0.5,wood,0,0.02,0,b,0.02);[-1.06,0,1.06].forEach(x=>rbox(0.07,0.88,0.48,wood,x,0,0,b,0.02));const cs=[0x7079b5,0x8f93c9,0xb5a0c8,0x4d5a96,0xd8c48a,0x6f8fb0];for(let i=0;i<21;i++){if(i%9===5)continue;const h=0.5+(i%4)*0.06;rbox(0.075,h,0.3,cs[(i*5)%6],-0.97+i*0.097,0.09,0,b,0.012);}
     [[-0.85,0.13],[-0.62,0.09]].forEach(([x,r])=>{sph(r,star,x,0.95+r,0.02,b,14).castShadow=false;});{const gl=group(b,0.72,0.95,0);cyl(0.12,0.14,0.04,gold,0,0,0,gl,16);sph(0.17,navy,0,0.25,0,gl,18);const t=mesh(new T.TorusGeometry(0.2,0.014,6,28),H.mat(gold),0,0.25,0,gl);t.rotation.set(0.4,0.3,0);}
     R.box(-2.05,-3.48,1.15,0.3);const s=group(S,-2.05,0,-3.7);spot(R,'starmap',s,[-2.05,-2.5],1.0,3.15);}

    // 燈塔觀察筆記：靠左牆的小書桌
    {const g=group(S,-3.98,0,-0.5,Math.PI/2);rbox(1.5,0.08,0.62,wood,0,0.84,0,g,0.03);[[-0.66,-0.22],[0.66,-0.22],[-0.66,0.22],[0.66,0.22]].forEach(([x,z])=>rbox(0.08,0.84,0.08,woodD,x,0,z,g,0.02));const n=group(g,0.1,0.92,0.08,0.1);[-1,1].forEach(s=>{rbox(0.25,0.03,0.34,navy,s*0.13,0,0,n,0.01);rbox(0.235,0.015,0.31,0xfffaf0,s*0.125,0.03,0,n,0.005);for(let i=0;i<5;i++)rbox(0.12+(i*7%4)*0.02,0.004,0.012,0x6a6f9c,s*0.125,0.045,-0.11+i*0.055,n,0.001).castShadow=false;});
     cyl(0.05,0.07,0.1,navy,-0.45,0.92,-0.08,g,12);{const f=sph(0.045,0xdfe4ff,-0.41,1.17,-0.08,g,10);f.scale.set(0.5,3.4,0.18);f.rotation.z=-0.3;}cyl(0.1,0.12,0.04,gold,0.52,0.92,-0.1,g,14);cyl(0.016,0.016,0.3,gold,0.52,0.95,-0.1,g,6);mesh(new T.CylinderGeometry(0.09,0.18,0.18,18),glowMat(0xffd9a0,0.8),0.52,1.32,-0.1,g).castShadow=false;
     lamp(R,0xffcf94,3,4.5,-3.4,1.6,-0.9);R.box(-3.98,-0.5,0.34,0.78);spot(R,'log',n,[-3.05,-0.5],0.9,1.75);}

    // 月牙床（右後方），上面垂著星星吊飾
    {const g=group(S,3.42,0,-1.95);rbox(1.6,0.34,2.6,woodD,0,0.08,0,g,0.1);rbox(1.46,0.24,2.44,0xe9ecf8,0,0.4,0,g,0.1);rbox(1.56,0.2,1.65,0x5c6aac,0,0.52,0.4,g,0.09);rbox(1.58,0.08,0.3,0xe9ecf8,0,0.66,-0.34,g,0.04);{const p=sph(0.4,0xf4f5ff,0,0.76,-0.9,g,18);p.scale.set(1.3,0.42,0.7);}
     [[-0.4,0.25],[0.2,0.6],[0.5,0.1],[-0.15,0.95]].forEach(([x,z],i)=>{const m=mesh(new T.CircleGeometry(0.07,5),H.mat(gold),x,0.727,z,g);m.rotation.set(-Math.PI/2,0,i);m.castShadow=false;});
     const mo=mesh(new T.ExtrudeGeometry((()=>{const s=new T.Shape();s.absarc(0,0,0.82,0.75,Math.PI*2-0.75,false);s.absarc(0.42,0,0.7,Math.PI*2-1.0,1.0,true);return s;})(),{depth:0.1,bevelEnabled:true,bevelSize:0.03,bevelThickness:0.03,bevelSegments:2,curveSegments:28}),glowMat(0xf0cf80,0.35),-0.05,1.25,-1.5,g);mo.rotation.z=-0.5;
     const h=group(S,3.2,3.55,-1.5);cyl(0.012,0.012,0.3,gold,0,0,0,h,5);const ar=group(h,0,0,0);[0,1].forEach(i=>{const r=rbox(1.3,0.025,0.025,gold,0,0,0,ar,0.01);r.rotation.y=i*Math.PI/2;});[[0.62,0,0.75],[-0.62,0,0.5],[0,0.62,0.62],[0,-0.62,0.9]].forEach(([x,z,l])=>{cyl(0.006,0.006,l,0xcfd6ff,x,-l,z,ar,4);mesh(new T.OctahedronGeometry(0.1,0),star,x,-l-0.08,z,ar).castShadow=false;});R.tick.push(dt=>{ar.rotation.y+=dt*0.25;});
     R.box(3.42,-1.95,0.82,1.36);}

    // 右前方的小櫃子：舊名牌，跟她夠熟之前蓋著布
    {const g=group(S,3.92,0,0.9,-Math.PI/2);rbox(1.35,0.9,0.62,wood,0,0.06,0,g,0.05);rbox(1.45,0.07,0.7,woodD,0,0.94,0,g,0.03);[0.16,0.52].forEach(y=>{rbox(1.16,0.3,0.05,0x8a6c58,0,y,0.3,g,0.03);sph(0.04,gold,0,y+0.15,0.35,g,8);});const p=group(g,-0.1,1.01,0.02,0.55);
     R.plate=group(p,0,0,0);{const t=H.canvasTex(300,190,q=>{q.fillStyle='#efe6d2';q.fillRect(0,0,300,190);q.strokeStyle='#a98a5c';q.lineWidth=10;q.strokeRect(8,8,284,174);TXT(q,'Null',150,76,44,'#b3aca0');q.strokeStyle='#8f887c';q.lineWidth=6;q.beginPath();q.moveTo(92,62);q.lineTo(210,58);q.stroke();'Vega'.split('').forEach((c,i)=>TXT(q,c,98+i*36,148,52,['#6f9a7c','#5f7fc0','#dd8058','#e0ab36'][i]));});rbox(0.74,0.5,0.05,wood,0,0,-0.03,R.plate,0.02);mesh(new T.PlaneGeometry(0.68,0.44),new T.MeshStandardMaterial({map:t,roughness:0.9}),0,0.25,0.0,R.plate).castShadow=false;R.plate.rotation.x=-0.15;}
     R.cloth=group(p,0,0,0);{rbox(0.78,0.46,0.16,0x8f93c9,0,0,-0.03,R.cloth,0.08);rbox(0.92,0.06,0.34,0x8f93c9,0,0,-0.03,R.cloth,0.03);}
     cyl(0.07,0.09,0.24,0x7fa7c6,0.48,1.01,0,g,14);[0,1,2].forEach(i=>{cyl(0.01,0.01,0.3,0x7a9a6c,0.48+(i-1)*0.05,1.2,0,g,5);mesh(new T.OctahedronGeometry(0.06,0),star,0.48+(i-1)*0.09,1.52+(i%2)*0.07,0,g).castShadow=false;});
     R.box(3.92,0.9,0.36,0.74);spot(R,'plate',p,[2.98,1.05],0.9,2.1);}

    // 客人的坐墊、小桌、吊在上面的月亮燈
    {const c=sph(0.46,0x8f93c9,1.45,0.17,0.95,S,20);c.scale.set(1,0.4,1);sph(0.05,gold,1.45,0.36,0.95,S,8).scale.y=0.5;}sideTable(R,2.5,0.05,wood,0x8f93c9,0xf6f0dc);
    {const m=glowMat(0xffeec0,0.95);cyl(0.01,0.01,0.6,gold,-3.75,3.2,-3.1,S,5);sph(0.25,m,-3.75,3.0,-3.1,S,20).castShadow=false;lamp(R,0xffe2ac,9,7.5,-0.6,2.9,-0.6);lamp(R,0xa8b6ff,5,6,1.2,2.4,-2.6);}
    door(R,0x7a80bd);
    return Object.assign(R,{host:{x:-0.35,z:-1.0,ry:146*DEG,y:0,top:3.15},work:{face:146*DEG},seat:new T.Vector3(1.45,0,0.95),start:new T.Vector3(-2.45,0,2.1),
      dress(s){this.map.draw(s);this.plate.visible=s.served>=8;this.cloth.visible=!this.plate.visible;drawNight(this.view,s);}});},

  // Juno 家（畫室）：大畫架、顏料架、晾著的素描，到處都是顏料
  juno(){
    const R=shell({w:4.5,back:-3.8,front:3.2,h:3.6,wall:0xfaf2e2,panel:0xf0e0c8,groove:0xd98f7e,trim:0xb98a62,floor:[0xe0c49a,0xd8ba8e,0xe6cca4,0xd2b286],bg:0x5a4a52});
    const S=R.scene,{rbox,cyl,sph,mesh}=H,wood=0xb98a5e,woodD=0x7a5438,cream=0xf7efdf,pc=[0xe58f8f,0x8fb8e0,0xf7d46a,0x9cc57a,0xc7a2e0,0xf2a65a];
    // 地上和牆上的顏料點點
    for(let i=0;i<26;i++){const a=i*2.4,r=0.5+(i%7)*0.32;decal(S,0.05+(i%4)*0.035,0.05+(i%3)*0.03,pc[i%6],-0.9+Math.cos(a)*r,0.006+i*0.0004,-0.9+Math.sin(a)*r*0.9);}
    for(let i=0;i<15;i++){const m=mesh(new T.CircleGeometry(0.05+(i*7%4)*0.03,16),H.mat(pc[i%6]),-1.7+((i*53)%40)/40*3.0,1.2+((i*37)%20)/20*1.9,-3.785,S);m.castShadow=false;}
    {const g=group(S,1.35,0,0.7);decal(g,1.25,1.0,0xf0b9a6,0,0.004,0);decal(g,0.95,0.74,0xfaf0e0,0,0.012,0);}

    // 大窗（看得到花田）和窗台上的小盆栽
    {const g=group(S,-3.0,0,-3.8);R.view=H.canvasTex(256,256,()=>{});const v=mesh(new T.PlaneGeometry(1.8,1.8),new T.MeshBasicMaterial({map:R.view,toneMapped:false}),0,2.15,0.03,g);v.castShadow=v.receiveShadow=false;[[-0.95],[0],[0.95]].forEach(([x])=>rbox(x?0.1:0.05,1.95,0.12,wood,x,1.18,0.06,g,0.02));[1.2,2.13,3.05].forEach((y,i)=>rbox(1.98,i===1?0.05:0.1,0.12,wood,0,y,0.06,g,0.02));rbox(2.1,0.08,0.4,wood,0,1.12,0.18,g,0.02);
     [[-0.6,0xe58f8f],[0.62,0x8fb8e0]].forEach(([x,c],i)=>{cyl(0.12,0.09,0.18,c,x,1.2,0.2,g,14);for(let k=0;k<6;k++)sph(0.07,k%2?0x86a878:0x9fc58d,x+Math.cos(k)*0.09,1.44+(k%3)*0.05,0.2+Math.sin(k)*0.07,g,8);});}

    // 大畫：「全鎮的人都在」
    {const g=group(S,0.0,0,-2.45,-0.1);[-0.62,0.62].forEach(x=>rod(g,[x*1.15,0,0.12],[x*0.35,2.75,-0.12],0.045,0.04,wood,8));rod(g,[0,0,-0.75],[0,2.55,-0.14],0.04,0.035,wood,8);rbox(2.0,0.07,0.22,wood,0,0.74,0.1,g,0.02);
     const c=group(g,0,0.8,0.06);c.rotation.x=-0.07;rbox(2.02,1.42,0.06,0xeadcc2,0,0,0,c,0.02);R.big=pic(c,drawTown,1.92,1.32,0,0.71,0.036);R.box(0,-2.45,0.75,0.4);spot(R,'town',g,[0.85,-1.45],0.95,2.95);}
    // 小凳上的靜物和顏料罐
    {const x=-2.15,z=-2.5;stool(S,x,z,0xf7d46a);cyl(0.1,0.13,0.3,0x8fb8e0,x-0.06,0.54,z,S,16);[0,1,2,3].forEach(i=>{cyl(0.01,0.01,0.26,0x7a9a6c,x-0.06+Math.cos(i*1.6)*0.05,0.8,z+Math.sin(i*1.6)*0.05,S,5);sph(0.08,pc[i],x-0.06+Math.cos(i*1.6)*0.12,1.08+(i%2)*0.07,z+Math.sin(i*1.6)*0.12,S,10);});const l=sph(0.09,0xf2d24a,x+0.2,0.62,z+0.1,S,12);l.scale.x=1.25;R.box(x,z,0.3,0.3);}
    pc.forEach((c,i)=>cyl(0.1,0.1,0.17,c,-0.95+(i%3)*0.23-(i>2?0.1:0),0,-2.75+(i>2?0.24:0),S,14));

    // 顏料架：最下面一格原本空著，之後放「跑腿粉」
    {const g=group(S,2.35,0,-3.56);[-0.92,0.92].forEach(x=>rbox(0.07,2.3,0.42,wood,x,0,0,g,0.02));rbox(1.84,2.25,0.04,0xf3e4cc,0,0,-0.18,g,0.01);const jar=(x,y,c,k=1)=>{cyl(0.085*k,0.085*k,0.2*k,c,x,y,0.02,g,14);cyl(0.09*k,0.09*k,0.04,cream,x,y+0.2*k,0.02,g,14);};
     [0.1,0.66,1.2,1.74,2.26].forEach((y,r)=>{rbox(1.84,0.06,0.42,wood,0,y,0,g,0.015);if(r===0||r===4)return;for(let i=0;i<7;i++){const h=(i*0.11+r*0.05)%1;jar(-0.72+i*0.24,y+0.06,new T.Color().setHSL(h,0.55,[0,0.72,0.62,0.5][r]).getHex());}});
     [-0.6,-0.36].forEach((x,i)=>jar(x,0.16,[0xfffaf0,0xd8d2c4][i]));rbox(0.36,0.15,0.03,0xfffaf0,0.32,0.18,0.21,g,0.006);R.pink=group(g,0.32,0.36,0.04);{cyl(0.13,0.13,0.26,0xf3a6b4,0,-0.2,0,R.pink,18);cyl(0.14,0.14,0.05,cream,0,0.06,0,R.pink,18);sph(0.05,0xf7d46a,0,0.13,0,R.pink,8);}
     [0,1,2].forEach(i=>{const b=cyl(0.09,0.07,0.2,[0x8fb8e0,0xe58f8f,0x9cc57a][i],-0.6+i*0.55,2.32,0,g,14);for(let k=0;k<4;k++){const t=cyl(0.012,0.012,0.34,woodD,b.position.x-0.045+k*0.03,2.42,(k%2)*0.04,g,5);t.rotation.z=(k-1.5)*0.12;}});
     R.box(2.35,-3.56,0.98,0.26);spot(R,'paint',g,[2.35,-2.5],0.95,3.0);}
    // 晾著的素描
    {const A=[-1.95,3.32],B=[1.3,3.3];const c=mesh(new T.TubeGeometry(new T.CatmullRomCurve3([...Array(9)].map((_,i)=>new T.Vector3(A[0]+(B[0]-A[0])*i/8,A[1]-Math.sin(i/8*Math.PI)*0.16,-3.62))),20,0.01,4),H.mat(woodD),0,0,0,S);c.castShadow=false;['mori','pip','vega','鴿子'].forEach((id,i)=>{const t=H.canvasTex(120,150,q=>{q.fillStyle='#fffaf0';q.fillRect(0,0,120,150);if(i<3)ghost2d(q,60,124,2.1,id);else PIGEON(q,58,98,2.3);}),k=group(S,-1.45+i*0.76,3.18-Math.sin((i+0.7)/4*Math.PI)*0.12,-3.6);const m=mesh(new T.PlaneGeometry(0.44,0.55),new T.MeshStandardMaterial({map:t,side:T.DoubleSide,roughness:0.95}),0,-0.28,0,k);m.castShadow=false;rbox(0.04,0.09,0.03,pc[i],0,-0.05,0.01,k,0.01);R.tick.push((dt,tm)=>{k.rotation.z=Math.sin(tm*1.1+i)*0.05;});});}

    // 素描本：左牆邊的矮櫃上
    {const g=group(S,-4.05,0,-0.55,Math.PI/2);rbox(1.75,0.78,0.62,0xf0d9b8,0,0.05,0,g,0.04);rbox(1.85,0.07,0.7,wood,0,0.82,0,g,0.03);[0.14,0.36,0.58].forEach((y,i)=>{rbox(1.58,0.18,0.04,[0xe9b3a4,0xb8d2ea,0xf3e0a0][i],0,y,0.31,g,0.02);[-0.35,0.35].forEach(x=>sph(0.03,0xe7c46b,x,y+0.09,0.35,g,8));});
     const b=group(g,0.12,0.9,0.02,0.12);const t=H.canvasTex(260,170,q=>{q.fillStyle='#fffaf0';q.fillRect(0,0,260,170);q.fillStyle='#e6dac2';q.fillRect(128,0,4,170);[['mori',36,92],['pip',92,150],['vega',166,96]].forEach(([id,x,y])=>ghost2d(q,x,y,1.35,id));[[212,86],[232,150],[180,152]].forEach(([x,y])=>PIGEON(q,x,y,0.95));});rbox(0.74,0.04,0.48,0x6f5a4a,0,0,0,b,0.01);const m=mesh(new T.PlaneGeometry(0.7,0.45),new T.MeshStandardMaterial({map:t,roughness:0.95}),0,0.045,0,b);m.rotation.x=-Math.PI/2;m.castShadow=false;
     cyl(0.09,0.09,0.22,0xc7a2e0,-0.62,0.89,-0.05,g,14);for(let k=0;k<5;k++){const s=cyl(0.012,0.012,0.36,k%2?woodD:0xd9b27a,-0.66+k*0.02,1.02,-0.07+k%2*0.05,g,5);s.rotation.z=(k-2)*0.13;}
     {const p=mesh(new T.CylinderGeometry(0.2,0.2,0.025,24),H.mat(0xd9b27a),0.68,0.9,0.08,g);p.scale.x=1.2;pc.forEach((c,i)=>sph(0.035,c,0.68+Math.cos(i)*0.13,0.92,0.08+Math.sin(i)*0.11,g,8).scale.y=0.4);}
     R.box(-4.05,-0.55,0.36,0.92);spot(R,'sketch',b,[-3.1,-0.55],0.95,1.8);}
    // 小床（右邊）
    {const g=group(S,3.6,0,-1.35);rbox(1.45,0.32,2.2,wood,0,0.08,0,g,0.08);rbox(1.36,0.24,2.06,cream,0,0.38,0,g,0.1);rbox(1.46,0.18,1.35,0xe9a08f,0,0.5,0.36,g,0.08);for(let i=0;i<9;i++)rbox(0.34,0.015,0.34,pc[(i*5)%6],-0.4+(i%3)*0.4,0.678,0.0+(i/3|0)*0.4,g,0.006).castShadow=false;const p=sph(0.38,0xfffaf0,0,0.72,-0.72,g,18);p.scale.set(1.3,0.42,0.65);R.box(3.6,-1.35,0.76,1.16);}

    // 畫著小泡的那張畫：先背對著放，熟了才轉過來
    {const g=group(S,3.72,0,0.95,-60*DEG);[-0.4,0.4].forEach(x=>rod(g,[x*1.2,0,0.16],[x*0.4,1.85,-0.1],0.035,0.03,wood,8));rod(g,[0,0,-0.6],[0,1.75,-0.12],0.03,0.03,wood,8);rbox(1.3,0.05,0.16,wood,0,0.56,0.12,g,0.02);const c=group(g,0,0.61,0.08);c.rotation.x=-0.12;rbox(1.24,0.88,0.05,0xeadcc2,0,0,0,c,0.015);R.you=pic(c,(q,w,h,s)=>(s.served>=12?drawCanvas:drawPortrait)(q,w,h),1.16,0.8,0,0.44,0.032);   // 滿 12 杯後畫像搬到咖啡店門口，這裡換新畫布
     
     R.turned=group(c,0,0,0.03);{rbox(1.24,0.88,0.03,0xd9c6a4,0,0,0,R.turned,0.01);[-0.56,0.56].forEach(x=>rbox(0.09,0.88,0.05,wood,x,0,0.02,R.turned,0.01));[0.02,0.4,0.79].forEach(y=>rbox(1.24,0.08,0.05,wood,0,y,0.02,R.turned,0.01));}
     R.box(3.72,0.95,0.45,0.5);spot(R,'portrait',g,[2.8,1.3],0.9,2.2);}
    stool(S,1.25,0.95,0xe58f8f);sideTable(R,2.0,-0.2,wood,0xf7d46a,0x9ab87a);
    lamp(R,0xffe0b0,9,8,0.6,2.8,0.2);lamp(R,0xffc8a0,5,5,-2.6,2.0,-2.4);door(R,0x8bb174);
    return Object.assign(R,{host:{x:-1.35,z:-1.2,ry:128*DEG,y:0,top:3.15},work:{face:128*DEG},seat:new T.Vector3(1.25,0,0.95),start:new T.Vector3(-2.45,0,2.1),
      dress(s){this.big.draw(s);this.you.draw(s);this.turned.visible=s.served<8;this.pink.visible=s.req>=1;drawView(this.view,s,'field');}});},

  // Lulu 家（小夜燈屋）：像住在燈罩裡，被子帳篷、一盞一盞的小夜燈；送越多杯，架上的燈越多
  lulu(){
    const R=shell({w:4.0,back:-3.5,front:3.2,h:3.2,wall:0xf5e3b2,panel:0xe2c98e,groove:0xf9efcf,trim:0xb08d5c,floor:[0xa08c86,0x978380,0xa9968e,0x8f7b78],base:0x6f5a58,bg:0x2e2c40,light:{hemi:[0xffe9c4,0x6a5e7c,0.95],key:[0xffe0b4,0.75]}});
    const S=R.scene,{rbox,cyl,sph,mesh}=H,wood=0xb08d62,woodD=0x7a5f50,cream=0xfbf4e2,mint=0xb9d8ae,pink=0xf3c2cc,warm=(i=1)=>glowMat(0xffdc94,i);
    [[0.25,0.3,1.7],[-1.0,0.55,0.95],[1.55,0.45,1.0],[-0.3,-0.65,0.95],[0.9,-0.6,1.0],[0.3,1.15,0.95]].forEach(([x,z,r],i)=>decal(S,r,r,0xeef0dc,x,0.003+i*0.0015,z));
    // 像燈罩一樣的直條
    for(let i=0;i<9;i++)rbox(0.05,2.05,0.03,0xfff3cf,-3.6+i*0.9,1.1,-3.48,S,0.01).castShadow=false;

    // 被子帳篷：裡面有枕頭和小燈
    {const g=group(S,-1.85,0,-2.35,0.14),H0=1.85,B=1.05,L=Math.hypot(H0,B),a=Math.atan2(B,H0),q1=H.canvasTex(128,128,q=>{q.fillStyle='#e7dcf0';q.fillRect(0,0,128,128);q.fillStyle='#fff6d8';[[24,28],[86,20],[58,66],[108,82],[22,98],[78,112]].forEach(([x,y],i)=>{q.beginPath();for(let j=0;j<10;j++){const r=j%2?3:7,t=j*Math.PI/5+i;q.lineTo(x+Math.cos(t)*r,y+Math.sin(t)*r);}q.fill();});});q1.wrapS=q1.wrapT=T.RepeatWrapping;q1.repeat.set(1.5,1.5);const cloth=new T.MeshStandardMaterial({map:q1,roughness:0.95,side:T.DoubleSide});
     [-1,1].forEach(s=>{const m=mesh(new T.BoxGeometry(0.05,L+0.12,1.95),cloth,s*B/2,H0/2,0,g);m.rotation.z=s*a;[-0.97,0.97].forEach(z=>rod(g,[s*(B+0.06),0,z],[-s*0.1,H0+0.18,z],0.03,0.03,wood,8));});
     {const t=new T.Shape();t.moveTo(-B,0);t.lineTo(0,H0);t.lineTo(B,0);const m=mesh(new T.ShapeGeometry(t),new T.MeshStandardMaterial({color:0xcdbfe0,roughness:0.95,side:T.DoubleSide}),0,0,-0.95,g);m.castShadow=false;}
     rbox(1.75,0.16,1.85,0xf7e3e6,0,0,0.05,g,0.08);[[-0.42,0xfffaf0]].forEach(([x,c])=>{const p=sph(0.34,c,x,0.3,-0.5,g,16);p.scale.set(1.1,0.55,0.75);});R.pillow=group(g,0.42,0.3,-0.45);{const p=sph(0.34,mint,0,0,0,R.pillow,16);p.scale.set(1.1,0.55,0.75);rbox(0.2,0.13,0.01,0xfffaf0,0.05,0.03,0.28,R.pillow,0.004).rotation.x=-0.2;}
     for(let i=0;i<11;i++){const t=i/10,s=t<0.5?-1:1,k=Math.abs(t-0.5)*2;sph(0.05,glowMat([0xffdc94,0xffb7c4,0xb6efd2][i%3],1.1),s*(B+0.03)*k,H0*(1-k)+0.06,1.0,g,10).castShadow=false;}
     sph(0.13,warm(1.1),0.0,1.15,-0.3,g,14).castShadow=false;lamp(R,0xffcf8c,5,3.6,-1.8,1.0,-1.9);R.box(-1.85,-2.35,1.1,0.95);spot(R,'fort',g,[-2.1,-0.76],0.95,2.35);}

    // 舊的小夜燈（她出生的地方）
    {const x=0.85,z=-2.95;cyl(0.42,0.42,0.06,wood,x,0.7,z,S,26);cyl(0.05,0.07,0.68,woodD,x,0.03,z,S,10);cyl(0.24,0.28,0.05,woodD,x,0,z,S,20);const gs=group(S,x,0.76,z),g=R.oldLamp=group(gs,0,0,0);cyl(0.11,0.14,0.06,0xc9a45c,0,0,0,g,16);cyl(0.05,0.07,0.2,cream,0,0.06,0,g,12);const m=glowMat(0xffd590,1.15);const s=mesh(new T.SphereGeometry(0.27,24,12,0,Math.PI*2,0,Math.PI/2),m,0,0.24,0,g);s.castShadow=false;cyl(0.27,0.27,0.02,0xe8b86a,0,0.23,0,g,24);[[0.13,0.38,0.18,0.5],[-0.15,0.36,0.17,-0.4]].forEach(([a,b,c,r])=>{const k=rbox(0.11,0.09,0.02,0xf3c2cc,a,b,c,g,0.006);k.rotation.set(-0.7,a*3,r);});
     const l=lamp(R,0xffcf86,6,5,x,1.5,z+0.4);R.tick.push((dt,t)=>{const k=0.9+Math.sin(t*1.4)*0.1-(Math.sin(t*0.37)>0.985?0.4:0);m.emissiveIntensity=1.15*k;l.intensity=g.visible?6*k:0;});R.box(x,z,0.34,0.34);cyl(0.15,0.15,0.004,0x9a7a55,0,0.001,0,gs,24).castShadow=false;spot(R,'nightlight',gs,[0.85,-2.0],0.85,1.85);}
    // 小夜燈架：一開始兩盞，送越多杯越多
    {const g=group(S,1.5,0,-3.4);rbox(3.2,0.07,0.34,wood,0.4,2.2,0.05,g,0.02);[-1.0,1.8].forEach(x=>rbox(0.07,0.2,0.24,woodD,x,2.02,0,g,0.02));R.lamps=[];for(let i=0;i<8;i++){const k=group(g,-0.95+i*0.385,2.27,0.06),c=[0xffdc94,0xffb7c4,0xb6efd2,0xc4ccff][i%4],m=glowMat(c,1);cyl(0.055,0.07,0.05,0xc9a45c,0,0,0,k,12);
       if(i%4===0)sph(0.12,m,0,0.16,0,k,14).castShadow=false;else if(i%4===1)mesh(new T.CylinderGeometry(0.07,0.14,0.2,14),m,0,0.2,0,k).castShadow=false;else if(i%4===2){cyl(0.03,0.04,0.12,cream,0,0.05,0,k,8);mesh(new T.SphereGeometry(0.14,16,8,0,Math.PI*2,0,Math.PI/2),m,0,0.16,0,k).castShadow=false;}else mesh(new T.OctahedronGeometry(0.13,0),m,0,0.19,0,k).castShadow=false;R.lamps.push(k);}
     R.shelfLight=lamp(R,0xffd9a0,2,5,2.0,2.5,-2.5);}
    // 圓窗，窗簾拉開一半，看得到一顆不太亮的星星
    {const g=group(S,2.75,0,-3.5);R.view=H.canvasTex(128,128,()=>{});mesh(new T.CircleGeometry(0.42,30),new T.MeshBasicMaterial({map:R.view,toneMapped:false}),0,1.62,0.055,g).castShadow=false;mesh(new T.TorusGeometry(0.44,0.06,10,36),H.mat(wood),0,1.62,0.07,g);for(let i=0;i<3;i++){const c=cyl(0.09,0.11,0.98,pink,0.13+i*0.17,1.12,0.14,g,10);c.scale.z=0.5;}}

    // 戳了星星小洞的燈罩：Vega 教她認的星星，熟了之後會投到牆上
    {const g=group(S,3.05,0,-1.25);cyl(0.24,0.27,0.06,woodD,0,0,0,g,20);cyl(0.03,0.03,1.35,woodD,0,0.04,0,g,8);const t=R.shade=H.canvasTex(256,128,()=>{});const s=mesh(new T.CylinderGeometry(0.24,0.42,0.5,26,1,true),new T.MeshStandardMaterial({map:t,emissiveMap:t,emissive:0xffffff,emissiveIntensity:0.85,side:T.DoubleSide,roughness:0.8}),0,1.55,0,g);s.castShadow=false;
     R.stars=group(S,0,0,0);const ms=[0,1,2].map(()=>new T.MeshBasicMaterial({color:0xfff0c0,transparent:true,opacity:0.7,toneMapped:false,depthWrite:false}));for(let i=0;i<30;i++){const r=i===7?0.035:0.03+(i%4)*0.018,m=mesh(new T.CircleGeometry(r,i%3?5:12),ms[i%3],-3.4+((i*47)%68)/10,1.55+((i*29)%16)/10,-3.465,R.stars);m.castShadow=false;if(i%3===0){m.position.set(3.985,1.5+((i*31)%16)/10,-3+((i*23)%50)/10);m.rotation.y=-Math.PI/2;}}
     R.tick.push((dt,tm)=>ms.forEach((m,i)=>{m.opacity=0.55+Math.sin(tm*0.9+i*2.1)*0.3;}));lamp(R,0xffe2ae,4,5,2.8,1.9,-1.0);R.box(3.05,-1.25,0.26,0.26);spot(R,'starlamp',g,[2.5,-0.2],0.85,2.3);}

    // 打招呼練習表：夾在小畫架上
    {const g=group(S,3.4,0,1.25,-56*DEG);[-0.36,0.36].forEach(x=>rod(g,[x*1.25,0,0.14],[x*0.5,1.6,-0.08],0.03,0.028,wood,8));rod(g,[0,0,-0.5],[0,1.5,-0.1],0.028,0.028,wood,8);rbox(1.1,0.05,0.14,wood,0,0.55,0.11,g,0.02);const c=group(g,0,0.6,0.07);c.rotation.x=-0.12;rbox(1.12,0.8,0.04,0xc9b58c,0,0,0,c,0.015);R.sheet=pic(c,drawPractice,1.04,0.72,0,0.4,0.028);rbox(0.2,0.07,0.05,0xc9a45c,0,0.76,0.03,c,0.015);R.box(3.4,1.25,0.4,0.45);spot(R,'practice',g,[2.42,1.5],0.85,1.95);}
    // 客人的新坐墊、小桌
    {const c=sph(0.48,mint,1.35,0.18,0.95,S,20);c.scale.set(1,0.42,1);sph(0.05,cream,1.35,0.38,0.95,S,8).scale.y=0.5;}sideTable(R,1.75,-0.45,wood,0xf3c2cc,0x7a4a30);
    // 左牆邊：一籃毛線、收好的毯子
    {const x=-3.55,z=-0.3;rbox(0.6,0.5,1.0,wood,x,0,z,S,0.05);[0xe7dcf0,0xf3c2cc,0xb9d8ae].forEach((c,i)=>rbox(0.54,0.13,0.86-i*0.06,c,x,0.5+i*0.13,z,S,0.06));cyl(0.26,0.2,0.3,0xc79a5e,x+0.02,0,z+0.95,S,18);[[0,0,0xf3c2cc],[0.12,0.08,0xffe2a0],[-0.1,0.09,0xb6cfe8]].forEach(([a,b,c])=>sph(0.14,c,x+a,0.36,z+0.95+b,S,12));R.box(x,z,0.32,0.52);R.box(x,z+0.95,0.22,0.24);}
    lamp(R,0xffdca4,7,7,0.4,2.7,0.5);door(R,0x6f7fa8);
    return Object.assign(R,{host:{x:-0.8,z:-0.1,ry:58*DEG,y:0,top:2.7},work:{face:215*DEG},seat:new T.Vector3(1.35,0,0.95),start:new T.Vector3(-2.2,0,2.1),
      dress(s){this.oldLamp.visible=!s.lampOut;const n=Math.min(8,2+Math.floor(s.served/2));this.lamps.forEach((l,i)=>{l.visible=i<n;});this.shelfLight.intensity=0.8+n*0.35;this.pillow.visible=s.served>=8;this.stars.visible=s.served>=8;this.sheet.draw(s);
        {const q=this.shade.image.getContext('2d');q.fillStyle='#6b70a6';q.fillRect(0,0,256,128);for(let i=0;i<(s.served>=8?48:9);i++){q.fillStyle='#ffe9b0';q.beginPath();q.arc((i*61)%256,(i*37)%116+6,2.2+(i%4)*1.1,0,7);q.fill();}this.shade.needsUpdate=true;}
        const q=this.view.image.getContext('2d');q.fillStyle=grad(q,0,128,'#343a6b','#8f84ad');q.fillRect(0,0,128,128);q.fillStyle='#fff3cf';q.beginPath();q.arc(44,46,5,0,7);q.fill();q.fillStyle='rgba(255,243,207,.25)';q.beginPath();q.arc(44,46,12,0,7);q.fill();[[80,26],[24,84],[70,90]].forEach(([x,y])=>{q.fillStyle='rgba(255,243,207,.5)';q.beginPath();q.arc(x,y,1.6,0,7);q.fill();});this.view.needsUpdate=true;}});},

  // Pom 家（郵局後面）：信件格、送信地圖、包裹堆、睡在郵袋上，時鐘走得特別快
  pom(){
    const R=shell({w:4.5,back:-3.8,front:3.2,h:3.4,wall:0xf1eee2,panel:0x86aac6,groove:0x6489a6,trim:0x9a6f4a,floor:[0xcda274,0xc4996c,0xd4ab7e,0xba8f62],bg:0x454c5c});
    const S=R.scene,{rbox,cyl,sph,mesh}=H,wood=0xb08258,woodD=0x7a5438,cream=0xfaf4e6,blue=0x5a86a8,red=0xd0604f,gold=0xe7c46b,kraft=[0xc9a77a,0xb98d5e,0xd4b48a];
    const parcel=(x,y,z,w,h,d,r=0)=>{const g=group(S,x,y,z,r);rbox(w,h,d,kraft[Math.round(w*50)%3],0,0,0,g,0.03);rbox(w+0.01,h+0.01,0.05,red,0,-0.002,0,g,0.01);rbox(0.05,h+0.012,d+0.01,red,0,-0.003,0,g,0.01);rbox(0.16,0.005,0.11,cream,-w*0.25,h+0.004,d*0.27,g,0.001);return g;};
    {const m=rbox(3.2,0.02,2.3,0x7fa7c6,0.3,0.0,0.45,S,0.01);m.castShadow=false;m.userData.floor=true;const k=rbox(2.9,0.024,2.0,cream,0.3,0.0,0.45,S,0.01);k.castShadow=false;k.userData.floor=true;[-1,1].forEach(s=>{const r=rod(S,[0.3+s*1.42,0.028,-0.52],[0.3,0.028,0.62],0.02,0.02,0x7fa7c6,6);r.castShadow=false;r.userData.floor=true;});}   // 信封造型的地毯

    // 信件格：送錯的信都貼著道歉卡
    {const g=group(S,-1.95,0,-3.52);rbox(2.9,0.75,0.56,0xa97c54,0,0,0,g,0.04);rbox(3.0,0.07,0.64,wood,0,0.75,0.02,g,0.02);rbox(2.9,1.75,0.05,0x8a6446,0,0.82,-0.2,g,0.01);for(let i=0;i<=7;i++)rbox(0.05,1.75,0.4,wood,-1.42+i*0.406,0.82,0,g,0.01);for(let j=0;j<=5;j++)rbox(2.9,0.05,0.4,wood,0,0.82+j*0.34,0,g,0.01);
     const lc=[0xfffaf0,0xf3e3c4,0xdfe9f2,0xf6d9d2];for(let i=0;i<7;i++)for(let j=0;j<5;j++){const k=(i*5+j*3)%7;if(k===0)continue;for(let n=0;n<1+k%3;n++){const e=rbox(0.26,0.18,0.02,lc[(i+j+n)%4],-1.217+i*0.406,0.875+j*0.34,-0.05+n*0.07,g,0.004);e.rotation.z=((i*7+n*3)%5-2)*0.05;e.castShadow=false;}if(k%3===1){const c=rbox(0.17,0.11,0.01,0xffe9a8,-1.17+i*0.406,0.9+j*0.34,0.21,g,0.003);c.rotation.z=0.12;c.castShadow=false;}}
     [-0.95,0,0.95].forEach(x=>{rbox(0.84,0.56,0.04,0xbd9068,x,0.1,0.28,g,0.02);sph(0.04,gold,x,0.4,0.33,g,8);});cyl(0.07,0.07,0.05,red,1.1,0.82,0.18,g,14);cyl(0.03,0.04,0.16,woodD,1.1,0.86,0.18,g,10);
     R.box(-1.95,-3.52,1.5,0.32);spot(R,'returns',g,[-2.1,-2.45],1.05,3.0);}
    // 走得很快的鐘
    {const t=H.canvasTex(128,128,q=>{q.fillStyle='#fffaf0';q.beginPath();q.arc(64,64,62,0,7);q.fill();q.fillStyle='#3f6480';for(let i=0;i<12;i++){q.beginPath();q.arc(64+Math.sin(i*Math.PI/6)*50,64-Math.cos(i*Math.PI/6)*50,i%3?2.5:5,0,7);q.fill();}}),g=group(S,-0.02,3.0,-3.76);mesh(new T.CircleGeometry(0.29,30),new T.MeshStandardMaterial({map:t}),0,0,0.02,g).castShadow=false;mesh(new T.TorusGeometry(0.3,0.04,10,34),H.mat(blue),0,0,0.03,g);const hd=(l,w,z)=>{const k=group(g,0,0,z);rbox(w,l,0.015,0x3b342c,0,0,0,k,0.005).castShadow=false;return k;},a=hd(0.14,0.035,0.05),b=hd(0.22,0.025,0.065);R.tick.push(dt=>{b.rotation.z-=dt*2.4;a.rotation.z-=dt*0.2;});}

    // 送信地圖和下面的包裹桌
    {const g=group(S,1.45,0,-3.8);rbox(2.0,1.42,0.05,wood,0,1.42,0.04,g,0.02);R.map=pic(g,drawRoute,1.86,1.28,0,2.13,0.072);[[-0.86,2.7,red],[0.86,2.7,blue]].forEach(([x,y,c])=>sph(0.04,c,x,y,0.1,g,8));g.traverse(o=>{o.userData.spot='route';});
     rbox(2.0,0.08,0.6,wood,1.45,0.72,-3.45,S,0.03);[[-0.9,-0.2],[0.9,-0.2],[-0.9,0.2],[0.9,0.2]].forEach(([x,z])=>rbox(0.08,0.72,0.08,woodD,1.45+x,0,-3.45+z,S,0.02));parcel(0.82,0.8,-3.45,0.5,0.3,0.4,0.1);parcel(1.4,0.8,-3.48,0.36,0.22,0.34,-0.2);parcel(2.0,0.8,-3.42,0.44,0.34,0.36,0.15);parcel(1.0,0,-3.42,0.6,0.42,0.46);parcel(1.85,0,-3.42,0.5,0.36,0.46,0.1);
     R.box(1.45,-3.45,1.0,0.34);spot(R,'route',group(S,1.45,0,-3.7),[1.45,-2.45],0.95,3.05);}

    // 睡覺的地方：郵袋疊成的床、信封枕頭，牆上小圓窗看得到燈塔
    {const g=group(S,3.55,0,-1.75);[[-0.35,-0.75],[0.4,-0.7],[-0.38,0.0],[0.38,0.05],[-0.35,0.75],[0.38,0.78]].forEach(([x,z],i)=>{const s=sph(0.52,i%2?0xe6d9bd:0xdccba8,x,0.24,z,g,16);s.scale.set(0.95,0.52,0.85);});rbox(1.45,0.18,2.3,cream,0,0.42,0,g,0.09);rbox(1.5,0.16,1.4,0x7fa7c6,0,0.52,0.4,g,0.08);[0,1,2].forEach(i=>rbox(1.505,0.162,0.08,cream,0,0.521,0.05+i*0.42,g,0.02));
     {const p=group(g,0,0.6,-0.72);p.rotation.x=0.18;rbox(0.95,0.16,0.56,0xfffaf0,0,0,0,p,0.07);[-1,1].forEach(s=>rod(p,[s*0.44,0.165,-0.24],[0,0.175,0.06],0.012,0.012,red,5));sph(0.05,red,0,0.17,0.06,p,10).scale.y=0.4;}
     const v=group(S,3.45,0,-3.8);R.view=H.canvasTex(256,256,()=>{});mesh(new T.CircleGeometry(0.5,32),new T.MeshBasicMaterial({map:R.view,toneMapped:false}),0,2.15,0.03,v).castShadow=false;mesh(new T.TorusGeometry(0.52,0.07,10,36),H.mat(wood),0,2.15,0.05,v);rbox(1.0,0.04,0.04,wood,0,2.13,0.05,v,0.01);
     R.box(3.55,-1.75,0.8,1.25);}

    // 帽架：Pom 的帽子，和「副郵差」的小帽子
    {const g=group(S,-3.75,0,-0.45),hat=(p,k,c)=>{const h=group(p,0,0,0);h.scale.setScalar(k);cyl(0.24,0.25,0.17,c,0,0,0,h,22);cyl(0.27,0.24,0.06,c,0,0.16,0,h,22);cyl(0.255,0.255,0.045,0x33506a,0,0.02,0,h,22);const b=cyl(0.2,0.2,0.025,0x33506a,0,0,0.16,h,20);b.scale.z=0.75;sph(0.045,gold,0,0.12,0.25,h,8);return h;};
     cyl(0.3,0.34,0.07,woodD,0,0,0,g,20);cyl(0.04,0.05,1.75,wood,0,0.05,0,g,10);sph(0.07,gold,0,1.83,0,g,10);const a=group(g,0.3,1.42,0.1),b=group(g,0.24,0.92,0.22);rod(g,[0,1.35,0],[0.3,1.45,0.1],0.022,0.022,wood,6);rod(g,[0,0.88,0],[0.24,0.97,0.22],0.022,0.022,wood,6);hat(a,1,blue).rotation.set(0.25,0.7,-0.2);
     R.hat=group(b,0,0,0);hat(R.hat,0.8,red).rotation.set(0.25,0.7,-0.2);R.want=group(b,0.03,-0.22,0.05,0.7);rbox(0.3,0.2,0.015,0xffe9a8,0,0,0,R.want,0.004);
     {const s=group(g,-0.2,0.75,0.24,0.3);const m=sph(0.27,0xb5764a,0,0,0,s,14);m.scale.set(1,0.85,0.5);rbox(0.44,0.18,0.05,0x9a5f38,0,0.03,0.12,s,0.03);}
     R.box(-3.75,-0.45,0.34,0.36);spot(R,'hat',g,[-2.95,-0.25],0.9,2.35);}
    // 左邊的包裹堆
    parcel(-3.85,0,0.62,0.7,0.5,0.6,0.1);parcel(-3.9,0.5,0.6,0.48,0.34,0.42,-0.25);R.box(-3.85,0.62,0.38,0.34);

    // 右前方的櫃台：鎖著舊信的小鐵盒
    {const g=group(S,3.88,0,0.95,-Math.PI/2);rbox(1.6,0.92,0.66,0x86aac6,0,0.06,0,g,0.05);rbox(1.7,0.08,0.76,wood,0,0.96,0,g,0.03);rbox(1.3,0.5,0.04,0x9bbad2,0,0.26,0.32,g,0.02);sph(0.05,gold,0,0.51,0.37,g,8);const b=group(g,-0.12,1.04,0.04,0.5);
     rbox(0.62,0.3,0.42,0x6f7a84,0,0,0,b,0.04);R.lid=group(b,0,0.3,-0.2);rbox(0.66,0.1,0.46,0x808b96,0,0,0.2,R.lid,0.04);rbox(0.12,0.15,0.05,gold,0,0.16,0.22,b,0.02);R.note=group(b,0,0.24,0.02);rbox(0.4,0.02,0.26,0xfffaf0,0,0.08,0,R.note,0.004);[0,1,2].forEach(i=>rbox(0.26-i*0.05,0.004,0.014,0x8d8577,0,0.1,-0.06+i*0.06,R.note,0.001));rbox(0.56,0.02,0.36,0x4a525a,0,0.29,0,b,0.005);
     cyl(0.09,0.1,0.09,red,0.5,1.04,0.02,g,14);cyl(0.035,0.045,0.16,woodD,0.5,1.12,0.02,g,10);rbox(0.3,0.05,0.2,0x33506a,0.5,1.04,-0.2,g,0.01);[0,1,2].forEach(i=>rbox(0.26,0.012,0.18,[0xfffaf0,0xdfe9f2,0xf3e3c4][i],-0.62,1.04+i*0.014,0.05,g,0.002).rotation.y=i*0.2);
     R.box(3.88,0.95,0.38,0.86);spot(R,'box',b,[2.95,1.1],0.95,2.0);}
    stool(S,1.25,0.95,0x7fa7c6);sideTable(R,2.05,-0.15,wood,0xd0604f,0xb9824e);
    lamp(R,0xffdcaa,9,8,0.4,2.8,0.1);lamp(R,0xffd09a,5,5,-2.2,2.4,-2.3);door(R,0xc9624f);
    return Object.assign(R,{host:{x:-1.2,z:-0.75,ry:190*DEG,y:0,top:3.05},work:{face:200*DEG,act:'walk'},seat:new T.Vector3(1.25,0,0.95),start:new T.Vector3(-2.45,0,2.1),
      dress(s){this.map.draw(s);this.hat.visible=s.req>=1;this.want.visible=!this.hat.visible;const open=s.served>=12;this.lid.rotation.x=open?-1.5:0;this.note.visible=open;drawView(this.view,s);}});},
};

// 窗外的黃昏：天空、雲海，遠遠的燈塔（Mori、Pom）、風車（Pip，葉片另外轉）或花田（Juno）；下雨、下雪看得出來
function drawView(tex,s,what='lighthouse'){const q=tex.image.getContext('2d'),wet=s.weather==='rain'||s.weather==='fog';
  const k=q.createLinearGradient(0,0,0,256);(wet?['#6f7690','#a99fae','#c9bcc0']:['#6d6f9c','#d99aa0','#f6cfa6']).forEach((c,i)=>k.addColorStop(i/2,c));q.fillStyle=k;q.fillRect(0,0,256,256);
  q.fillStyle='rgba(255,246,221,.8)';if(!wet)[[60,50],[96,78],[150,40],[36,96],[206,66]].forEach(([x,y])=>{q.beginPath();q.arc(x,y,1.8,0,7);q.fill();});
  if(what==='mill'){q.fillStyle='#8f9a86';q.beginPath();q.ellipse(168,196,92,44,0,0,7);q.fill();q.fillStyle='#efe0c8';q.beginPath();q.moveTo(150,170);q.lineTo(157,104);q.lineTo(179,104);q.lineTo(186,170);q.fill();q.fillStyle='#b5695a';q.beginPath();q.moveTo(152,106);q.lineTo(168,84);q.lineTo(184,106);q.fill();q.fillStyle='#ffe0a0';q.fillRect(163,128,10,12);}
  else if(what==='field'){q.fillStyle='#a3b88c';q.beginPath();q.ellipse(150,214,190,74,0,0,7);q.fill();   // 花田一排一排
    ['#b79fd6','#f0b6c6','#f6e39a','#fbf4ea'].forEach((c,j)=>{q.fillStyle=c;for(let i=0;i<30;i++){const x=-6+i*9.4+(j%2)*4,y=156+j*17+Math.pow((x-140)/64,2)*2.6;q.beginPath();q.arc(x,y,3.4+j*0.7,0,7);q.fill();}});
    q.fillStyle='#efe0c8';q.beginPath();q.moveTo(205,146);q.lineTo(208,112);q.lineTo(218,112);q.lineTo(221,146);q.fill();q.strokeStyle='#fff3df';q.lineWidth=3;[0.5,2.07].forEach(a=>{q.beginPath();q.moveTo(213-Math.cos(a)*19,113-Math.sin(a)*19);q.lineTo(213+Math.cos(a)*19,113+Math.sin(a)*19);q.stroke();});}
  else{
  q.fillStyle='#8a7f92';q.beginPath();q.ellipse(174,176,30,12,0,0,7);q.fill();
  q.fillStyle='#e9dccd';q.beginPath();q.moveTo(165,176);q.lineTo(169,112);q.lineTo(180,112);q.lineTo(184,176);q.fill();q.fillStyle='#b5695a';q.fillRect(167,136,15,9);q.fillRect(164.5,158,19,9);
  q.fillStyle='#ffe6a0';q.fillRect(169.5,101,10,11);q.fillStyle='#6f4038';q.beginPath();q.moveTo(166,101);q.lineTo(174.5,91);q.lineTo(183,101);q.fill();
  }
  if(what!=='field')[['#d8b7bd',188],['#ead0c8',206],['#f7e6d8',226]].forEach(([c,y],r)=>{q.fillStyle=c;for(let i=-1;i<8;i++){q.beginPath();q.arc(i*40+r*17,y+(i%2)*5,24,0,7);q.fill();}q.fillRect(0,y+8,256,60);});
  // 夜間營業之後才去：整片暗下來，星星和月亮變清楚
  if(s.night){q.fillStyle='rgba(22,26,66,.62)';q.fillRect(0,0,256,256);if(!wet){for(let i=0;i<46;i++){q.fillStyle=`rgba(255,247,222,${0.4+(i%4)*0.15})`;q.beginPath();q.arc(rnd(i)*256,rnd(i+300)*(what==='field'?120:100),0.9+(i%3)*0.5,0,7);q.fill();}q.fillStyle='#fff0c4';q.beginPath();q.arc(58,46,13,0,7);q.fill();}
    if(what==='lighthouse'){q.fillStyle='#ffe6a0';q.fillRect(169.5,101,10,11);}if(what==='mill'){q.fillStyle='#ffe0a0';q.fillRect(163,128,10,12);}}
  wetSnow(q,s);tex.needsUpdate=true;}
function wetSnow(q,s){
  if(s.weather==='rain'){q.strokeStyle='rgba(235,240,250,.6)';q.lineWidth=2;for(let i=0;i<46;i++){const x=(i*61)%256,y=(i*97)%256;q.beginPath();q.moveTo(x,y);q.lineTo(x-4,y+14);q.stroke();}}
  if(s.weather==='snow'){q.fillStyle='#fff';for(let i=0;i<60;i++){q.beginPath();q.arc((i*61)%256,(i*97)%256,1.6+(i%3)*0.8,0,7);q.fill();}}}
// Vega 的大圓窗：高台上看出去，天比較暗、星星多，雲海上只有燈塔（燈的光點在房間裡另外閃）
function drawNight(tex,s){const q=tex.image.getContext('2d'),wet=s.weather==='rain'||s.weather==='fog';q.save();q.scale(tex.image.width/320,tex.image.height/320);
  q.fillStyle=grad(q,0,250,...(wet?['#2f3658','#565b80','#8d86a0']:['#1f2656','#4a4a86','#b98aa6']));q.fillRect(0,0,320,320);
  for(let i=0;i<(wet?14:90);i++){const y=rnd(i)*214;q.fillStyle=`rgba(255,247,222,${0.35+(i%5)*0.13})`;q.beginPath();q.arc(rnd(i+200)*320,y,0.9+(i%4)*0.55,0,7);q.fill();}
  if(!wet){q.fillStyle='#fff0c4';q.beginPath();q.arc(232,72,19,0,7);q.fill();q.fillStyle='#2b3063';q.beginPath();q.arc(241,66,17,0,7);q.fill();}
  q.fillStyle='#6d6590';q.beginPath();q.ellipse(85,266,26,10,0,0,7);q.fill();q.fillStyle='#d8cede';q.beginPath();q.moveTo(77,266);q.lineTo(80,234);q.lineTo(90,234);q.lineTo(93,266);q.fill();q.fillStyle='#9a5f6c';q.fillRect(79,244,12,6);q.beginPath();q.moveTo(78,224);q.lineTo(85,216);q.lineTo(92,224);q.fill();
  [['#8f86ae',262],['#aaa0c2',280],['#c8bfd6',300]].forEach(([c,y],r)=>{q.fillStyle=c;for(let i=-1;i<9;i++){q.beginPath();q.arc(i*42+r*19,y+(i%2)*5,25,0,7);q.fill();}q.fillRect(0,y+8,320,60);});
  q.scale(1.25,1.25);wetSnow(q,s);q.restore();tex.needsUpdate=true;}
