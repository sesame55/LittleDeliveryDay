// 小小送貨日：燈塔篇用到的東西——閃光的節奏、觀景台上的大燈、雲橋、Faro 的帽子和鬍子。
// 只管長什麼樣子；對話在 data.js 的 LIGHT，流程在 index.html 的「燈塔篇」區塊。
// 閃光：一下代表一個字。平常三下、停、兩下（我還在／你呢）；大家回答之後，改成三下、停、三下（我還在／你也在）。

let answered=false;
export function setAnswered(v){answered=!!v;}
const DOTS=[0,0.7,1.4,3.0,3.7,4.4];
// 現在這一刻燈塔亮不亮（0 或 1）。t＝遊戲時間，七秒一輪；小鎮的燈塔、Mori 和 Vega 家的窗、小泡房間的小燈塔都用同一個
export function flash(t){const p=t%7;return DOTS.some((a,i)=>(i<5||answered)&&p>=a&&p<a+0.38)?1:0;}

export function build(T,H){const {scene,mesh,rbox,cyl,sph,mat,glowT,DECK,at,LH}=H,wood=0xa9794f,woodD=0x7a5438,gold=0xe7c46b;
  /* ---------- 大燈：四樣東西一件一件裝上去（parts：pom 推車、pip 烤盤、juno 玻璃、vega 鏡片） ---------- */
  const g=new T.Group(),[lx,lz]=at(3.7,0.92);g.position.set(lx,0.08,lz);g.rotation.y=Math.PI/2-DECK.ang;scene.add(g);   // 正面（+z）朝燈塔
  const part={};for(const k of ['pom','pip','juno','vega']){part[k]=new T.Group();part[k].visible=false;g.add(part[k]);}
  {const p=part.pom;rbox(0.9,0.12,0.95,wood,0,0.3,0,p,0.03);[-0.42,0.42].forEach(x=>rbox(0.06,0.22,0.95,woodD,x,0.38,0,p,0.02));[-0.5,0.5].forEach(x=>{const w=mesh(new T.TorusGeometry(0.24,0.05,10,24),mat(woodD),x,0.27,0,p);w.rotation.y=Math.PI/2;[0,1,2].forEach(i=>{const s=rbox(0.03,0.44,0.03,wood,x,0.05,0,p,0.01);s.rotation.x=i*Math.PI/3;});});
   [-0.3,0.3].forEach(x=>{const h=cyl(0.03,0.03,0.7,woodD,0,0,0,p,8);h.rotation.x=-1.15;h.position.set(x,0.58,-0.74);});rbox(0.62,0.05,0.05,woodD,0,0.72,-1.06,p,0.02);}
  {const p=part.pip;cyl(0.06,0.08,0.5,woodD,0,0.42,-0.05,p,10);const m=new T.MeshStandardMaterial({color:0xf2cf7a,metalness:0.75,roughness:0.22,side:T.DoubleSide,emissive:0xffb84a,emissiveIntensity:0.05});   // 擦亮的大烤盤：凹面朝外
   const d=mesh(new T.SphereGeometry(0.78,32,14,0,Math.PI*2,0,Math.PI*0.36),m,0,1.25,0.35,p);d.rotation.x=-Math.PI/2;const r=mesh(new T.TorusGeometry(0.71,0.045,10,40),mat(gold,0.35,0.6),0,1.25,0.02,p);p.userData.m=m;r.castShadow=false;d.position.z=0.36;}
  {const p=part.juno,m=new T.MeshStandardMaterial({color:0xf0a45c,transparent:true,opacity:0.5,roughness:0.15,emissive:0xff9a4a,emissiveIntensity:0.15,side:T.DoubleSide});const c=mesh(new T.CircleGeometry(0.6,40),m,0,1.25,0.26,p);c.castShadow=false;[0,1,2].forEach(i=>{const b=rbox(0.02,1.2,0.02,woodD,0,0.65,0.27,p,0.006);b.rotation.z=i*Math.PI/3;});const r=mesh(new T.TorusGeometry(0.61,0.035,8,40),mat(woodD),0,1.25,0.26,p);r.castShadow=false;p.userData.m=m;}
  {const p=part.vega,m=new T.MeshStandardMaterial({color:0xdcecf8,transparent:true,opacity:0.7,roughness:0.08,emissive:0xfff0c0,emissiveIntensity:0.1});const s=sph(0.2,m,0,1.25,0.36,p,20);s.scale.z=0.45;s.castShadow=false;const r=mesh(new T.TorusGeometry(0.21,0.03,8,28),mat(gold,0.35,0.6),0,1.25,0.36,p);r.castShadow=false;p.userData.m=m;}
  const sp=new T.Sprite(new T.SpriteMaterial({map:glowT,transparent:true,opacity:0,depthWrite:false,toneMapped:false,fog:false}));sp.position.set(0,1.25,0.7);sp.scale.setScalar(4.5);sp.userData.noPick=true;g.add(sp);
  // 光束：從大燈一路照到燈塔
  const a=new T.Vector3(0,1.25,0.6);g.updateMatrixWorld(true);g.localToWorld(a);const b=new T.Vector3(LH[0],LH[1]+11.6*1.35,LH[2]),len=a.distanceTo(b),bm=new T.Mesh(new T.CylinderGeometry(2.6,0.5,len,24,1,true),new T.MeshBasicMaterial({color:0xffdf9a,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,fog:false}));
  bm.position.copy(a).lerp(b,0.5);bm.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());bm.userData.noPick=true;bm.visible=false;scene.add(bm);
  let f=0,goal=0;
  /* ---------- 雲橋：從觀景台盡頭一朵一朵接到燈塔 ---------- */
  const br=new T.Group();br.visible=false;br.userData.noPick=true;scene.add(br);const puffs=[];
  {const [sx,sz]=at(DECK.len+0.4,0),s=new T.Vector3(sx,-0.35,sz),e=new T.Vector3(LH[0],LH[1]+3.2*1.35,LH[2]),m=new T.MeshStandardMaterial({color:0xffffff,roughness:1,emissive:0xffeede,emissiveIntensity:0.35,transparent:true}),geo=new T.SphereGeometry(1,14,10),N=30;
   const im=new T.InstancedMesh(geo,m,N*5);im.castShadow=false;im.receiveShadow=true;im.frustumCulled=false;br.add(im);
   for(let i=0;i<N;i++){const t=i/(N-1),p=s.clone().lerp(e,t);p.y=s.y+(e.y-s.y)*(t*t*0.75+t*0.25);[[0,0,1.05],[0.75,-0.1,0.72],[-0.75,-0.1,0.74],[0.3,-0.12,0.86],[-0.35,-0.14,0.84]].forEach(([v,dy,r],k)=>puffs.push({p,v:v*(1+t*0.5),dy,r:r*(1+t*0.45),i,k,c:-Math.sin(DECK.ang),d:Math.cos(DECK.ang)}));}
   br.userData={im,m,k:0};}
  const M4=new T.Matrix4(),Q=new T.Quaternion(),V3=new T.Vector3(),S3=new T.Vector3();
  function layBridge(t,k){puffs.forEach((o,n)=>{const on=Math.max(0,Math.min(1,k*34-o.i)),r=o.r*on*(1+Math.sin(t*0.9+o.i*0.7+o.k)*0.03);M4.compose(V3.set(o.p.x+o.c*o.v,o.p.y+o.dy+Math.sin(t*0.7+o.i*0.5)*0.05,o.p.z+o.d*o.v),Q,S3.set(r,r*0.42,r));br.userData.im.setMatrixAt(n,M4);});br.userData.im.instanceMatrix.needsUpdate=true;}

  return {g,part,
    parts(ids){for(const k in part)part[k].visible=ids.includes(k);},
    light(v){goal=v;if(v)f=1;},                     // 大燈亮（1）或暗（0）
    bridge(v,now){if(br.visible!==v){br.visible=v;br.userData.k=now?1:0;}if(v&&now)br.userData.k=1;},
    get hasBridge(){return br.visible;},
    tick(dt,t){f+=(goal-f)*Math.min(1,dt*(goal?14:5));sp.material.opacity=f*0.95;sp.scale.setScalar(3+f*4);bm.visible=f>0.02;bm.material.opacity=f*0.2;
      part.pip.userData.m.emissiveIntensity=0.05+f*0.9;part.juno.userData.m.emissiveIntensity=0.15+f*1.3;part.vega.userData.m.emissiveIntensity=0.1+f*1.6;
      if(br.visible){const u=br.userData;u.k=Math.min(1,u.k+dt*0.28);layBridge(t,u.k);}}};}

