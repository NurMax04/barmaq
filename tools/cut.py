"""Жасыл фондағы суреттерді қиып, жеке спрайттарға бөледі.
Қолдану: python cut.py <raw папкасы> <img папкасы>
"""
import sys, os, json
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
    "shashu": "grid:4x2:s1,s2,s3,s4,s5,s6,s7,s8", "pyshaq": "one:pyshaq",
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


EXTRA = {"ata1": "qalpaq"}                               # бөлек ұшып жүретін бөлшек: атаның қалпағы
# көзі жұмулы нұсқалар: көз тұсындағы жамау ғана сақталады
BLINK = {"trio": ["ata0", "apa0", "bala0"], "ata1": ["ata-ush", "ata-iter", "ata-bylga"], "ata2": ["ata-shygyr", "ata-qara"],
         "apa1": ["apa-ush", "apa-bas"], "apa2": ["apa-quy", "apa-kese", "apa-nyq"],
         "bala1": ["bala-ush", "bala-iter", "bala-asyl"], "bala2": ["bala-shap", "bala-ura"]}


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
    rest = blobs[len(names):]
    if sheet in EXTRA:
        owner[rest[0][1]] = len(names)
        names = names + [EXTRA[sheet]]
        rest = rest[1:]
    for sz, i, bx, by in rest:            # ұшқан қалпақ сияқты бөлшектер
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
    if nm == "medal":                                  # WebGL-ге бір ғана арна керек
        im = Image.fromarray((al * 255).astype(np.uint8), "L").convert("RGB")
    im.save(f"{OUT}/{nm}.webp", lossless=True)
    meta[nm] = [im.width, im.height, 0, 0]
    print(nm, im.size)
f = Image.open(f"{RAW}/fire.png").convert("RGB").resize((1152, 768), Image.LANCZOS)
f.save(f"{OUT}/fire.webp", quality=82)
meta["fire"] = [1152, 768, 0, 0]
os.makedirs(f"{RAW}/../parts", exist_ok=True)
rects = {}
for sheet, names in BLINK.items():
    a = np.asarray(Image.open(f"{RAW}/{sheet}.png").convert("RGB")).astype(np.float32)
    bi = Image.open(f"{RAW}/b-{sheet}.png").convert("RGB")
    b = np.asarray(bi).astype(np.float32)
    clean, zal = key(bi)
    clean = clean * 255
    al0 = key(Image.open(f"{RAW}/{sheet}.png"))[1]
    al = key(Image.open(f"{RAW}/{sheet}.png"))[1]
    d = np.asarray(Image.fromarray(np.abs(a - b).mean(2).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5))).astype(np.float32)
    for nm in names:
        w, h, x0, y0 = meta[nm]
        sub = d[y0:y0 + int(h * .55), x0:x0 + w] * (al[y0:y0 + int(h * .55), x0:x0 + w] > .9)
        S = 4
        hh, ww = sub.shape[0] // S * S, sub.shape[1] // S * S
        m = sub[:hh, :ww].reshape(hh // S, S, ww // S, S).mean((1, 3)) > max(16, sub.max() * .30)
        lab, n = label_blobs(m)
        bl = []
        for k in range(1, n + 1):
            ys, xs = np.where(lab == k)
            bl.append((sub[:hh, :ww].reshape(hh // S, S, ww // S, S).mean((1, 3))[lab == k].sum(), xs.min(), xs.max(), ys.min(), ys.max()))
        bl.sort(reverse=True)
        e = [q for q in bl[:2] if q[0] > bl[0][0] * .12]
        p = 13
        X0, X1 = min(q[1] for q in e) * S - p, (max(q[2] for q in e) + 1) * S + p
        Y0, Y1 = min(q[3] for q in e) * S - p, (max(q[4] for q in e) + 1) * S + p
        X0, Y0, X1, Y1 = max(0, X0), max(0, Y0), min(w, X1), min(h, Y1)
        pw, ph = X1 - X0, Y1 - Y0
        yy, xx = np.mgrid[0:ph, 0:pw]
        edge = np.minimum(np.minimum(xx, pw - 1 - xx), np.minimum(yy, ph - 1 - yy)) / 11.
        f = np.clip(edge, 0, 1)
        f = f * f * (3 - 2 * f)
        A, B = a[y0 + Y0:y0 + Y1, x0 + X0:x0 + X1], b[y0 + Y0:y0 + Y1, x0 + X0:x0 + X1]
        ring = (f < .9) & (al[y0 + Y0:y0 + Y1, x0 + X0:x0 + X1] > .95)
        B = clean[y0 + Y0:y0 + Y1, x0 + X0:x0 + X1]
        A = key(Image.fromarray(A.astype(np.uint8)))[0] * 255
        B = np.clip(B + (A[ring].mean(0) - B[ring].mean(0)), 0, 255)      # түсін шетіне келтіру
        pa = f * np.minimum(al0, zal)[y0 + Y0:y0 + Y1, x0 + X0:x0 + X1]
        Image.fromarray(np.dstack([B, pa * 255]).astype(np.uint8), "RGBA").save(f"{RAW}/../parts/z-{nm}.png")
        rects[nm] = [round(v, 5) for v in (X0 / w, Y0 / h, pw / w, ph / h)]
        print("z", nm, pw, ph)
w, h, x0, y0 = meta["ata-ush"]
qw, qh, qx, qy = meta["qalpaq"]
hat = [round(v, 4) for v in ((qx + qw / 2 - x0) / w, (qy + qh / 2 - y0) / h, qh / h)]   # қалпақтың атаға қатысты орны
# ұсақ суреттер бір атласқа: бір сұраныс, бір текстура
small = [(f"z-{n}", Image.open(f"{RAW}/../parts/z-{n}.png")) for n in rects]
for n in ["qalpaq"] + [f"s{i}" for i in range(1, 9)]:
    im = Image.open(f"{OUT}/{n}.webp").convert("RGBA")
    if n != "qalpaq":
        im.thumbnail((168, 168), Image.LANCZOS)
    small.append((n, im))
    os.remove(f"{OUT}/{n}.webp")
small.sort(key=lambda q: -q[1].height)
AW, pad, x, y, rowh, pos = 1024, 8, 8, 8, 0, {}
for n, im in small:
    if x + im.width + pad > AW:
        x, y, rowh = pad, y + rowh + pad, 0
    pos[n] = (x, y)
    x += im.width + pad
    rowh = max(rowh, im.height)
AH = (y + rowh + pad + 15) // 16 * 16
atlas = Image.new("RGBA", (AW, AH))
for n, im in small:
    atlas.paste(im, pos[n])
atlas.save(f"{OUT}/atlas.webp", quality=90, alpha_quality=95, method=6)
uv = {n: [round(v, 5) for v in (pos[n][0] / AW, pos[n][1] / AH, im.width / AW, im.height / AH)] + [round(im.width / im.height, 4)] for n, im in small}
print("atlas", atlas.size)
open(f"{OUT}/../js/parts.js", "w", encoding="utf-8").write(
    "// tools/cut.py жазады: көз жамауларының орны (x, y, ен, биіктік үлеспен) және ұшқан қалпақ\n"
    "export const EYES = " + json.dumps(rects, separators=(",", ":")) + ";\nexport const ATLAS = " + json.dumps(uv, separators=(",", ":")) + ";\nexport const HAT = " + json.dumps(hat) + ";\n")
