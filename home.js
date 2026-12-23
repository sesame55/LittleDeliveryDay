// 小小送貨日：小泡自己的房間（咖啡店樓上）。這裡只管「長什麼樣子」。
// 名稱、價格、朋友來訪的對話在 data.js 的 HOME；買東西、進出門、朋友什麼時候來在 index.html 的「小泡的房間」區塊。
// 8 個位置（SLOTS）各有 3 種風格：1 暖木、2 雲朵、3 星夜；0＝空的（床是原本的床墊）。
// R.put(位置, 風格) 換上一件家具（預覽也是用它）；R.keep(名單) 擺出朋友送的紀念品；R.focus[位置]＝布置時鏡頭對準哪裡。
// 家具寫法：每件在自己的座標裡畫，原點在地板（或牆面）中央，正面朝 +z；回傳函式的話每格畫面會呼叫（dt, 時間）。

export const SLOTS=['bed','rug','desk','shelf','curtain','lamp','wall','corner'];

export function build(T,H,K){
  const {rbox,cyl,sph,mesh,mat,canvasTex}=H,{shell,door,spot,group,glowMat,rod}=K,DEG=Math.PI/180;
  const wood=0xa9794f,woodD=0x7a5438,cream=0xf4ecdc,brick=0xc97b63,gold=0xe7c46b,white=0xfbf7ef,sky=0xc9dfe8,pink=0xf0b6c6,navy=0x474d80,navyD=0x32375f,lilac=0xb9b4e6,sage=0x7fa58a;
  const R=shell({w:4.3,back:-3.8,front:3.2,h:3.3,wall:0xf0e4d4,panel:0xc3ae92,groove:0xa8937a,trim:0x9a6f4a,floor:[0xd0a87c,0xc79d70,0xd6b087,0xc1966a],bg:0x4a4a5e});
  const S=R.scene;door(R,sage);

  /* ---------- 共用形狀 ---------- */
  const flat=m=>{m.castShadow=false;return m;},floorM=m=>{m.castShadow=false;m.userData.floor=true;return m;};
  const starGeo=(r,d)=>{const s=new T.Shape();for(let i=0;i<10;i++){const a=i*Math.PI/5+Math.PI/2,k=i%2?r*0.5:r;s[i?'lineTo':'moveTo'](Math.cos(a)*k,Math.sin(a)*k);}s.closePath();return new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:r*0.08,bevelThickness:r*0.08,bevelSegments:2});};
  const moonGeo=(r,d)=>{const s=new T.Shape();s.absarc(0,0,r,0.924,Math.PI*2-0.924,false);s.absarc(r*0.55,0,r*0.8,Math.PI*2-1.506,1.506,true);return new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:r*0.04,bevelThickness:r*0.05,bevelSegments:2,curveSegments:28});};
  const cloud=(p,x,y,z,k,c,dz=1)=>{const g=group(p,x,y,z);[[0,0.06,0.34],[-0.36,-0.03,0.25],[0.36,-0.03,0.26],[-0.17,0.17,0.25],[0.19,0.15,0.23]].forEach(([a,b,r])=>sph(r*k,c,a*k,b*k,0,g,16).scale.z=dz);return g;};
  const moonC=glowMat(0xffe6a0,0.55),starC=glowMat(0xffdf8a,0.5);
  const starTex=canvasTex(256,256,(q,w,h)=>{q.fillStyle='#4a5088';q.fillRect(0,0,w,h);for(let i=0;i<46;i++){const x=(i*73)%w,y=(i*127+i*i*3)%h;q.fillStyle=i%3?'rgba(255,240,200,.75)':'#ffdf8a';q.beginPath();q.arc(x,y,i%3?2:4,0,7);q.fill();}});
  const nightCloth=new T.MeshStandardMaterial({map:starTex,roughness:0.9});
  // 布料一折一折（窗簾）
  const folds=(p,x0,n,step,top,len,c,r=0.11)=>{for(let i=0;i<n;i++){const m=cyl(r*0.78,r*1.12,len,c,x0+i*step,top-len,0,p,10);m.scale.z=0.6;}};

  /* ---------- 房間原本就有的：尖屋頂、圓窗、紀念品層板、木箱小桌和坐墊、鑰匙 ---------- */
  {const s=new T.Shape();s.moveTo(-4.54,0);s.lineTo(4.54,0);s.lineTo(0,1.55);s.closePath();const m=mesh(new T.ExtrudeGeometry(s,{depth:0.24,bevelEnabled:false}),mat(0xf0e4d4),0,3.28,-0.24,R.walls.back);m.receiveShadow=true;
   [[-1,-4.6,3.3],[1,4.6,3.3]].forEach(([,x,y])=>rod(R.walls.back,[x,y,-0.05],[0,4.95,-0.05],0.12,0.12,0x9a6f4a,8));rod(R.walls.back,[0,3.35,0.02],[0,4.8,0.02],0.07,0.07,0x9a6f4a,8);}
  const WX=0.3;
  {const g=group(S,WX,0,-3.8);R.view=canvasTex(256,256,()=>{});
   flat(mesh(new T.CircleGeometry(0.8,40),new T.MeshBasicMaterial({map:R.view,toneMapped:false}),0,2.05,0.03,g)).receiveShadow=false;
   mesh(new T.TorusGeometry(0.82,0.085,12,44),mat(wood),0,2.05,0.06,g);rbox(0.05,1.6,0.05,wood,0,1.25,0.06,g,0.015);rbox(1.6,0.05,0.05,wood,0,2.03,0.06,g,0.015);rbox(1.5,0.09,0.36,wood,0,1.1,0.18,g,0.03);
   const hit=mesh(new T.PlaneGeometry(1.7,1.8),new T.MeshBasicMaterial({visible:false}),0,2.0,0.3,g);hit.castShadow=false;spot(R,'window',g,[WX,-2.85],0.95,3.1);}
  const GX=-2.45,keepG=group(S,GX,2.02,-3.6);
  {const g=group(S,GX,0,-3.62);rbox(2.35,0.07,0.36,wood,0,1.95,0.02,g,0.02);[-0.95,0.95].forEach(x=>rbox(0.07,0.2,0.26,woodD,x,1.77,-0.02,g,0.02));
   const hit=mesh(new T.PlaneGeometry(2.3,0.7),new T.MeshBasicMaterial({visible:false}),0,2.3,0.3,g);hit.castShadow=false;spot(R,'gifts',g,[-2.45,-2.3],0.95,2.95);}
  {const g=group(S,-0.95,1.42,-3.72);rbox(0.24,0.12,0.05,woodD,0,0.42,0,g,0.02);sph(0.025,gold,0,0.44,0.05,g,8);const k=mesh(new T.TorusGeometry(0.07,0.018,8,18),mat(gold),0,0.33,0.06,g);k.castShadow=false;rbox(0.03,0.2,0.02,gold,0,0.08,0.05,g,0.006);rbox(0.07,0.03,0.02,gold,0.03,0.09,0.05,g,0.006);rbox(0.24,0.17,0.012,0xfffaf0,0.12,0.0,0.075,g,0.006).rotation.z=-0.12;
   const hit=mesh(new T.PlaneGeometry(0.6,0.8),new T.MeshBasicMaterial({visible:false}),0,0.25,0.15,g);hit.castShadow=false;spot(R,'key',g,[-0.95,-2.75],0.7,2.2);}
  {const g=group(S,-0.05,0,0.2,0.08);rbox(0.86,0.4,0.66,0xb98a5e,0,0,0,g,0.03);[0.06,0.24].forEach(y=>[0.335,-0.335].forEach(z=>rbox(0.88,0.12,0.03,0xcda274,0,y,z,g,0.01)));rbox(0.92,0.05,0.72,0xcda274,0,0.4,0,g,0.02);   // 裝咖啡豆的木箱，倒過來當小桌
   cyl(0.075,0.06,0.13,sage,0.2,0.45,0.08,g,16);flat(cyl(0.064,0.064,0.005,0x8a5a3c,0.2,0.565,0.08,g,16));R.cup=new T.Vector3(0.16,0.66,0.26);
   [[-1.15,brick],[1.1,sage]].forEach(([x,c])=>{const m=sph(0.36,c,x,0.1,0.05,g,20);m.scale.set(1,0.3,1);});R.box(-0.05,0.2,0.36,0.26,0.6);}

  /* ---------- 家具 ---------- */
  // 床的共用部分：床墊、枕頭、被子
  const bedding=(g,y,sheet,quilt,pillow,n=2)=>{rbox(1.42,0.2,2.1,sheet,0,y,0.02,g,0.09);rbox(1.5,0.14,1.35,quilt,0,y+0.12,0.42,g,0.07);for(let i=0;i<n;i++)rbox(n>1?0.6:0.8,0.17,0.4,pillow,n>1?-0.34+i*0.68:0,y+0.19,-0.76,g,0.08);};
  const quiltTex=canvasTex(256,256,(q,w,h)=>{const c=['#d98f7e','#f4ecdc','#9ab894','#e7c98a','#c97b63','#f0dcc0'];for(let y=0;y<5;y++)for(let x=0;x<5;x++){q.fillStyle=c[(x*2+y*3)%6];q.fillRect(x*w/5,y*h/5,w/5+1,h/5+1);}q.strokeStyle='rgba(255,250,235,.7)';q.lineWidth=2;q.setLineDash([6,5]);for(let i=1;i<5;i++){q.beginPath();q.moveTo(i*w/5,0);q.lineTo(i*w/5,h);q.moveTo(0,i*h/5);q.lineTo(w,i*h/5);q.stroke();}});
  const picTex=[(q)=>{q.fillStyle='#f6e6c8';q.fillRect(0,0,128,128);q.fillStyle='#c97b63';q.fillRect(38,58,46,38);q.beginPath();q.arc(61,96,23,0,Math.PI);q.fill();q.strokeStyle='#c97b63';q.lineWidth=7;q.beginPath();q.arc(88,74,11,-1.6,1.6);q.stroke();q.strokeStyle='#b89a7c';q.lineWidth=4;[50,64].forEach(x=>{q.beginPath();q.moveTo(x,48);q.quadraticCurveTo(x+9,38,x,28);q.stroke();});},
    q=>{q.fillStyle='#cfe3ea';q.fillRect(0,0,128,128);q.fillStyle='#fff';[[46,66,20],[70,56,24],[92,70,17],[64,76,22]].forEach(([x,y,r])=>{q.beginPath();q.arc(x,y,r,0,7);q.fill();});q.fillStyle='#4b4038';[[58,64],[76,64]].forEach(([x,y])=>{q.beginPath();q.arc(x,y,3,0,7);q.fill();});},
    q=>{q.fillStyle='#e6ead2';q.fillRect(0,0,128,128);q.strokeStyle='#7f9b6e';q.lineWidth=5;q.beginPath();q.moveTo(64,112);q.lineTo(64,30);q.stroke();q.fillStyle='#8fb07c';for(let i=0;i<4;i++)[-1,1].forEach(s=>{q.beginPath();q.ellipse(64+s*19,44+i*17,18,8,s*-0.5,0,7);q.fill();});}].map(f=>canvasTex(128,128,f));
  const MAKE={
    bed:[g=>{for(let i=0;i<5;i++)rbox(1.6,0.08,0.3,0xc9a57a,0,0,-0.92+i*0.46,g,0.02);bedding(g,0.08,0xefe6d6,0xb7c2b6,0xf7f1e4,1);},
      g=>{rbox(1.72,1.05,0.12,wood,0,0,-1.14,g,0.05);const a=cyl(0.86,0.86,0.12,wood,0,0,0,g,32);a.rotation.x=Math.PI/2;a.position.set(0,0.95,-1.14);a.scale.z=0.36;rbox(1.72,0.6,0.12,wood,0,0,1.14,g,0.05);[-0.8,0.8].forEach(x=>{rbox(0.1,0.3,2.3,woodD,x,0.14,0,g,0.03);[-1.14,1.14].forEach(z=>{cyl(0.075,0.075,z<0?1.25:0.72,woodD,x*1.06,0,z,g,12);sph(0.1,gold,x*1.06,z<0?1.32:0.79,z,g,14);});});
        bedding(g,0.3,cream,new T.MeshStandardMaterial({map:quiltTex,roughness:0.95}),white);},
      g=>{for(let i=0;i<22;i++){const a=i/22*Math.PI*2,x=Math.cos(a)*0.82,z=Math.sin(a)*1.12;sph(0.24+(i%3)*0.035,white,x,0.2,z,g,16);}[[-0.6,0.62,0.34],[-0.2,0.86,0.42],[0.28,0.84,0.42],[0.66,0.6,0.33],[0,0.55,0.42]].forEach(([x,y,r])=>sph(r,white,x,y,-1.16,g,20).scale.z=0.55);
        bedding(g,0.26,white,sky,white,1);const m=mesh(starGeo(0.17,0.12),mat(pink),0.42,0.62,-0.42,g);m.rotation.set(-1.1,0,0.3);},
      g=>{rbox(1.66,0.34,2.34,navyD,0,0.05,0,g,0.08);[[-0.74,-1.08],[0.74,-1.08],[-0.74,1.08],[0.74,1.08]].forEach(([x,z])=>sph(0.09,gold,x,0.06,z,g,12));const m=mesh(moonGeo(0.8,0.1),moonC,0,1.12,-1.2,g);m.rotation.z=0.5;rbox(1.5,0.5,0.1,navyD,0,0.3,-1.14,g,0.05);
        bedding(g,0.32,0xe9e4ff,nightCloth,lilac);const st=[[-0.12,1.35],[0.3,1.62],[0.42,1.12]].map(([x,y],i)=>flat(mesh(starGeo(0.07+i*0.012,0.03),starC,x,y,-1.1,g)));return (dt,t)=>{st.forEach((s,i)=>{s.rotation.z=Math.sin(t*0.9+i*2)*0.25;});};}],
    rug:[null,
      g=>{[brick,cream,0x9ab894,cream,0xe7c98a,brick].forEach((c,i)=>floorM(cyl(1.95-i*0.31,1.95-i*0.31,0.014,c,0,0.002+i*0.006,0,g,48)));for(let i=0;i<36;i++){const a=i/36*Math.PI*2;floorM(rbox(0.12,0.012,0.035,cream,Math.cos(a)*2.0,0.002,Math.sin(a)*2.0,g,0.004)).rotation.y=-a;}},
      g=>{[[0,0,1.6,sky],[-1.35,0.25,0.9,sky],[1.35,0.25,0.95,sky],[-0.7,-0.85,0.95,sky],[0.75,-0.85,1.0,sky],[0.05,0.85,1.0,sky]].forEach(([x,z,r,c],i)=>{floorM(cyl(r+0.08,r+0.08,0.014,c,x,0.002+i*0.0008,z,g,40));floorM(cyl(r,r,0.016,white,x,0.012+i*0.0012,z,g,40));});},
      g=>{floorM(cyl(1.98,1.98,0.014,gold,0,0.002,0,g,56));const t=canvasTex(512,512,(q,w)=>{q.fillStyle='#3d4377';q.fillRect(0,0,w,w);const P=[[120,150],[180,110],[250,130],[300,190],[380,180],[420,250],[150,330],[220,360],[290,330],[350,380]];q.strokeStyle='rgba(255,223,138,.5)';q.lineWidth=3;[[0,1],[1,2],[2,3],[3,4],[4,5],[6,7],[7,8],[8,9]].forEach(([a,b])=>{q.beginPath();q.moveTo(...P[a]);q.lineTo(...P[b]);q.stroke();});q.fillStyle='#ffe9b0';P.forEach(([x,y],i)=>{q.beginPath();q.arc(x,y,i%3?7:11,0,7);q.fill();});q.fillStyle='rgba(255,246,221,.7)';for(let i=0;i<90;i++){q.beginPath();q.arc((i*97)%w,(i*151+i*i)%w,1.4+(i%3),0,7);q.fill();}});
        const m=floorM(mesh(new T.CircleGeometry(1.88,56),new T.MeshStandardMaterial({map:t,roughness:0.95}),0,0.022,0,g));m.rotation.x=-Math.PI/2;}],
    desk:[null,
      g=>{rbox(1.7,0.09,0.78,wood,0,0.86,0,g,0.04);[[-0.75,-0.28],[0.75,-0.28],[-0.75,0.28],[0.75,0.28]].forEach(([x,z])=>rbox(0.09,0.86,0.09,woodD,x,0,z,g,0.02));rbox(1.5,0.22,0.64,woodD,0,0.64,0,g,0.03);rbox(0.7,0.15,0.04,wood,0,0.68,0.33,g,0.02);sph(0.035,gold,0,0.755,0.37,g,8);
        [[0x9ab894,0.42],[brick,0.36],[0xe7c98a,0.4]].forEach(([c,w],i)=>rbox(w,0.07,0.28,c,-0.5,0.95+i*0.075,-0.02,g,0.015).rotation.y=0.15*(i-1));cyl(0.08,0.065,0.14,cream,0.05,0.95,0.12,g,16);flat(cyl(0.068,0.068,0.005,0x8a5a3c,0.05,1.075,0.12,g,16));cyl(0.1,0.075,0.15,brick,0.58,0.95,-0.12,g,14);for(let i=0;i<7;i++)sph(0.075,i%2?0x86a878:0x9fc58d,0.58+Math.cos(i*0.9)*0.08,1.17+(i%3)*0.05,-0.12+Math.sin(i*0.9)*0.06,g,8);
        cyl(0.27,0.3,0.1,0x9ab894,0.1,0.42,0.78,g,20);[0,1,2].forEach(i=>cyl(0.035,0.045,0.42,woodD,0.1+Math.cos(i*2.1)*0.18,0,0.78+Math.sin(i*2.1)*0.18,g,8));},
      g=>{rbox(1.72,0.12,0.8,white,0,0.82,0,g,0.06);[-0.62,0.62].forEach(x=>{sph(0.28,white,x,0.22,0,g,18);sph(0.24,white,x,0.52,0,g,18);sph(0.2,white,x,0.74,0,g,16);});cloud(g,-0.45,1.07,-0.12,0.42,sky,0.8);[[0xf0b6c6,-0.5],[0xf6e39a,-0.42],[0xa8d5b5,-0.36]].forEach(([c,x],i)=>rod(g,[x,1.1,-0.12],[x+0.05*(i-1),1.42,-0.15],0.018,0.018,c,8));
        [[0.26,pink],[0.2,0xf6e39a],[0.14,0xa8d5e0]].forEach(([r,c])=>mesh(new T.TorusGeometry(r,0.032,8,24,Math.PI),mat(c),0.48,0.95,-0.16,g));cyl(0.075,0.06,0.13,pink,0.05,0.94,0.14,g,16);const p=sph(0.34,pink,0.1,0.24,0.8,g,20);p.scale.y=0.72;},
      g=>{rbox(1.7,0.09,0.78,navy,0,0.86,0,g,0.04);[-0.7,0.7].forEach(x=>{rbox(0.16,0.86,0.6,navyD,x,0,0,g,0.05);sph(0.035,gold,x,0.6,0.32,g,8);sph(0.035,gold,x,0.38,0.32,g,8);});rbox(1.3,0.18,0.5,navyD,0,0.68,-0.05,g,0.03);
        cyl(0.13,0.16,0.05,gold,-0.45,0.95,-0.05,g,18);cyl(0.02,0.02,0.14,gold,-0.45,1.0,-0.05,g,8);const gl=mesh(new T.SphereGeometry(0.21,24,18),nightCloth,-0.45,1.32,-0.05,g),rg=mesh(new T.TorusGeometry(0.26,0.018,8,36),mat(gold,0.4,0.4),-0.45,1.32,-0.05,g);rg.rotation.set(1.2,0.3,0);
        cyl(0.05,0.055,0.2,0xe9e4ff,0.5,0.95,-0.1,g,12);const f=flat(sph(0.035,glowMat(0xffc060,1.6),0.5,1.2,-0.1,g,10));f.scale.y=1.7;const r=cyl(0.045,0.045,0.6,0xf3e8d0,0,0,0,g,12);r.rotation.z=Math.PI/2;r.position.set(0.1,0.995,0.16);rbox(0.02,0.1,0.1,brick,0.1,0.945,0.16,g,0.01);
        cyl(0.28,0.3,0.1,lilac,0.1,0.42,0.78,g,20);cyl(0.06,0.08,0.42,navyD,0.1,0,0.78,g,12);cyl(0.24,0.26,0.05,navyD,0.1,0,0.78,g,18);return (dt,t)=>{gl.rotation.y+=dt*0.25;f.scale.x=0.9+Math.sin(t*9)*0.12;};}],
    shelf:[null,
      g=>{rbox(1.6,2.0,0.06,woodD,0,0,-0.18,g,0.02);[-0.79,0.79].forEach(x=>rbox(0.08,2.05,0.44,wood,x,0,0,g,0.03));[0,0.5,1.0,1.5,1.99].forEach(y=>rbox(1.62,0.07,0.44,wood,0,y,0,g,0.02));const cs=[brick,0x8fae92,0x7c9ec4,gold,0xb58aa5,cream,0x6f8f73];
        [0.07,0.57,1.07].forEach((y,r)=>{let x=-0.7,k=r*5;while(x<(r===1?0.1:0.62)){k++;const bw=0.09+(k%3)*0.022,b=rbox(bw,0.32+(k%4)*0.022,0.28,cs[(k*5+r)%7],x+bw/2,y,0.02,g,0.015);if(k%6===0)b.rotation.z=0.12;x+=bw+0.008;}});[0.3,0.56].forEach((x,i)=>{cyl(0.085,0.07,0.15,i?sage:brick,x,0.57,0.04,g,14);});[[-0.45,cream],[-0.12,brick],[0.2,sage]].forEach(([x,c])=>cyl(0.1,0.1,0.24,c,x,1.57,0,g,14));cyl(0.12,0.09,0.17,brick,0.52,1.57,0,g,14);for(let i=0;i<8;i++)sph(0.08,i%2?0x86a878:0x9fc58d,0.52+Math.cos(i*0.8)*0.12,1.78-(i%4)*0.07,0.05+Math.sin(i*0.8)*0.1,g,8);},
      g=>{[[-0.3,0.72,0.95],[0.32,1.32,0.85],[-0.25,1.92,0.75]].forEach(([x,y,k],r)=>{const c=cloud(g,x,y-0.1,-0.02,k*1.05,white,0.62);c.children.forEach(m=>{m.position.y=m.position.y*0.35;m.scale.y=0.5;});rbox(k*1.15,0.05,0.4,white,x,y,0,g,0.02);
          [[-0.3,pink],[0,0xf6e39a],[0.28,0xa8d5b5]].slice(0,3-(r>1?1:0)).forEach(([dx,cc],i)=>{const jx=x+dx*k;if((i+r)%3===2){const p=sph(0.13,cc,jx,y+0.17,0,g,14);sph(0.045,cc,jx-0.08,y+0.3,0,g,8);sph(0.045,cc,jx+0.08,y+0.3,0,g,8);p.scale.y=0.92;}else{cyl(0.09,0.09,0.2,cc,jx,y+0.05,0,g,14);cyl(0.07,0.07,0.05,white,jx,y+0.25,0,g,14);}});});
        const tail=[[-0.55,0.35],[0.5,0.42]].map(([x,y])=>cloud(g,x,y,0.05,0.3,sky,0.8));return (dt,t)=>{tail.forEach((c,i)=>{c.position.y=[0.35,0.42][i]+Math.sin(t*0.9+i*2)*0.05;});};},
      g=>{mesh(new T.TorusGeometry(0.95,0.1,12,48),mat(navyD),0,1.18,0,g).scale.z=2.2;const bk=cyl(0.94,0.94,0.05,0,0,0,0,g,48);bk.material=nightCloth;bk.rotation.x=Math.PI/2;bk.position.set(0,1.18,-0.18);[[0.62,1.5],[1.12,1.84],[1.6,1.5]].forEach(([y,w])=>rbox(w,0.06,0.4,navy,0,y,0,g,0.02));rbox(0.9,0.16,0.46,navyD,0,0,0,g,0.05);
        [[-0.5,0.68,0x8fd0c0],[-0.2,0.68,0xffc890],[-0.62,1.18,0xc7a8f0],[0.6,1.18,0x9fd0ff]].forEach(([x,y,c])=>{sph(0.1,glowMat(c,0.45),x,y+0.1,0,g,14);cyl(0.035,0.035,0.09,0xe9e4ff,x,y+0.18,0,g,10);sph(0.04,woodD,x,y+0.29,0,g,8);});const cs=[lilac,gold,0x7c9ec4,brick,navy,0xe9e4ff];for(let i=0;i<6;i++)rbox(0.09,0.28+(i%3)*0.03,0.26,cs[i],-0.28+i*0.1,1.18,0,g,0.012);for(let i=0;i<4;i++)rbox(0.09,0.26+(i%2)*0.04,0.26,cs[(i+2)%6],0.18+i*0.1,0.68,0,g,0.012);
        const st=mesh(starGeo(0.17,0.06),starC,0,1.83,-0.02,g);return (dt,t)=>{st.rotation.y=Math.sin(t*0.8)*0.5;};}],
    curtain:[null,
      g=>{[-1,1].forEach(s=>{folds(g,s*0.98-0.19,4,0.13,2.95,1.95,brick);for(let i=0;i<4;i++)cyl(0.125,0.13,0.1,cream,s*0.98-0.19+i*0.13,1.08,0,g,10).scale.z=0.65;rbox(0.58,0.08,0.2,gold,s*0.98,1.72,0.02,g,0.03);});for(let i=0;i<9;i++){const m=sph(0.17,i%2?cream:brick,-1.12+i*0.28,2.92,0.04,g,12);m.scale.set(0.9,0.85,0.5);}},
      g=>{const c=new T.MeshStandardMaterial({color:white,roughness:0.9,transparent:true,opacity:0.88});[-1,1].forEach(s=>{folds(g,s*1.0-0.22,5,0.11,2.98,2.0,c,0.1);for(let i=0;i<5;i++)sph(0.055,[pink,sky,0xf6e39a][i%3],s*1.0-0.22+i*0.11,0.96,0.03,g,10);});[-0.9,-0.45,0,0.45,0.9].forEach((x,i)=>cloud(g,x,2.98+(i%2)*0.05,0.06,0.42,white,0.5));},
      g=>{[-1,1].forEach(s=>folds(g,s*1.08-0.26,5,0.13,2.98,2.75,nightCloth,0.12));rbox(2.7,0.2,0.16,navyD,0,2.9,0.03,g,0.05);const st=[-0.62,-0.3,0.05,0.36,0.66].map((x,i)=>{const p=group(g,x,2.9,0.12),l=0.2+(i*7%3)*0.13;cyl(0.006,0.006,l,gold,0,-l,0,p,5);flat(mesh(starGeo(0.07,0.02),starC,0,-l-0.06,0,p));return p;});return (dt,t)=>{st.forEach((p,i)=>{p.rotation.z=Math.sin(t*1.1+i)*0.07;});};}],
    lamp:[null,
      g=>{cyl(0.24,0.28,0.06,woodD,0,0,0,g,24);cyl(0.03,0.035,1.6,wood,0,0.06,0,g,10);flat(mesh(new T.CylinderGeometry(0.2,0.36,0.42,26,1,true),new T.MeshStandardMaterial({color:0xffdca6,emissive:0xffc070,emissiveIntensity:0.85,side:T.DoubleSide,roughness:0.9}),0,1.75,0,g));sph(0.04,gold,0,2.0,0,g,10);cyl(0.006,0.006,0.24,gold,0.17,1.32,0.12,g,5);sph(0.03,gold,0.17,1.3,0.12,g,8);},
      g=>{cyl(0.24,0.28,0.06,white,0,0,0,g,24);cyl(0.03,0.03,1.55,white,0,0.06,0,g,10);const c=cloud(g,0,1.82,0,0.78,glowMat(0xfff0dc,0.4));c.children.forEach(flat);const dr=[-0.16,0.02,0.2].map((x,i)=>{const p=group(g,x,1.68,0.05),l=0.18+i%2*0.12;cyl(0.005,0.005,l,0xd8d2c6,0,-l,0,p,5);const d=sph(0.035,[sky,pink,sky][i],0,-l-0.02,0,p,10);d.scale.y=1.4;return p;});return (dt,t)=>{c.position.y=1.82+Math.sin(t*1.1)*0.03;dr.forEach((p,i)=>{p.rotation.z=Math.sin(t*1.4+i)*0.1;});};},
      g=>{cyl(0.24,0.28,0.06,navyD,0,0,0,g,24);cyl(0.03,0.03,1.3,gold,0,0.06,0,g,10);const m=flat(mesh(moonGeo(0.36,0.09),glowMat(0xffe9b0,0.95),-0.05,1.7,-0.04,g));m.rotation.z=0.35;const p=group(g,0.13,1.93,0.02);cyl(0.005,0.005,0.24,gold,0,-0.24,0,p,5);flat(mesh(starGeo(0.075,0.03),glowMat(0xffdf8a,0.9),0,-0.3,0,p));return (dt,t)=>{p.rotation.z=Math.sin(t*1.3)*0.14;};}],
    wall:[null,
      g=>{[[-0.72,-0.02,0.58],[0.02,0.12,0.7],[0.76,-0.04,0.56]].forEach(([x,y,s],i)=>{rbox(s+0.12,s+0.12,0.06,i===1?woodD:wood,x,y-(s+0.12)/2,0,g,0.03);rbox(s+0.02,s+0.02,0.02,cream,x,y-(s+0.02)/2,0.03,g,0.01);flat(mesh(new T.PlaneGeometry(s-0.08,s-0.08),new T.MeshStandardMaterial({map:picTex[i],roughness:0.9}),x,y,0.055,g));});},
      g=>{[[0.62,pink],[0.5,0xf6e39a],[0.38,0xa8d5b5],[0.27,0xa8c8e0]].forEach(([r,c])=>mesh(new T.TorusGeometry(r,0.055,10,36,Math.PI),mat(c),0,-0.28,0,g));cloud(g,-0.55,-0.3,0.05,0.62,white,0.5);cloud(g,0.58,-0.3,0.05,0.66,white,0.5);const c=[[-0.98,0.3],[1.02,0.24]].map(([x,y])=>cloud(g,x,y,0.04,0.36,sky,0.5));return (dt,t)=>{c.forEach((o,i)=>{o.position.x=[-0.98,1.02][i]+Math.sin(t*0.5+i*2)*0.07;});};},
      g=>{const P=[];for(let i=0;i<=10;i++)P.push([-1.15+i*0.23,(i%2?-0.12:0.2)-Math.sin(i/10*Math.PI)*0.12]);for(let i=0;i<10;i++)rod(g,[...P[i],0.02],[...P[i+1],0.02],0.008,0.008,navyD,5);const ms=[0,1].map(()=>glowMat(0xffdf8a,0.8));P.forEach(([x,y],i)=>flat(mesh(starGeo(i%3?0.075:0.12,0.03),ms[i%2],x,y-0.06,0.02,g)).rotation.z=i*0.5);const m=flat(mesh(moonGeo(0.24,0.05),moonC,0.02,-0.5,0,g));m.rotation.z=0.4;return (dt,t)=>{ms.forEach((o,i)=>{o.emissiveIntensity=0.65+Math.sin(t*1.6+i*Math.PI)*0.4;});};}],
    corner:[null,
      g=>{rbox(0.95,0.34,0.9,brick,0,0.14,0,g,0.12);rbox(0.95,0.95,0.26,brick,0,0.24,-0.4,g,0.12);[-0.5,0.5].forEach(x=>rbox(0.24,0.56,0.9,brick,x,0.14,0,g,0.11));rbox(0.68,0.16,0.68,cream,0,0.44,0.06,g,0.07);const p=rbox(0.4,0.36,0.14,0x9ab894,0.08,0.58,-0.2,g,0.06);p.rotation.set(-0.25,0,0.12);[[-0.4,-0.34],[0.4,-0.34],[-0.4,0.34],[0.4,0.34]].forEach(([x,z])=>cyl(0.05,0.04,0.15,woodD,x,0,z,g,8));
        cyl(0.22,0.17,0.32,0xd9a07e,-0.95,0,-0.35,g,18);for(let i=0;i<9;i++){const l=sph(0.17,i%2?0x7f9f70:0x98bd86,-0.95+Math.cos(i*0.75)*(0.1+i*0.018),0.55+i*0.09,-0.35+Math.sin(i*0.75)*(0.1+i*0.018),g,10);l.scale.set(1.25,0.4,0.75);l.rotation.y=-i*0.75;}},
      g=>{const b=sph(0.66,sky,0,0.36,-0.05,g,26);b.scale.set(1,0.62,0.95);const b2=sph(0.46,sky,0,0.72,-0.32,g,22);b2.scale.set(1.1,0.8,0.62);const s=group(g,0.02,0.72,0.12);for(let i=0;i<10;i++)sph(0.12,white,Math.cos(i*0.63)*0.13,0.16+Math.sin(i*1.9)*0.07,Math.sin(i*0.63)*0.1,s,12);sph(0.13,0xf3dcc8,0,0.27,0.17,s,14).scale.set(0.9,1,0.8);[-0.13,0.13].forEach(x=>{const e=sph(0.06,0xf3dcc8,x,0.33,0.14,s,8);e.scale.set(1.5,0.5,0.6);e.rotation.z=x>0?-0.4:0.4;});[-0.045,0.045].forEach(x=>flat(sph(0.017,0x4b4038,x,0.28,0.275,s,8)));   // 棉花羊
        cloud(g,-0.98,0.2,0.1,0.55,white);return (dt,t)=>{s.scale.y=1+Math.sin(t*1.7)*0.02;};},
      g=>{const top=[0.1,1.02,0];[[-0.35,0,0.38],[0.5,0,0.3],[0.08,0,-0.45]].forEach(p=>rod(g,p,top,0.03,0.035,gold,8));const tb=group(g,0.1,1.1,0,0.35);const a=rod(tb,[0,-0.14,-0.5],[0,0.42,0.62],0.09,0.13,navy,20);rod(tb,[0,0.37,0.52],[0,0.44,0.66],0.15,0.15,gold,20);rod(tb,[0,-0.2,-0.62],[0,-0.13,-0.48],0.055,0.055,gold,14);sph(0.08,gold,0,-0.02,0,tb,12);
        const c=sph(0.4,lilac,-0.85,0.13,0.25,g,22);c.scale.y=0.36;flat(mesh(starGeo(0.12,0.02),starC,-0.85,0.27,0.25,g)).rotation.x=-Math.PI/2;cyl(0.12,0.14,0.05,navyD,-0.8,0,-0.42,g,14);const l=flat(cyl(0.1,0.1,0.24,glowMat(0xffd890,0.9),-0.8,0.05,-0.42,g,14));cyl(0.13,0.12,0.05,navyD,-0.8,0.29,-0.42,g,14);return (dt,t)=>{tb.rotation.y=0.35+Math.sin(t*0.22)*0.25;l.material.emissiveIntensity=0.85+Math.sin(t*5)*0.1;};}]};
  // 各位置放在哪裡：位置、角度、碰撞（中心與半寬、半深、高）、布置時鏡頭看的點
  const AT={bed:{p:[3.12,0,-2.5],box:[3.12,-2.5,0.72,1.15,1],eye:[2.7,0.7,-2.0]},rug:{p:[0,0,0.35],eye:[0,0.1,0.4]},desk:{p:[-2.45,0,-3.32],box:[-2.45,-3.3,0.85,0.36,1.2],eye:[-2.4,1.0,-3.0]},shelf:{p:[-4.02,0,-0.75],ry:90*DEG,box:[-4.0,-0.75,0.26,0.8,2.2],eye:[-3.8,1.1,-0.7]},
    curtain:{p:[WX,0,-3.62],eye:[WX,2.0,-3.5]},lamp:{p:[1.86,0,-3.38],box:[1.86,-3.4,0.12,0.12,2],eye:[1.8,1.4,-3.2]},wall:{p:[3.12,2.35,-3.72],eye:[3.0,2.1,-3.5]},corner:{p:[3.4,0,1.35],ry:-58*DEG,box:[3.4,1.35,0.5,0.55,1.1],eye:[3.1,0.7,1.2]}};
  const now={},live={},baseCol=[...R.col];R.focus={};SLOTS.forEach(k=>{now[k]=-1;R.focus[k]=new T.Vector3(...AT[k].eye);});
  // 掛窗簾的桿子一直都在，看得出來這裡可以掛東西
  {const m=cyl(0.03,0.03,2.9,wood,0,0,0,S,8);m.rotation.z=Math.PI/2;m.position.set(WX,3.02,-3.62);[-1.45,1.45].forEach(x=>sph(0.06,gold,WX+x,3.02,-3.62,S,10));}
  const L=K.lamp(R,0xffc98a,0,7.5,1.75,1.8,-2.35);   // 燈一直都在，沒買燈時亮度 0
  const night={v:false},glow=()=>{const i=now.lamp,n=night.v?1.25:1;L.color.set([0xffc98a,0xffc070,0xfff0e0,0xffe0a0][i]||0xffc98a);L.intensity=i>0?7.5*n:0;R.lights.hemi.intensity=(i>0?1.25:1.08)*(night.v?0.82:1);R.lights.key.intensity=night.v?1.15:1.5;};
  R.put=(k,i)=>{i=i|0;if(now[k]===i)return;now[k]=i;const o=live[k];if(o){o.g.removeFromParent();o.g.traverse(m=>m.geometry?.dispose());}
    const A=AT[k],g=group(S,...A.p,A.ry||0),f=MAKE[k][i];live[k]={g,tick:f?f(g)||null:null,on:!!f};if(k==='bed')g.traverse(m=>{m.userData.spot='bed';});if(k==='lamp')glow();
    R.col.length=0;R.col.push(...baseCol);for(const s of SLOTS)if(live[s]?.on&&AT[s].box){const [x,z,hw,hd,h]=AT[s].box;R.col.push({x,z,hw,hd,h});}};
  R.set=()=>{const i=now.bed;return i>0&&SLOTS.every(k=>now[k]===i)?i:0;};   // 八樣都是同一種風格時回傳那個風格

  /* ---------- 整間同一種風格：空氣裡慢慢飄的小東西 ---------- */
  const dust=group(S,0,0,0),bits=[];for(let i=0;i<18;i++){const m=new T.Mesh(i%2?new T.SphereGeometry(0.03,8,6):starGeo(0.045,0.01),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0,depthWrite:false,toneMapped:false}));m.userData.noPick=true;m.castShadow=false;dust.add(m);bits.push({m,x:-3.6+(i*1.7)%7.2,z:-3+(i*1.1)%5,y:(i*0.53)%2.8,s:0.08+(i%4)*0.03});}
  R.tick.push((dt,t)=>{for(const k of SLOTS)live[k]?.tick?.(dt,t);
    const st=R.set();dust.visible=st>0;if(!st)return;bits.forEach((b,i)=>{b.y=(b.y+dt*b.s*(st===1?1:0.7))%2.9;b.m.position.set(b.x+Math.sin(t*0.4+i)*0.35,b.y+0.3,b.z+Math.cos(t*0.3+i)*0.2);b.m.rotation.y=t+i;b.m.scale.setScalar(st===2?1.7:1);b.m.material.color.set([0,0xffd9a0,0xffffff,0xffe9a8][st]);b.m.material.opacity=Math.sin(b.y/2.9*Math.PI)*(0.5+Math.sin(t*2+i*1.7)*0.3);});});

  /* ---------- 朋友送的紀念品：排在層板上 ---------- */
  const KEEP={
    mori:g=>{const c=0xc79a6c;sph(0.13,c,0,0.14,0,g,16).scale.set(0.85,0.85,1.3);sph(0.075,c,0,0.29,0.1,g,14);const b=mesh(new T.ConeGeometry(0.02,0.06,8),mat(woodD),0,0.285,0.19,g);b.rotation.x=Math.PI/2;sph(0.07,0xa9794f,0,0.17,-0.17,g,10).scale.set(0.8,0.4,1.5);[-0.04,0.04].forEach(x=>flat(sph(0.012,0x3b342c,x*1.4,0.31,0.14,g,6)));rbox(0.2,0.03,0.22,woodD,0,0,0,g,0.01);},
    pip:g=>{cyl(0.16,0.12,0.09,0xd9a765,0,0,0,g,20);cyl(0.14,0.14,0.03,0xf6d75a,0,0.08,0,g,20);for(let i=0;i<6;i++)sph(0.03,white,Math.cos(i*1.05)*0.1,0.125,Math.sin(i*1.05)*0.1,g,8);cyl(0.006,0.006,0.24,woodD,0,0.1,0,g,5);rbox(0.13,0.08,0.01,brick,0.065,0.26,0,g,0.004);},
    vega:g=>{const m=new T.MeshStandardMaterial({color:0xcfe0f0,transparent:true,opacity:0.32,roughness:0.1});flat(cyl(0.12,0.12,0.25,m,0,0,0,g,20));cyl(0.09,0.1,0.05,wood,0,0.25,0,g,16);const s=flat(mesh(starGeo(0.065,0.03),glowMat(0xffe08a,1.1),0,0.12,-0.015,g));return (dt,t)=>{s.rotation.y+=dt*0.7;s.position.y=0.12+Math.sin(t*1.5)*0.02;};},
    juno:g=>{const t=canvasTex(96,120,q=>{q.fillStyle='#cfe3da';q.fillRect(0,0,96,120);q.fillStyle='#fbf7ef';q.beginPath();q.arc(48,56,26,Math.PI,0);q.lineTo(74,98);[66,57,48,39,30].forEach((x,i)=>q.lineTo(x,i%2?98:90));q.lineTo(22,98);q.closePath();q.fill();q.fillStyle='#7fa58a';q.fillRect(24,68,48,8);q.fillStyle='#4b4038';[40,56].forEach(x=>{q.beginPath();q.arc(x,56,3,0,7);q.fill();});});const f=group(g,0,0,0.02);f.rotation.x=-0.16;rbox(0.27,0.33,0.03,wood,0,0,0,f,0.01);flat(mesh(new T.PlaneGeometry(0.22,0.28),new T.MeshStandardMaterial({map:t,roughness:0.9}),0,0.165,0.017,f));},
    pom:g=>{const c=0xb5564a;rbox(0.2,0.22,0.17,c,0,0.05,0,g,0.02);const a=cyl(0.1,0.1,0.17,c,0,0,0,g,20);a.rotation.x=Math.PI/2;a.position.set(0,0.27,0);rbox(0.12,0.018,0.01,0x3b2f2a,0,0.25,0.087,g,0.004);rbox(0.13,0.08,0.008,cream,0,0.12,0.087,g,0.004);rbox(0.22,0.05,0.19,woodD,0,0,0,g,0.01);const e=rbox(0.12,0.08,0.008,0xfffaf0,0.01,0.25,0.1,g,0.003);e.rotation.x=-0.25;},
    lulu:g=>{const b=flat(sph(0.12,glowMat(0xffe9c0,0.8),0,0.15,0,g,18));b.scale.y=1.15;for(let i=0;i<5;i++)flat(sph(0.042,b.material,-0.088+i*0.044,0.045,0.05-(i%2)*0.03,g,10));[-0.04,0.04].forEach(x=>flat(sph(0.013,0x4b4038,x,0.17,0.115,g,8)));return (dt,t)=>{b.material.emissiveIntensity=0.7+Math.sin(t*1.2)*0.2;};},
    faro:g=>{cyl(0.14,0.17,0.07,0x8a7f92,0,0,0,g,18);cyl(0.07,0.11,0.26,cream,0,0.07,0,g,18);cyl(0.088,0.096,0.05,0xb5695a,0,0.15,0,g,18);const l=flat(cyl(0.05,0.05,0.07,glowMat(0xffe6a0,1),0,0.33,0,g,14));const r=mesh(new T.ConeGeometry(0.085,0.09,16),mat(0xb5695a),0,0.445,0,g);return (dt,t)=>{l.material.emissiveIntensity=0.15+1.6*K.flash(t);};},
    cloud:g=>{g.position.set(0.38,0.62,0.02);g.rotation.y=0;const c=group(g,0,0,0),m=new T.MeshStandardMaterial({color:white,roughness:1,emissive:0xfff4e4,emissiveIntensity:0.35});[[0,0,0,0.085],[0.085,-0.015,0,0.062],[-0.085,-0.015,0,0.062],[0.04,0.045,-0.01,0.058],[-0.045,0.04,-0.01,0.055]].forEach(([x,y,z,r])=>flat(sph(r,m,x,y,z,c,14)));return (dt,t)=>{c.position.set(Math.sin(t*0.35)*0.22,Math.sin(t*1.1)*0.03,0);c.scale.setScalar(1+Math.sin(t*1.7)*0.04);};}};   // 小雲的一撮：不佔層板，飄在上面
  const kept={};R.keep=(ids,fresh)=>{Object.keys(KEEP).forEach((id,i)=>{if(!ids.includes(id)||kept[id])return;const g=group(keepG,-0.99+i*0.33,0,0,0.12*((i%3)-1));kept[id]={g,f:KEEP[id](g)||null};g.traverse(o=>{o.userData.spot='gifts';});});return fresh&&kept[fresh]?kept[fresh].g.getWorldPosition(new T.Vector3()):null;};
  R.tick.push((dt,t)=>{for(const k in kept)kept[k].f?.(dt,t);});

  return Object.assign(R,{host:{x:1.05,z:0.15,ry:-52*DEG,y:0,top:3.0},seat:new T.Vector3(-1.1,0,0.65),bed:new T.Vector3(1.95,0,-2.0),start:new T.Vector3(-2.6,0,1.95),
    // s＝visitState（季節、天氣、晚上了沒）加上 use（每個位置用哪個風格）、gifts（有哪些紀念品）
    dress(s){night.v=s.night;SLOTS.forEach(k=>R.put(k,s.use[k]));glow();R.keep(s.gifts);K.drawView(R.view,s,'field');}});
}
