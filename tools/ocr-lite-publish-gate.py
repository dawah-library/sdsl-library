#!/usr/bin/env python3
"""Fail-closed guard for new/changed OCR lite pages relative to the live Git SHA.
A receipt is verified with a public key supplied by the trusted deploy environment.
No approval key configured means no changed lite page can be published, except in a book
whose text passed the 70% policy (threshold_open: owner order, 2 January 2027).

Hold mode (--hold OUT [--held-prev FILE]): instead of failing the whole deploy, each
unapproved page is put back in the working tree to the text that is already published
(or emptied if it was never published), and recorded in OUT as {"path#index": from_sha|null}.
The record is published inside deploy.json, so the next deploy keeps holding the page
against what is really live, until it is approved or reverts to the published text.
"""
import hashlib,json,os,re,subprocess,sys,tempfile
from pathlib import Path

HEX=re.compile(r'^[a-f0-9]{64}$'); SHA=re.compile(r'^[a-f0-9]{40}$')
BOOK=re.compile(r'^(?:data/books|vols)/(?:[A-Za-z0-9_.-]+/)*[A-Za-z0-9_.-]+\.json$')

def git(*args):return subprocess.run(['git',*args],stdout=subprocess.PIPE,check=True).stdout

def pages(d):
 a=d.get('pages',[]); z=d.get('lite',[])
 if not isinstance(a,list) or not isinstance(z,list) or any(type(i) is not int or not 0<=i<len(a) for i in z) or len(set(z))!=len(z):raise ValueError('ill-formed pages or lite array')
 if any(not isinstance(x,str) for x in a):raise ValueError('page text is not a string')
 return a,set(z)

def obligations(before,after):
 if not before.get('lite') and not after.get('lite'):return
 x,b=pages(before); y,a=pages(after)
 for i in sorted(a|b):
  if i>=len(y):continue
  if (i in a)!=(i in b) or i>=len(x) or y[i]!=x[i]:yield i,y[i]

def message(path,page,digest):
 return f'{path}#{page+1} sha256:{digest}'

def approved_book(path,root,key=None):
 '''Book-level batch approval. The approvals map only names a receipt; the receipt
 itself must be signed by the editorial key held outside the candidate tree, and it
 must bind the exact bytes of the book file at head. No key, no approval.'''
 f=root/'tools/ocr-book-approvals.json'
 if not f.is_file():return None
 try:d=json.loads(f.read_text('utf-8'))
 except Exception:return None
 v=d.get(Path(path).stem)
 if not (isinstance(v,str) and HEX.fullmatch(v)) or not key:return None
 rdir=root/'tools/ocr-book-receipts'; body=rdir/f'{v}.json'; sig=rdir/f'{v}.sig'
 if not body.is_file() or not sig.is_file():return None
 try:r=json.loads(body.read_bytes())
 except Exception:return None
 if r.get('kind')!='ocr-book-batch-approval' or r.get('book_sha256')!=v or r.get('book_path')!=path:return None
 pg=r.get('pages')
 if not isinstance(pg,list) or not pg or len(pg)!=r.get('page_count'):return None
 smp=r.get('sample_render_check') or {}
 if smp.get('status')!='pass' or len(smp.get('pages') or [])<3:return None
 p=subprocess.run(['openssl','dgst','-sha256','-verify',str(key),'-signature',str(sig),str(body)],capture_output=True)
 return v if p.returncode==0 else None

def approved(path,i,text,directory,key):
 digest=hashlib.sha256(text.encode('utf-8')).hexdigest(); why=message(path,i,digest)
 if not key:return False,why
 name=hashlib.sha256(f'{path}\0{i}\0{digest}'.encode()).hexdigest(); body=directory/f'{name}.json'; sig=directory/f'{name}.sig';
 if not body.is_file() or not sig.is_file():return False,why
 raw=body.read_bytes(); r=json.loads(raw)
 if r.get('path')!=path or r.get('index')!=i or r.get('text_sha256')!=digest:return False,why
 for k in ('second_scan_collation','visitor_render_check'):
  q=r.get(k,{})
  if q.get('status')!='pass' or q.get('text_sha256')!=digest or not HEX.fullmatch(q.get('evidence_sha256','')):return False,why
 # The signing key is configured outside the candidate tree, so candidate JSON cannot approve itself.
 p=subprocess.run(['openssl','dgst','-sha256','-verify',str(key),'-signature',str(sig),str(body)],capture_output=True)
 return p.returncode==0,why

