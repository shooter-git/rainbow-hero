"""Draw the back of Rainbow Hero's head for the 3D cameras that look from behind.

The front drawing (assets/hero-head.png, drawn by hand) is only READ here and is never changed.
This makes a separate picture, assets/hero-head-back.png, in the same marker style:
the same wobbly head outline and hair spikes seen from behind (mirrored), a head full of
yellow marker hair, and the blue glasses arms hooking around to the back.

Run: python3 tools/make_head_back.py
"""

from pathlib import Path
import hashlib
import math
import random

import cv2
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
FRONT = ROOT / "assets" / "hero-head.png"
OUT = ROOT / "assets" / "hero-head-back.png"

before = hashlib.sha256(FRONT.read_bytes()).hexdigest()
src = np.array(Image.open(FRONT).convert("RGBA"))
src = src[:, ::-1].copy()  # seen from behind, left and right swap
H, W = src.shape[:2]
rgb = src[..., :3].astype(int)
alpha = src[..., 3] > 128
r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
yellow = alpha & (r > 190) & (g > 160) & (b < 140)
black = alpha & (r < 110) & (g < 110) & (b < 110)

YELLOW = (242, 214, 29)
YELLOW_DARK = (226, 190, 20)
PAPER = (238, 233, 227)
INK = (52, 57, 60)
BLUE = (18, 104, 211)

# The round head: the inside of the black outline he drew around the face.
head = ndimage.binary_fill_holes(ndimage.binary_dilation(black, iterations=3))
labels, n = ndimage.label(head)
sizes = ndimage.sum(head, labels, range(1, n + 1))
head = labels == (1 + int(np.argmax(sizes)))
ys, xs = np.where(head)
top, bottom, left, right = ys.min(), ys.max(), xs.min(), xs.max()
cx = (left + right) / 2
print(f"head box x {left}-{right}, y {top}-{bottom}")

canvas = np.zeros((H, W, 4), np.uint8)

# 1. Paper-colored head.
canvas[head] = (*PAPER, 255)

# 2. Hair: marker strokes that cover the back of the head down to a ragged nape line,
#    drawn the way the front hair was drawn (thick, slightly slanted, overlapping lines).
rng = random.Random(7)
hair = np.zeros((H, W, 3), np.uint8)
hair_mask = np.zeros((H, W), np.uint8)
nape = top + (bottom - top) * 0.66
x = left - 20
while x < right + 20:
    lean = rng.uniform(-0.16, 0.04)
    y0 = top - rng.uniform(10, 40)
    t = (x - left) / max(1, right - left)
    # The nape dips in the middle like a rounded haircut.
    y1 = nape + math.sin(t * math.pi) * (bottom - top) * 0.08 + rng.uniform(-18, 18)
    width = rng.randint(26, 36)
    color = YELLOW if rng.random() > 0.35 else YELLOW_DARK
    p0 = (int(x), int(y0))
    p1 = (int(x + (y1 - y0) * lean), int(y1))
    cv2.line(hair, p0, p1, color, width, cv2.LINE_AA)
    cv2.line(hair_mask, p0, p1, 255, width, cv2.LINE_AA)
    x += rng.uniform(11, 17)
# Marker streaks: a few thin lighter lines inside the strokes, like ink pooling.
streaks = np.zeros((H, W), np.uint8)
for _ in range(90):
    sx = rng.uniform(left, right)
    sy = rng.uniform(top, nape)
    cv2.line(streaks, (int(sx), int(sy)), (int(sx - rng.uniform(4, 16)), int(sy + rng.uniform(40, 110))), 255, 3, cv2.LINE_AA)
inside = (hair_mask > 0) & head
hair_rgb = hair.astype(float)
hair_rgb[streaks > 0] = hair_rgb[streaks > 0] * 0.85 + np.array((255, 238, 120)) * 0.15
canvas[inside, :3] = hair_rgb[inside].astype(np.uint8)

# 3. The spiky hair that sticks out past the head, straight from the drawing (mirrored).
spikes = yellow & ~head
canvas[spikes] = src[spikes]

# 4. The same wobbly black outline as the front, only around the edge of the head.
edge = head ^ ndimage.binary_erosion(head, iterations=30)
outline = black & edge
outline = ndimage.binary_dilation(outline, iterations=1) & alpha
canvas[outline] = (*INK, 255)

# 5. Glasses arms: blue lines from each side of the head that hook down behind the ears.
#    They sit at the same height as the glasses on the front drawing.
blue = alpha & (b > 150) & (r < 110)
by = np.where(blue)[0]
eye_y = int(np.median(by)) if len(by) else int(top + (bottom - top) * 0.5)
arms = np.zeros((H, W, 3), np.uint8)
arms_mask = np.zeros((H, W), np.uint8)
row = np.where(head[eye_y])[0]
for side, edge_x in (("left", row.min()), ("right", row.max())):
    d = 1 if side == "left" else -1
    pts = np.array([
        (edge_x - d * 6, eye_y - 8),
        (edge_x + d * 40, eye_y - 4),
        (edge_x + d * 78, eye_y + 6),
        (edge_x + d * 96, eye_y + 30),
        (edge_x + d * 92, eye_y + 62),
    ], np.int32)
    cv2.polylines(arms, [pts], False, BLUE, 17, cv2.LINE_AA)
    cv2.polylines(arms_mask, [pts], False, 255, 17, cv2.LINE_AA)
am = arms_mask > 0
canvas[am, :3] = arms[am]
canvas[am, 3] = 255

Image.fromarray(canvas).save(OUT, optimize=True)
assert hashlib.sha256(FRONT.read_bytes()).hexdigest() == before, "the front drawing must never change"
print(f"wrote {OUT.relative_to(ROOT)}; front drawing unchanged")
