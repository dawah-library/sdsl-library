# يبني data/hadith/jawami-saadi.json من نص «بهجة قلوب الأبرار» (السعدي) في المكتبة، حرفيًا دون تغيير.
import json,re
d=json.load(open('vols/bahja-v01.json'))
nd=lambda s:re.sub(r'[\u064b-\u0652\u0670\u0640]','',s)
L=[(i,l) for i,p in enumerate(d['pages']) for l in p.split('\n')]
H=[k for k,(i,l) in enumerate(L) if re.match(r'^# ال?حديث ',nd(l))]
items=[]
for a,k in enumerate(H):
    e=H[a+1] if a+1<len(H) else len(L)
    title=re.sub(r'^# [^:]+:\s*','',L[k][1]).strip().rstrip('.')
    body=[]
    for i,l in L[k+1:e]:
        s=l.strip()
        if not s or s=='.' or s.startswith('#'): continue
        if re.match(r'^_{3,}$',s): continue
        if re.match(r'^\(?[\d٠-٩]+\)\s',s): continue
        body.append((i,s))
    if not body: continue
    mi,matn=body[0];rest=body[1:]
    while rest and re.match(r'^(وزاد|وفي رواية|وفي لفظ|ورواه)',nd(rest[0][1])) and len(rest[0][1])<400:
        matn+=' '+rest[0][1];rest=rest[1:]
    w=matn.split(' ',1)
    m=re.match(r'^(.+?)\s*[\ufd40-\ufd4f]',w[1]) if len(w)>1 and nd(w[0]) in('عن','وعن') else None
    rawi=m.group(1).strip() if m else ''
    q=max(matn.rfind('"'),matn.rfind('»'),matn.rfind('”'))
    tk=re.sub(r'[\d٠-٩]+\s*\.?$','',matn[q+1:]).strip(' .') if q>0 else ''
    tk=tk if len(tk)<160 else ''
    sh=[(i,t) for i,t in rest if len(t)>12]
    items.append(dict(n=100+a+1,dn=a+1,title=title,rawi=rawi,matn=matn,tk=tk,page=mi+1,src='بهجة قلوب الأبرار للسعدي',bk='bahja-v01',
      sb=[dict(t=t,p=d['pl'][i]) for i,t in sh[:1]],sd=[dict(t=t,p=d['pl'][i]) for i,t in sh[1:]],jbook='بهجة قلوب الأبرار للسعدي'))
json.dump(items,open('data/hadith/jawami-saadi.json','w'),ensure_ascii=False,indent=1)
print(len(items),sum(bool(x['tk']) for x in items),sum(bool(x['rawi']) for x in items),sum(bool(x['sb']) for x in items),sum(len(x['sd'])>=2 for x in items))

for x in items:
    if not x['sb']: x['sn']='شرحه عند المصنف مشترك مع الحديث التالي' if x['dn']==1 else 'لا شرح للمصنف على هذا الحديث في الكتاب'
json.dump(items,open('data/hadith/jawami-saadi.json','w'),ensure_ascii=False,indent=1)
