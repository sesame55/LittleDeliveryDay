// 幫每位居民和小泡拍咖啡簿用的照片：開遊戲、用遊戲裡的模型和表情拍，背景透明，存成 img/book/<id>.webp（240×240）。
// 換了角色模型、想重拍時用。需要 Playwright（多半請 Claude 執行）：node tools/book-photos.mjs
// 連不到 cdn.jsdelivr.net 的環境，用 THREE_DIR 指定本機的 three 資料夾（0.170.0）。
import {createRequire} from 'node:module';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright');
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),OUT=path.join(ROOT,'img','book'),T=process.env.THREE_DIR;
const TYPE={'.html':'text/html','.js':'text/javascript','.css':'text/css','.glb':'model/gltf-binary','.webp':'image/webp'};
const srv=http.createServer((q,r)=>{const p=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));fs.readFile(p,(e,d)=>{r.writeHead(e?404:200,{'content-type':TYPE[path.extname(p)]||'text/plain'});r.end(e?'':d);});});
await new Promise(ok=>srv.listen(0,ok));
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),pg=await b.newPage({viewport:{width:360,height:240}});
if(T)await pg.route('https://cdn.jsdelivr.net/**',r=>r.fulfill({body:fs.readFileSync(T+r.request().url().split('three@0.170.0')[1]),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}}));
await pg.route(/\.glb/,r=>/char_|prop_/.test(r.request().url())?r.continue():r.fulfill({status:404,body:''}));   // 只載角色和手上的東西，建築不用
await pg.goto(`http://localhost:${srv.address().port}/index.html`);
await pg.waitForFunction(()=>window.__game&&__game.NPCS.every(n=>{let s=false;n.g.traverse(o=>{if(o.isSkinnedMesh)s=true;});return s;}),null,{timeout:120000});
const shots=await pg.evaluate(async()=>{const THREE=await import('three'),G=__game,R=G.renderer,out={},s=new THREE.Scene(),cam=new THREE.PerspectiveCamera(20,1,0.1,50);
  s.add(new THREE.HemisphereLight(0xffffff,0xc9b8a8,1.15));const key=new THREE.DirectionalLight(0xfffaf2,2.35),fill=new THREE.DirectionalLight(0xe4ecff,0.35);key.position.set(2.2,3.6,4);fill.position.set(-3,1.5,2);s.add(key,fill);
  const VIEW={mori:2.42,pip:2.3,vega:2.12,juno:2.12,lulu:1.78,pom:2.14,player:2.36},CX={player:-0.16,vega:0.02};   // 每個人拍多大一塊（公尺）、左右挪多少
  const skinned=o=>{let k=false;o.traverse(c=>{if(c.isSkinnedMesh)k=true;});return k;};
  function shoot(id,g){const up=g.parent,pos=g.position.clone(),rot=g.rotation.clone(),vis=g.visible,hide=[];
    g.children.forEach(c=>{if(id==='player'&&!skinned(c)&&c.visible)hide.push(c);});   // 小泡身上的托盤、光點不拍
    g.traverse(o=>{if((o.isSprite||/baguette|basket|towel|tray/i.test(o.name))&&o.visible)hide.push(o);});hide.forEach(o=>o.visible=false);
    s.add(g);g.position.set(0,0,0);g.rotation.set(0,-0.28,0);g.visible=true;g.updateMatrixWorld(true);
    const box=new THREE.Box3();g.traverseVisible(o=>{if(!o.isMesh)return;if(o.isSkinnedMesh)o.computeBoundingBox();else o.geometry.computeBoundingBox();const q=(o.isSkinnedMesh?o:o.geometry).boundingBox.clone().applyMatrix4(o.matrixWorld);if(q.max.y<6&&q.min.y>0.12)box.union(q);});
    const view=VIEW[id],cx=CX[id]||0,cy=box.max.y+(id==='pip'?0.12:(view-(box.max.y-box.min.y))/2+0.02)-view/2;
    cam.position.set(cx,cy+0.25,view/2/Math.tan(Math.PI/18)+0.6);cam.lookAt(cx,cy,0);cam.updateMatrixWorld();
    const W=720,rt=new THREE.WebGLRenderTarget(W,W,{samples:4,colorSpace:THREE.SRGBColorSpace}),cc=R.getClearColor(new THREE.Color()),ca=R.getClearAlpha(),sh=R.shadowMap.enabled,d=new Uint8Array(W*W*4);
    R.shadowMap.enabled=false;R.setRenderTarget(rt);R.setClearColor(0,0);R.clear();R.render(s,cam);R.readRenderTargetPixels(rt,0,0,W,W,d);R.setRenderTarget(null);R.setClearColor(cc,ca);R.shadowMap.enabled=sh;rt.dispose();
    const c=document.createElement('canvas'),e=document.createElement('canvas');c.width=c.height=W;e.width=e.height=240;const q=c.getContext('2d'),im=q.createImageData(W,W);
    for(let y=0;y<W;y++)im.data.set(d.subarray((W-1-y)*W*4,(W-y)*W*4),y*W*4);for(let i=0;i<im.data.length;i+=4){const a=im.data[i+3]/255;if(a>0&&a<1)for(let j=0;j<3;j++)im.data[i+j]=Math.min(255,im.data[i+j]/a);}
    q.putImageData(im,0,0);const z=e.getContext('2d');z.imageSmoothingQuality='high';z.drawImage(c,0,0,240,240);out[id]=e.toDataURL('image/webp',0.86);
    hide.forEach(o=>o.visible=true);up.add(g);g.position.copy(pos);g.rotation.copy(rot);g.visible=vis;}
  for(const n of G.NPCS)shoot(n.id,n.g);shoot('player',G.P.g);return out;});
fs.mkdirSync(OUT,{recursive:true});for(const k in shots){const d=Buffer.from(shots[k].split(',')[1],'base64');fs.writeFileSync(path.join(OUT,k+'.webp'),d);console.log(k,Math.round(d.length/1024)+' KB');}
await b.close();srv.close();
