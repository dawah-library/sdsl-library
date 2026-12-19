// اختبار محاكى لتنقل عامل الخدمة (١ ديسمبر ٢٠٢٦): node tools/sw-test.js. يمنع تكرار ERR_FAILED (استجابة محوَّلة، أو خطأ مرجع في معالج التنقل).
const fs=require('fs');const src=fs.readFileSync(require('path').join(__dirname,'..','sw.js'),'utf8');
const L={};const store={};
class Resp{constructor(b,o={}){this.b=b;this.status=o.status||200;this.headers=o.headers||{};this.redirected=!!o.redirected;this.ok=this.status<400}async blob(){return this.b}clone(){return Object.assign(new Resp(this.b,this),{redirected:this.redirected})}}
class Hd{constructor(x){this.x=x}}
const mkcache=n=>(store[n]=store[n]||{m:{},async match(k){const r=this.m[typeof k==='string'?k:k.url]||this.m['index.html'];return typeof k==='string'?this.m[k]:this.m[k.url]},async put(k,v){this.m[k]=v}});
global.self={addEventListener:(t,f)=>L[t]=f,skipWaiting(){},registration:{}};global.location={origin:'https://x.org'};
global.caches={open:async n=>mkcache(n),keys:async()=>Object.keys(store),match:async()=>undefined};
global.Response=Resp;global.Headers=Hd;global.URL=URL;
global.fetch=async(u)=>{throw new Error('offline')};
global.clients={claim(){},matchAll:async()=>[]};
eval(src);
(async()=>{
 const V=src.match(/V="([^"]+)"/)[1];const c=mkcache(V);c.m['index.html']=new Resp('IDX',{redirected:true});
 let out;const ev={request:{method:'GET',url:'https://x.org/about',mode:'navigate'},respondWith:p=>out=p};
 L.fetch(ev);const r=await out;console.log('redirected nav ->',r&&r.b,r&&r.redirected);if(!r||r.b!=='IDX'||r.redirected)throw new Error('FAIL redirected nav');
 delete c.m['index.html'];store['old']={m:{}};
 const ev2={request:{method:'GET',url:'https://x.org/about',mode:'navigate'},respondWith:p=>out=p};L.fetch(ev2);const r2=await out;console.log('no cache offline ->',r2.status);if(!r2||r2.status!==503)throw new Error('FAIL offline');console.log('OK');
})().catch(e=>{console.error(e.message);process.exit(1)});
