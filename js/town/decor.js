// 小小送貨日：小店買得到的小鎮裝飾（花圃、彩旗、露天座位、鞦韆、熱氣球，和用流星屑換的夜晚裝飾）
// 買了才蓋出來（set），沒買的完全不佔畫面。名稱、說明、價格在 main.js 的 SHOP；這裡只管長相、位置和會動的部分。
// 位置（AT）是遊戲裡的實際座標（已經是地圖放大後的數字），挑過沒有房子、樹、客人路線的空地。
// 材質名稱 Glow_ 開頭：晚上會變亮；Season_ 開頭：換季會換顏色。
let T,H;   // T＝THREE，H＝主程式給的小工具（mesh、rbox、cyl、sph、mat、canvasTex、addCol、addFader…）

const AT={
  flower:[[[-3.9,1.9,0],[3.9,1.9,0]],[[-6.6,6.2,Math.PI/2],[6.6,6.2,Math.PI/2]]],   // [x,z,轉向]；第一級兩個、第二級再兩個
  flagPoles:[[-5.2,4.4],[5.2,4.4],[6.4,10.2],[-6.3,10.4]],
  terrace:[-9.2,10.6],swing:[-13.6,-16.5],balloon:[-10.3,-7.6],
  moon:[8.9,10.8],wish:[3.7,20.3],
  easel:[5.9,0.3,-0.2],                                                               // 咖啡店外的畫架（Juno 送的畫），[x,z,轉向]
  starPath:[4.1,13.3,27.8,19.3],                                                      // 廣場 → 觀景台的小路
  flies:[[-14.4,27.4,5,3],[-9.2,10.6,3,3],[-13.2,-15.5,3,3],[0,8.4,6,6],[-3.6,-29,3.5,3]],   // [x,z,左右範圍,前後範圍]
};
const COLS=[0xe59a86,0xf2cf7e,0x9cc3a0,0x8fb3d9,0xf4ecdc];
const built={},TICK=[],HALO=[];
let seasonNow=null;

let swingG=null;
export const swingAngle=()=>swingG?swingG.rotation.x:0;   // 鞦韆現在盪到幾度（小泡坐在上面時跟著動）
export let easelG=null;   // 畫架整組（可以點）
export function init(three,helpers){T=three;H=helpers;}
// 買了（或讀檔）時呼叫：level＝目前等級。已經蓋好的不會重蓋
export function set(id,level){
  for(let l=(built[id]||0)+1;l<=level;l++){BUILD[id](l);built[id]=l;}
  if(level)season(seasonNow);}
// 剛買到的東西在哪裡（放煙霧特效用）
export function where(id,level){const p={flower:AT.flower[level-1]?.[1],flags:AT.flagPoles[0],terrace:AT.terrace,swing:AT.swing,balloon:AT.balloon,moon:AT.moon,stars:AT.starPath,flies:AT.flies[1],wish:AT.wish,easel:AT.easel}[id];
  return p?new T.Vector3(p[0],0,p[1]):null;}
// 站在畫架前面看畫的位置
export const easelSpot=()=>{const [x,z,a]=AT.easel;return new T.Vector3(x+Math.sin(a)*1.25,0,z+Math.cos(a)*1.25);};
// 每格畫面更新。o＝{time,glow（0 白天～1 晚上）,pos（主角位置）}
export function update(dt,o){for(const f of TICK)f(dt,o);
  for(const s of HALO){s.visible=o.glow>0.03;s.material.opacity=o.glow*(0.42+0.1*Math.sin(o.time*1.7+s.position.x));}}
// 換季：花、樹葉換顏色（冬天的花圃改成紅果子和雪）
const FLOWERS=[[0xf6b8c8,0xf7e08f,0xffffff],[0xf08a78,0xf7d06a,0xb7a2dc],[0xe0894a,0xd8b04a,0xb8604a],[0xc8493f,0xf2f6f4,0xc8493f]];
const GROUPS=[];
export function season(se){seasonNow=se;if(!se)return;
  const fl=FLOWERS[se.i];
  for(const g of GROUPS)g.traverse(o=>{const m=o.isMesh&&o.material,k=m&&/^Season_(leaf|flower)(\d)/.exec(m.name||'');if(k)m.color.setHex(k[1]==='leaf'?se.leaf[+k[2]]:fl[+k[2]]);});}

