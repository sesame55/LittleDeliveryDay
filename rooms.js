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
function shell({w,back,front,h,wall,panel,floor,bg}){
  const scene=new T.Scene(),over=new T.Scene();scene.background=new T.Color(bg);
  const d=front-back,cz=(front+back)/2,col=[],lights={};
  const g=new T.Group();scene.add(g);
  // 底座和木地板（一條一條，顏色略有深淺）
  H.rbox(w*2+0.7,0.5,d+0.6,0x8a6242,0,-0.62,cz-0.05,g,0.12);
  const n=11,pw=d/n;for(let i=0;i<n;i++){const p=H.rbox(w*2,0.12,pw-0.02,floor[i%floor.length],0,-0.12,back+pw*(i+0.5),g,0.02);p.castShadow=false;p.userData.floor=true;}
  // 牆：後牆和左右牆各一組；鏡頭轉到牆外面時，那一面牆會先藏起來（wallsFor）
  const side=(len,x,z,ry)=>{const s=new T.Group();s.position.set(x,0,z);s.rotation.y=ry;scene.add(s);
    H.rbox(len,h,0.24,wall,0,0,-0.12,s,0.04);H.rbox(len,1.0,0.06,panel,0,0,0.03,s,0.02);H.rbox(len,0.1,0.12,0x9a6f4a,0,0.98,0.05,s,0.03);
    H.rbox(len+0.06,0.16,0.34,0x9a6f4a,0,h-0.04,-0.12,s,0.05);
    for(let i=0;i<=Math.round(len/0.9);i++)H.rbox(0.035,0.86,0.03,0x7d9c80,-len/2+0.05+i*(len-0.1)/Math.round(len/0.9),0.06,0.06,s,0.01);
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
    const host={x:-1.55,z:0.15,ry:62*DEG};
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

    // 門（左牆前方）和踏墊
    {const g=group(R.walls.left,-(2.15-(R.front+R.back)/2),0,0.02);const dr=rbox(1.1,1.75,0.12,0x5f8466,0,0,0.05,g,0.04);const a=cyl(0.55,0.55,0.12,0x5f8466,0,0,0,g,28);a.rotation.x=Math.PI/2;a.position.set(0,1.75,0.05);[-0.62,0.62].forEach(x=>rbox(0.12,1.8,0.2,wood,x,0,0.05,g,0.03));const ar=mesh(new T.TorusGeometry(0.62,0.07,10,28,Math.PI),H.mat(wood),0,1.78,0.08,g);sph(0.06,0xe7c46b,0.38,0.95,0.16,g,10);const w=mesh(new T.CircleGeometry(0.22,24),new T.MeshBasicMaterial({color:0xb8a3b5}),0,1.75,0.118,g);w.castShadow=false;
     g.traverse(o=>{o.userData.spot='door';});const m=rbox(1.0,0.04,1.25,0xb98a5e,-3.62,0.0,2.15,S,0.02);m.userData.spot='door';m.castShadow=false;const m2=rbox(0.78,0.045,1.02,0xd9c39c,-3.62,0.002,2.15,S,0.02);m2.userData.spot='door';m2.castShadow=false;}

    return Object.assign(R,{host,seat:new T.Vector3(1.3,0,0.62),door:new T.Vector3(-3.62,0,2.15),start:new T.Vector3(-2.45,0,2.1),
      // 進門時依進度布置：s＝{served 送過幾杯, req 完成幾次委託, season 季節 0～3, weather 天氣}
      dress(s){this.stones.visible=s.req>=1;this.stones.children.forEach((o,i)=>{o.visible=i<Math.min(6,2+s.req);});this.reply.visible=s.req>=6;
        this.frameUp.visible=s.served>=8;this.frameDown.visible=!this.frameUp.visible;
        const fl=[[0xf6b8c8,0xf7e08f,0xffffff],[0xf08a78,0xf7d06a,0xb7a2dc],[0xe0894a,0xd8b04a,0xb8604a],[0xc8493f,0xf2f6f4,0xc8493f]][s.season]||[];this.flowers.forEach((m,i)=>m.color.setHex(fl[i%3]||0xffffff));
        drawView(this.view,s);this.beam.position.set(0.29,2.19,0.045);}});},
};

// 窗外的黃昏：天空、雲海和遠遠的燈塔；下雨、下雪看得出來
function drawView(tex,s){const q=tex.image.getContext('2d'),wet=s.weather==='rain'||s.weather==='fog';
  const k=q.createLinearGradient(0,0,0,256);(wet?['#6f7690','#a99fae','#c9bcc0']:['#6d6f9c','#d99aa0','#f6cfa6']).forEach((c,i)=>k.addColorStop(i/2,c));q.fillStyle=k;q.fillRect(0,0,256,256);
  q.fillStyle='rgba(255,246,221,.8)';if(!wet)[[60,50],[96,78],[150,40],[36,96],[206,66]].forEach(([x,y])=>{q.beginPath();q.arc(x,y,1.8,0,7);q.fill();});
  q.fillStyle='#8a7f92';q.beginPath();q.ellipse(174,176,30,12,0,0,7);q.fill();
  q.fillStyle='#e9dccd';q.beginPath();q.moveTo(165,176);q.lineTo(169,112);q.lineTo(180,112);q.lineTo(184,176);q.fill();q.fillStyle='#b5695a';q.fillRect(167,136,15,9);q.fillRect(164.5,158,19,9);
  q.fillStyle='#ffe6a0';q.fillRect(169.5,101,10,11);q.fillStyle='#6f4038';q.beginPath();q.moveTo(166,101);q.lineTo(174.5,91);q.lineTo(183,101);q.fill();
  [['#d8b7bd',188],['#ead0c8',206],['#f7e6d8',226]].forEach(([c,y],r)=>{q.fillStyle=c;for(let i=-1;i<8;i++){q.beginPath();q.arc(i*40+r*17,y+(i%2)*5,24,0,7);q.fill();}q.fillRect(0,y+8,256,60);});
  if(s.weather==='rain'){q.strokeStyle='rgba(235,240,250,.6)';q.lineWidth=2;for(let i=0;i<46;i++){const x=(i*61)%256,y=(i*97)%256;q.beginPath();q.moveTo(x,y);q.lineTo(x-4,y+14);q.stroke();}}
  if(s.weather==='snow'){q.fillStyle='#fff';for(let i=0;i<60;i++){q.beginPath();q.arc((i*61)%256,(i*97)%256,1.6+(i%3)*0.8,0,7);q.fill();}}
  tex.needsUpdate=true;}
