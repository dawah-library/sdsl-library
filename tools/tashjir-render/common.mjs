export const KIND={ // لون، اسم
 'عنوان':'#0f4c3a','قاعدة':'#0f6b4f','نص':'#7a5a12','قضية':'#8a2f3c','أصل':'#1f5f8b','تعريف':'#5b3f8c','تقسيم':'#2f6f73',
 'نوع':'#2f6f73','دليل':'#9a6b00','مثال':'#6b6b2a','شبهة':'#a4472f','جواب':'#2a7a4b','نقد':'#8a2f3c','حكم':'#4a3a2a',
 'قيد':'#566a1f','فائدة':'#3e6a8a','تنبيه':'#a05a00','خلاف':'#6c3b7a','شرط':'#566a1f','مسألة':'#1f5f8b'};
export const kc=k=>KIND[k]||'#555';
// روابط عميقة مستقلة موحدة مع توليد الموقع (tjPrintDoc): القوالب تعيد استخدامها ولا تبني روابط خاصة
// عنوان/فرع/نقطة ← focus(مسار.العنصر) = /tashjir/<id>?focus=مسار · إشارة «ص N» ← pgurl(p) = #/book/<id>/<page>
let TJID='';
export function setTashjirId(id){TJID=id||''}
export const pgurl=p=>`/book/${TJID}/${Array.isArray(p)?p[0]:p}`;
export const focus=path=>`/tashjir/${TJID}?lvl=3&focus=${path}`;
export const brurl=i=>`/tashjir/${TJID}?branch=${i}`;
// رابط العنصر: أبناء الجذر فروع (مبني على 1)، والأعمق focus بمساره — مطابق لعقد tjPrintDoc
export const pgh=(p,inner)=>p===undefined||p===null?inner:`<a href="${abslink(pgurl(p))}">${inner}</a>`;
export const nlink=n=>{const p=n._path||'';return p&&!p.includes('.')?abslink(brurl(+p+1)):abslink(focus(p))};
// تجهيز مطابق لـ tjPrep في tashjir.js: تجميع أوراق «دليل» في عقدة g وإلغاء التكرار — المسارات تُحسب على الشجرة المجهزة
export function tjprep(n){
 const kids=(n.c||[]).map(tjprep),ev=kids.filter(x=>x.k==='دليل'&&!(x.c&&x.c.length)),rest=kids.filter(x=>!ev.includes(x));
 if(!ev.length)return{...n,c:rest};
 const seen=new Map();ev.forEach(x=>{const k=x.t;if(seen.has(k))seen.get(k)._n++;else seen.set(k,{...x,_n:1})});
 const u=[...seen.values()].map(x=>{const o={...x};if(o._n>1)o.s='ورد '+AR(o._n)+' مرات في هذا الموضع';delete o._n;return o});
 rest.push({t:'الأدلة: '+AR(u.length)+(u.length>10?' دليلًا':u.length>2?' أدلة':' دليل'),k:'دليل',g:1,c:u});
 return{...n,c:rest};
}
// Chrome يسقط الروابط المجزأة المجردة (#...) عند تصدير PDF، لذا تُحوَّل إلى مطلقة عند العرض مع بقاء الشكل معرَّفاً في pgurl/focus فقط
export const SITE='https://dawahlibrary.org/';
export const abslink=u=>new URL(u,SITE).href;
export const AR=s=>String(s).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
export const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
export function pg(p){if(p===undefined||p===null)return'';return Array.isArray(p)?`ص${AR(p[0])}–${AR(p[1])}`:`ص${AR(p)}`}
export function wrap(text,maxCh){const w=text.split(/\s+/),L=[];let c='';for(const x of w){if((c+' '+x).trim().length>maxCh&&c){L.push(c);c=x}else c=(c+' '+x).trim()}if(c)L.push(c);return L}
export function leaves(n){return n.c?.length?n.c.reduce((a,x)=>a+leaves(x),0):1}
export function count(n){return 1+(n.c||[]).reduce((a,x)=>a+count(x),0)}
export const FONT=`@font-face{font-family:N;src:local('Noto Naskh Arabic')}
*{box-sizing:border-box}body{margin:0;font-family:'Noto Naskh Arabic','Noto Sans Arabic',serif;color:#1d2a24;direction:rtl}
.k{font-family:'Noto Kufi Arabic','Noto Sans Arabic',sans-serif}`;