/* ---------- 小工具 ---------- */
const own={};
function named(name,o){return own[name]||(own[name]=Object.assign(new T.MeshStandardMaterial({roughness:0.82,...o}),{name}));}
const glow=(name,col,e=0.5)=>named('Glow_'+name,{color:col,emissive:new T.Color(col).multiplyScalar(0.55),emissiveIntensity:e,roughness:0.4});
const leaf=i=>named('Season_leaf'+i,{color:0x9fc58d}),flower=i=>named('Season_flower'+i,{color:0xffffff});
function group(x,z,ry=0){const g=new T.Group();g.position.set(x,0,z);g.rotation.y=ry;g.userData.noPick=true;H.scene.add(g);GROUPS.push(g);return g;}
// 同一個材質的小零件合成一塊，減少畫面負擔。會動的部分（userData.move）另外合
function bake(root){root.updateMatrixWorld(true);const inv=new T.Matrix4().copy(root.matrixWorld).invert(),by=new Map();
  (function walk(o){for(const c of [...o.children]){if(c.userData.move){bake(c);continue;}walk(c);
    if(c.isMesh&&!c.isInstancedMesh){if(!by.has(c.material))by.set(c.material,[]);by.get(c.material).push(c);}}})(root);
  for(const [m,list] of by){const P=[],N=[];
    for(const c of list){let g=c.geometry.index?c.geometry.toNonIndexed():c.geometry.clone();g.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,c.matrixWorld));
      P.push(g.attributes.position.array);N.push(g.attributes.normal.array);c.removeFromParent();}
    const cat=a=>{const r=new Float32Array(a.reduce((s,x)=>s+x.length,0));let i=0;for(const x of a){r.set(x,i);i+=x.length;}return r;};
    const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(cat(P),3));g.setAttribute('normal',new T.BufferAttribute(cat(N),3));
    const k=H.mesh(g,m,0,0,0,root);k.receiveShadow=true;}}
// 蓋好收尾：合併零件；fade＝擋到鏡頭時淡到多透明（不寫就不會變淡）
function finish(g,fade){bake(g);if(fade)H.addFader(g,fade);const ms=new Set();g.traverse(o=>{if(o.isMesh)ms.add(o.material);});H.addGlow([...ms]);}
// 兩點之間拉一根細棍（繩子、樹枝）
function rod(a,b,r,c,parent){const d=new T.Vector3().subVectors(b,a),m=H.mesh(new T.CylinderGeometry(r,r,d.length(),6),H.mat(c),0,0,0,parent);
  m.position.copy(a).addScaledVector(d,0.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return m;}
const V=(x,y,z)=>new T.Vector3(x,y,z);
function starGeo(r,d){const s=new T.Shape();for(let i=0;i<10;i++){const a=i/10*Math.PI*2+Math.PI/2,k=i%2?r*0.5:r;s[i?'lineTo':'moveTo'](Math.cos(a)*k,Math.sin(a)*k);}s.closePath();
  const g=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,bevelSize:r*0.12,bevelThickness:d*0.4,bevelSegments:2});g.translate(0,0,-d/2);return g;}
let haloTex=null;
function halo(x,y,z,size,col,parent){haloTex=haloTex||H.canvasTex(64,64,q=>{const r=q.createRadialGradient(32,32,1,32,32,31);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(0.35,'rgba(255,255,255,.35)');r.addColorStop(1,'rgba(255,255,255,0)');q.fillStyle=r;q.fillRect(0,0,64,64);});
  const s=new T.Sprite(new T.SpriteMaterial({map:haloTex,color:col,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending}));
  s.position.set(x,y,z);s.scale.setScalar(size);s.visible=false;s.userData.noPick=true;parent.add(s);HALO.push(s);}

