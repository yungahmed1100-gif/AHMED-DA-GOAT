"""Makes the plaster texture behind the project cards: a seamless tile whose transparency is the light a bar on the left would leave.
uv run --with numpy --with pillow python tools/plaster.py public/work/plaster.webp"""
import sys

import numpy as np
from PIL import Image

SIZE = 512
SEED = 7
OCTAVES = ((6, 0.35), (13, 0.55), (27, 0.8), (52, 0.8), (96, 0.5))      # waves across the tile, strength
RELIEF = 1.15          # how rough the wall looks
EVEN = 0.62            # light on a flat spot
GRAIN = 0.035          # single dots, which keep dark gradients from showing steps


def waves(across: float, rng: np.random.Generator) -> np.ndarray:
    """Noise around one size of bump. It is built from whole waves, so the tile repeats without a seam."""
    steps = np.fft.fftfreq(SIZE) * SIZE
    distance = np.hypot(*np.meshgrid(steps, steps))
    band = np.exp(-((distance - across) / (across * 0.45)) ** 2)
    field = np.fft.ifft2(np.fft.fft2(rng.normal(size=(SIZE, SIZE))) * band).real
    return field / field.std()


def main(target: str) -> None:
    rng = np.random.default_rng(SEED)
    height = sum(strength / across * waves(across, rng) for across, strength in OCTAVES)
    slope = np.roll(height, -1, 1) - np.roll(height, 1, 1)
    light = np.clip(EVEN + RELIEF * 0.16 * slope / slope.std() + rng.normal(scale=GRAIN, size=slope.shape), 0, 1)
    tile = np.zeros((SIZE, SIZE, 4), 'uint8')
    tile[..., 3] = (light * 255 + 0.5).astype('uint8')
    Image.fromarray(tile).save(target, quality=40, alpha_quality=55, method=6)


main(sys.argv[1])