/* ---------- Faro：用小泡以前的模型換成深藍圍巾，戴上船長帽、白鬍子 ---------- */
// model＝角色模型；dy＝帽子高度微調。顏色存在頂點上，換色時保留原本的明暗
export function dressFaro(T,H,model){const {rbox,cyl,sph,mesh,mat}=H,cols={Sage_Cloth:0x3f5478,Leather:0x8a6a4a,Mochi:0xf3e9da};
  model.traverse(o=>{if(!o.isMesh)return;const c=cols[(Array.isArray(o.material)?o.material[0]:o.material).name],a=o.geometry.attributes.color;if(!c||!a)return;
    const k=new T.Color(c);let s=0;for(let i=0;i<a.count;i++)s+=(a.getX(i)+a.getY(i)+a.getZ(i))/3;s=s/a.count||1;const n=new Float32Array(a.count*3);
    for(let i=0;i<a.count;i++){const l=Math.min(1.5,(a.getX(i)+a.getY(i)+a.getZ(i))/3/s);n[i*3]=k.r*l;n[i*3+1]=k.g*l;n[i*3+2]=k.b*l;}
    o.geometry=o.geometry.clone();o.geometry.setAttribute('color',new T.BufferAttribute(n,3));});
  const box=new T.Box3();model.updateMatrixWorld(true);model.traverse(o=>{if(o.isMesh){const b=new T.Box3().setFromObject(o);if(/Mochi/i.test((Array.isArray(o.material)?o.material[0]:o.material).name||''))box.union(b);}});
  return hat(T,H,box.isEmpty()?1.9:box.max.y);}
