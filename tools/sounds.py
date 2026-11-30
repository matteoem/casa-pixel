"""Cut, normalise and encode the downloaded sounds into src/assets/sounds/.

    python tools/sounds.py "<cartella dei suoni scaricati>" src/assets/sounds

one-shots -> mono mp3 (small); loops -> mono wav (mp3 padding breaks seamless loops).
Loudness: RMS of the audible part (gate -45 dBFS) brought to a target, peak capped at -1 dBFS.
"""
import os, subprocess, sys
import numpy as np

SRC = sys.argv[1]
OUT = sys.argv[2]
SR = 44100
LOOP_SR = 22050

K = 'cucina realistici/'
R = 'ricompense e interfaccia/'

# name: (file, start, dur or None=auto window, kind, target dBFS RMS)
SPEC = {
    # cucina: one-shot
    'taglio':      (K + 'jerryblessed-chop-garlic-cutting-board-556136.mp3', 0.40, 0.32, 'one', -20),
    'uovo':        (K + 'freesound_community-egg-cracking-6844.mp3', 0.95, 0.60, 'one', -21),
    'sale':        (K + 'oxidvideos-salt-shaker-414324.mp3', 0.0, 0.45, 'one', -24),
    'grattugia':   (K + '49603404-cheese-grater-325442.mp3', ('auto', 0.9, 5.5), 0.30, 'one', -22),
    'mescolare':   (K + 'freesound_community-stirring-the-pot-66746.mp3', ('auto', 1.0, 60.0), 0.40, 'one', -22),
    'frusta':      (K + 'freesound_community-whisking-44551.mp3', ('auto', 0.5, 7.5), 0.30, 'one', -22),
    'impasto':     (K + 'dough working.mp3', ('auto', 0.5, 4.0), 0.40, 'one', -21),
    'forno':       (K + 'freesound_community-kitchen-timer-87485.mp3', 10.40, 1.50, 'one', -20),
    # cucina: loop
    'sfrigolio':   (K + 'freesound_community-frying-steak-74556.mp3', 2.0, 2.5, 'loop', -26),
    'bollore':     (K + 'freesound_community-boiling-water-69115.mp3', 3.0, 2.5, 'loop', -26),
    'versare':     (K + 'freesound_community-water-pouring-80316.mp3', 1.2, 2.0, 'loop', -24),
    'scolare':     (K + 'soundreality-draining-water-sink-451243.mp3', 2.0, 2.5, 'loop', -25),
    # ricompense e interfaccia
    'perfetto':    (R + 'dragon-studio-correct-472358.mp3', 0.0, 1.20, 'one', -19),
    'medaglia':    (R + 'krnbeatz-8-bit-level-win-584217.mp3', 0.0, 0.71, 'one', -20),
    'livello':     (R + 'freesound_community-level-up-47165.mp3', 0.0, 1.73, 'one', -19),
    'moneta':      (R + 'krnbeatz-8-bit-retro-coin-584191.mp3', 0.0, 0.55, 'one', -21),
    'scintilla':   (R + 'universfield-magic-spell-02-250240.mp3', 0.0, 1.20, 'one', -23),
    'notifica':    (R + 'universfield-message-ping-351298.mp3', 0.0, 0.60, 'one', -20),
    'campanello':  (R + 'freesound_community-doorbell-82187.mp3', 0.0, 1.20, 'one', -20),
    'acquisto':    (R + 'universfield-cash-register-open-567194.mp3', 0.0, 1.40, 'one', -21),
    'pagina':      (R + 'dragon-studio-flipping-book-page-499646.mp3', 0.40, 0.60, 'one', -22),
}


def decode(path, sr):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def loudest(a, sr, lo, hi, dur):
    w = int(dur * sr)
    best, at = -1, lo
    for s in np.arange(lo, hi - dur, 0.01):
        i = int(s * sr)
        e = float(np.mean(a[i:i + w] ** 2))
        if e > best:
            best, at = e, s
    # start a hair before the onset
    return max(0.0, at - 0.02)


def gated_rms_db(a, sr):
    w = int(0.05 * sr)
    frames = [a[i:i + w] for i in range(0, len(a) - w + 1, w)] or [a]
    e = np.array([np.mean(f ** 2) for f in frames])
    keep = e[10 * np.log10(e + 1e-12) > -45]
    return 10 * np.log10((keep.mean() if keep.size else e.mean()) + 1e-12)


def normalise(a, sr, target):
    g = 10 ** ((target - gated_rms_db(a, sr)) / 20)
    peak = np.max(np.abs(a)) * g
    cap = 10 ** (-1 / 20)
    if peak > cap:
        g *= cap / peak
    return a * g


def write(a, sr, path, kind):
    pcm = (np.clip(a, -1, 1) * 32767).astype('<i2').tobytes()
    args = ['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(sr), '-ac', '1', '-i', '-']
    args += ['-c:a', 'pcm_s16le', path] if kind == 'loop' else ['-c:a', 'libmp3lame', '-b:a', '96k', path]
    subprocess.run(args, input=pcm, check=True)


os.makedirs(OUT, exist_ok=True)
report = []
for name, (rel, start, dur, kind, target) in SPEC.items():
    sr = LOOP_SR if kind == 'loop' else SR
    a = decode(os.path.join(SRC, rel), sr)
    if isinstance(start, tuple):
        start = loudest(a, sr, start[1], start[2], dur)
    i0 = int(start * sr)
    n = int(dur * sr)
    if kind == 'loop':
        xf = int(0.25 * sr)
        seg = a[i0:i0 + n + xf].copy()
        w = np.sin(np.linspace(0, np.pi / 2, xf)) ** 2
        out = seg[:n].copy()
        # the head becomes a crossfade from the material that follows the end: seamless wrap
        out[:xf] = seg[n:n + xf] * np.sqrt(1 - w) + seg[:xf] * np.sqrt(w)
    else:
        out = a[i0:i0 + n].copy()
        fi = int(0.004 * sr)
        fo = min(len(out) // 3, int(0.12 * sr))
        out[:fi] *= np.linspace(0, 1, fi)
        out[-fo:] *= np.linspace(1, 0, fo) ** 2
    out = normalise(out, sr, target)
    ext = 'wav' if kind == 'loop' else 'mp3'
    path = os.path.join(OUT, f'{name}.{ext}')
    write(out, sr, path, kind)
    report.append(f'{name:11} {kind:4} da {os.path.basename(rel)[:44]:44} {start:6.2f}s +{dur:.2f}s  -> {target} dB  {os.path.getsize(path) // 1024} kB')
print('\n'.join(report))
