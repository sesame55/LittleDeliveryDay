// 小小送貨日：居民家裡的房間（打烊後去作客時看到的）。
// 每間房間是獨立的小場景（自己的燈光、地板、牆），進屋時小鎮暫停、不畫，出門再回來。
// 這裡只管「長什麼樣子」；文字和對話在 data.js 的 VISITS，進出門與走動在 index.html 的「作客」區塊。
// 座標是房間自己的（公尺）：x 左負右正、z 負的是後牆、鏡頭在 +z 那一側；地板高度 0。
// 新增一間：BUILD 加一個函式，回傳 {seat, host, ...}，再到 data.js 的 VISITS 加文字。

let T,H;
const DEG=Math.PI/180,made={};
export function init(three,helpers){T=three;H=helpers;}
// 取得某位居民的房間，第一次進門才蓋
export function get(id){return made[id]||(made[id]=BUILD[id]());}
export const has=id=>!!BUILD[id];

/* ---------- 共用：空房間、燈光 ---------- */
// w＝左右各多寬、back＝後牆、front＝前緣（開放，讓鏡頭看進來）
function shell({w,back,front,h,wall,panel,groove=0x7d9c80,floor,tile,bg}){
  const scene=new T.Scene(),over=new T.Scene();scene.background=new T.Color(bg);
  const d=front-back,cz=(front+back)/2,col=[],lights={};
  const g=new T.Group();scene.add(g);
  // 底座和木地板（一條一條，顏色略有深淺）
  H.rbox(w*2+0.7,0.5,d+0.6,0x8a6242,0,-0.62,cz-0.05,g,0.12);
  if(tile){const t=H.canvasTex(128,128,q=>{for(let i=0;i<4;i++){q.fillStyle=tile[(i%2+(i>>1))%2];q.fillRect((i%2)*64,(i>>1)*64,64,64);}q.strokeStyle='rgba(120,84,60,.35)';q.lineWidth=3;q.strokeRect(0,0,64,64);q.strokeRect(64,64,64,64);});   // 廚房用的格子地磚
    t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(w*2/1.3,d/1.3);const m=H.mesh(new T.PlaneGeometry(w*2,d),new T.MeshStandardMaterial({map:t,roughness:0.85}),0,0,cz,g);m.rotation.x=-Math.PI/2;m.castShadow=false;m.userData.floor=true;}
  else{const n=11,pw=d/n;for(let i=0;i<n;i++){const p=H.rbox(w*2,0.12,pw-0.02,floor[i%floor.length],0,-0.12,back+pw*(i+0.5),g,0.02);p.castShadow=false;p.userData.floor=true;}}
  // 牆：後牆和左右牆各一組；鏡頭轉到牆外面時，那一面牆會先藏起來（wallsFor）
  const side=(len,x,z,ry)=>{const s=new T.Group();s.position.set(x,0,z);s.rotation.y=ry;scene.add(s);
    H.rbox(len,h,0.24,wall,0,0,-0.12,s,0.04);H.rbox(len,1.0,0.06,panel,0,0,0.03,s,0.02);H.rbox(len,0.1,0.12,0x9a6f4a,0,0.98,0.05,s,0.03);
    H.rbox(len+0.06,0.16,0.34,0x9a6f4a,0,h-0.04,-0.12,s,0.05);
    for(let i=0;i<=Math.round(len/0.9);i++)H.rbox(0.035,0.86,0.03,groove,-len/2+0.05+i*(len-0.1)/Math.round(len/0.9),0.06,0.06,s,0.01);
    return s;};
  const walls={back:side(w*2+0.48,0,back,0),left:side(d,-w,cz,Math.PI/2),right:side(d,w,cz,-Math.PI/2)};
  walls.right.traverse(o=>{o.castShadow=false;});   // 主燈從右前方照進來，右牆不擋光
  // 燈光：屋裡暖、外面涼
  scene.add(lights.hemi=new T.HemisphereLight(0xffe9cf,0x7a6a5c,1.25));
  const key=lights.key=new T.DirectionalLight(0xffdcb0,1.55);key.position.set(3.5,9,7);key.target.position.set(0,0,-0.4);key.castShadow=true;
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

/* ---------- 各家房間 ---------- */
const BUILD={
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
     const face=H.canvasTex(160,160,(q)=>{q.fillStyle='#fffaf0';q.beginPath();q.arc(80,80,78,0,7);q.fill();q.strokeStyle='#c9b28c';q.lineWidth=6;q.stroke();q.fillStyle='#5b4a3a';for(let i=0;i<12;i++){const a=i*Math.PI/6;q.beginPath();q.arc(80+Math.sin(a)*60,80-Math.cos(a)*60,i%3?3:6,0,7);q.fill();}
       q.strokeStyle='#3b342c';q.lineCap='round';const hand=(a,l,w)=>{q.lineWidth=w;q.beginPath();q.moveTo(80,80);q.lineTo(80+Math.sin(a)*l,80-Math.cos(a)*l);q.stroke();};hand((3+10/60)*Math.PI/6,34,8);hand(10*Math.PI/30,50,5);q.beginPath();q.arc(80,80,6,0,7);q.fill();});
     const f=mesh(new T.CircleGeometry(0.33,36),new T.MeshStandardMaterial({map:face,roughness:0.8}),0,2.05,0.262,g);f.castShadow=false;
     rbox(0.44,1.0,0.03,0x4a3527,0,0.46,0.195,g,0.03);cyl(0.012,0.012,0.6,0xe7c46b,0,0.78,0.225,g,6);sph(0.1,0xe7c46b,0,0.74,0.235,g,16).scale.z=0.35;const n=rbox(0.15,0.13,0.01,0xfff3c4,0.03,0.68,0.275,g,0.004);n.rotation.z=0.12;   // 鐘擺上的小紙條
     R.box(0.02,-3.5,0.46,0.3);spot(R,'clock',g,[0.02,-2.55],1.0,3.15);}

    // 圓窗（後牆右）：看得到燈塔；窗台上的圓石頭是玩家撿來的
    {const g=group(S,1.6,0,-3.8);R.view=H.canvasTex(256,256,()=>{});
     const v=mesh(new T.CircleGeometry(0.8,40),new T.MeshBasicMaterial({map:R.view,toneMapped:false}),0,2.05,0.03,g);v.castShadow=v.receiveShadow=false;
     const fr=mesh(new T.TorusGeometry(0.82,0.085,12,44),H.mat(wood),0,2.05,0.06,g);rbox(0.05,1.6,0.05,wood,0,1.25,0.06,g,0.015);rbox(1.6,0.05,0.05,wood,0,2.03,0.06,g,0.015);
     R.beam=mesh(new T.CircleGeometry(0.075,16),new T.MeshBasicMaterial({color:0xffe6a0,transparent:true,toneMapped:false}),0.3,2.17,0.045,g);R.beam.castShadow=false;
     R.tick.push((dt,t)=>{const p=Math.pow(Math.max(0,Math.sin(t*1.6)),6);R.beam.material.opacity=0.35+0.65*p;R.beam.scale.setScalar(0.7+p*0.8);});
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
     const f=group(g,-0.12,1.08,0.05,0.62),tex=H.canvasTex(320,220,(q,w,h)=>drawPostcard(q,w,h));
     R.frameUp=group(f,0,0,0);{const p=group(R.frameUp,0,0.02,0);p.rotation.x=-0.16;rbox(0.82,0.6,0.05,woodD,0,0,0,p,0.03);const m=mesh(new T.PlaneGeometry(0.7,0.48),new T.MeshStandardMaterial({map:tex,roughness:0.85}),0,0.3,0.029,p);m.castShadow=false;rbox(0.06,0.4,0.04,woodD,0,0,-0.12,R.frameUp,0.01);}
     R.frameDown=group(f,0,0,0);{rbox(0.82,0.05,0.6,woodD,0,0,0,R.frameDown,0.02);rbox(0.62,0.012,0.4,0xc9b28c,0,0.05,0,R.frameDown,0.004);}
     // 花瓶：花的顏色跟著季節
     cyl(0.09,0.12,0.3,0x7c9ec4,0.58,1.08,0,g,18);R.flowers=[];for(let i=0;i<5;i++){const a=i*1.26,x=0.58+Math.cos(a)*0.12,z=Math.sin(a)*0.12,y=1.56+(i%2)*0.1;cyl(0.012,0.012,0.26,0x7a9a6c,0.58+Math.cos(a)*0.06,1.33,Math.sin(a)*0.06,g,5);const m=sph(0.085,new T.MeshStandardMaterial({roughness:0.8}),x,y,z,g,12);R.flowers.push(m.material);}
     R.box(3.85,0.95,0.42,0.92);spot(R,'postcard',f,[2.95,1.05],1.0,2.15);}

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
    const host={x:-1.3,z:-0.4,ry:62*DEG,y:0,top:3.25},f=[Math.sin(host.ry),Math.cos(host.ry)],ahead=d=>[host.x+f[0]*d,host.z+f[1]*d];
    {const [bx,bz]=ahead(1.0),b=H.prop('prop_pip_kneadingbench_v6');let top=0.675;
     if(b){b.position.set(bx,0,bz);b.rotation.y=host.ry;b.traverse(o=>{if(o.isMesh)o.castShadow=true;});S.add(b);}
     else{const g=group(S,bx,0,bz,host.ry);rbox(1.3,0.1,0.66,wood,0,0.575,0,g,0.03);[[-0.52,-0.24],[0.52,-0.24],[-0.52,0.24],[0.52,0.24]].forEach(([x,z])=>rbox(0.09,0.58,0.09,woodD,x,0,z,g,0.02));}
     const [dx,dz]=ahead(0.92);let d=H.prop('prop_pip_dough_v6');if(!d){d=new T.Group();sph(0.24,0xfbf0da,0,0.09,0,d,18).scale.set(1,0.6,1);}d.position.set(dx,top,dz);d.rotation.y=host.ry+0.4;S.add(d);
     const w=H.prop('prop_pip_flourbowl_v6');if(w){   // 麵粉碗放遠的那一側，才不會擋住麵糰
     w.position.set(bx+f[1]*0.42,top,bz-f[0]*0.42);S.add(w);}
     R.work={g:b,face:host.ry,clip:'Pip_Knead',top,dough:d,squash:0.18,sq:0,lo:null,hi:null};R.box(bx,bz,0.5,0.6);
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
};

// 窗外的黃昏：天空、雲海，遠遠的燈塔（Mori）或風車（Pip，葉片另外轉）；下雨、下雪看得出來
function drawView(tex,s,what='lighthouse'){const q=tex.image.getContext('2d'),wet=s.weather==='rain'||s.weather==='fog';
  const k=q.createLinearGradient(0,0,0,256);(wet?['#6f7690','#a99fae','#c9bcc0']:['#6d6f9c','#d99aa0','#f6cfa6']).forEach((c,i)=>k.addColorStop(i/2,c));q.fillStyle=k;q.fillRect(0,0,256,256);
  q.fillStyle='rgba(255,246,221,.8)';if(!wet)[[60,50],[96,78],[150,40],[36,96],[206,66]].forEach(([x,y])=>{q.beginPath();q.arc(x,y,1.8,0,7);q.fill();});
  if(what==='mill'){q.fillStyle='#8f9a86';q.beginPath();q.ellipse(168,196,92,44,0,0,7);q.fill();q.fillStyle='#efe0c8';q.beginPath();q.moveTo(150,170);q.lineTo(157,104);q.lineTo(179,104);q.lineTo(186,170);q.fill();q.fillStyle='#b5695a';q.beginPath();q.moveTo(152,106);q.lineTo(168,84);q.lineTo(184,106);q.fill();q.fillStyle='#ffe0a0';q.fillRect(163,128,10,12);}
  else{
  q.fillStyle='#8a7f92';q.beginPath();q.ellipse(174,176,30,12,0,0,7);q.fill();
  q.fillStyle='#e9dccd';q.beginPath();q.moveTo(165,176);q.lineTo(169,112);q.lineTo(180,112);q.lineTo(184,176);q.fill();q.fillStyle='#b5695a';q.fillRect(167,136,15,9);q.fillRect(164.5,158,19,9);
  q.fillStyle='#ffe6a0';q.fillRect(169.5,101,10,11);q.fillStyle='#6f4038';q.beginPath();q.moveTo(166,101);q.lineTo(174.5,91);q.lineTo(183,101);q.fill();
  }
  [['#d8b7bd',188],['#ead0c8',206],['#f7e6d8',226]].forEach(([c,y],r)=>{q.fillStyle=c;for(let i=-1;i<8;i++){q.beginPath();q.arc(i*40+r*17,y+(i%2)*5,24,0,7);q.fill();}q.fillRect(0,y+8,256,60);});
  if(s.weather==='rain'){q.strokeStyle='rgba(235,240,250,.6)';q.lineWidth=2;for(let i=0;i<46;i++){const x=(i*61)%256,y=(i*97)%256;q.beginPath();q.moveTo(x,y);q.lineTo(x-4,y+14);q.stroke();}}
  if(s.weather==='snow'){q.fillStyle='#fff';for(let i=0;i<60;i++){q.beginPath();q.arc((i*61)%256,(i*97)%256,1.6+(i%3)*0.8,0,7);q.fill();}}
  tex.needsUpdate=true;}
