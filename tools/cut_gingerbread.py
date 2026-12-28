"""Cut the Gingerbread Grump's paper pieces out of a photo of the drawing.

The boss is a child's cut-paper drawing. His face in the game is that drawing: this only evens out
the photo's lighting, cuts along the paper's edges, and separates the pieces so they can move.
Where one piece of paper hides another (the body behind the canes, half of one window) the hidden
part is filled in with crayon copied from right beside it.

Run: python3 tools/cut_gingerbread.py <photo>   (the photo itself isn't kept in the repo)
Writes assets/gingerbread.webp and src/game/gingerbread-art.js.
"""
from pathlib import Path
import json
import sys

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CROP = (440, 270, 1960, 1560)
SCALE = 0.62  # photo pixels -> picture pixels in the game
rng = np.random.default_rng(7)

photo = np.asarray(Image.open(sys.argv[1]).convert("RGB"))[CROP[1]:CROP[3], CROP[0]:CROP[2]].astype(np.float32)
H, W = photo.shape[:2]

# ---- The pieces' outlines, in cropped-photo pixels --------------------------------------------
ROOF = [(803, 22), (858, 80), (930, 148), (1000, 218), (1100, 322), (1180, 408), (1262, 490), (1327, 555), (1200, 566), (1000, 572), (800, 576), (512, 576), (224, 573), (300, 505), (440, 377), (545, 278), (642, 186), (730, 98)]
CANE_L = [(28, 690), (28, 620), (38, 555), (72, 495), (130, 447), (200, 422), (300, 409), (360, 411), (420, 432), (472, 478), (503, 530), (512, 580), (517, 800), (527, 1000), (539, 1240), (440, 1249), (367, 1257), (361, 1060), (353, 860), (346, 700), (340, 640), (322, 604), (296, 584), (262, 580), (232, 600), (212, 634), (205, 670), (203, 744), (180, 775), (78, 777), (45, 750)]
CANE_R = [(1252, 475), (1310, 480), (1368, 499), (1418, 537), (1452, 592), (1472, 660), (1475, 715), (1468, 772), (1337, 771), (1326, 722), (1303, 664), (1284, 646), (1256, 644), (1226, 657), (1206, 684), (1192, 724), (1191, 860), (1196, 1000), (1206, 1085), (1228, 1255), (1130, 1251), (1050, 1243), (1043, 1130), (1032, 880), (1025, 730), (1032, 655), (1050, 604), (1078, 560), (1120, 520), (1180, 487)]
TEETH = [(352, 1252), (356, 1150), (398, 1048), (440, 1168), (492, 1030), (536, 1062), (588, 1180), (655, 1027), (700, 1170), (760, 1065), (812, 1147), (855, 1029), (912, 1194), (965, 1097), (1022, 1169), (1060, 1062), (1106, 1160), (1150, 1040), (1194, 1150), (1212, 1252)]
BODY = [(350, 560), (1194, 560), (1206, 1256), (350, 1256)]
WINDOWS = {"attic": (806, 298, 153, 161), "eyeL": (629, 727, 116, 117), "eyeR": (1022, 773, 104, 117)}
# Crayon gumdrops along the roof's edge: centre x, top y, base y, half width.
GUMDROPS = [(333, 509, 575, 39), (436, 510, 575, 42), (563, 504, 575, 36), (693, 511, 575, 40), (806, 498, 574, 46), (930, 501, 571, 40), (1046, 493, 568, 43), (1196, 490, 565, 41)]


def poly_mask(pts):
    m = np.zeros((H, W), np.uint8)
    cv2.fillPoly(m, [np.array(pts, np.int32)], 255)
    return m > 0


def ellipse_mask(cx, cy, rx, ry):
    yy, xx = np.mgrid[0:H, 0:W]
    return ((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2 <= 1


def shrink(m, n):
    return cv2.erode(m.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * n + 1, 2 * n + 1))) > 0


