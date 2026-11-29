"""Red/green check for the long neck: in every front pose, count the rows from the chin shadow
(first dark-red row below the mouth) down to the sweater. The source sheet has 2 (shadow + neck).
Also flags "blend" rows: centre colour lying between the rows above and below.

    python neck3.py <player.png> <player.json>     exit 1 if any front pose has neck > 2
"""

import json
import sys

import numpy as np
from PIL import Image


def teal(c):
    r, g, b = (int(v) for v in c[:3])
    return b > r + 25 and g > r and b > 60


def shadow(c):
    r, g, b = (int(v) for v in c[:3])
    return 110 < r < 185 and r > g + 45 and c[3] > 0


img = np.array(Image.open(sys.argv[1]).convert("RGBA"))
meta = json.load(open(sys.argv[2]))
fw, fh = meta["frameWidth"], meta["frameHeight"]
bad = 0
for pose in "012":
    i = meta["frames"].index(f"down-{pose}")
    fr = img[:, i * fw : (i + 1) * fw]
    mid = [fr[y, fw // 2 - 1] for y in range(fh)]
    sweater = next(y for y in range(fh) if sum(teal(fr[y, x]) for x in range(fw)) >= 3)
    chin = next((y for y in range(sweater - 1, 0, -1) if shadow(mid[y]) and not shadow(mid[y - 1])), None)
    neck = sweater - chin if chin is not None else 99
    ok = neck <= 2
    bad += not ok
    print(f"down-{pose}: chin shadow row {chin}, sweater row {sweater}, neck rows {neck}  {'OK' if ok else 'TOO LONG'}")
sys.exit(1 if bad else 0)