export function hat(T,{rbox,cyl,sph,mesh,mat},top){const g=new T.Group();g.position.y=top;   // 帽子：原點在頭頂
  const w=0xf7f2e8,n=0x33476b,gold=0xe7c46b;cyl(0.5,0.42,0.2,w,0,-0.02,-0.02,g,32);const c=sph(0.5,w,0,0.17,-0.02,g,28);c.scale.y=0.28;cyl(0.44,0.46,0.13,n,0,-0.13,-0.01,g,32);const br=cyl(0.36,0.4,0.045,n,0,-0.15,0.3,g,28);br.scale.z=0.75;br.rotation.x=0.22;
  const a=mesh(new T.TorusGeometry(0.05,0.016,8,18),mat(gold),0,-0.03,0.46,g);a.castShadow=false;const s=rbox(0.03,0.12,0.03,gold,0,-0.1,0.455,g,0.01);s.castShadow=false;return g;}
export function beard(T,{sph}){const g=new T.Group(),w=0xfffcf4,white=new T.MeshStandardMaterial({color:w,roughness:1,emissive:0xfff6ea,emissiveIntensity:0.22});[[0,-0.1,0.17],[-0.16,-0.03,0.13],[0.16,-0.03,0.13],[-0.09,-0.17,0.12],[0.09,-0.17,0.12],[0,-0.25,0.1]].forEach(([x,y,r])=>{const m=sph(r,w,x,y,0,g,14);m.scale.z=0.55;});[-0.08,0.08].forEach(x=>{const m=sph(0.09,w,x,0.03,0.05,g,12);m.scale.set(1.25,0.6,0.6);m.rotation.z=x>0?-0.3:0.3;});g.traverse(o=>{if(o.isMesh)o.material=white;});return g;}
