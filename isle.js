// 小小送貨日：燈塔島（走過雲橋去的那座小島，Faro 的家）。
// 和居民的房間一樣是獨立的小場景：上島時小鎮暫停、不畫，回去再接著走。這裡只管長什麼樣子、哪裡走得過去；
// 對話和文字在 data.js 的 ISLE，流程（迎接、點燈、下樓說話、進出）在 index.html 的「燈塔島」區塊。
// 島就是燈塔的模型 landmark_lighthouse 放大 K 倍（草地、小屋、瞭望台都在裡面）；模型還沒載好就先用程式畫的。
// 座標：燈塔在正中間 (0,0)，草地高度約 0；+z 是雲橋和小鎮那一側。兩個走得到的地方：zone＝'ground' 草地和雲橋、'top' 瞭望台。

const K=2.1,G0=0.575,Y=v=>(v-G0)*K;           // Y：模型裡的高度 → 島上的高度
export const TOP=Y(10.56)+0.06,RING=3.6;       // 瞭望台地板高度、走道中線的半徑
const DR=5.15,NARROW=0.86;                      // 瞭望台平台的半徑（模型的走道太窄，站不下兩個人，所以另外做一圈大的）、大燈的玻璃屋收窄一點
const EDGE=6.4*K,BRIDGE=[12.6,23],HOUSE=[3.2*K,-1.5*K];   // 草地半徑、雲橋走得到的範圍（z）、小屋位置
const TOWN=[0,-5,78],TS=0.34;                  // 對面的迷你小鎮：位置、縮小幾倍

