import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # pitch/
import sys, os, subprocess
sys.path.insert(0,ROOT); sys.path.insert(0,os.path.join(ROOT, 'v5'))
import slides5 as S
from lib import new_deck, save
names = sys.argv[1:]
prs = new_deck()
for n in names: getattr(S, n)(prs)
out=ROOT + '/v5/prev'; os.makedirs(out, exist_ok=True)
for f in os.listdir(out): os.remove(f'{out}/{f}')
save(prs, f'{out}/p.pptx')
subprocess.run(['soffice','--headless','--convert-to','pdf','--outdir',out,f'{out}/p.pptx'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=170)
subprocess.run(['pdftoppm','-r','64','-png',f'{out}/p.pdf',f'{out}/pg'],check=True)
print(sorted(os.listdir(out)))
