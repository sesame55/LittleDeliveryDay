// 拍分享連結時的預覽圖 img/cover.jpg（1200×630，開場畫面去掉按鈕）和網頁小圖示 img/icon.png（小泡的臉）。
// 換了咖啡店或小泡的模型、改了開場畫面，想重拍時用。需要 Playwright（多半請 Claude 執行）：node tools/cover-photo.mjs
// 連不到 cdn.jsdelivr.net 的環境，用 THREE_DIR 指定本機的 three 資料夾（0.170.0）。
import {createRequire} from 'node:module';import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const {chromium}=createRequire(import.meta.url)('playwright');
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..'),T=process.env.THREE_DIR;
const TYPE={'.html':'text/html','.js':'text/javascript','.css':'text/css','.glb':'model/gltf-binary','.webp':'image/webp','.png':'image/png'};
const srv=http.createServer((q,r)=>{const p=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));fs.readFile(p,(e,d)=>{r.writeHead(e?404:200,{'content-type':TYPE[path.extname(p)]||'text/plain'});r.end(e?'':d);});});
await new Promise(ok=>srv.listen(0,ok));const at=`http://localhost:${srv.address().port}/`;
const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
// 小圖示：奶油色圓角方塊＋小泡
{const pg=await b.newPage({viewport:{width:192,height:192}});await pg.goto(at+'css/style.css');
 await pg.setContent(`<body style="margin:0;background:transparent"><div style="width:192px;height:192px;border-radius:44px;background:#f3e3c3;overflow:hidden;position:relative"><img src="${at}img/book/player.webp" style="position:absolute;width:236px;left:-22px;top:-2px"></div>`,{waitUntil:'networkidle'});
 await pg.screenshot({path:path.join(ROOT,'img/icon.png'),omitBackground:true});await pg.close();}
// 預覽圖
{const pg=await b.newPage({viewport:{width:1200,height:630}});pg.setDefaultTimeout(150000);
 if(T)await pg.route('https://cdn.jsdelivr.net/**',r=>r.fulfill({body:fs.readFileSync(T+r.request().url().split('three@0.170.0')[1]),contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}}));
 await pg.addInitScript(()=>localStorage.setItem('dl-set','{"hq":false}'));
 await pg.goto(at+'index.html');await pg.addStyleTag({content:'#load .go,#goKeep{visibility:hidden}#load .logo{width:620px!important}'});
 await pg.waitForFunction(()=>document.getElementById('load').classList.contains('show'),null,{polling:200});await pg.waitForTimeout(2500);
 await pg.screenshot({path:path.join(ROOT,'img/cover.jpg'),type:'jpeg',quality:84});}
await b.close();srv.close();
for(const f of ['icon.png','cover.jpg'])console.log(f,Math.round(fs.statSync(path.join(ROOT,'img',f)).size/1024)+' KB');