def run(base,head,root=Path('.'),key=None,receipts=Path('tools/ocr-receipts')):
 if not SHA.fullmatch(base) or not SHA.fullmatch(head):raise ValueError('invalid commit identity')
 git('cat-file','-e',base+'^{commit}')
 git('cat-file','-e',head+'^{commit}')
 flat=git('diff','--name-status','--no-renames','-z',base,head,'--','data/books','vols').decode().split('\0');flat=flat[:-1] if flat[-1]=='' else flat
 if len(flat)%2:raise ValueError('unexpected git status list')
 blockers=[]
 for status,path in zip(flat[::2],flat[1::2]):
  if not BOOK.fullmatch(path):continue
  if status=='D':continue
  if status not in ('A','M'):raise ValueError(f'unexpected status {status} for {path}')
  old={} if status=='A' else json.loads(git('show',base+':'+path))
  new=json.loads(git('show',head+':'+path))
  if (root/path).read_bytes()!=git('show',head+':'+path):raise ValueError('candidate working tree differs from validated Git object: '+path)
  ap=approved_book(path,root,key)
  if ap and ap==hashlib.sha256(git('show',head+':'+path)).hexdigest():continue
  for i,text in obligations(old,new):
   ok,why=approved(path,i,text,receipts,key)
   if not ok:blockers.append(why)
 return blockers

HELDKEY=re.compile(r'^((?:data/books|vols)/(?:[A-Za-z0-9_.-]+/)*[A-Za-z0-9_.-]+\.json)#(\d+)$')

def load_held(obj):
 """Validate the previous deploy's held map: {"path#index": sha40|null}."""
 out={}
 if not isinstance(obj,dict):raise ValueError('held map is not an object')
 for k,v in obj.items():
  m=HELDKEY.fullmatch(k) if isinstance(k,str) else None
  if not m or not BOOK.fullmatch(m.group(1)) or not (v is None or (isinstance(v,str) and SHA.fullmatch(v))):raise ValueError('ill-formed held entry')
  out.setdefault(m.group(1),{})[int(m.group(2))]=v
 return out

def ensure_commit(sha):
 if subprocess.run(['git','cat-file','-e',sha+'^{commit}'],capture_output=True).returncode:
  subprocess.run(['git','fetch','--quiet','--no-tags','--depth=1','--filter=blob:none','origin',sha],check=True)
 git('cat-file','-e',sha+'^{commit}')