export function build(T,H){const {rbox,cyl,sph,mesh,mat,canvasTex}=H;
  const scene=new T.Scene(),over=new T.Scene(),col=[],spots=[],tick=[],wood=0xa9794f,woodD=0x7a5438,cream=0xf6efe2,gold=0xe7c46b;
  const group=(p,x,y,z,ry=0)=>{const g=new T.Group();g.position.set(x,y,z);g.rotation.y=ry;p.add(g);return g;},flat=o=>{o.castShadow=false;return o;};
  const rnd=(i=>()=>{i=(i*16807)%2147483647;return i/2147483647;})(77);   // 固定的亂數：每次進來都長一樣
  const glowT=canvasTex(64,64,q=>{const r=q.createRadialGradient(32,32,0,32,32,31);r.addColorStop(0,'rgba(255,245,210,1)');r.addColorStop(0.35,'rgba(255,215,130,.55)');r.addColorStop(1,'rgba(255,215,130,0)');q.fillStyle=r;q.fillRect(0,0,64,64);});
  const halo=(p,x,y,z,s)=>{const o=new T.Sprite(new T.SpriteMaterial({map:glowT,transparent:true,opacity:0,depthWrite:false,toneMapped:false,fog:false}));o.position.set(x,y,z);o.scale.setScalar(s);p.add(o);return o;};
  const box=(x,z,hw,hd,h)=>col.push({x,z,hw,hd,h});
  const spot=(id,g,ip,range,starY,zone='ground')=>{g.traverse(o=>{o.userData.spot=id;});const p=g.getWorldPosition(new T.Vector3());spots.push({id,zone,ip:new T.Vector3(ip[0],zone==='top'?TOP:0,ip[1]),range,star:new T.Vector3(p.x,starY,p.z)});};

  /* ---------- 天空、光、雲海 ---------- */
  scene.fog=new T.Fog(0xf3ece0,70,190);
  const sky=new T.Mesh(new T.SphereGeometry(200,28,14),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{top:{value:new T.Color(0xbcd3dc)},bot:{value:new T.Color(0xf3ece0)}},
    vertexShader:'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'uniform vec3 top;uniform vec3 bot;varying float h;void main(){gl_FragColor=vec4(mix(bot,top,smoothstep(-0.05,0.55,h)),1.);}'}));scene.add(sky);
  const hemi=new T.HemisphereLight(0xfff6ea,0x8a9a84,1.35),sun=new T.DirectionalLight(0xfff0d6,2.4);sun.castShadow=true;sun.position.set(14,30,16);
  Object.assign(sun.shadow.camera,{left:-17,right:17,top:20,bottom:-17,near:1,far:80});sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-0.0004;sun.shadow.normalBias=0.05;sun.shadow.radius=3;
  const lampL=new T.PointLight(0xffd694,0,34,1.4);lampL.position.set(0,TOP+1.9,0);scene.add(hemi,sun,sun.target,lampL);
  const starP=new Float32Array(360*3);for(let i=0;i<360;i++){const a=rnd()*6.283,y=0.08+rnd()*0.9,r=Math.sqrt(1-Math.min(0.98,y*y));starP.set([Math.cos(a)*r*170,y*170,Math.sin(a)*r*170],i*3);}
  const stars=new T.Points(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(starP,3)),new T.PointsMaterial({color:0xfff6dd,size:1.5,sizeAttenuation:false,transparent:true,opacity:0,fog:false,depthWrite:false}));scene.add(stars);
  const moon=new T.Mesh(new T.SphereGeometry(6,24,16),new T.MeshBasicMaterial({color:0xfff3d0,transparent:true,opacity:0,fog:false}));moon.position.set(-74,66,120);scene.add(moon);
  const cloudM=new T.MeshStandardMaterial({color:0xffffff,roughness:1,emissive:0xffffff,emissiveIntensity:0.25}),puffG=new T.SphereGeometry(1,14,9),m4=new T.Matrix4(),q0=new T.Quaternion(),v1=new T.Vector3(),v2=new T.Vector3(),c1=new T.Color();
  {const N=64,im=new T.InstancedMesh(puffG,cloudM,N);im.frustumCulled=false;scene.add(im);   // 腳下的雲海
   for(let i=0;i<N;i++){const a=i*2.399,r=i<14?6+i*0.9:16+Math.sqrt((i-14)/50)*120,s=i<14?6.5:9+rnd()*9;im.setMatrixAt(i,m4.compose(v1.set(Math.cos(a)*r,-15-rnd()*3-(i<14?0:2),Math.sin(a)*r+(i<14?0:22)),q0,v2.set(s,s*0.34,s)));}}

  /* ---------- 島：模型依位置分成幾塊，擋住鏡頭的那塊會先收起來（只留牆腳），像掀開蓋子的娃娃屋 ---------- */
  const isle=group(scene,0,-G0*K,0);isle.scale.setScalar(K);
  const PARTS=['ground','tower','top','roof','house'],fade={};PARTS.forEach(k=>{fade[k]={g:group(isle,0,0,0),mats:[],op:1,goal:1};});
  const partOf=(x,y,z,glass)=>{const r=Math.hypot(x,z);if(glass)return 'top';if(y>11.6||y>10.93&&r<1.45)return 'roof';if(y>10.58&&r<1.45)return 'top';if(y>10.3&&r>1.28)return '';if(r<1.8&&y>1.1||y>3.9)return 'tower';if(x>1.6&&x<4.95&&z>-3.15&&z<-0.1&&y>1.0)return 'house';return 'ground';};
  const glassM=new T.MeshStandardMaterial({color:0xfff2c4,transparent:true,opacity:0.2,roughness:0.12,depthWrite:false,side:T.DoubleSide}),glowM=[];
  const own=(k,m)=>{const F=fade[k],o=F.mats.find(e=>e.src===m);if(o)return o.m;const c=m===glassM?glassM:m.clone();if(c.name?.startsWith('Glow_'))glowM.push(c);F.mats.push({src:m,m:c,op:c.opacity,tr:c.transparent});return c;};
  // 大燈的柱子和燈座黏在一起，只看高度會切出斷面：把連在一起的三角形編成一組，有伸到高處的整組算屋頂
  function posts(p,ix,m){const id=new Map(),up=[],find=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i;},T3=[],top=[],v=new T.Vector3(),c=new T.Vector3();
    for(let i=0;i<ix.length;i+=3){c.set(0,0,0);const n=[0,1,2].map(j=>{v.fromBufferAttribute(p,ix[i+j]);const k=`${v.x},${v.y},${v.z}`;c.add(v.applyMatrix4(m));return [k,v.y];});c.divideScalar(3);if(c.y<10.6||c.y>12||Math.hypot(c.x,c.z)>1.3)continue;
      const e=n.map(([k,y])=>{let q=id.get(k);if(q===undefined){q=up.length;id.set(k,q);up.push(q);top.push(y);}return find(q);});for(const q of e){const a=find(e[0]),b=find(q);if(a!==b){up[b]=a;top[a]=Math.max(top[a],top[b]);}}T3.push([i,e[0]]);}
    return new Set(T3.filter(([,q])=>top[find(q)]>11.3).map(([i])=>i));}
  let real=false,vane=null;
  // 換上模型：每個三角形看它在哪一塊（頂點共用，不會多佔記憶體）
  function model(root){if(real||!root)return;real=true;PARTS.forEach(k=>{fade[k].g.clear();fade[k].mats=[];});glowM.length=0;
    const src=root.clone(true);src.position.set(0,0,0);src.rotation.set(0,0,0);src.scale.setScalar(1);src.updateMatrixWorld(true);const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
    src.traverse(o=>{if(!o.isMesh||!o.visible)return;if(/vane/.test(o.name+o.parent.name)){vane=vane||o.parent;return;}
      const glass=/fff2c4/.test(o.material.name||''),g=o.geometry,p=g.attributes.position,ix=g.index?g.index.array:[...Array(p.count).keys()],L={},post=glass?new Set():posts(p,ix,o.matrixWorld);
      for(let i=0;i<ix.length;i+=3){a.fromBufferAttribute(p,ix[i]);b.fromBufferAttribute(p,ix[i+1]);c.fromBufferAttribute(p,ix[i+2]);a.add(b).add(c).divideScalar(3).applyMatrix4(o.matrixWorld);const k=post.has(i)?'roof':partOf(a.x,a.y,a.z,glass);if(k)(L[k]??=[]).push(ix[i],ix[i+1],ix[i+2]);}   // 沒有歸類的（模型原本的窄走道和欄杆）不畫
      for(const k in L){const g2=new T.BufferGeometry();for(const n in g.attributes)g2.setAttribute(n,g.attributes[n]);g2.setIndex(L[k]);g2.computeBoundingSphere();
        const m=new T.Mesh(g2,own(k,glass?glassM:o.material));m.castShadow=m.receiveShadow=!glass;m.matrixAutoUpdate=false;m.matrix.copy(o.matrixWorld);m.renderOrder=glass?3:0;fade[k].g.add(m);}});
    if(vane){fade.roof.g.add(vane);vane.traverse(o=>{if(o.isMesh)o.material=own('roof',o.material);});}}
  // 模型還沒載好、或讀不到：簡單的島和塔，尺寸和模型一樣
  {const add=(k,geo,m,y,x=0,z=0)=>{const o=mesh(geo,own(k,m),x,y,z,fade[k].g);return o;},red=mat(0xc9624f),wh=mat(cream);
   add('ground',new T.CylinderGeometry(6.9,7.1,0.35,48),mat(0xa9c48a,0.95),0.4);add('ground',new T.CylinderGeometry(6.8,1.8,6,24),mat(0xb89a78,0.95),-2.8);
   for(let i=0;i<5;i++)add('tower',new T.CylinderGeometry(1.5-i*0.06,1.56-i*0.06,2,24),i%2?red:wh,1.5+i*2);add('tower',new T.CylinderGeometry(1.6,1.3,0.3,32),mat(0xd9c7a2),10.41);
   add('top',new T.CylinderGeometry(1,1.03,0.28,32),mat(0x4f7a5c),10.7);flat(add('top',new T.CylinderGeometry(0.87,0.87,1.3,28,1,true),glassM,11.45)).renderOrder=3;add('roof',new T.ConeGeometry(1.36,1.7,28),mat(0xe0895a),13.1);
   add('house',new T.BoxGeometry(2.3,1.5,1.9),wh,1.3,3.2,-1.5);add('house',new T.ConeGeometry(2,1.2,4),mat(0xc9624f),2.6,3.2,-1.5).rotation.y=Math.PI/4;
   const d=add('tower',new T.BoxGeometry(0.62,1.2,0.12),mat(0x4f7a5c),1.15,0,1.56);d.castShadow=false;}
  ['top','roof'].forEach(k=>fade[k].g.scale.set(NARROW,1,NARROW));
  // 瞭望台的大平台：木地板、鐵欄杆、底下一圈斜撐
  const deck=group(scene,0,TOP,0),iron=mat(0x3b342c,0.6),plank=canvasTex(512,512,q=>{q.fillStyle='#d9bd90';q.fillRect(0,0,512,512);q.translate(256,256);for(let i=0;i<32;i++){q.save();q.rotate(i*Math.PI/16);q.fillStyle=['rgba(255,240,205,.22)','rgba(150,105,60,.10)','rgba(255,240,205,.08)','rgba(150,105,60,.18)'][i%4];q.beginPath();q.moveTo(0,0);q.arc(0,0,256,0,Math.PI/16);q.fill();q.strokeStyle='rgba(110,75,45,.4)';q.lineWidth=2.5;q.beginPath();q.moveTo(0,0);q.lineTo(256,0);q.stroke();q.restore();}q.strokeStyle='rgba(110,75,45,.45)';q.lineWidth=5;[122,188,252].forEach(r=>{q.beginPath();q.arc(0,0,r,0,7);q.stroke();});});
  {const f=mesh(new T.CircleGeometry(DR,64),new T.MeshStandardMaterial({map:plank,roughness:0.9}),0,0,0,deck);f.rotation.x=-Math.PI/2;f.castShadow=false;f.receiveShadow=true;
   cyl(DR+0.06,DR-0.12,0.34,0xefe6d2,0,-0.35,0,deck,64);cyl(DR-0.5,3.0,0.75,0xd9c7a2,0,-1.08,0,deck,48);
   const N=40,ps=new T.InstancedMesh(new T.CylinderGeometry(0.035,0.035,0.92,6),iron,N),kn=new T.InstancedMesh(new T.SphereGeometry(0.085,10,8),mat(gold,0.4,0.4),10),br=new T.InstancedMesh(new T.BoxGeometry(0.26,1.9,0.3),mat(0xefe6d2,0.9),12);
   for(let i=0;i<N;i++){const a=i/N*6.2832;ps.setMatrixAt(i,m4.makeTranslation(Math.sin(a)*(DR-0.14),0.46,Math.cos(a)*(DR-0.14)));}for(let i=0;i<10;i++){const a=i/10*6.2832;kn.setMatrixAt(i,m4.makeTranslation(Math.sin(a)*(DR-0.14),0.99,Math.cos(a)*(DR-0.14)));}
   for(let i=0;i<12;i++){const a=i/12*6.2832;q0.setFromEuler(new T.Euler(0.92,a,0,'YXZ'));br.setMatrixAt(i,m4.compose(v1.set(Math.sin(a)*3.35,-1.5,Math.cos(a)*3.35),q0,v2.set(1,1,1)));}q0.identity();
   ps.castShadow=br.castShadow=true;deck.add(ps,kn,br);[0.5,0.92].forEach((y,i)=>{const t=mesh(new T.TorusGeometry(DR-0.14,i?0.055:0.03,8,72),iron,0,y,0,deck);t.rotation.x=Math.PI/2;});}
  const h=(x,z)=>{const r=Math.hypot(x,z);return r>EDGE-0.6?-0.13:-Math.max(0,r-6)*0.017;};   // 草地高度（邊緣低一點點）
  box(HOUSE[0],HOUSE[1],1.3*K,1.2*K,6);box(3.65*K,0.5*K,0.75*K,0.08*K,0.9);[[5.45,-2.6],[5.9,-1.3],[6.0,0]].forEach(([x,z])=>box(x*K,z*K,0.12*K,0.66*K,1.2));   // 小屋、矮石牆、木圍籬

  /* ---------- 島上的小東西 ---------- */
  const path=[];for(let i=0;i<15;i++){const t=i/14;path.push([Math.sin(t*3.1)*0.55,12.7-t*8.2]);}
  {const im=new T.InstancedMesh(new T.CylinderGeometry(0.5,0.54,0.09,7),mat(0xe6dac1),path.length*2);im.receiveShadow=true;scene.add(im);path.forEach(([x,z],i)=>[-1,1].forEach((s,k)=>{const a=x+s*0.42+(rnd()-0.5)*0.2,b=z+(rnd()-0.5)*0.3;im.setMatrixAt(i*2+k,m4.compose(v1.set(a,h(a,b)+0.02,b),q0.setFromAxisAngle(v2.set(0,1,0),rnd()*6),v2.set(0.8+rnd()*0.3,1,0.7+rnd()*0.3)));im.setColorAt(i*2+k,c1.setHex([0xffffff,0xf1e6d2,0xe4d9c8][i%3]));}));q0.identity();}
  const free=(x,z)=>{const r=Math.hypot(x,z);return r>4.4&&r<EDGE-0.5&&!(x>2.6&&x<11&&z>-7.2&&z<2)&&!path.some(([a,b])=>Math.hypot(a-x,b-z)<1.25);};
  const grass=new T.InstancedMesh(new T.ConeGeometry(0.07,0.42,4),mat(0xffffff,0.95),420),flowers=new T.InstancedMesh(new T.SphereGeometry(0.12,8,6),mat(0xffffff,0.8),110);
  {let k=0;while(k<420){const a=rnd()*6.283,r=Math.sqrt(rnd())*EDGE,x=Math.cos(a)*r,z=Math.sin(a)*r;if(!free(x,z))continue;for(let j=0;j<3&&k<420;j++,k++){const s=0.6+rnd()*0.7,a2=x+(rnd()-0.5)*0.24,b2=z+(rnd()-0.5)*0.24;grass.setMatrixAt(k,m4.compose(v1.set(a2,h(a2,b2)+0.16*s,b2),q0.setFromAxisAngle(v2.set(0,0,1),(rnd()-0.5)*0.5),v2.set(s,s,s)));grass.setColorAt(k,c1.setHex([0x86ab78,0x9cbf8c,0x7a9f6e,0xa9c897][k%4]));}}q0.identity();
   let n=0;[[-3.6,10],[3.4,9.4],[-8.6,1.2],[-6.2,-7.4],[0.6,-9.6],[7.4,6.6],[-9.4,6.4]].forEach(([cx,cz],i)=>{for(let j=0;j<15;j++){const a=j*2.4,r=0.2+j*0.075,x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;flowers.setMatrixAt(n,m4.makeTranslation(x,h(x,z)+0.16+rnd()*0.08,z));flowers.setColorAt(n++,c1.setHex([0xffffff,0xf7e08f,0xc7b6e8,0xf2b8c6][(i+j)%4]));}});flowers.count=n;
   [grass,flowers].forEach(o=>{o.receiveShadow=true;scene.add(o);});}
  const lampM=new T.MeshStandardMaterial({color:0xfff2c4,emissive:0xffd27a,emissiveIntensity:0.5,roughness:0.4}),halos=[];
  // 雲橋頭：兩根繫著繩子的木樁（上面有小燈）和島名牌
  [-1.35,1.35].forEach((x,i)=>{const g=group(scene,x,h(0,12.4),12.35);cyl(0.13,0.16,1.35,woodD,0,-0.1,0,g,12);[0.72,0.84].forEach(y=>flat(cyl(0.17,0.17,0.07,0xd9c39c,0,y,0,g,12)));flat(sph(0.17,lampM,0,1.42,0,g,14));flat(cyl(0.2,0.1,0.1,woodD,0,1.52,0,g,12));halos.push(halo(g,0,1.42,0,2.2));box(x,12.35,0.16,0.16,1.6);});
  {const g=group(scene,2.75,h(2.7,11.4),11.2,-0.28);cyl(0.06,0.08,1.25,woodD,0,0,0,g,8);const t=canvasTex(256,96,q=>{q.fillStyle='#f4ecdc';q.fillRect(0,0,256,96);q.strokeStyle='#a9794f';q.lineWidth=8;q.strokeRect(4,4,248,88);q.fillStyle='#5b4a3a';q.font='700 52px "Noto Sans TC",sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText('燈塔島',128,51);});
   rbox(1.3,0.52,0.08,wood,0,1.02,0,g,0.03);flat(mesh(new T.PlaneGeometry(1.2,0.44),new T.MeshStandardMaterial({map:t,roughness:0.9}),0,1.28,0.045,g));box(2.75,11.2,0.12,0.12,1.4);}
  // 舊郵筒：漆掉得差不多了，投信口長出一朵小花
  {const x=-3.1,z=7.9,g=group(scene,x,h(x,z),z,0.35);cyl(0.09,0.12,0.62,woodD,0,0,0,g,10);const c=0xb98477,b=rbox(0.62,0.52,0.52,c,0,0.58,0,g,0.05),a=cyl(0.31,0.31,0.52,c,0,0,0,g,26);a.rotation.x=Math.PI/2;a.position.set(0,1.1,0);b.castShadow=true;rbox(0.36,0.05,0.03,0x4a3830,0,0.98,0.26,g,0.01);
   [[-0.18,0.72,0.12,0.09],[0.16,1.2,0.1,0.05],[0.2,0.66,0.08,0.12]].forEach(([a,b,w,k])=>flat(rbox(w,k,0.012,0xd9b9a8,a,b,0.256,g,0.004)));   // 掉漆的地方
   cyl(0.012,0.012,0.26,0x7f9a5a,0.03,0.98,0.3,g,5).rotation.x=0.35;for(let i=0;i<5;i++)flat(sph(0.05,0xffffff,0.03+Math.cos(i*1.257)*0.065,1.24+Math.sin(i*1.257)*0.065,0.4,g,8));flat(sph(0.04,gold,0.03,1.24,0.43,g,8));box(x,z,0.3,0.28,1.6);spot('mail',g,[x+0.45,z+0.95],1.1,1.95);}
  // 鴿子屋：門上寫著第 13 隻
  {const x=-7.2,z=4.6,g=group(scene,x,h(x,z),z,0.75);cyl(0.09,0.13,1.5,woodD,0,0,0,g,10);rbox(0.86,0.66,0.66,cream,0,1.45,0,g,0.04);const roof=mesh(new T.ConeGeometry(0.78,0.5,4),mat(0x7d9cb8),0,2.36,0,g);roof.rotation.y=Math.PI/4;flat(cyl(0.16,0.16,0.02,0x4a3830,0,0,0,g,22)).rotation.x=Math.PI/2;g.children.at(-1).position.set(0,1.78,0.335);rbox(0.5,0.04,0.24,wood,0,1.5,0.42,g,0.01);
   const t=canvasTex(128,48,q=>{q.fillStyle='#fffaf0';q.fillRect(0,0,128,48);q.fillStyle='#5b4a3a';q.font='700 26px "Noto Sans TC",sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText('第 13 隻',64,25);});flat(mesh(new T.PlaneGeometry(0.42,0.16),new T.MeshStandardMaterial({map:t}),0,2.02,0.336,g));const f=flat(sph(0.1,0xffffff,0.14,1.56,0.44,g,8));f.scale.set(1.5,0.2,0.5);f.rotation.y=0.5;box(x,z,0.2,0.2,2);spot('nest',g,[x+0.75,z+0.85],1.15,2.95);}
  // 小屋前的小桌：燈塔日誌、一杯茶
  {const x=7.4,z=3.2,g=group(scene,x,h(x,z),z,-0.35);cyl(0.6,0.6,0.07,wood,0,0.72,0,g,28);cyl(0.07,0.09,0.72,woodD,0,0,0,g,10);cyl(0.3,0.34,0.06,woodD,0,0,0,g,20);[-0.17,0.17].forEach(s=>{const b=rbox(0.33,0.035,0.44,0xfffaf0,s-0.06,0.795,0.06,g,0.01);b.rotation.z=s>0?0.07:-0.07;});rbox(0.72,0.02,0.48,0x5f7fa0,-0.06,0.785,0.06,g,0.01);
   [-0.23,0.11].forEach(s=>[0,1,2,3].forEach(i=>flat(rbox(0.22,0.004,0.02,0xb9ac98,s,0.838,-0.06+i*0.07,g,0.002))));cyl(0.09,0.07,0.13,0xdfe6ea,0.36,0.79,-0.2,g,16);flat(cyl(0.078,0.078,0.004,0x9a6a3a,0.36,0.905,-0.2,g,16));rbox(0.5,0.09,0.5,wood,-0.2,0.42,1.05,g,0.03);[[-0.4,0.85],[0,0.85],[-0.4,1.25],[0,1.25]].forEach(([a,b])=>cyl(0.035,0.035,0.42,woodD,a,0,b,g,6));box(x,z,0.5,0.5,1.1);spot('log',g,[x-1.05,z+0.65],1.1,1.75);}
  // 瞭望台：望遠鏡（朝著小鎮）、下樓的樓梯口
  const at=(a,r=RING)=>[Math.sin(a)*r,Math.cos(a)*r];   // 瞭望台上的位置：a＝從小鎮方向（+z）往右轉多少
  {const a=1.15,[x,z]=at(a,DR-0.62),g=group(scene,x,TOP,z,a);cyl(0.05,0.07,1.2,woodD,0,0,-0.1,g,10);const t=group(g,0,1.36,-0.08);t.rotation.x=0.2;const b=cyl(0.1,0.13,0.62,0xb98a4a,0,0,0,t,18);b.rotation.x=Math.PI/2;b.position.set(0,0,0.12);const e=cyl(0.075,0.075,0.3,0x5f7fa0,0,0,0,t,16);e.rotation.x=Math.PI/2;e.position.set(0,0,-0.3);const r=mesh(new T.TorusGeometry(0.13,0.02,8,24),mat(gold,0.35,0.5),0,0,0.42,t);r.castShadow=false;spot('scope',g,at(a-0.04,RING-0.05),1.0,TOP+2.15,'top');}
  const HATCH=2.25;{const [x,z]=at(HATCH),g=group(scene,x,TOP,z,HATCH);flat(rbox(0.86,0.05,0.86,woodD,0,0.0,0,g,0.02));flat(rbox(0.7,0.06,0.7,0x3b2f2a,0,0.0,0,g,0.02));[-0.3,0.3].forEach(s=>{const p=cyl(0.03,0.03,1.0,wood,s,0,0.3,g,8);p.castShadow=false;});[0.1,0.42,0.74].forEach(y=>flat(cyl(0.025,0.025,0.6,wood,0,0,0,g,8)).position.set(0,y,0.3));g.children.slice(-3).forEach(o=>{o.rotation.z=Math.PI/2;});g.traverse(o=>{o.userData.spot='down';});}
  // 塔裡的大燈：燈座、燈泡、轉動的光束
  const Lm={v:0,goal:0,beam:0},bulbM=new T.MeshStandardMaterial({color:0xfff0c0,emissive:0xffd27a,emissiveIntensity:0.25,roughness:0.35});
  const lampG=group(scene,0,TOP+0.5,0);cyl(0.55,0.68,0.28,0x8a6a3a,0,0,0,lampG,24);flat(cyl(0.3,0.42,0.2,gold,0,0.28,0,lampG,20));flat(sph(0.46,bulbM,0,0.84,0,lampG,24));lampG.traverse(o=>{o.userData.spot='lamp';});const lampH=halo(scene,0,TOP+1.34,0,6);lampH.material.depthTest=false;
  const beam=group(scene,0,TOP+1.34,0),beamM=new T.MeshBasicMaterial({color:0xffdf9a,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,fog:false});[1,-1].forEach(s=>{const b=new T.Mesh(new T.CylinderGeometry(3.4,0.35,46,20,1,true),beamM);b.rotation.z=-s*Math.PI/2;b.position.x=s*24;beam.add(b);});

  /* ---------- 小雲：睡在大燈上，醒了會跟著小泡 ---------- */
  const cloud={g:group(scene,0,TOP+2.12,0),mode:'sleep',goal:new T.Vector3(0,TOP+2.12,0),k:0,say:''},cM=new T.MeshStandardMaterial({color:0xffffff,roughness:1,emissive:0xfff4e4,emissiveIntensity:0.32});
  const cb=group(cloud.g,0,0,0);[[0,0,0,0.4],[0.38,-0.08,0,0.29],[-0.38,-0.08,0,0.29],[0.19,0.2,-0.04,0.28],[-0.2,0.18,-0.04,0.26],[0,-0.12,0.1,0.32],[0.6,-0.14,-0.02,0.17],[-0.6,-0.14,-0.02,0.17]].forEach(([x,y,z,r])=>flat(sph(r,cM,x,y,z,cb,18)));
  const fc=document.createElement('canvas');fc.width=160;fc.height=100;const fT=new T.CanvasTexture(fc);fT.colorSpace=T.SRGBColorSpace;let fk='';
  const fp=new T.Mesh(new T.PlaneGeometry(0.72,0.45),new T.MeshBasicMaterial({map:fT,transparent:true,depthWrite:false,toneMapped:false}));fp.position.set(0,-0.02,0.44);fp.renderOrder=2;cb.add(fp);
  // 表情：sleep 睡著、yawn 打呵欠、open 睜開眼、happy 瞇瞇眼
  function face(k){if(k===fk)return;fk=k;const q=fc.getContext('2d');q.clearRect(0,0,160,100);q.fillStyle='rgba(244,150,150,.45)';[34,126].forEach(x=>{q.beginPath();q.ellipse(x,62,12,7,0,0,7);q.fill();});q.strokeStyle=q.fillStyle='#5c6680';q.lineWidth=6;q.lineCap='round';
    [54,106].forEach(x=>{q.beginPath();if(k==='open'){q.ellipse(x,44,7,9,0,0,7);q.fill();}else{if(k==='happy')q.arc(x,50,9,Math.PI*1.15,Math.PI*1.85);else q.arc(x,38,9,Math.PI*0.15,Math.PI*0.85);q.stroke();}});
    q.beginPath();if(k==='yawn'){q.ellipse(80,68,11,14,0,0,7);q.fill();}else{q.lineWidth=5;q.arc(80,k==='sleep'?64:58,k==='sleep'?4:8,Math.PI*0.15,Math.PI*0.85);q.stroke();}fT.needsUpdate=true;}
  face('sleep');cb.traverse(o=>{o.userData.spot='lamp';});
  const zz=new T.Sprite(new T.SpriteMaterial({map:canvasTex(96,64,q=>{q.fillStyle='#7f8bb0';q.font='700 40px "Noto Sans TC",sans-serif';q.textAlign='center';q.textBaseline='middle';q.strokeStyle='#fffaf0';q.lineWidth=7;q.strokeText('Zz',48,34);q.fillText('Zz',48,34);}),transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));zz.scale.set(0.8,0.53,1);over.add(zz);
  tick.push((dt,t,cam)=>{const c=cloud,g=c.g,sl=c.mode==='sleep';c.k+=dt;
    if(sl)c.goal.set(0,TOP+2.12,0);g.position.lerp(v1.copy(c.goal).setY(c.goal.y+(sl?0:Math.sin(t*1.6)*0.09)),Math.min(1,dt*(sl?4:c.mode==='yawn'?1.6:2.6)));
    const a=Math.atan2(cam.position.x-g.position.x,cam.position.z-g.position.z),d=Math.atan2(Math.sin(a-g.rotation.y),Math.cos(a-g.rotation.y));g.rotation.y+=d*Math.min(1,dt*3);
    const big=c.mode==='yawn'?Math.sin(Math.min(1,Math.max(0,(c.k-0.9)/1.7))*Math.PI):0,br=Math.sin(t*(sl?1.5:2.2))*0.035;cb.scale.set(1+br+big*0.3,1-br+big*0.36,1+br+big*0.3);if(c.joy>0){c.joy-=dt;cb.rotation.z=Math.sin(t*9)*0.12;}else cb.rotation.z*=0.9;
    face(sl?'sleep':c.mode==='yawn'?(c.k>0.9&&c.k<2.6?'yawn':'sleep'):c.joy>0?'happy':t%4.3<0.13?'sleep':'open');
    zz.visible=sl;if(sl){const k=(t*0.35)%1;zz.position.set(g.position.x+0.5+k*0.35,g.position.y+0.45+k*0.7,g.position.z);zz.material.opacity=Math.sin(k*Math.PI);}});

  /* ---------- 對面的小鎮：小小一座，窗戶會一扇一扇亮（照真正的地圖縮小、轉到面向燈塔的方向） ---------- */
  const town=group(scene,...TOWN),ang=Math.atan2(4.5,8.5),put=(x,z)=>[(-x*Math.sin(ang)+z*Math.cos(ang))*TS,-(x*Math.cos(ang)+z*Math.sin(ang))*TS],topM=new T.MeshStandardMaterial({color:0xa9c48a,roughness:0.95,emissive:0xffc870,emissiveIntensity:0}),win=[];
  {mesh(new T.CylinderGeometry(12.6,12.2,0.8,40),topM,0,-0.4,0,town);mesh(new T.CylinderGeometry(12.1,3,7.5,20),mat(0xb89a78,0.95),0,-4.5,0,town);
   const HS=[[0,-7.8,10,7,5,0xe0a878,0x8a5a40,0],[-16.2,-3.6,6,6,4.4,0xd58c74,0x8fae92,0],[-2.4,19.8,5,5,4,0xe9e2d0,0x7f9a86,0],[14.4,-14.4,5,5,4.4,0x8a8fc4,0x5f64a0,2],[17.4,6,5,5,4,0xb9cad6,0x5a86a8,0],[-14.4,15,5,5,4,0xf0dcc4,0xd98f7e,0],[-19,-15,3.6,3.6,3.4,0xf4e0a8,0xb5864a,0]];   // x,z,寬,深,高,牆,屋頂,墊高（位置大致照小鎮地圖）
   const bx=new T.InstancedMesh(new T.BoxGeometry(1,1,1),mat(0xffffff,0.9),HS.length+1),rf=new T.InstancedMesh(new T.ConeGeometry(0.78,1,4),mat(0xffffff,0.9),HS.length),wn=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}),HS.length*2),tr=new T.InstancedMesh(new T.SphereGeometry(1,8,6),mat(0xffffff,0.95),46),qy=new T.Quaternion().setFromAxisAngle(v2.set(0,1,0),ang+Math.PI/2),q45=new T.Quaternion().setFromAxisAngle(v2.set(0,1,0),ang+Math.PI*0.75);
   HS.forEach(([x,z,w,d,hh,a,b,up],i)=>{const [X,Z]=put(x,z),s=TS*1.15,y=up*TS*1.4;bx.setMatrixAt(i,m4.compose(v1.set(X,y+hh*s/2,Z),qy,v2.set(w*s,hh*s,d*s)));bx.setColorAt(i,c1.setHex(a));rf.setMatrixAt(i,m4.compose(v1.set(X,y+hh*s+1.2*s,Z),q45,v2.set(w*s,2.6*s,d*s)));rf.setColorAt(i,c1.setHex(b));
     wn.setMatrixAt(i*2,m4.compose(v1.set(X,y+hh*s*0.52,Z),qy,v2.set(w*s*0.56,hh*s*0.42,d*s*1.03)));wn.setMatrixAt(i*2+1,m4.compose(v1.set(X,y+hh*s*0.52,Z),qy,v2.set(w*s*1.03,hh*s*0.42,d*s*0.56)));win.push({v:0,goal:0,h:halo(town,X,y+hh*s*0.6+0.9,Z-3,5.4)});});
   {const [X,Z]=put(14.4,-14.4);bx.setMatrixAt(HS.length,m4.compose(v1.set(X,0.48,Z),qy,v2.set(2.9,0.98,2.9)));bx.setColorAt(HS.length,c1.setHex(0xcfc6b4));}
   for(let i=0;i<46;i++){const a=i*2.399,r=(i%3?31:22)+rnd()*4.5,[X,Z]=put(Math.cos(a)*r,Math.sin(a)*r),s=0.55+rnd()*0.4;tr.setMatrixAt(i,m4.compose(v1.set(X,s*0.9,Z),q0,v2.set(s,s*1.15,s)));tr.setColorAt(i,c1.setHex([0x86ab78,0x7a9f6e,0x9cbf8c][i%3]));}
   town.add(bx,rf,wn,tr);town.userData={wn,n:HS.length,dark:new T.Color(0x6e5a4a),warm:new T.Color(0xffe3a0)};
   const [fx,fz]=put(0,8.4);cyl(1.2,1.2,0.16,0xe8dcc0,fx,0,fz,town,24);flat(cyl(0.6,0.6,0.24,0x9cc8cc,fx,0.05,fz,town,20));const [dx,dz]=put(35.5,24.5);rbox(1.0,0.12,3.4,wood,dx,0,dz,town,0.03);town.userData.deck=halo(town,dx,1.1,dz-1.4,1);town.traverse(o=>{o.castShadow=false;o.receiveShadow=false;});}
  /* ---------- 雲橋：從島邊一路接到小鎮 ---------- */
  {const N=40,im=new T.InstancedMesh(puffG,new T.MeshStandardMaterial({color:0xffffff,roughness:1,emissive:0xffeede,emissiveIntensity:0.34}),N*5),[dx,dz]=put(35.5,24.5),e=new T.Vector3(TOWN[0]+dx,TOWN[1]+0.2,TOWN[2]+dz-1.8);im.receiveShadow=true;im.frustumCulled=false;scene.add(im);
   const L=[];for(let i=0;i<N;i++){const t=i<14?i*0.0135:0.18+(i-14)/(N-15)*0.82,u=Math.max(0,(t-0.18)/0.82);L.push([e.x*u*u,-0.62+(e.y+0.62)*u*u*(3-2*u),13.4+(e.z-13.4)*t,1-u*0.45]);}
   tick.push((dt,t)=>{L.forEach(([x,y,z,k],i)=>[[0,0,1.05],[0.78,-0.06,0.74],[-0.78,-0.06,0.76],[0.36,-0.08,0.9],[-0.38,-0.1,0.88]].forEach(([a,b,r],j)=>{r*=k*(1+Math.sin(t*0.9+i*0.7+j)*0.03);im.setMatrixAt(i*5+j,m4.compose(v1.set(x+a*k,y+b+Math.sin(t*0.7+i*0.5)*0.05,z+(j%2)*0.3),q0,v2.set(r,r*0.55,r)));}));im.instanceMatrix.needsUpdate=true;});}

  let nightK=0;
  tick.push((dt,t,cam)=>{   // 大燈、光束、變淡、窗戶
    Lm.v+=(Lm.goal-Lm.v)*Math.min(1,dt*(Lm.goal>Lm.v?14:5));const on=Math.max(Lm.v,Lm.beam*0.55);bulbM.emissiveIntensity=0.2+on*2.6;lampL.intensity=on*(16+nightK*44);lampH.material.opacity=on*0.9*fade.top.op;lampG.visible=deck.visible=fade.top.op>0;lampH.scale.setScalar(4+on*4.5);
    beamM.opacity=Math.max(Lm.v*0.2,Lm.beam*0.1)*(0.35+nightK*0.65);beam.visible=beamM.opacity>0.003;if(Lm.v<0.3)beam.rotation.y+=dt*0.35;else beam.rotation.y=-Math.PI/2;   // 平常慢慢轉；按亮時對準小鎮
    for(const k of PARTS){const F=fade[k];F.op+=(F.goal-F.op)*Math.min(1,dt*6);if(Math.abs(F.op-F.goal)<0.01)F.op=F.goal;F.g.visible=F.op>0;for(const e of F.mats){const o=e.op*F.op,tr=e.tr||F.op<0.99;if(e.m.transparent!==tr){e.m.transparent=tr;e.m.needsUpdate=true;}e.m.opacity=o;if(!e.tr)e.m.depthWrite=F.op>0.5;}}
    const U=town.userData;win.forEach((w,i)=>{w.v+=(w.goal-w.v)*Math.min(1,dt*2.4);c1.copy(U.dark).lerp(U.warm,w.v);U.wn.setColorAt(i*2,c1);U.wn.setColorAt(i*2+1,c1);w.h.material.opacity=w.v*(0.3+nightK*0.65);});topM.emissiveIntensity=win.reduce((a,w)=>a+w.v,0)/win.length*nightK*0.32;if(U.wn.instanceColor)U.wn.instanceColor.needsUpdate=true;
    if(vane)vane.rotation.y=Math.sin(t*0.4)*0.8+t*0.05;});

  return {isle:true,zone:'ground',scene,over,col,spots,tick,items:null,cloud,lamp:{light(v){Lm.goal=v;if(v)Lm.v=1;},beam(v){Lm.beam=v?1:0;}},model,at,h,
    windows(v,delay=0){win.forEach((w,i)=>{if(!delay)w.goal=v;else setTimeout(()=>{w.goal=v;},delay*i);});},   // 小鎮的窗：一次全亮，或一扇一扇亮
    townFlash(v){const d=town.userData.deck;d.material.opacity=v;d.scale.setScalar(1+v*17);},
    start:new T.Vector3(0,0,19.6),seat:new T.Vector3(1.4,0,9.6),host:{x:0.75,z:8.6,ry:0,y:0,top:2.85},exit:new T.Vector3(0,0,22.4),door:new T.Vector3(0,0,4.55),down:HATCH,stand:0.48,hostTop:-0.48,chimney:new T.Vector3(3.9*K,Y(3.72),-1.95*K),
    // 走得到的範圍：草地是圓的，加上往小鎮的一小段雲橋；瞭望台是一圈走道
    clamp(p,r,zone){if(zone==='top'){const d=Math.hypot(p.x,p.z)||1,k=Math.max(RING-0.62,Math.min(RING+0.5,d))/d;p.x*=k;p.z*=k;return;}
      if(p.z>BRIDGE[0]-0.4&&Math.abs(p.x)<1.25||p.z>BRIDGE[0]+0.3){p.x=Math.max(-0.75,Math.min(0.75,p.x));p.z=Math.min(BRIDGE[1],p.z);return;}
      const d=Math.hypot(p.x,p.z)||1,o=EDGE-0.55,i=1.74*K+r;if(d>o){p.x*=o/d;p.z*=o/d;}else if(d<i){p.x*=i/d;p.z=p.x||p.z?p.z*i/d:i;}},
    floor(x,z,zone,t){return zone==='top'?TOP:z>BRIDGE[0]?-0.12+Math.sin(t*0.7+z*0.5)*0.05:h(x,z);},
    // 鏡頭和小泡中間有塔或小屋擋著，就讓它變淡
    see(cam,p,zone,talk){const near=(cx,cz)=>{const dx=cam.position.x-p.x,dz=cam.position.z-p.z,l=dx*dx+dz*dz||1,k=Math.max(0,Math.min(1,((cx-p.x)*dx+(cz-p.z)*dz)/l));return Math.hypot(p.x+dx*k-cx,p.z+dz*k-cz);},d=near(0,0);
      fade.tower.goal=fade.top.goal=zone==='ground'&&d<3.9?0:1;fade.roof.goal=zone==='top'?(talk||d<2.5?0:1):fade.tower.goal;fade.house.goal=zone==='ground'&&near(...HOUSE)<3.2?0:1;if(this.snap){this.snap=false;PARTS.forEach(k=>{fade[k].op=fade[k].goal;});}},
    env(E,night,cloudNight){nightK=night;sun.color.copy(E.sun);sun.intensity=E.sunI*0.95;hemi.intensity=E.hemiI*(1+night*0.25);sky.material.uniforms.top.value.copy(E.top);sky.material.uniforms.bot.value.copy(E.bot);scene.fog.color.copy(E.bot);
      stars.visible=moon.visible=night>0.02;stars.material.opacity=night;moon.material.opacity=night;cloudM.color.setHex(0xffffff).lerp(cloudNight,night);cloudM.emissiveIntensity=0.25*(1-night);lampM.emissiveIntensity=0.5+night*1.6;halos.forEach(o=>{o.material.opacity=night*0.55;});glowM.forEach(m=>{m.emissiveIntensity=0.35+night*1.5;});},
    season(se){topM.color.setHex(se.grass);flowers.visible=se.flowers!==false;},
    quality(s){if(sun.shadow.mapSize.x===s)return;sun.shadow.mapSize.set(s,s);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}},
    dress(){}};}

/* ---------- 望遠鏡裡看到的小鎮（查看視窗用；s＝visitState：晚上、搬來的居民、買過的裝飾） ---------- */
export function drawFar(q,w,h,s){q.save();q.scale(w/320,h/220);q.beginPath();q.rect(0,0,320,220);q.clip();q.fillStyle='#2c2723';q.fillRect(0,0,320,220);
  q.beginPath();q.arc(160,110,104,0,7);q.clip();const dk=s.dim,g=q.createLinearGradient(0,0,0,220);(dk?['#1f2750','#58608f']:['#a9cbe0','#f8e2cc']).forEach((c,i)=>g.addColorStop(i,c));q.fillStyle=g;q.fillRect(0,0,320,220);
  if(dk)for(let i=0;i<34;i++){q.fillStyle='rgba(255,246,221,.8)';q.fillRect((i*73)%210+55,(i*41)%80+8,1.6,1.6);}
  q.fillStyle=dk?'#6f78a4':'#fffaf2';[[70,170,34],[112,184,40],[160,188,44],[212,184,40],[254,170,32]].forEach(([x,y,r])=>{q.beginPath();q.arc(x,y,r,0,7);q.fill();});
  q.fillStyle=dk?'#6b5a58':'#b89a78';q.beginPath();q.moveTo(78,136);q.lineTo(242,136);q.lineTo(196,178);q.lineTo(124,178);q.fill();q.fillStyle=dk?'#5f7a68':'#a9c48a';q.beginPath();q.ellipse(160,136,84,13,0,0,7);q.fill();
  const lit=dk||s.dusk,home=(x,y,a,b,c,r,on)=>{q.fillStyle=c;q.fillRect(x,y-b,a,b);q.fillStyle=r;q.beginPath();q.moveTo(x-3,y-b);q.lineTo(x+a/2,y-b-b*0.6);q.lineTo(x+a+3,y-b);q.fill();q.fillStyle=lit&&on?'#ffe39a':'#7a6656';q.fillRect(x+a*0.3,y-b*0.68,a*0.4,b*0.36);if(lit&&on){q.fillStyle='rgba(255,220,140,.28)';q.beginPath();q.arc(x+a/2,y-b*0.5,b*0.85,0,7);q.fill();}},on=id=>!s.who||s.who.includes(id);
  home(92,134,20,16,'#d58c74','#8fae92',on('pip'));home(118,128,14,12,'#f0dcc4','#d98f7e',on('juno'));home(140,132,34,22,'#e0a878','#8a5a40',true);q.fillStyle='#cfc6b4';q.fillRect(186,118,26,14);home(191,118,16,14,'#8a8fc4','#5f64a0',on('vega'));home(216,134,16,13,'#b9cad6','#5a86a8',on('pom'));home(106,142,15,12,'#e9e2d0','#7f9a86',on('mori'));home(228,140,10,9,'#f4e0a8','#b5864a',on('lulu'));
  q.fillStyle='#e8dcc0';q.beginPath();q.ellipse(164,142,14,4,0,0,7);q.fill();q.fillStyle='#9cc8cc';q.beginPath();q.ellipse(164,141,8,2.4,0,0,7);q.fill();q.fillStyle='#5f8a5c';[[86,138],[134,139],[182,140],[210,142],[240,136]].forEach(([x,y])=>{q.beginPath();q.arc(x,y-4,4.6,0,7);q.fill();});
  const up=s.up||{};if(up.balloon){q.fillStyle='#e59a86';q.beginPath();q.arc(118,72,10,0,7);q.fill();q.fillStyle='#fff3dc';q.fillRect(115,63,6,18);q.fillStyle='#7a5438';q.fillRect(115,85,6,5);}
  if(up.flags){q.strokeStyle='#7a5438';q.lineWidth=1;q.beginPath();q.moveTo(134,118);q.quadraticCurveTo(156,126,180,118);q.stroke();['#e59a86','#f2cf7e','#9cc3a0','#8fb3d9','#e59a86'].forEach((c,i)=>{q.fillStyle=c;q.beginPath();q.moveTo(139+i*8,121);q.lineTo(145+i*8,121);q.lineTo(142+i*8,127);q.fill();});}
  if(up.moon){q.fillStyle='#ffe9a8';q.beginPath();q.arc(182,128,3.6,0,7);q.fill();}
  q.restore();q.save();q.scale(w/320,h/220);q.strokeStyle='#b98a4a';q.lineWidth=7;q.beginPath();q.arc(160,110,106,0,7);q.stroke();q.strokeStyle='#e7c46b';q.lineWidth=2;q.beginPath();q.arc(160,110,101,0,7);q.stroke();q.restore();}
