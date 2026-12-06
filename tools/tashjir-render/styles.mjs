import ELK from 'elkjs/lib/elk.bundled.js';
import {KIND,kc,AR,esc,pg,wrap,leaves,count,FONT,pgurl,focus,abslink} from './common.mjs';
const elk=new ELK();
const PW=1123,PH=794;
const PAPER='#fbf8f1',INK='#1d2a24',GOLD='#b08a2e',GREEN='#0f4c3a';
function frame(inner,{title,sub,pageNo,total,foot}){
 return `<section class="pgL"><div class="hd k"><span class="t">${esc(title)}</span><span class="s">${esc(sub||'')}</span></div>${inner}<div class="ft k"><span>${esc(foot||'')}</span><span>صفحة ${AR(pageNo)} من ${AR(total)}</span></div></section>`;
}
export const CSS=FONT+`
@page land{size:1123px 794px;margin:0}
.pgL{page:land;width:1123px;height:794px;background:${PAPER};position:relative;overflow:hidden;page-break-after:always;border:0}
.pgL:before{content:'';position:absolute;inset:14px;border:1.5px solid ${GOLD};border-radius:10px;pointer-events:none}
.pgL:after{content:'';position:absolute;inset:20px;border:.5px solid ${GOLD}88;border-radius:7px;pointer-events:none}
.hd{position:absolute;top:30px;right:40px;left:40px;display:flex;justify-content:space-between;align-items:baseline;border-bottom:1px solid ${GOLD}aa;padding-bottom:6px}
.hd .t{font-size:19px;font-weight:700;color:${GREEN}}.hd .s{font-size:14.5px;color:#6a5a2a}
.ft{position:absolute;bottom:26px;right:44px;left:44px;display:flex;justify-content:space-between;font-size:14.5px;color:#7a6a3a}
.body{position:absolute;top:78px;bottom:58px;right:34px;left:34px}
svg text{font-family:'Noto Naskh Arabic',serif}
a{color:inherit;text-decoration:none}
`;
// ---------- ELK horizontal tree (root on right) ----------
function nodeBox(n,maxCh=19,fs=16.5){
 const L=wrap(n.t,maxCh); const w=Math.max(150,Math.min(L.reduce((a,x)=>Math.max(a,x.length),0)*fs*0.5+30,260));
 return {L,w,h:L.length*fs*1.5+34};
}
async function layoutTree(root,opts={}){
 const ids=new Map();let i=0;
 const mk=(n,d)=>{const id='n'+(i++);const b=nodeBox(n,opts.maxCh||19,opts.fs||16.5);ids.set(id,{n,b,d});
  return {id,width:b.w,height:b.h,children:(n.c||[]).map(c=>mk(c,d+1))}};
 const g=mk(root,0);
 const edges=[];(function e(x){for(const c of x.children){edges.push({id:x.id+'-'+c.id,sources:[x.id],targets:[c.id]});e(c)}})(g);
 const graph={id:'root',layoutOptions:{'elk.algorithm':'mrtree','elk.direction':'LEFT','elk.spacing.nodeNode':'14','elk.mrtree.weighting':'CONSTRAINT','elk.padding':'[top=6,left=6,bottom=6,right=6]','elk.spacing.edgeNode':'10','elk.mrtree.edgeRoutingMode':'AVOID_OVERLAP','elk.layered.spacing.nodeNodeBetweenLayers':'40'},children:[g],edges:[]};
 // use layered for sane layer gaps
 graph.layoutOptions={'elk.algorithm':'layered','elk.direction':'LEFT','elk.spacing.nodeNode':'12','elk.layered.spacing.nodeNodeBetweenLayers':'46','elk.layered.nodePlacement.strategy':'BRANDES_KOEPF','elk.padding':'[top=4,left=4,bottom=4,right=4]','elk.layered.considerModelOrder.strategy':'NODES_AND_EDGES','elk.layered.crossingMinimization.forceNodeModelOrder':'true'};
 graph.children=[];const flat=[];(function f(x){flat.push({id:x.id,width:x.width,height:x.height});x.children.forEach(f)})(g);
 graph.children=flat;graph.edges=edges;
 const r=await elk.layout(graph);
 return {r,ids};
}
function scaleOf(r,W,H){let mx=0,my=0;r.children.forEach(c=>{mx=Math.max(mx,c.x+c.width);my=Math.max(my,c.y+c.height)});return Math.min(W/mx,H/my)}
function treeSVG(r,ids,W,H){
 const pos=new Map(r.children.map(c=>[c.id,c]));
 let mx=0,my=0;r.children.forEach(c=>{mx=Math.max(mx,c.x+c.width);my=Math.max(my,c.y+c.height)});
 const s=Math.min(W/mx,H/my,1.12); const ox=(W-mx*s)/2, oy=(H-my*s)/2;
 let out=`<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><g transform="translate(${ox},${oy}) scale(${s})">`;
 for(const e of r.edges){const a=pos.get(e.sources[0]),b=pos.get(e.targets[0]);const x1=a.x,y1=a.y+a.height/2,x2=b.x+b.width,y2=b.y+b.height/2;const mxx=(x1+x2)/2;const col=kc(ids.get(e.targets[0]).n.k);
  out+=`<path d="M${x1},${y1} C${mxx},${y1} ${mxx},${y2} ${x2},${y2}" fill="none" stroke="${col}" stroke-opacity=".55" stroke-width="2"/>`}
 for(const c of r.children){const {n,b,d}=ids.get(c.id);const col=d===0?GREEN:kc(n.k);
  out+=`<g transform="translate(${c.x},${c.y})"><rect width="${c.width}" height="${c.height}" rx="9" fill="${d===0?GREEN:'#fff'}" stroke="${col}" stroke-width="${d===0?0:1.6}"/>`;
  if(d>0)out+=`<rect x="${c.width-6}" y="0" width="6" height="${c.height}" rx="3" fill="${col}"/>`;
  const fs=16.5;out+=`<a href="${abslink(focus(n._path))}">`;b.L.forEach((l,i)=>{out+=`<text x="${c.width-14}" y="${17+(i+1)*fs*1.4-6}" text-anchor="start" direction="rtl" font-size="${fs}" font-weight="700" fill="${d===0?'#fff':INK}">${esc(l)}</text>`});out+='</a>';
  if(d>0){out+=`<a href="${abslink(pgurl(n.p))}"><text x="${c.width-14}" y="${c.height-8}" text-anchor="start" direction="rtl" font-size="14.5" fill="${col}" font-family="Noto Kufi Arabic">${esc(n.k)} · ${esc(pg(n.p))}</text></a>`}
  else out+=`<a href="${abslink(pgurl(n.p))}"><text x="${c.width-14}" y="${c.height-8}" text-anchor="start" direction="rtl" font-size="14.5" fill="#e8dcae" font-family="Noto Kufi Arabic">${esc(pg(n.p))}</text></a>`;
  out+='</g>'}
 return out+'</g></svg>';
}
export async function treePages(tree,meta){
 // split by top-level children into groups with <=10 leaves
 const groups=[];let cur=[],l=0;
 for(const c of tree.c){const lc=leaves(c);if(lc>40){ // split further by grandchildren
   if(cur.length){groups.push({head:tree,kids:cur});cur=[];l=0}
   let g2=[],l2=0;for(const gc of (c.c||[])){const x=leaves(gc);if(l2+x>40&&g2.length){groups.push({head:c,kids:g2,top:tree});g2=[];l2=0}g2.push(gc);l2+=x}
   if(g2.length)groups.push({head:c,kids:g2,top:tree});continue}
  if(l+lc>40&&cur.length){groups.push({head:tree,kids:cur});cur=[];l=0}cur.push(c);l+=lc}
 if(cur.length)groups.push({head:tree,kids:cur});
 const pages=[];
 const W0=PW-68,H0=PH-136;
 async function emit(head,kids){const root={...head,c:kids};const {r,ids}=await layoutTree(root);const sc=scaleOf(r,W0,H0);
   if(sc<0.72&&kids.length>1){const h=Math.ceil(kids.length/2);await emit(head,kids.slice(0,h));await emit(head,kids.slice(h));return}
   if(sc<0.72&&kids.length===1&&(kids[0].c||[]).length>1){await emit(kids[0],kids[0].c);return}
   pages.push({svg:treeSVG(r,ids,W0,H0),cap:head.t})}
 for(const g of groups)await emit(g.head,g.kids);
 // overview page: top two levels
 const ov=JSON.parse(JSON.stringify(tree));ov.c=ov.c.map(c=>({...c,c:undefined}));
 const o=await layoutTree(ov);pages.unshift({svg:treeSVG(o.r,o.ids,PW-68,PH-136),cap:'نظرة عامة: أقسام الفصل'});
 return pages.map((p,i)=>frame(`<div class="body">${p.svg}</div>`,{title:meta.title,sub:`${meta.book} · ${p.cap}`,pageNo:i+1,total:pages.length,foot:meta.foot}));
}
// ---------- radial ----------
// صفحات شعاعية متدرجة بلا أي تراكب: حد أقصى للعقد في كل حلقة، وتقسيم تلقائي للفروع الكثيفة
export function radialPages(tree,meta){
 const pages=[];
 const MAXR1=6,MAXR2=12; // سعة الحلقة الأولى والثانية في الصفحة الواحدة
 const mkpage=(root,depth)=>{
  const W=PW-68,H=PH-136,cx=W/2,cy=H/2;const rx=[0,depth===1?W*.34:W*.22,W*.425],ry=[0,depth===1?H*.36:H*.26,H*.43];
  (function pre(n,d){n._d=d;if(d>=depth){n._hid=(n.c||[]).length?count(n)-1:0;n.c=undefined;return}(n.c||[]).forEach(c=>pre(c,d+1))})(root,0);
  // angles by leaves
  (function ang(n,a0,a1){n._a=(a0+a1)/2;if(n.c){const t=n.c.reduce((s,x)=>s+leaves(x),0);let cur=a0;for(const c of n.c){const w=(a1-a0)*leaves(c)/t;ang(c,cur,cur+w);cur+=w}}})(root,-Math.PI/2+0.0001,3*Math.PI/2);
  let o=`<svg width="${W}" height="${H}">`;const nodes=[];
  (function col(n,par){const d=n._d;const x=d?cx+Math.cos(n._a)*rx[d]:cx,y=d?cy+Math.sin(n._a)*ry[d]:cy;n._x=x;n._y=y;nodes.push(n);if(par){const col=kc(n.k);const mx=(par._x+x)/2,my=(par._y+y)/2;o+=`<path d="M${par._x},${par._y} Q${mx},${my} ${x},${y}" stroke="${col}" stroke-opacity=".5" stroke-width="${Math.max(1.5,4-d)}" fill="none"/>`}(n.c||[]).forEach(c=>col(c,n))})(root,null);
  for(const n of nodes){const d=n._d;const fs=d===0?20:d===1?(depth===1?17:15):13.5;const L=wrap(n.t,d===0?16:d===1?(depth===1?17:19):18);const w=Math.max(...L.map(l=>l.length))*fs*.5+26;const h=L.length*fs*1.42+(d?26:16);const col=d===0?GREEN:kc(n.k);
   o+=`<g transform="translate(${n._x-w/2},${n._y-h/2})"><rect width="${w}" height="${h}" rx="${d===0?h/2:10}" fill="${d===0?GREEN:d===1?col:'#fff'}" stroke="${col}" stroke-width="1.6"/>`;
   o+=`<a href="${abslink(focus(n._path))}">`;L.forEach((l,i)=>{o+=`<text x="${w/2}" y="${(i+1)*fs*1.42+(d?1:6)-3}" text-anchor="middle" direction="rtl" font-size="${fs}" font-weight="700" fill="${d<=1?'#fff':INK}">${esc(l)}</text>`});o+='</a>';
   if(d>0)o+=`<a href="${abslink(pgurl(n.p))}"><text x="${w/2}" y="${h-7}" text-anchor="middle" font-size="14.5" fill="${d===1?'#f3e7b5':col}" font-family="Noto Kufi Arabic" direction="rtl">${esc(pg(n.p))}${n._hid?' · '+AR(n._hid)+' فروع':''}</text></a>`;
   o+='</g>'}
  return o+'</svg>'};
 const cl=n=>JSON.parse(JSON.stringify(n));
 // صفحة لعقدة: تُظهر أبناءها وأحفادها إن اتسعوا، وإلا تُجزأ وتُستدعى لكل ابن
 const emit=(node,cap)=>{
  const kids=node.c||[];if(!kids.length)return;
  const g2=kids.reduce((s,c)=>s+(c.c||[]).length,0);
  if(kids.length<=MAXR1&&g2<=MAXR2){pages.push({svg:mkpage(cl(node),2),cap});return}
  for(let i=0;i<kids.length;i+=MAXR1){
   const sub=cl(node);sub.c=sub.c.slice(i,i+MAXR1);
   const part=kids.length>MAXR1?` · ${AR(Math.floor(i/MAXR1)+1)}/${AR(Math.ceil(kids.length/MAXR1))}`:'';
   pages.push({svg:mkpage(sub,1),cap:cap+part})}
  for(const c of kids)if((c.c||[]).length)emit(c,c.t)};
 const ov=cl(tree);pages.push({svg:mkpage(ov,1),cap:'نظرة شعاعية عامة'});
 for(const c of tree.c||[])if(count(c)>=2)emit(cl(c),c.t);
 return pages.map((p,i)=>frame(`<div class="body">${p.svg}</div>`,{title:meta.title,sub:`${meta.book} · ${p.cap}`,pageNo:i+1,total:pages.length,foot:meta.foot}));
}
