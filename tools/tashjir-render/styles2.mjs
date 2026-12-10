import {KIND,kc,AR,esc,pg,wrap,leaves,count,FONT,pgurl,focus,abslink,nlink,pgh} from './common.mjs';
import {CSS as CSSL} from './styles.mjs';
const GOLD='#b08a2e',GREEN='#0f4c3a';
export const CSSP=FONT+`a{color:inherit;text-decoration:none}
@page port{size:794px 1123px;margin:0}
.pgP{page:port;width:794px;height:1123px;background:#fbf8f1;position:relative;overflow:hidden;page-break-after:always}
.pgP:before{content:'';position:absolute;inset:12px;border:1.5px solid ${GOLD};border-radius:10px}
.pgP .hd{position:absolute;top:28px;right:38px;left:38px;display:flex;justify-content:space-between;border-bottom:1px solid ${GOLD}aa;padding-bottom:6px}
.pgP .hd .t{font-size:18px;font-weight:700;color:${GREEN}}.pgP .hd .s{font-size:14.5px;color:#6a5a2a}
.pgP .ft{position:absolute;bottom:24px;right:40px;left:40px;display:flex;justify-content:space-between;font-size:14.5px;color:#7a6a3a}
.pgP .bd{position:absolute;top:70px;bottom:52px;right:36px;left:36px;overflow:hidden}
.nd{margin:0 0 7px;padding:6px 14px 6px 8px;border-right:3px solid var(--c);background:#fff;border-radius:6px 0 0 6px;box-shadow:0 0 0 .5px #0001}
.nd .row{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap}
.chip{font-family:'Noto Kufi Arabic';font-size:14.5px;color:#fff;background:var(--c);border-radius:11px;padding:0 9px;line-height:23px;white-space:nowrap}
.lb{font-size:17.5px;font-weight:700;line-height:1.55}
.pgc{font-family:'Noto Kufi Arabic';font-size:14.5px;color:#7a6a3a;margin-right:auto}
.q{font-size:15.5px;color:#3d4a43;line-height:1.75;margin:3px 0 0;padding-right:10px;border-right:2px dotted ${GOLD}}
.kids{margin:6px 22px 0 0;border-right:1.5px solid ${GOLD}77;padding-right:10px}
`;
function nodeHTML(n,d){
 const c=kc(n.k);
 let h=`<div class="nd" style="--c:${c}"><div class="row"><span class="chip">${esc(n.k)}</span><a href="${nlink(n)}"><span class="lb">${esc(n.t)}</span></a>${pgh(n.p,`<span class="pgc">${esc(pg(n.p))}</span>`)}</div>`;
 if(n.q&&n.q!==n.t)h+=`<div class="q">«${esc(n.q)}»</div>`;
 h+='</div>';
 if(n.c?.length)h+=`<div class="kids">${n.c.map(x=>nodeHTML(x,d+1)).join('')}</div>`;
 return h;
}
export function legend(){const ks=['قاعدة','أصل','تعريف','نوع','دليل','مثال','شبهة','جواب','نقد','حكم','قيد'];return ks.map(k=>`<span class="chip" style="--c:${kc(k)}">${k}</span>`).join(' ')}
export function outlineUnits(tree){
 const U=[];
 const split=(n)=>{ if(!(n.c&&n.c.length)) return [nodeHTML(n,0)];
   return [nodeHTML({...n,c:undefined},0)].concat(n.c.map(g=>`<div class="kids" style="margin-top:0">${nodeHTML(g,1)}</div>`))};
 for(const c of tree.c){U.push({html:nodeHTML(c,0),split:()=>split(c)})}
 return U;
}
export function outlineHead(tree){return `<div class="nd" style="--c:${GREEN}"><div class="row"><span class="chip" style="--c:${GREEN}">الفصل</span><a href="${nlink(tree)}"><span class="lb">${esc(tree.t)}</span></a>${pgh(tree.p,`<span class="pgc">${esc(pg(tree.p))}</span>`)}</div><div class="q" style="font-size:14.5px">مفتاح الأنواع: ${legend()}</div></div>`}
// ---------- infographic board ----------
export const CSSI=`a{color:inherit;text-decoration:none}
.cards{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;height:100%;align-content:start}
.cd{background:#fff;border-radius:12px;box-shadow:0 1px 6px #0002;overflow:hidden;border:1px solid #0001;display:flex;flex-direction:column}
.cd .ch{background:var(--c);color:#fff;padding:7px 12px;display:flex;gap:10px;align-items:center}
.cd .num{font-family:'Noto Kufi Arabic';font-size:20px;font-weight:700;background:#fff3;border-radius:50%;width:34px;height:34px;display:flex;align-items:center;justify-content:center;flex:none}
.cd .ct{font-size:17px;font-weight:700;line-height:1.4}
.cd .cb{padding:8px 12px 10px}
.cd .qq{font-size:15px;color:#3d4a43;border-right:3px solid ${GOLD};padding:2px 9px;margin-bottom:7px;line-height:1.7;background:#faf4e3}
.it{display:flex;gap:7px;align-items:baseline;margin:4px 0;font-size:15.5px;line-height:1.55}
.it .dot{flex:none;width:9px;height:9px;border-radius:50%;background:var(--c);margin-top:6px}
.it .pgc{font-size:14.5px}
.it.s2{margin-right:18px;font-size:15px;color:#33403a}
.it b{font-weight:700}
.tag{font-family:'Noto Kufi Arabic';font-size:14.5px;color:var(--c)}
`;
function itemsHTML(n,d){return (n.c||[]).map(a=>`<div class="it ${d>0?'s2':''}" style="--c:${kc(a.k)};margin-right:${Math.min(d,3)*16}px"><span class="dot"></span><span><span class="tag">${esc(a.k)}</span> <a href="${nlink(a)}">${d==0?'<b>'+esc(a.t)+'</b>':esc(a.t)}</a> ${pgh(a.p,`<span class="pgc">${esc(pg(a.p))}</span>`)}</span></div>`+itemsHTML(a,d+1)).join('')}
export function cardHTML(c,i,cont){const col=kc(c.k);return `<div class="cd" style="--c:${col}"><div class="ch"><div class="num">${AR(i+1)}</div><div class="ct"><a href="${nlink(c)}">${esc(c.t)}</a>${cont?' <span style="font-size:14.5px;opacity:.85">(تابع)</span>':''}</div></div><div class="cb">${!cont&&c.q&&c.q!==c.t?`<div class="qq">«${esc(c.q)}» ${pgh(c.p,`<span class="pgc">${esc(pg(c.p))}</span>`)}</div>`:''}${itemsHTML(c,0)}</div></div>`}
export function infoUnits(tree){const U=[];tree.c.forEach((c,i)=>{
 const splitDeep=(cc)=>{const kids=cc.c||[];
  if(kids.length>1){const h=Math.ceil(kids.length/2);return [{...cc,c:kids.slice(0,h)},{...cc,c:kids.slice(h)}]}
  if(kids.length===1){const k=kids[0];if((k.c||[]).length){const inner=splitDeep(k);if(inner.length>1)return inner.map(x=>({...cc,c:[x]}))}}
  return [cc]};
 const mk=(cc,cont)=>{const u={html:cardHTML(cc,i,cont)};const parts=splitDeep(cc);if(parts.length>1)u.split=()=>parts.map((pp,j)=>mk(pp,j===0?cont:true));return u};
 U.push(mk(c,false))});return U}
// صفحة فهرس البطاقات
export const CIDX=`.idx{height:100%;overflow:hidden;padding:4px 2px}
.idx .ixt{font-weight:800;font-size:16px;color:#0f4c3a;margin:2px 0 8px}
.idx .cols{column-count:2;column-gap:22px}
.idx .ig{break-inside:avoid;margin-bottom:7px;background:#fff;border:1px solid #0001;border-radius:10px;padding:5px 10px;box-shadow:0 1px 4px #0001}
.idx .gh{display:flex;gap:8px;align-items:baseline;font-weight:700;font-size:13.5px;border-bottom:1px solid #0001;padding-bottom:2px;margin-bottom:2px}
.idx .gh .n{background:var(--c);color:#fff;border-radius:6px;padding:0 7px;font-size:13px}
.idx .gh a{flex:1}
.idx .ir{display:flex;gap:8px;padding:.5px 0;font-size:11.5px;line-height:1.35}
.idx .ir a{flex:1}
.idx .pn{color:#7a5a12;font-size:11.5px;white-space:nowrap}
.idx a{color:inherit;text-decoration:none}`;
