"""Holes in the outline of the sprites: transparent pixels squeezed between opaque ones (on both
sides, or on 3 of 4). A cut that ate a dark outline leaves it dotted, and that shows up here.
    python tools/sprite_holes.py [how many]     the worst first
A report, not a check: some holes are drawn (a rug's fringe, the gaps of a rack, string lights)."""
import glob, sys
import numpy as np
from PIL import Image
def holes(path):
    a = np.asarray(Image.open(path).convert('RGBA'))
    op = a[..., 3] > 127
    p = np.pad(op, 1)
    u, d, l, r = p[:-2, 1:-1], p[2:, 1:-1], p[1:-1, :-2], p[1:-1, 2:]
    n = u.astype(int) + d + l + r
    hole = ~op & ((u & d) | (l & r) | (n >= 3))
    return int(hole.sum()), int(op.sum())
if __name__ == '__main__':
    rows = []
    for f in sorted(glob.glob('src/assets/sprites/**/*.png', recursive=True)):
        h, o = holes(f)
        if o: rows.append((h, o, f.replace(chr(92), '/').replace('src/assets/sprites/', '')))
    rows.sort(reverse=True)
    for h, o, f in rows[: int(sys.argv[1]) if len(sys.argv) > 1 else 40]: print(f'{h:5d} holes  {o:6d} px  {f}')
    bad = [r for r in rows if r[0] >= 5]
    print('sprites:', len(rows), ' with >=5 holes:', len(bad))
    from collections import Counter
    print(Counter(f.split('/')[0] for _, _, f in bad))