def published(path,i,frm,cache):
 """Text and lite flag of page i as published from commit frm (None = never published)."""
 if frm is None:return None,False
 if (frm,path) not in cache:
  ensure_commit(frm)
  r=subprocess.run(['git','show',frm+':'+path],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
  cache[(frm,path)]=pages(json.loads(r.stdout)) if r.returncode==0 else ([],set())
 x,b=cache[(frm,path)]
 return (x[i] if i<len(x) else None),(i in b)

def dump_like(raw,d):
 for st in (dict(ensure_ascii=False,separators=(',',':')),dict(ensure_ascii=False),dict(ensure_ascii=False,indent=1),dict(ensure_ascii=False,indent=2)):
  if json.dumps(json.loads(raw),**st)==raw.rstrip('\n'):break
 else:st=dict(ensure_ascii=False,separators=(',',':'))
 return json.dumps(d,**st)+('\n' if raw.endswith('\n') else '')

# قرار المالك (تلغرام 324784257، ٣١ ديسمبر ٢٠٢٦): نُشرت نصوص هذه الكتب الآلية كما هي مع لافتة «تحت المراجعة»
# في الواجهة، لأن المالك أمر بالنشر رغم أنها لم تُدقَّق. ليست اعتمادًا: لا إيصال ولا توقيع، ولا تُعدّ مراجَعة.
OWNER_UNREVIEWED_PUBLISH = {'data/books/p6d0fbf2f.json', 'data/books/basatin-v00.json', 'data/books/rahiq-v04.json'}

def threshold_open(head):
 """أمر المدير ٢ يناير ٢٠٢٧: الحارس يتبع سياسة الظهور الواحدة (ق-١٠١، tools/textgate.py)، بلا توقيع لكل كتاب.
 → {path: أرقام صفحاته المعيبة}. ما في open بلغ نصه ٧٠٪ فيُنشر المصحح، إلا صفحاته المعيبة (pg) فتبقى محجوبة.
 وكل ما سواه محجوب: دون الحد، أو لم يُقس، أو مخفي، أو تعذرت قراءة الملف (فشل مغلق)."""
 def load(f):
  r=subprocess.run(['git','show',head+':data/'+f],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
  try:return json.loads(r.stdout) if r.returncode==0 else None
  except ValueError:return None
 g,cat=load('text-gate.json'),load('catalog.json')
 if not isinstance(g,dict) or not isinstance(cat,dict):return {}
 keep=g.get('keep'); op=g.get('open'); pg=g.get('pg') or {}; shut=g.get('b') or {}
 if not isinstance(op,dict) or not isinstance(keep,(int,float)) or keep<65:return {}
 out={}
 for b in cat.get('books') or []:
  i=b.get('id'); p=op.get(i)
  if b.get('hidden') or i in shut or not isinstance(p,(int,float)):continue
  if p<keep and b.get('lvl') not in ('rev','ok'):continue
  bad={int(x)-1 for x in pg.get(i) or []}
  for d in ('data/books/','vols/'):out[d+i+'.json']=bad
 return out

def hold(base,head,held_prev,root=Path('.'),key=None,receipts=Path('tools/ocr-receipts')):
 """Put unapproved lite pages back to their published text; return the new held map."""
 if not SHA.fullmatch(base) or not SHA.fullmatch(head):raise ValueError('invalid commit identity')
 git('cat-file','-e',base+'^{commit}'); git('cat-file','-e',head+'^{commit}')
 flat=git('diff','--name-status','--no-renames','-z',base,head,'--','data/books','vols').decode().split('\0');flat=flat[:-1] if flat[-1]=='' else flat
 if len(flat)%2:raise ValueError('unexpected git status list')
 status={}
 for st,path in zip(flat[::2],flat[1::2]):
  if not BOOK.fullmatch(path):continue
  if st not in ('A','M','D'):raise ValueError(f'unexpected status {st} for {path}')
  status[path]=st
 for path in held_prev:status.setdefault(path,'M')
 held={}; cache={}; opened=threshold_open(head)
 for path in sorted(status):
  if status[path]=='D':continue
  hr=subprocess.run(['git','show',head+':'+path],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
  if hr.returncode:continue  # held earlier, gone now: nothing to publish
  if (root/path).read_bytes()!=hr.stdout:raise ValueError('candidate working tree differs from validated Git object: '+path)
  ap=approved_book(path,root,key)
  if ap and ap==hashlib.sha256(hr.stdout).hexdigest():continue
  if path in OWNER_UNREVIEWED_PUBLISH:continue  # نشر بأمر المالك بلا اعتماد (انظر أعلاه)
  br=subprocess.run(['git','show',base+':'+path],stdout=subprocess.PIPE,stderr=subprocess.DEVNULL)
  old=json.loads(br.stdout) if br.returncode==0 else {}
  new=json.loads(hr.stdout); x,b=pages(old); y,a=pages(new)
  prev=held_prev.get(path,{})
  idx=set(prev)|{i for i,_ in obligations(old,new)}
  changed=False
  for i in sorted(idx):
   if i>=len(y):continue
   if path in opened and i not in opened[path]:continue  # بلغ الكتاب حد الظهور: يُنشر نص الصفحة المصحح
   if i in prev:frm=prev[i]; txt,lit=published(path,i,frm,cache)
   else:
    frm=base if i<len(x) else None; txt,lit=(x[i],i in b) if i<len(x) else (None,False)
   # An existing hold remains authoritative even if the candidate drops its lite marker.
   if i not in prev and not (i in a or lit):continue
   if txt is not None and y[i]==txt and (i in a)==lit:continue   # identical to what is live
   ok,why=approved(path,i,y[i],receipts,key)
   if ok:continue
   y[i]=txt if txt is not None else ''
   if txt is not None and not lit:a.discard(i)
   else:a.add(i)
   held[f'{path}#{i}']=frm; changed=True
   print('::warning::حُجبت صفحة OCR غير معتمدة (يبقى المنشور): '+why)
  if changed:
   new['pages']=y; new['lite']=sorted(a)
   (root/path).write_text(dump_like(hr.stdout.decode('utf-8'),new),encoding='utf-8')
 return held

def main():
 args=sys.argv[1:]; out=prev_file=None
 if '--hold' in args:k=args.index('--hold'); out=args[k+1]; del args[k:k+2]
 if '--held-prev' in args:k=args.index('--held-prev'); prev_file=args[k+1]; del args[k:k+2]
 base,head=args[:2]; p=os.environ.get('OCR_LITE_APPROVAL_PEM','').strip()
 with tempfile.TemporaryDirectory() as temp:
  key=Path(temp)/'approval.pem' if p else None
  if key:key.write_text(p+'\n')
  if out:
   prev=load_held(json.loads(Path(prev_file).read_text())) if prev_file else {}
   held=hold(base,head,prev,key=key)
   Path(out).write_text(json.dumps(held,ensure_ascii=False,sort_keys=True))
   print(f'::notice::بوابة OCR: {len(held)} صفحة محجوبة حتى الاعتماد، والنشر يمضي')
   return 0
  failures=run(base,head,key=key)
  for x in failures:print('::error::حجب OCR غير المعتمد: '+x)
  return bool(failures)

if __name__=='__main__':sys.exit(main())
