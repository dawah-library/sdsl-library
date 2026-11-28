# يبني data/hadith/jawami-sharh.json: شرح موحد القالب لكل حديث. كل نقل مقتطع حرفيًا من كتب المكتبة بمرساتي بداية ونهاية، مع الكتاب والجزء والصفحة.
# ما كان من إنشاء المبنى (سبك) يوسم k=sabk ولا يُنسب لأحد.
import json,re,os,sys
BK={'jam':('جامع العلوم والحكم','ابن رجب','jamiulum'),'fath':('فتح الباري','ابن حجر','fathbari-v01'),
'ilam3':('إعلام الموقعين','ابن القيم','ilam-v03'),'maj18':('مجموع الفتاوى','ابن تيمية','majmufatawa-v18'),
'bahja':('بهجة قلوب الأبرار','السعدي','bahja-v01')}
def strip(c): return re.match(r'[\u064b-\u0652\u0670\u0640]',c) is not None
def nm(p):
    o=[];ix=[]
    for i,c in enumerate(p):
        if strip(c): continue
        o.append({'إ':'ا','أ':'ا','آ':'ا','ٱ':'ا','ى':'ي'}.get(c,c));ix.append(i)
    return ''.join(o),ix
def nd(s): return nm(s)[0]
_c={}
def load(b):
    if b not in _c:
        for f in ('vols/%s.json'%b,'data/books/%s.json'%b):
            if os.path.exists(f): _c[b]=json.load(open(f));break
    return _c[b]
def cut(key,pg,a,z):
    bn,au,bid=BK[key];d=load(bid);p=d['pages'][pg-1];n,ix=nm(p)
    A=nd(a);i=n.find(A)
    if i<0: raise SystemExit('ابتداء غير موجود %s %s %s'%(key,pg,a))
    Z=nd(z);j=n.find(Z,i)
    if j<0: raise SystemExit('نهاية غير موجودة %s %s %s'%(key,pg,z))
    e=ix[j+len(Z)-1]+1
    t=re.sub(r'\s*\(\^[\d٠-٩]+\)','',p[ix[i]:e]).strip()
    return dict(k='naql',t=t,w=au,bk=bn,id=bid,pg=pg,loc=d['pl'][pg-1])
def S(t): return dict(k='sabk',t=t)
SPEC={1:{
'ij':[cut('jam',59,'فيكونُ خبرًا عن حكمٍ شرعي','بحسب نيَّته الفاسدة'),cut('bahja',3,'ففيهما الإخلاص للمعبود','فعمله مردود')],
'fw':[cut('jam',55,'واتَّفقَ العُلماءُ على صحَّته','لا ثمرةَ له في الدُّنيا ولا في الآخرة'),
 cut('jam',55,'ولهذا قال عبدُ الرَّحمنِ','سبعينَ بابًا مِنَ الفقه'),
 cut('ilam3',89,'فالنية روح العمل ولبه','ما نوى'),
 cut('ilam3',128,'فاخبر ان الاعمال تابعة','لا ما اعلنه واظهره'),
 cut('maj18',245,'والمعنى الذي دل عليه هذا الحديث','فهو رد')],
'ej':[cut('fath',496,'وهو من مقابلة الجمع بالجمع','فناسب جمعها'),
 cut('fath',496,'هذا التركيب يفيد الحصر عند المحققين','فلا عمل إلا بنية'),
 cut('jam',59,'وليس هذا تكريرًا محضًا','بحسب نيَّته الفاسدة'),
 cut('jam',56,'جَمَعَ النَّبي','يدخلان في كل باب'),
 S('سبك: الحديث جملتان متكاملتان ثم مثال. الأولى في صحة العمل وفساده، والثانية في ثواب العامل وعقابه، ثم مثال الهجرة يبيّن أن صورة العمل الواحدة تختلف قيمتها باختلاف نية صاحبها.')],
'bq':[cut('jam',56,'وعن إسحاقَ','فهو رَدٌّ'),
 cut('jam',57,'وفي رواية أخرى عنه أنه قال: الفقه','فائتُوا مِنهُ ما استطعتم'),
 S('سبك: القاعدة المنبثقة من النقول أعلاه: الأعمال تابعة لمقاصدها، فصحتها وثوابها بحسب نية عاملها.')]}}
if __name__=='__main__':
    json.dump(SPEC,open('data/hadith/jawami-sharh.json','w'),ensure_ascii=False,indent=1)
    for n,s in SPEC.items():
        for k,v in s.items():
            for x in v: print(n,k,x['k'],x.get('loc',''),len(x['t']),x['t'][:70])