/* ---------- 各種裝飾 ---------- */
const WOOD=0xbf9165,WOODD=0x8a6242,CREAM=0xf4ecdc,ROPE=0xd9c6a0;
const BUILD={
  // 花圃：木頭花箱，裡面的花依季節換顏色
  flower(l){for(const [x,z,ry] of AT.flower[l-1]){const g=group(x,z,ry);
    H.rbox(1.9,0.42,0.62,WOOD,0,0.05,0,g,0.08);H.rbox(2.02,0.1,0.74,WOODD,0,0.42,0,g,0.04);H.rbox(1.76,0.06,0.5,0x6b4a34,0,0.48,0,g,0.02);
    [-0.8,0.8].forEach(a=>H.rbox(0.16,0.1,0.6,WOODD,a,0,0,g,0.03));
    for(let i=0;i<9;i++){const a=-0.76+i*0.19,b=((i*37)%5-2)*0.075;const f=H.sph(0.17,named('Leaf_bed',{color:0x86ad7d}),a,0.56,b*0.6,g,10);f.scale.set(1,0.75,1);
      H.sph(0.105,flower(i%3),a,0.74+(i%2)*0.09,b,g,10).scale.set(1.15,0.8,1.15);H.sph(0.045,H.mat(0xf2cf7e),a,0.82+(i%2)*0.09,b+0.02,g,8);}
    finish(g);const side=Math.abs(Math.sin(ry))>0.5;H.addCol(x,z,side?0.35:0.98,side?0.98:0.35,0.9);}},

  // 畫架：Juno 送的畫（不是買的，送滿 12 杯後出現），頂上掛一盞小燈，晚上也看得到
  easel(){const [x,z,a]=AT.easel,g=easelG=group(x,z,a);g.userData.noPick=false;
    [-1,1].forEach(s=>rod(V(s*0.62,0,0.3),V(s*0.12,2.15,-0.12),0.045,WOOD,g));rod(V(0,0,-0.72),V(0,2.0,-0.16),0.04,WOODD,g);rod(V(-0.42,0.95,0.12),V(0.42,0.95,0.12),0.03,WOODD,g);
    H.rbox(1.6,0.07,0.2,WOOD,0,0.62,0.22,g,0.02);H.rbox(0.3,0.09,0.12,WOODD,0,1.86,-0.02,g,0.02);
    const c=new T.Group();c.position.set(0,0.69,0.2);c.rotation.x=-0.17;g.add(c);H.rbox(1.6,1.13,0.05,WOODD,0,0,-0.01,c,0.02);H.rbox(1.5,1.03,0.04,CREAM,0,0.05,0.005,c,0.01);
    rod(V(0,2.1,-0.12),V(0,2.32,0.34),0.022,0x5b6a80,g);H.sph(0.1,glow('easel',0xffe2a0,0.4),0,2.22,0.36,g,12);
    [[-0.5,0xe58f8f],[-0.36,0x8fb8e0],[-0.22,0xf7d46a]].forEach(([px,col])=>H.cyl(0.055,0.05,0.09,col,px,0.69,0.27,g,10));
    H.addCol(x,z,0.72,0.42,1.9);finish(g);halo(0,2.1,0.5,2.4,0xffdf9a,g);
    // 畫：合併零件時會丟掉貼圖座標，所以最後才掛上去
    const t=H.canvasTex(480,330,q=>H.portrait(q,480,330)),p=H.mesh(new T.PlaneGeometry(1.4,0.9625),new T.MeshStandardMaterial({map:t,roughness:0.9,emissive:0xffffff,emissiveMap:t,emissiveIntensity:0.28}),0,0.69+0.565*Math.cos(0.17)+0.035*Math.sin(0.17),0.2-0.565*Math.sin(0.17)+0.035*Math.cos(0.17),g);p.rotation.x=-0.17;p.castShadow=false;p.receiveShadow=true;},

  // 彩旗：廣場四根木桿，和咖啡店屋簷之間拉三角旗，會隨風擺
  flags(){const g=group(0,0),top=3.35,P=AT.flagPoles.map(([x,z])=>V(x,top,z));
    AT.flagPoles.forEach(([x,z])=>{H.cyl(0.06,0.09,top+0.1,WOOD,x,0,z,g,10);H.cyl(0.2,0.26,0.16,0xc9bca2,x,0,z,g,12);H.sph(0.13,0xf2cf7e,x,top+0.17,z,g,12);H.addCol(x,z,0.15,0.15,3);});
    const runs=[[V(-4.75,3.3,-2.75),P[0]],[V(4.75,3.3,-2.75),P[1]],[P[0],P[1]],[P[1],P[2]],[P[0],P[3]]],F=[];
    for(const [a,b] of runs){const len=a.distanceTo(b),n=Math.round(len/0.52),sag=len*0.055,at=t=>V(a.x+(b.x-a.x)*t,a.y+(b.y-a.y)*t-Math.sin(t*Math.PI)*sag,a.z+(b.z-a.z)*t);
      for(let i=0;i<12;i++)rod(at(i/12),at((i+1)/12),0.014,WOODD,g);
      const ry=-Math.atan2(b.z-a.z,b.x-a.x);for(let i=0;i<n;i++)F.push([at((i+0.5)/n),ry]);}
    const s=new T.Shape();s.moveTo(-0.17,0);s.lineTo(0.17,0);s.lineTo(0,-0.38);s.closePath();
    const im=new T.InstancedMesh(new T.ExtrudeGeometry(s,{depth:0.02,bevelEnabled:false}),new T.MeshStandardMaterial({roughness:0.9}),F.length);
    im.castShadow=true;im.frustumCulled=false;F.forEach((f,i)=>im.setColorAt(i,new T.Color(COLS[i%5])));g.add(im);
    const m=new T.Matrix4(),q=new T.Quaternion(),e=new T.Euler(0,0,0,'YXZ'),one=V(1,1,1);
    TICK.push((dt,o)=>{F.forEach(([p,ry],i)=>{m.compose(p,q.setFromEuler(e.set(Math.sin(o.time*1.9+i*0.55)*0.3,ry,0)),one);im.setMatrixAt(i,m);});im.instanceMatrix.needsUpdate=true;});
    finish(g);},

  // 露天座位：條紋陽傘、圓桌、三張小凳子，桌上有熱飲
  terrace(){const [x,z]=AT.terrace,g=group(x,z);
    H.cyl(0.95,0.95,0.09,CREAM,0,0.78,0,g,32);H.cyl(0.99,0.95,0.05,WOOD,0,0.74,0,g,32);H.cyl(0.07,0.09,2.75,WOODD,0,0,0,g,12);H.cyl(0.36,0.44,0.14,0xc9bca2,0,0,0,g,20);
    for(let i=0;i<10;i++)H.mesh(new T.ConeGeometry(1.85,0.75,3,1,true,i*Math.PI/5,Math.PI/5),named(i%2?'Umb_a':'Umb_b',{color:i%2?0xf4ecdc:0xdf8f7a,side:T.DoubleSide}),0,2.75,0,g);
    H.sph(0.1,0xf2cf7e,0,3.16,0,g,12);
    [0.5,2.6,4.7].forEach((a,i)=>{const sx=Math.cos(a)*1.5,sz=Math.sin(a)*1.5;H.cyl(0.3,0.33,0.13,[0x9cc3a0,0xf2cf7e,0x8fb3d9][i],sx,0.45,sz,g,20);H.cyl(0.05,0.05,0.4,WOODD,sx,0.06,sz,g,8);H.cyl(0.2,0.24,0.06,WOODD,sx,0,sz,g,16);H.addCol(x+sx,z+sz,0.24,0.24,0.7);
      if(i<2){const cx=Math.cos(a)*0.6,cz=Math.sin(a)*0.6;H.cyl(0.17,0.17,0.025,CREAM,cx,0.87,cz,g,16);H.cyl(0.1,0.075,0.15,[0xdf8f7a,0x8fb3d9][i],cx,0.89,cz,g,16);H.cyl(0.085,0.085,0.01,0x7a4a35,cx,1.035,cz,g,16);}});
    H.addCol(x,z,0.75,0.75,1.1);finish(g,0.22);},

  // 鞦韆：平常輕輕晃，小泡靠近時晃得比較高
  swing(){const [x,z]=AT.swing,g=group(x,z),h=2.7;
    [-1.35,1.35].forEach(a=>{rod(V(a,0,-0.85),V(a,h,0),0.085,WOOD,g);rod(V(a,0,0.85),V(a,h,0),0.085,WOOD,g);rod(V(a,1.1,-0.5),V(a,1.1,0.5),0.05,WOODD,g);H.sph(0.14,0xf2cf7e,a,h+0.03,0,g,12);H.addCol(x+a,z,0.15,0.9,2.6);
      [-0.85,0.85].forEach(b=>{H.sph(0.12,0xf6b8c8,a+0.1,0.1,b,g,8);H.sph(0.1,0xffffff,a-0.1,0.08,b+0.06,g,8);H.sph(0.16,named('Leaf_bed',{color:0x86ad7d}),a,0.04,b,g,8);});});
    rod(V(-1.45,h,0),V(1.45,h,0),0.095,WOOD,g);
    const s=new T.Group();s.userData.move=true;s.position.y=h;g.add(s);
    [-0.5,0.5].forEach(a=>{rod(V(a,0,0),V(a,-2.02,0),0.022,ROPE,s);for(let i=0;i<5;i++)H.sph(0.06,i%2?0xf6b8c8:0x9cc3a0,a,-0.35-i*0.33,0.03,s,8);});
    H.rbox(1.25,0.09,0.44,WOODD,0,-2.1,0,s,0.04);H.rbox(1.1,0.08,0.36,0xdf8f7a,0,-2.02,0,s,0.04);
    let k=0.1;swingG=s;TICK.push((dt,o)=>{const near=Math.hypot(o.pos.x-x,o.pos.z-z)<3.4;k+=((near?0.42:0.1)-k)*Math.min(1,dt*1.2);s.rotation.x=Math.sin(o.time*1.75)*k;});
    finish(g);},

  // 熱氣球：用繩子繫在麵包店旁的草地上，慢慢浮上浮下
  balloon(){const [x,z]=AT.balloon,g=group(x,z),f=new T.Group();f.userData.move=true;g.add(f);
    const prof=[[0.42,0],[0.62,0.28],[1.05,0.85],[1.5,1.5],[1.74,2.2],[1.66,2.95],[1.3,3.5],[0.75,3.84],[0,3.98]].map(p=>new T.Vector2(...p));
    const curve=new T.SplineCurve(prof).getPoints(28).map(p=>new T.Vector2(Math.max(0,p.x),p.y));
    for(let i=0;i<12;i++)H.mesh(new T.LatheGeometry(curve,4,i*Math.PI/6,Math.PI/6),named(['Bal_a','Bal_b','Bal_c'][i%3],{color:[0xe59a86,0xf7ead2,0xf2cf7e][i%3],side:T.DoubleSide}),0,2.75,0,f);
    H.mesh(new T.TorusGeometry(0.43,0.05,8,28),H.mat(WOODD),0,2.76,0,f).rotation.x=Math.PI/2;
    H.cyl(0.52,0.44,0.62,WOOD,0,1.05,0,f,20);H.mesh(new T.TorusGeometry(0.53,0.06,8,28),H.mat(WOODD),0,1.68,0,f).rotation.x=Math.PI/2;H.mesh(new T.TorusGeometry(0.49,0.035,8,28),H.mat(ROPE),0,1.34,0,f).rotation.x=Math.PI/2;
    H.cyl(0.11,0.14,0.14,0x5b4a3a,0,2.3,0,f,12);H.sph(0.12,glow('burner',0xffb45e,0.7),0,2.5,0,f,10).scale.y=1.4;
    for(let i=0;i<4;i++){const a=i*Math.PI/2+0.4,c=Math.cos(a),s=Math.sin(a);rod(V(c*0.5,1.68,s*0.5),V(c*0.43,2.76,s*0.43),0.018,ROPE,f);H.sph(0.11,0xd9b98a,c*0.6,1.42,s*0.6,f,10).scale.y=1.4;}
    for(let i=0;i<3;i++){const a=i*2.1+0.3,px=Math.cos(a)*1.25,pz=Math.sin(a)*1.25;H.cyl(0.05,0.07,0.32,WOODD,px,0,pz,g,8);}
    const R=[0,1,2].map(i=>{const a=i*2.1+0.3,m=H.mesh(new T.CylinderGeometry(0.016,0.016,1,6),H.mat(ROPE),0,0,0,g);m.userData.move=true;return [m,V(Math.cos(a)*1.25,0.28,Math.sin(a)*1.25),V(Math.cos(a)*0.4,1.08,Math.sin(a)*0.4)];});
    const e=V(0,0,0),d=V(0,0,0),up=V(0,1,0);
    const pose=t=>{f.position.y=Math.sin(t*0.6)*0.22;f.rotation.z=Math.sin(t*0.43)*0.025;
      for(const [m,a,b] of R){e.copy(b);e.y+=f.position.y;d.subVectors(e,a);const L=d.length();m.position.copy(a).addScaledVector(d,0.5);m.scale.y=L;m.quaternion.setFromUnitVectors(up,d.normalize());}};
    pose(0);TICK.push((dt,o)=>pose(o.time));H.addCol(x,z,1.1,1.1,2.4);finish(g,0.08);},

  // 月亮燈：彎彎的燈桿上掛一枚月亮
  moon(){const [x,z]=AT.moon,g=group(x,z);
    H.cyl(0.25,0.32,0.16,0xc9bca2,0,0,0,g,16);H.cyl(0.06,0.085,2.3,0x5b6a80,0,0.1,0,g,10);
    const arc=new T.QuadraticBezierCurve3(V(0,2.35,0),V(0,3.25,0),V(-0.85,3.05,0));H.mesh(new T.TubeGeometry(arc,14,0.055,8),H.mat(0x5b6a80),0,0,0,g);H.sph(0.09,0xf2cf7e,-0.85,3.05,0,g,10);
    const s=new T.Group();s.userData.move=true;s.position.set(-0.85,3.05,0);g.add(s);rod(V(0,0,0),V(0,-0.36,0),0.014,ROPE,s);
    const sh=new T.Shape();sh.absarc(0,0,0.5,Math.PI*0.32,Math.PI*1.68,false);sh.absarc(0.3,0,0.46,Math.PI*1.45,Math.PI*0.55,true);sh.closePath();
    const mg=new T.ExtrudeGeometry(sh,{depth:0.14,bevelEnabled:true,bevelSize:0.05,bevelThickness:0.05,bevelSegments:3,curveSegments:24});mg.translate(0,0,-0.07);
    H.mesh(mg,glow('moon',0xffe7a6,0.55),0.1,-0.86,0,s);H.mesh(starGeo(0.13,0.05),glow('moon',0xffe7a6,0.55),0.28,-0.84,0,s);
    TICK.push((dt,o)=>{s.rotation.z=Math.sin(o.time*1.1)*0.07;});H.addCol(x,z,0.25,0.25,2.4);finish(g);halo(-0.8,2.2,0.1,3.4,0xffdf9a,g);},

  // 星星小路：往觀景台的小路兩旁插上星星燈
  stars(){const [x1,z1,x2,z2]=AT.starPath,g=group(0,0),L=Math.hypot(x2-x1,z2-z1),ux=(x2-x1)/L,uz=(z2-z1)/L,sg=starGeo(0.2,0.08);
    for(let i=0;i<8;i++){const t=2+i*(L-4)/7,k=i%2?1.05:-1.05,x=x1+ux*t-uz*k,z=z1+uz*t+ux*k;
      H.cyl(0.03,0.045,0.8,0x5b6a80,x,0,z,g,8);H.cyl(0.1,0.14,0.07,0xc9bca2,x,0,z,g,10);
      const s=H.mesh(sg,glow(['star0','star1','star2'][i%3],[0xffe08a,0xbfe8f2,0xf7c2d4][i%3],0.45),x,0.98,z,g);s.rotation.y=(i%2?0.35:-0.35);halo(x,0.98,z,1.7,[0xffd98a,0xa8dcf0,0xf7b2ca][i%3],g);}
    finish(g);},

  // 螢火蟲：傍晚以後出現在花田、草地和噴泉邊
  flies(){const g=group(0,0),F=[];AT.flies.forEach(([x,z,rx,rz],k)=>{for(let i=0;i<14;i++){const h=n=>{const v=Math.sin((k*31+i)*12.9898+n*78.233)*43758.5453;return v-Math.floor(v);};F.push([x+(h(1)-0.5)*2*rx,0.5+h(2)*1.5,z+(h(3)-0.5)*2*rz,h(4)*6.28,0.5+h(5)*0.7]);}});
    const im=new T.InstancedMesh(new T.SphereGeometry(0.08,8,6),new T.MeshBasicMaterial({color:0xf4f29a,toneMapped:false,fog:false,transparent:true}),F.length);im.frustumCulled=false;im.visible=false;g.add(im);
    const m=new T.Matrix4();TICK.push((dt,o)=>{im.visible=o.glow>0.05;if(!im.visible)return;im.material.opacity=Math.min(1,o.glow*1.6);
      F.forEach(([x,y,z,a,v],i)=>{const t=o.time*v+a,s=(0.35+0.65*Math.max(0,Math.sin(t*1.7)))*Math.min(1,o.glow*1.6);m.makeScale(s,s,s);m.setPosition(x+Math.sin(t*0.7)*0.8,y+Math.sin(t*1.1)*0.3,z+Math.cos(t*0.6)*0.8);im.setMatrixAt(i,m);});im.instanceMatrix.needsUpdate=true;});},

  // 許願樹：掛滿小星星和許願紙條的樹
  wish(){const [x,z]=AT.wish,g=group(x,z);
    H.cyl(0.75,0.85,0.22,0xc9bca2,0,0,0,g,24);H.cyl(0.62,0.62,0.05,0x6b4a34,0,0.2,0,g,24);H.cyl(0.17,0.27,1.55,WOODD,0,0.2,0,g,12);
    [[0,2.55,0,1.1],[0.75,2.15,0.25,0.75],[-0.75,2.25,0.1,0.75],[0.1,3.25,0,0.75],[0.05,2.1,-0.7,0.7],[-0.15,2.15,0.7,0.68]].forEach(([a,b,c,r],i)=>H.sph(r,leaf(i%3),a,b,c,g,18));
    const sg=starGeo(0.17,0.06);   // 掛在樹冠外側，鏡頭從上面看才看得到
    for(let i=0;i<14;i++){const a=i*2.4,r=[1.55,1.5,1.32,1.0][i%4],y=[1.75,2.25,2.8,3.3][i%4],sx=Math.cos(a)*r,sz=Math.sin(a)*r;rod(V(sx,y+0.1,sz),V(sx*0.7,y+0.45,sz*0.7),0.01,ROPE,g);
      if(i%3===2){const c=H.rbox(0.17,0.3,0.02,[0xf7ead2,0xf6b8c8,0xb9dcd2][i%4%3],sx,y-0.2,sz,g,0.01);c.rotation.y=-a+Math.PI/2;}
      else{const s=H.mesh(sg,glow('wish'+i%2,i%2?0xffe08a:0xffc2b0,0.5),sx,y,sz,g);s.rotation.y=-a+Math.PI/2;}}
    H.mesh(starGeo(0.3,0.1),glow('wish1',0xffe08a,0.5),0,4.15,0,g);
    H.addCol(x,z,0.7,0.7,5);finish(g,0.22);halo(0,4.15,0,2.2,0xffd98a,g);halo(0,1.9,0.9,3.4,0xffc9a0,g);},
};
