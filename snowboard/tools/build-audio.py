"""Baut sounds/*.mp3 aus den Rohdateien (mit ElevenLabs erzeugt, liegen nicht im Repo).

python3 tools/build-audio.py <Ordner> [name ...]   braucht ffmpeg und NumPy.
Kurze Geräusche: Stille vorn weg, gleiche Lautheit, weiches Ende. Schleifen und Musik: Der wiederholte Teil liegt
zwischen zwei Rändern (PAD), die ihn fortsetzen, weil MP3 am Anfang und Ende Stille einfügt.
Die genauen Schleifenlängen gibt das Skript aus; sie gehören nach js/samples.js.
"""
import subprocess, sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import numpy as np

SR, PAD = 44100, 0.25
LOOPS = ['wind', 'schnee', 'gleiten', 'lawine', 'lava', 'sandsturm', 'popcorn']
OUT = Path(__file__).resolve().parent.parent / 'sounds'

def read(path, cut=0):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, *(['-af', f'highpass=f={cut}'] if cut else []), '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, 'f4').reshape(-1, 2).copy()

def write(name, a, rate, channels):
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-ac', str(channels), '-b:a', rate, '-map_metadata', '-1', OUT / f'{name}.mp3'], input=a.astype('f4').tobytes(), check=True)

def level(a, ms=50):
    """Lautester kurzer Abschnitt."""
    h = SR * ms // 1000; m = a.mean(1)
    if len(m) < h: return float(np.sqrt((m ** 2).mean()))
    c = np.cumsum(np.r_[0, m ** 2]); return float(np.sqrt((c[h:] - c[:-h]).max() / h))

def gain(a, want, peak):
    a = a * (want / level(a) if want else 1)
    return np.tanh(a / peak) * peak  # Spitzen weich begrenzen

def short(name, a):
    e = np.abs(a).max(1); th = e.max() * 0.06
    a = a[max(0, int(np.argmax(e > th)) - SR // 200):]
    e = np.abs(a).max(1); a = a[:min(len(a), len(e) - int(np.argmax(e[::-1] > e.max() * 0.012)) + SR // 50)]
    n = min(len(a) // 3, SR // 12); a[-n:] *= np.linspace(1, 0, n)[:, None] ** 1.5
    k = SR // 1000; a[:k] *= np.linspace(0, 1, k)[:, None]
    write(name, gain(a, 0.24, 0.9), '80k', 1); return f'{len(a) / SR:.2f}s'

def ring(a, i, n):
    """Schleife a[i:i+n] mit Rändern, die sie fortsetzen; das Ende wird in den Vorlauf übergeblendet."""
    body, x = a[i:i + n].copy(), min(i, SR // 20)
    if x: w = np.linspace(0, 1, x)[:, None]; body[-x:] = body[-x:] * np.sqrt(1 - w) + a[i - x:i] * np.sqrt(w)
    p = int(PAD * SR); return np.concatenate([body[-p:], body, body[:p]])

def loop(name, a):
    n = len(a); m = np.sqrt((a ** 2).mean()); a = a * (0.12 / m)
    write(name, gain(ring(a, 0, n), 0, 0.9), '64k', 1); return f'len {n / SR:.4f}'

def features(a, hop):
    m = a.mean(1); win = np.hanning(2048); n = (len(m) - 2048) // hop
    s = np.abs(np.fft.rfft(np.stack([m[i * hop:i * hop + 2048] * win for i in range(n)])))
    edges = np.unique(np.geomspace(2, 700, 40).astype(int)); f = np.log1p(np.add.reduceat(s, edges, axis=1))
    return (f - f.mean(0)) / (f.std(0) + 1e-6)

def music(name, a):
    # Sucht zwei Stellen, die sich über mehrere Sekunden gleichen; dazwischen wird wiederholt.
    hop = 512; f = features(a, hop); fps = SR / hop; span = int(4 * fps); best = (-9,)
    f /= np.linalg.norm(f, axis=1, keepdims=True) + 1e-6
    for lag in range(int(45 * fps), len(f) - span):
        c = np.cumsum(np.r_[0, (f[:len(f) - lag] * f[lag:]).sum(1)]); s = (c[span:] - c[:-span]) / span
        if not len(s): break
        i = int(s.argmax()); v = s[i] + 0.0012 * lag / fps  # im Zweifel die längere Schleife
        if v > best[0]: best = (v, i, lag, s[i])
    _, i, lag, like = best; i = i * hop + SR // 2; n0 = lag * hop; w = SR  # eine halbe Sekunde in der ähnlichen Strecke, dann aufs Sample genau
    m = a.mean(1); ref = m[i:i + w]; r = range(-hop, hop + 1)
    n = n0 + max(r, key=lambda d: float((ref[:len(m[i + n0 + d:i + n0 + d + w])] * m[i + n0 + d:i + n0 + d + w]).sum()))
    a = a * (0.16 / np.sqrt((a[i:i + n] ** 2).mean()))
    write(name, gain(ring(a, i, n), 0, 0.95), '96k', 2); return f'len {n / SR:.4f}  Start {i / SR:.1f}s  Ähnlichkeit {like:.2f}'

def build(job):
    name, path = job; a = read(path, 0 if name.startswith('musik-') else 110)  # tiefer gibt ein iPhone-Lautsprecher nichts wieder
    return f'{name:14s} ' + (music if name.startswith('musik-') else loop if name in LOOPS else short)(name, a)

if __name__ == '__main__':
    src, only = Path(sys.argv[1]), sys.argv[2:]
    OUT.mkdir(exist_ok=True)
    with ProcessPoolExecutor(4) as p: print('\n'.join(p.map(build, [(f.stem, f) for f in sorted(src.glob('*.mp3')) if not only or f.stem in only])))
