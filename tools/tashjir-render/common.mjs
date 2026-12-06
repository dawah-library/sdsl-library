export const KIND={ // لون، اسم
 'عنوان':'#0f4c3a','قاعدة':'#0f6b4f','نص':'#7a5a12','قضية':'#8a2f3c','أصل':'#1f5f8b','تعريف':'#5b3f8c','تقسيم':'#2f6f73',
 'نوع':'#2f6f73','دليل':'#9a6b00','مثال':'#6b6b2a','شبهة':'#a4472f','جواب':'#2a7a4b','نقد':'#8a2f3c','حكم':'#4a3a2a',
 'قيد':'#566a1f','فائدة':'#3e6a8a','تنبيه':'#a05a00','خلاف':'#6c3b7a','شرط':'#566a1f','مسألة':'#1f5f8b'};
export const kc=k=>KIND[k]||'#555';
// روابط عميقة مستقلة موحدة مع توليد الموقع (tjPrintDoc): القوالب تعيد استخدامها ولا تبني روابط خاصة
// عنوان/فرع/نقطة ← focus(مسار.العنصر) = /tashjir/<id>?focus=مسار · إشارة «ص N» ← pgurl(p) = #/book/<id>/<page>
let TJID='';
export function setTashjirId(id){TJID=id||''}
export const pgurl=p=>`#/book/${TJID}/${Array.isArray(p)?p[0]:p}`;
export const focus=path=>`/tashjir/${TJID}?focus=${path}`;
// Chrome يسقط الروابط المجزأة المجردة (#...) عند تصدير PDF، لذا تُحوَّل إلى مطلقة عند العرض مع بقاء الشكل معرَّفاً في pgurl/focus فقط
export const SITE='https://dawahlibrary.org/';
export const abslink=u=>new URL(u,SITE).href;
export const AR=s=>String(s).replace(/[0-9]/g,d=>'٠١٢٣٤٥٦٧٨٩'[d]);
export const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
export function pg(p){return Array.isArray(p)?`ص${AR(p[0])}–${AR(p[1])}`:`ص${AR(p)}`}
export function wrap(text,maxCh){const w=text.split(/\s+/),L=[];let c='';for(const x of w){if((c+' '+x).trim().length>maxCh&&c){L.push(c);c=x}else c=(c+' '+x).trim()}if(c)L.push(c);return L}
export function leaves(n){return n.c?.length?n.c.reduce((a,x)=>a+leaves(x),0):1}
export function count(n){return 1+(n.c||[]).reduce((a,x)=>a+count(x),0)}
export const FONT=`@font-face{font-family:N;src:local('Noto Naskh Arabic')}
*{box-sizing:border-box}body{margin:0;font-family:'Noto Naskh Arabic','Noto Sans Arabic',serif;color:#1d2a24;direction:rtl}
.k{font-family:'Noto Kufi Arabic','Noto Sans Arabic',sans-serif}`;
