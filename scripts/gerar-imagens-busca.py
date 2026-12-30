"""Gera as versões 16:9, 4:3 e 1:1 das ilustrações para buscadores e leitores de notícias.

Lê assets/illustrations.js, grava em img/busca/ e registra tudo em img/busca/manifesto.json.
Só refaz as imagens cuja ilustração original mudou. Requer Pillow.
"""
import hashlib
import json
import re
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'img' / 'busca'
SIZES = {'16x9': (1200, 675), '4x3': (1200, 900), '1x1': (1200, 1200)}
EXTRA = ['img/editorial/camara-apuracao.webp']

text = (ROOT / 'assets' / 'illustrations.js').read_text(encoding='utf-8-sig')
images = json.loads(text[text.index('{'):text.rindex('}') + 1])
sources = {images['cover']['src'], *EXTRA}
for group in ('casos', 'noticias', 'categories'):
    sources |= {image['src'] for image in images[group].values()}

OUT.mkdir(parents=True, exist_ok=True)
manifest_path = OUT / 'manifesto.json'
old = json.loads(manifest_path.read_text(encoding='utf-8')) if manifest_path.exists() else {}
new, made = {}, 0
for src in sorted(sources):
    path = ROOT / src
    if not path.is_file():
        print('Ilustração ausente:', src)
        continue
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    slug = re.sub(r'[^a-z0-9]+', '-', src.removeprefix('img/').rsplit('.', 1)[0].lower()).strip('-')
    files = {ratio: f'img/busca/{slug}-{ratio}.jpg' for ratio in SIZES}
    if old.get(src, {}).get('sha256') != digest or not all((ROOT / f).is_file() for f in files.values()):
        with Image.open(path) as image:
            image = image.convert('RGB')
            for ratio, size in SIZES.items():
                ImageOps.fit(image, size, Image.Resampling.LANCZOS).save(
                    ROOT / files[ratio], 'JPEG', quality=80, optimize=True, progressive=True)
        made += 1
    new[src] = {'sha256': digest, 'arquivos': files}

manifest_path.write_text(json.dumps(new, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
print(f'{len(new)} ilustrações conferidas, {made} geradas.')
