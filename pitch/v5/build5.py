import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # pitch/
import sys, subprocess, os
sys.path.insert(0, ROOT); sys.path.insert(0, os.path.join(ROOT, 'v5'))
import slides5 as S
from lib import new_deck, save
prs = new_deck()
for n in S.ORDER + S.APPX:
    sl = getattr(S, n)(prs)
    if n in S.SC:
        en, ja = S.SC[n]
        sl.notes_slide.notes_text_frame.text = f'{en}\n\n{ja}'
out = ROOT + '/v5/out'; os.makedirs(out, exist_ok=True)
for f in os.listdir(out): os.remove(f'{out}/{f}')
save(prs, f'{out}/deck.pptx')
subprocess.run(['soffice','--headless','--convert-to','pdf','--outdir',out,f'{out}/deck.pptx'],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,timeout=170)
subprocess.run(['pdftoppm','-r','48','-png',f'{out}/deck.pdf',f'{out}/pg'],check=True)
from PIL import Image
fs = sorted(f for f in os.listdir(out) if f.startswith('pg-'))
print(len(fs))
for k in range(0, len(fs), 12):
    ims = [Image.open(f'{out}/{f}') for f in fs[k:k+12]]
    w, h = ims[0].size
    sh = Image.new('RGB', ((w+4)*3, (h+4)*4), 'gray')
    for j, im in enumerate(ims): sh.paste(im, ((j%3)*(w+4), (j//3)*(h+4)))
    sh.save(f'{out}/sheet{k//12+1}.png')
