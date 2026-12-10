import fs from 'fs';import puppeteer from 'puppeteer-core';
import {CSS,treePages,radialPages} from './styles.mjs';
import {CSSP,CSSI,CIDX,outlineUnits,outlineHead,infoUnits} from './styles2.mjs';
import {AR,esc,setTashjirId,tjprep,kc,nlink} from './common.mjs';
let [,, jsonPath, style, out, title, book, foot, bid]=process.argv;
style=style||'info'; // النمط المعتمد: بطاقات الفهرس
const tree=tjprep(JSON.parse(fs.readFileSync(jsonPath,'utf8')));
setTashjirId(bid||'');
(function P(n,path){n._path=path;(n.c||[]).forEach((c,i)=>P(c,path===''?''+i:path+'.'+i))})(tree,'');
const meta={title,book,foot:foot||'عناوين العقد تحريرية مختصرة، والنص بين « » حرفي من الكتاب بصفحته'};
const css=CSS+CSSP+CSSI+CIDX;
const b=await puppeteer.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox'],headless:'new'});
const p=await b.newPage();
async function measure(htmls,width){
 await p.setContent(`<!doctype html><meta charset=utf-8><style>${css}</style><body style="width:${width}px">${htmls.map((h,i)=>`<div class="m" style="width:${width}px">${h}</div>`).join('')}</body>`);
 await p.evaluateHandle('document.fonts.ready');
 return p.evaluate(()=>[...document.querySelectorAll('.m')].map(e=>e.getBoundingClientRect().height+8));
}
async function pack(units,width,limitFirst,limit){ // vertical pages - تقسيم متكرر حتى لا يتجاوز أي عنصر الحد
 const norm=u=>typeof u==='string'?{html:u}:u;
 let out=units.map(norm);
 for(let round=0;round<12;round++){
  const hs=await measure(out.map(u=>u.html),width);
  let grew=false;const next=[];
  out.forEach((u,i)=>{if(hs[i]>limit&&u.split){next.push(...u.split().map(norm));grew=true}else next.push(u)});
  out=next;if(!grew)break;
 }
 const hs=await measure(out.map(u=>u.html),width);
 return out.map((u,i)=>({h:u.html,ht:hs[i]}));
}
let pages;
if(style==='tree')pages=await treePages(tree,meta);
else if(style==='radial')pages=radialPages(tree,meta);
else if(style==='outline'){
 const W=794-72;const items=await pack(outlineUnits(tree),W,0,980);
 const head=outlineHead(tree);const hh=(await measure([head],W))[0];
 const P=[];let cur=[head],h=hh;const LIM=1000;
 for(const it of items){if(h+it.ht>LIM){P.push(cur);cur=[];h=0}cur.push(it.h);h+=it.ht}P.push(cur);
 pages=P.map((c,i)=>`<section class="pgP"><div class="hd k"><span class="t">${esc(meta.title)}</span><span class="s">${esc(meta.book)}</span></div><div class="bd">${c.join('')}</div><div class="ft k"><span>${esc(meta.foot)}</span><span>صفحة ${AR(i+1)} من ${AR(P.length)}</span></div></section>`);
}else if(style==='info'){
 const CW=(1123-68-24)/3;
 // Estimate-pack, then verify real rendered column heights and repack tighter until none overflow.
 let cap=580,P=[];
 for(let attempt=0;attempt<10;attempt++){
  const items=await pack(infoUnits(tree),CW,0,Math.max(240,cap-120));
  P=[];let cols=[[],[],[]],hs=[0,0,0];
  let k=0;for(const it of items){if(hs[k]&&hs[k]+it.ht+16>cap){k++;if(k>2){P.push(cols);cols=[[],[],[]];hs=[0,0,0];k=0}}cols[k].push(it.h);hs[k]+=it.ht+16}
  P.push(cols);
  const test=`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><style>${css}</style><body>${P.map(cols=>`<section class="pgL"><div class="body"><div style="display:flex;gap:12px;height:100%">${cols.map(c=>`<div style="flex:1">${c.map(x=>`<div style="margin-bottom:12px">${x}</div>`).join('')}</div>`).join('')}</div></div></section>`).join('')}</body>`;
  await p.setContent(test,{waitUntil:'load'});await p.evaluateHandle('document.fonts.ready');
  const over=await p.evaluate(()=>[...document.querySelectorAll('.pgL')].some(pg=>{const b=pg.querySelector('.body');return [...b.querySelectorAll(':scope>div>div')].some(c=>c.scrollHeight>b.clientHeight+2)}));
  if(!over){console.error('info layout verified at cap',cap);break}
  cap-=40;
 }
 // فهرس البطاقات: صفحة أولى بروابط عميقة وأرقام صفحات كل بطاقة وعناصرها داخل الملف
 const hrefsOf=cols=>new Set([...cols.flat().join('').matchAll(/href="([^"]+)"/g)].map(m=>m[1]));
 const pageSets=P.map(hrefsOf);
 const findPg=href=>{for(let i=0;i<pageSets.length;i++)if(pageSets[i].has(href))return i+2;return ''};
 const TOT=P.length+1;
 const grp=tree.c.map((c,i)=>`<div class="ig" style="--c:${kc(c.k)}"><div class="gh"><span class="n">${AR(i+1)}</span><a href="${nlink(c)}">${esc(c.t)}</a><span class="pn">صفحة ${AR(findPg(nlink(c)))}</span></div>${(c.c||[]).map(a=>`<div class="ir"><a href="${nlink(a)}">${esc(a.t)}</a><span class="pn">${AR(findPg(nlink(a)))}</span></div>`).join('')}</div>`).join('');
 const idx=`<section class="pgL"><div class="hd k"><span class="t">${esc(meta.title)}</span><span class="s">${esc(meta.book)}</span></div><div class="body"><div class="idx"><div class="ixt">فهرس البطاقات وعناصرها</div><div class="cols">${grp}</div></div></div><div class="ft k"><span>${esc(meta.foot)}</span><span>صفحة ${AR(1)} من ${AR(TOT)}</span></div></section>`;
 pages=[idx,...P.map((cols,i)=>`<section class="pgL"><div class="hd k"><span class="t">${esc(meta.title)}</span><span class="s">${esc(meta.book)}</span></div><div class="body"><div style="display:flex;gap:12px;height:100%">${cols.map(c=>`<div style="flex:1">${c.map(x=>`<div style="margin-bottom:12px">${x}</div>`).join('')}</div>`).join('')}</div></div><div class="ft k"><span>${esc(meta.foot)}</span><span>صفحة ${AR(i+2)} من ${AR(TOT)}</span></div></section>`)];
}
const html=`<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>${esc(meta.title)} - ${esc(meta.book)}</title><style>${css}</style><body>${pages.join('')}</body></html>`;
fs.writeFileSync(out+'.html',html);
await p.setContent(html,{waitUntil:'networkidle0'});await p.evaluateHandle('document.fonts.ready');
const ixOver=await p.evaluate(()=>[...document.querySelectorAll('.idx .cols')].some(e=>e.scrollHeight>e.clientHeight+2));
if(ixOver){console.error('FATAL: index page overflows');process.exit(3)}
const land=style!=='outline';
await p.pdf({path:out+'.pdf',width:land?'1123px':'794px',height:land?'794px':'1123px',printBackground:true,preferCSSPageSize:true});
await b.close();console.log(style,'pages',pages.length);