# ---- Even out the light: plain paper should be white everywhere -----------------------------------
paper = (poly_mask(CANE_L) | poly_mask(CANE_R) | poly_mask(TEETH)) & ~poly_mask(ROOF)
paper = shrink(paper, 8)
sat = photo.max(2) - photo.min(2)
plain = paper & (sat < 48) & (photo.min(2) > 150)
yy, xx = np.mgrid[0:H, 0:W]
basis = lambda x, y: np.stack([np.ones_like(x), x, y, x * y, x * x, y * y], -1)
X = basis(xx / W, yy / H)
light = np.stack([X @ np.linalg.lstsq(X[plain], photo[..., c][plain], rcond=None)[0] for c in range(3)], -1)
flat = np.clip(photo / np.clip(light, 120, 255) * 250, 0, 255)
# Crayon colours a little stronger, so they hold up under the game's light.
grey = flat.mean(2, keepdims=True)
flat = np.clip(grey + (flat - grey) * 1.2, 0, 255)
flat = 255 * (flat / 255) ** 1.45
dark = cv2.GaussianBlur(photo.max(2), (0, 0), 3) < 135  # the table


def bleed(img, good, times=60):
    """Carry the colours just inside a piece out past its edge, so no table shows round it."""
    out, have = img.copy(), good.copy()
    idx = cv2.distanceTransformWithLabels((~have).astype(np.uint8), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)[1]
    ys, xs = np.nonzero(have)
    lut = np.zeros((idx.max() + 1, 2), int)
    lut[idx[ys, xs]] = np.stack([ys, xs], 1)
    src = lut[idx]
    out[~have] = img[src[..., 0], src[..., 1]][~have]
    return out


