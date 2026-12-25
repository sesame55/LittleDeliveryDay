// 進度備份：把存檔變成一段可以帶走的文字，再從文字讀回來。純計算、不碰畫面。
// 文字長這樣：LDD1.（存檔內容）.（檢查碼）。前後夾著別的字、中間被換行切開都讀得回來；少複製一截會被檢查碼發現
const VER=1,SAVE_V=5;   // SAVE_V＝存檔格式的版本（main.js 的 save() 寫的 v）

// 檢查碼：內容差一個字就會不一樣
function sum(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(36);}

// 存檔（JSON 文字）→ 備份文字
export function pack(json){
  const b=new TextEncoder().encode(json);let s='';for(const x of b)s+=String.fromCharCode(x);
  const t=btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  return `LDD${VER}.${t}.${sum(t)}`;}

// 備份文字 → {save, json}。讀不出來就丟出錯誤，message 是原因：
// none＝找不到備份、cut＝少了一截或被改過、new＝比較新的版本存的
export function unpack(text){
  const m=/LDD(\d+)\.([\w-]+)(?:\.([0-9a-z]+))?/.exec(String(text).replace(/\s+/g,''));
  if(!m)throw new Error('none');
  if(+m[1]>VER)throw new Error('new');
  // 檢查碼後面可能黏著別的字，所以比對開頭就好
  const want=sum(m[2]);if(!m[3]?.startsWith(want))throw new Error('cut');
  let json,save;
  try{json=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(m[2].replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)));save=JSON.parse(json);}catch(e){throw new Error('cut');}
  if(save?.v>SAVE_V)throw new Error('new');
  if(!save||typeof save!=='object'||Array.isArray(save)||!Number.isInteger(save.day)||save.day<1||save.day>99999||!clean(save))throw new Error('cut');
  return {save,json};}

// 存檔裡只會有數字和簡短的代號。夾帶網頁標籤的一律不收，免得別人給的備份在畫面上動手腳
function clean(x,deep=0){
  if(typeof x==='string')return x.length<=60&&!/[<>&"'`]/.test(x);
  if(x===null||typeof x!=='object')return true;
  return deep<12&&Object.entries(x).every(([k,v])=>clean(k)&&clean(v,deep+1));}
