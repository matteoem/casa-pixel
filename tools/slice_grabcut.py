"""Mask of the objects of a dark-glow sheet, for slice_pairs.py --grabcut.

slice_glow.foreground floods the background from the border while the colour changes smoothly. On
a sheet with a DARK glow that also floods the dark outline and the dark bodies (black beetles, the
brown base of a case): the sprites came out without their body or with a dotted outline. Here that
mask is only the seed: around every object OpenCV's GrabCut decides inside the hull of its big
pieces, thin dark lines (antennae, legs, the outline) count as probably drawn, the glow left in wide
gaps (between legs) is taken away, and the outline is put back by its known width.
Needs opencv-python-headless (pip install opencv-python-headless).
"""
import sys
from pathlib import Path

import cv2
import numpy as np
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).parent))
from slice_glow import SMOOTH_EDGE, foreground  # noqa: E402

GLOW_DIFF = 45

def unit(x):
    return x / np.maximum(np.linalg.norm(x, axis=-1, keepdims=True), 1e-6)

def hull_of(mask):
    pts = cv2.findNonZero(mask.astype(np.uint8))
    h = np.zeros(mask.shape, np.uint8)
    cv2.fillPoly(h, [cv2.convexHull(pts)], 1)
    return h.astype(bool)

def objects(rgb, join=20, band=18, margin=50, iters=5, outline=8):
    seed = foreground(rgb)
    img = np.ascontiguousarray(rgb.astype(np.uint8)[..., ::-1])
    out = np.zeros(seed.shape, bool)
    lum = rgb @ np.array([0.3, 0.59, 0.11], np.float32)
    near = ndimage.binary_dilation(seed, iterations=24)
    w = ndimage.gaussian_filter((~near).astype(np.float32), 10)
    glow = ndimage.gaussian_filter(np.where(~near, lum, 0), 10) / np.maximum(w, 1e-3)
    darker = near & (lum < glow - 20) & (w > 0.02)
    # only what is thinner than an outline: a wide dark patch is a shadow of the glow
    thin = darker & ~ndimage.binary_opening(darker, iterations=6)
    lab, n = ndimage.label(ndimage.binary_dilation(seed, iterations=join))
    H, W = seed.shape
    for i, sl in enumerate(ndimage.find_objects(lab)):
        y0, y1 = max(0, sl[0].start - margin), min(H, sl[0].stop + margin)
        x0, x1 = max(0, sl[1].start - margin), min(W, sl[1].stop + margin)
        s = seed[y0:y1, x0:x1] & (lab[y0:y1, x0:x1] == i + 1)
        if s.sum() < 50: continue
        # the hull of the big pieces only: the dots of an antenna tip would take in a wedge of glow
        l3, k3 = ndimage.label(s)
        sizes = ndimage.sum(s, l3, range(1, k3 + 1))
        big = np.isin(l3, 1 + np.where(sizes >= 0.03 * sizes.max())[0])
        hull = hull_of(big)
        m = np.full(s.shape, cv2.GC_BGD, np.uint8)
        m[ndimage.binary_dilation(hull, iterations=band)] = cv2.GC_PR_BGD
        m[hull] = cv2.GC_PR_FGD
        # thin lines darker than the glow next to them (antennae, legs, the outline): probably drawn
        m[thin[y0:y1, x0:x1] & (m != cv2.GC_PR_FGD)] = cv2.GC_PR_FGD
        m[ndimage.binary_erosion(s, iterations=1)] = cv2.GC_FGD
        cv2.setRNGSeed(0)  # GrabCut starts its colour models at random: the same cut every run
        bgd, fgd = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
        cv2.grabCut(img[y0:y1, x0:x1].copy(), m, None, bgd, fgd, iters, cv2.GC_INIT_WITH_MASK)
        fg = (m == cv2.GC_FGD) | (m == cv2.GC_PR_FGD)
        l2, _ = ndimage.label(fg); keep = np.unique(l2[s]); fg = np.isin(l2, keep[keep > 0])
        out[y0:y1, x0:x1] |= ndimage.binary_fill_holes(fg)
    # glow in a wide gap (between the legs of a spider): smooth, and open to the background through
    # a passage wider than a crack in an outline; a dark body leaks only through cracks
    sm = ndimage.gaussian_filter(rgb, (1.2, 1.2, 0))
    grad = sum(np.hypot(ndimage.sobel(sm[..., k], 0), ndimage.sobel(sm[..., k], 1)) for k in range(3)) / 3
    smooth = grad < SMOOTH_EDGE
    wide = ndimage.binary_opening(smooth, iterations=6)
    lab3, _ = ndimage.label(wide)
    outside = np.unique(lab3[wide & ~out])
    known = ~out
    w = ndimage.gaussian_filter(known.astype(np.float32), 20)
    est = np.stack([ndimage.gaussian_filter(np.where(known, rgb[..., k], 0), 20) for k in range(3)], -1) / np.maximum(w, 1e-6)[..., None]
    # like the glow around: close in colour and in tint (a black body is neutral, the glow warm)
    tint = (unit(rgb) * unit(est)).sum(-1) > 0.985
    # (not the nearly black: there the tint cannot be told, and a black body must stay)
    warm = (rgb[..., 0] - rgb[..., 2]) > 0.25 * lum  # the glow is always warm; greys and blacks are drawn
    glowish = (np.sqrt(((rgb - est) ** 2).sum(-1)) < GLOW_DIFF) & tint & warm
    gap = np.isin(lab3, outside) & out & ~seed & ~thin & glowish
    out &= ~ndimage.binary_dilation(gap, iterations=6, mask=smooth & out & ~seed & glowish)
    # the outline: one drawn pixel (about 10 px of the sheet) all round, where it is dark. On a dark
    # glow its outer edge cannot be seen, so it is put back by its known width
    return out | (ndimage.binary_dilation(out, iterations=outline) & (lum < 70))