def patch_fill(img, hole, source, size=54):
    """Fill a hole with soft-edged squares of crayon copied from `source`."""
    out = img.copy()
    ok = cv2.erode(source.astype(np.uint8), np.ones((size, size), np.uint8), anchor=(0, 0), borderValue=0) > 0
    ok[H - size:, :] = ok[:, W - size:] = False
    ys, xs = np.nonzero(ok)
    ramp = np.minimum(np.arange(size) + 1, np.arange(size)[::-1] + 1) / (size * 0.3)
    w = np.clip(np.minimum.outer(ramp, ramp), 0, 1)[..., None]
    acc, wt = np.zeros_like(img), np.zeros((H, W, 1), np.float32)
    hy, hx = np.nonzero(hole)
    for y in range(hy.min() - size // 2, hy.max() + 1, size // 2):
        for x in range(hx.min() - size // 2, hx.max() + 1, size // 2):
            if y < 0 or x < 0 or y + size > H or x + size > W or not hole[y:y + size, x:x + size].any():
                continue
            k = rng.integers(len(ys))
            sy, sx = ys[k], xs[k]
            acc[y:y + size, x:x + size] += img[sy:sy + size, sx:sx + size] * w
            wt[y:y + size, x:x + size] += w
    fill = acc / np.maximum(wt, 1e-3)
    out[hole] = fill[hole]
    return out


wins = {k: ellipse_mask(*v) for k, v in WINDOWS.items()}
drops = np.zeros((H, W), bool)
for cx, top, base, hw in GUMDROPS:
    drops |= ellipse_mask(cx, base, hw + 7, base - top + 8)

roof_in = shrink(poly_mask(ROOF), 6)
canes = poly_mask(CANE_L) | poly_mask(CANE_R)
grown = lambda m, n: cv2.dilate(m.astype(np.uint8), np.ones((n, n), np.uint8)) > 0

# Roof: brown crayon where the gumdrops and the attic window are (they're separate pieces).
clean = roof_in & ~grown(drops, 7) & ~grown(wins["attic"], 21)
roof = patch_fill(bleed(flat, roof_in), roof_in & ~clean, clean, 40)
roof = bleed(roof, roof_in)
# Body: crayon carried on behind the canes, the eyes and the teeth.
body_seen = poly_mask([(524, 590), (1018, 590), (1030, 1150), (545, 1150)]) & ~grown(wins["eyeL"], 25) & ~grown(wins["eyeR"], 31) & ~grown(canes, 9) & ~grown(poly_mask(TEETH), 9)
body = patch_fill(flat, poly_mask(BODY) & ~body_seen, body_seen, 60)
body = bleed(body, poly_mask(BODY))
# Canes: the bit of paper tucked under the roof is plain white.
def cane(pts):
    m = shrink(poly_mask(pts), 8) & ~grown(dark, 7)
    seen = m & ~grown(poly_mask(ROOF), 9)
    img = flat.copy()
    img[m & ~seen] = 248
    return bleed(img, m)
# Teeth: only the front ones show; the rest are behind the canes.
teeth_in = shrink(poly_mask(TEETH), 4)
teeth = flat.copy()
teeth[teeth_in & grown(canes, 11)] = 248
teeth[(teeth.mean(2) < 205) & teeth_in] = 248
teeth = bleed(teeth, teeth_in)
# The right eye is half hidden: its other half is the half he drew, turned round.
def window(name):
    cx, cy, rx, ry = WINDOWS[name]
    img, good = flat.copy(), ellipse_mask(cx, cy, rx - 11, ry - 11)
    if name != "attic":
        spin = lambda a: cv2.warpAffine(a, np.float32([[-1, 0, 2 * cx], [0, -1, 2 * cy]]), (W, H))
        hidden = grown(canes, 9)
        img[hidden] = spin(flat)[hidden]
        good &= ~hidden | (spin(hidden.astype(np.uint8)) == 0)
    return bleed(img, good)

def gumdrop(i):
    cx, top, base, hw = GUMDROPS[i]
    return bleed(flat, ellipse_mask(cx, base, hw - 6, base - top - 6) & (yy < base - 2))

pieces = {
    "roof": (roof, ROOF), "body": (body, BODY), "caneL": (cane(CANE_L), CANE_L), "caneR": (cane(CANE_R), CANE_R), "teeth": (teeth, TEETH),
    **{k: (window(k), [(v[0] - v[2], v[1] - v[3]), (v[0] + v[2], v[1] + v[3])]) for k, v in WINDOWS.items()},
    **{f"drop{i}": (gumdrop(i), [(c - w, t), (c + w, b)]) for i, (c, t, b, w) in enumerate(GUMDROPS)},
}

# ---- Pack them into one picture --------------------------------------------------------------------
PAD = 6
rects = {}
for k, (img, pts) in pieces.items():
    a = np.array(pts)
    x0, y0 = np.maximum(a.min(0) - PAD, 0); x1, y1 = np.minimum(a.max(0) + PAD, (W, H))
    rects[k] = (int(x0), int(y0), int(x1), int(y1))
order = sorted(rects, key=lambda k: -(rects[k][3] - rects[k][1]))
SIZE = (1400, 1056)
atlas = np.full((SIZE[1], SIZE[0], 3), 248, np.uint8)
x = y = shelf = 0
uv = {}
for k in order:
    x0, y0, x1, y1 = rects[k]
    w, h = round((x1 - x0) * SCALE), round((y1 - y0) * SCALE)
    if x + w > SIZE[0]:
        x, y, shelf = 0, y + shelf + 2, 0
    assert y + h <= SIZE[1], f"{k} doesn't fit"
    atlas[y:y + h, x:x + w] = cv2.resize(pieces[k][0][y0:y1, x0:x1], (w, h), interpolation=cv2.INTER_AREA).clip(0, 255).astype(np.uint8)
    uv[k] = [x0, y0, x1 - x0, y1 - y0, x, y, w, h]
    x += w + 2
    shelf = max(shelf, h)
Image.fromarray(atlas).save(ROOT / "assets/gingerbread.webp", quality=88, method=6)

# ---- The whole drawing, cut out, for his level card ---------------------------------------------------
whole = poly_mask(ROOF) | poly_mask(BODY) | poly_mask(TEETH) | (canes & ~grown(dark, 5))
for i, (cx, top, base, hw) in enumerate(GUMDROPS):
    whole |= ellipse_mask(cx, base, hw + 3, base - top + 3) & (yy <= base)
alpha = cv2.GaussianBlur(shrink(whole, 4).astype(np.float32) * 255, (0, 0), 1.5)
card = Image.fromarray(np.dstack([bleed(flat, shrink(whole, 7)), alpha]).clip(0, 255).astype(np.uint8), "RGBA")
card = card.crop(card.getbbox())
card.thumbnail((240, 240), Image.LANCZOS)
card.save(ROOT / "assets/gingerbread-icon.webp", quality=86, method=6)

art = {
    "size": SIZE, "uv": uv,
    "shapes": {"roof": ROOF, "body": BODY, "caneL": CANE_L, "caneR": CANE_R, "teeth": TEETH},
    "windows": WINDOWS, "gumdrops": GUMDROPS,
}
body_js = ",\n".join(f"  {k}: {json.dumps(v)}" for k, v in art.items())
(ROOT / "src/game/gingerbread-art.js").write_text(
    "// Made by tools/cut_gingerbread.py from the drawing: the outline of each paper piece (in photo\n"
    "// pixels) and where its picture is in assets/gingerbread.webp ([x, y, w, h] in the photo, then in\n"
    "// the picture). Gumdrops are [centre x, top, base, half width].\n"
    f"export const ART = {{\n{body_js},\n}};\n")
print({k: v[4:] for k, v in uv.items()})
