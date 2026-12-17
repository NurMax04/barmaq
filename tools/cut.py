"""Жасыл фондағы суреттерді қиып, жеке спрайттарға бөледі.
Қолдану: python cut.py <raw папкасы> <img папкасы>
"""
import sys, json
import numpy as np
from PIL import Image, ImageFilter

RAW, OUT = sys.argv[1], sys.argv[2]

# сурет: [(спрайт аты, x0, x1, y0, y1), ...] үлеспен; соңғы сан: шығатын биіктік/ен шегі
SHEETS = {
    "trio":  [("ata0", 0, .25, 0, 1), ("apa0", .25, .72, 0, 1), ("bala0", .72, 1, 0, 1)],
    "ata1":  "cols:ata-ush,ata-iter,ata-bylga",
    "ata2":  "cols:ata-shygyr,ata-bata,ata-qara",
    "ata3":  "one:ata-batty",
    "apa1":  "cols:apa-ush,apa-otyr,apa-bas",
    "apa2":  "cols:apa-quy,apa-kese,apa-nyq",
    "bala1": "cols:bala-ush,bala-iter,bala-asyl",
    "bala2": "cols:bala-shap,bala-toq,bala-ura",
    "dough": "one:qamyr", "disc": "one:kulshe", "disc2": "one:jaima", "disc3": "one:kesik",
    "kazan": "one:qazan", "oqtau": "one:oqtau",
    "tabaq": "one:tabaq0", "tabaq1": "one:tabaq1", "tabaq2": "one:tabaq2", "tabaq3": "one:tabaq3",
    "tuzdyq": "cols:kese,piyaz-kese,bauyrsaq",
    "pieces": "grid:4x3:j1,j2,j3,j4,q1,q2,q3,q4,et1,et2,p1,p2",
}


def key(im):
    """Жасыл фонды мөлдірлікке айналдыру + жасыл реңкті алып тастау."""
    a = np.asarray(im.convert("RGB")).astype(np.float32) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.maximum(r, b)
    d = g - m                                  # таза фонда ~1, затта <= ~0.05
    alpha = 1 - np.clip((d - .06) / (.80 - .06), 0, 1)
    al = np.clip(alpha, 1e-3, 1)[..., None]
    bg = np.array([0, 1, 0], np.float32)
    fg = np.clip((a - (1 - al) * bg) / al, 0, 1)
    fg[..., 1] = np.minimum(fg[..., 1], np.maximum(fg[..., 0], fg[..., 2]) * 1.0 + .01)
    alpha[alpha < .035] = 0
    return fg, alpha


# бір кадрдан шыққан қабаттар: ортақ жиекпен қиылады, сонда сайтта бір-біріне дәл түседі
GROUPS = [("tabaq", "tabaq1", "tabaq2", "tabaq3"), ("disc2", "disc3")]
MASKS = {"medal": "medal", "border": "border"}          # ақ-қара өрнек -> маска


def warm(fg):
    """Қамыр мен пиязға жұққан жасыл реңкті кетіру."""
    r, g, b = fg[..., 0], fg[..., 1], fg[..., 2]
    fg[..., 1] = np.minimum(g, (r + b) / 2 + .24 * (r - b))
    return fg


def label_blobs(mask):
    """Қарапайым байланысқан аймақтар (кішірейтілген маскада)."""
    h, w = mask.shape
    lab = np.zeros((h, w), np.int32)
    n = 0
    for y in range(h):
        for x in range(w):
            if mask[y, x] and not lab[y, x]:
                n += 1
                st = [(y, x)]
                lab[y, x] = n
                while st:
                    cy, cx = st.pop()
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not lab[ny, nx]:
                            lab[ny, nx] = n
                            st.append((ny, nx))
    return lab, n


def save(fg, alpha, name, meta, box=None):
    if name[0] in "jp" and name[1:].isdigit() or name in ("jaima", "kesik", "kulshe", "qamyr"):
        fg = warm(fg)
    ys, xs = np.where(alpha > .08) if box is None else box
    if not len(ys):
        print("БОС", name)
        return
    p = 3
    y0, y1 = max(0, ys.min() - p), min(alpha.shape[0], ys.max() + p + 1)
    x0, x1 = max(0, xs.min() - p), min(alpha.shape[1], xs.max() + p + 1)
    f, al = fg[y0:y1, x0:x1], alpha[y0:y1, x0:x1]
    im = Image.fromarray((np.dstack([f, al]) * 255 + .5).astype(np.uint8), "RGBA")
    im.save(f"{OUT}/{name}.webp", quality=86, alpha_quality=92, method=6)
    meta[name] = [im.width, im.height, int(x0), int(y0)]
    print(name, im.size)


