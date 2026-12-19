#!/usr/bin/env python3
"""Fail-closed guard for new/changed OCR lite pages relative to the live Git SHA.
A receipt is verified with a public key supplied by the trusted deploy environment.
No approval key configured means no changed lite page can be published.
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
  for i,text in obligations(old,new):
   ok,why=approved(path,i,text,receipts,key)
   if not ok:blockers.append(why)
 return blockers

def main():
 base,head=sys.argv[1:3]; p=os.environ.get('OCR_LITE_APPROVAL_PEM','').strip()
 with tempfile.TemporaryDirectory() as temp:
  key=Path(temp)/'approval.pem' if p else None
  if key:key.write_text(p+'\n')
  failures=run(base,head,key=key)
  for x in failures:print('::error::حجب OCR غير المعتمد: '+x)
  return bool(failures)

if __name__=='__main__':sys.exit(main())
