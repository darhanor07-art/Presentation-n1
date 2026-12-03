"""paper-desk.webp - seamless 1024x1024 kraft desk tile. Periodic (FFT-filtered) noise in the papercut 'kraft' recipe
(mottle + fibres, base #E4DDCF); static, no per-frame noise. seed=1"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from drawkit import *

N = 1024
rng = np.random.default_rng(1)

def pnoise(scale, seed, aniso=(1.0, 1.0)):
    """periodic band-limited noise in [0,1]: white noise filtered in Fourier space"""
    r = np.random.default_rng(seed)
    f = np.fft.fft2(r.standard_normal((N, N)))
    fy = np.fft.fftfreq(N)[:, None] * N; fx = np.fft.fftfreq(N)[None, :] * N
    k2 = (fx * aniso[0]) ** 2 + (fy * aniso[1]) ** 2
    g = np.exp(-k2 * (scale / N) ** 2 * 2.0)
    a = np.fft.ifft2(f * g).real
    return (a - a.min()) / (a.max() - a.min())

mott = 0.6 * pnoise(120, 11) + 0.4 * pnoise(40, 12)
fib_h = pnoise(3.0, 13, (0.12, 1.0))          # horizontal fibres
fib_v = pnoise(3.0, 14, (1.0, 0.12))
fib = 0.5 * fib_h + 0.5 * fib_v
grain = pnoise(1.2, 15)
base = hexc('#E4DDCF')
lum = 1 + 0.06 * (mott - 0.5) + 0.07 * (fib - 0.5) + 0.04 * (grain - 0.5)
img = base * lum[..., None]
# sparse darker flecks (periodic by construction: placed with wrap-around)
fl = np.zeros((N, N), np.float32)
for _ in range(260):
    x, y = rng.integers(0, N, 2); L = int(rng.integers(3, 9)); a = rng.uniform(0, np.pi)
    for t in range(L):
        fl[(y + int(t * np.sin(a))) % N, (x + int(t * np.cos(a))) % N] = rng.uniform(0.05, 0.12)
fl = blur(fl, 0.7)
img = img * (1 - fl[..., None])
Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).save(out('paper-desk.webp'), 'WEBP', quality=90, method=6)
# seam check: 2x2 tiling
t = Image.open(out('paper-desk.webp'))
big = Image.new('RGB', (2048, 2048)); [big.paste(t, (i * 1024, j * 1024)) for i in (0, 1) for j in (0, 1)]
big.save(os.environ.get('TILECHK', '/tmp/desk-tile2x2.png'))
print('desk ok')