meta = {}
for sheet, spec in SHEETS.items():
    try:
        im = Image.open(f"{RAW}/{sheet}.png")
    except FileNotFoundError:
        print("жоқ", sheet)
        continue
    fg, alpha = key(im)
    H, W = alpha.shape
    if isinstance(spec, list):
        for nm, x0, x1, y0, y1 in spec:
            m = np.zeros_like(alpha)
            m[int(y0 * H):int(y1 * H), int(x0 * W):int(x1 * W)] = 1
            save(fg, alpha * m, nm, meta)
        continue
    kind, _, rest = spec.partition(":")
    if kind == "one":
        box = None
        for gr in GROUPS:
            if sheet in gr:
                al = [key(Image.open(f"{RAW}/{n}.png"))[1] for n in gr]
                box = np.where(np.max(al, axis=0) > .08)
        save(fg, alpha, rest, meta, box)
        continue
    # әр дақты ең жақын торға жатқызу: бағандар бір-біріне кіріп тұрса да дұрыс бөлінеді
    if kind == "cols":
        names = rest.split(",")
        cx, cy = len(names), 1
    else:
        g, _, r2 = rest.partition(":")
        cx, cy = map(int, g.split("x"))
        names = r2.split(",")
    S = 4
    small = alpha[:H // S * S, :W // S * S].reshape(H // S, S, W // S, S).max((1, 3)) > .3
    lab, n = label_blobs(small)
    blobs = []
    for i in range(1, n + 1):
        ys, xs = np.where(lab == i)
        blobs.append((len(ys), i, (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2))
    blobs.sort(reverse=True)
    mains = blobs[:len(names)]
    if cy == 1:
        mains.sort(key=lambda b: b[2])
    else:
        mains.sort(key=lambda b: b[3])
        mains = sum([sorted(mains[r * cx:(r + 1) * cx], key=lambda b: b[2]) for r in range(cy)], [])
    owner = {m[1]: k for k, m in enumerate(mains)}
    for sz, i, bx, by in blobs[len(names):]:            # ұшқан қалпақ сияқты бөлшектер
        owner[i] = min(range(len(mains)), key=lambda k: abs(mains[k][2] - bx) + .35 * abs(mains[k][3] - by)) if sz > 6 else -1
    for k, nm in enumerate(names):
        m = np.isin(lab, [i for i, o in owner.items() if o == k])
        mi = Image.fromarray((m * 255).astype(np.uint8)).resize((W // S * S, H // S * S), Image.NEAREST).filter(ImageFilter.MaxFilter(9))
        full = np.zeros((H, W), np.float32)
        full[:H // S * S, :W // S * S] = np.asarray(mi) / 255
        save(fg, alpha * full, nm, meta)

for sheet, nm in MASKS.items():
    g = np.asarray(Image.open(f"{RAW}/{sheet}.png").convert("L")).astype(np.float32) / 255
    al = np.clip((.75 - g) / .5, 0, 1)
    ys, xs = np.where(al > .3)
    x0, x1 = (0, al.shape[1]) if nm == "border" else (xs.min(), xs.max() + 1)
    al = al[ys.min():ys.max() + 1, x0:x1]
    im = Image.fromarray(np.dstack([np.full_like(al, 255), np.full_like(al, 255), np.full_like(al, 255), al * 255]).astype(np.uint8), "RGBA")
    im.save(f"{OUT}/{nm}.webp", lossless=True)
    meta[nm] = [im.width, im.height, 0, 0]
    print(nm, im.size)
f = Image.open(f"{RAW}/fire.png").convert("RGB").resize((1152, 768), Image.LANCZOS)
f.save(f"{OUT}/fire.webp", quality=82)
meta["fire"] = [1152, 768, 0, 0]
json.dump(meta, open(f"{OUT}/meta.json", "w"), indent=0)
