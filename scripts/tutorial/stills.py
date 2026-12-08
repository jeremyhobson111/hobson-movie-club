# python stills.py <run dir> <repo img/tutorial dir> : phone screenshots -> small webp files for the tutorial page
import os, sys
from PIL import Image

src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)
for name in sorted(os.listdir(os.path.join(src, "stills"))):
    im = Image.open(os.path.join(src, "stills", name)).convert("RGB").resize((520, 1040), Image.LANCZOS)
    out = os.path.join(dst, name.replace(".png", ".webp"))
    im.save(out, "WEBP", quality=80, method=6)
    print(name, os.path.getsize(out) // 1024, "KB")
