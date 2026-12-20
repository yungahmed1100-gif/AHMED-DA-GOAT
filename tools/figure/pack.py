"""Packs the renders from headturn.py into the three files per view that the site loads.
uv run --with numpy --with pillow --with scipy python tools/figure/pack.py RENDERS public/figure

color-NN.webp  the figure under all six lights at once, with its outline
front-small.webp  the same for the front, smaller
light-NN.webp  six grey tiles: how much of that each light gives. Stored as a square root, so dark parts keep detail
depth-NN.bin   how far away the figure is at a grid of points, 16 bits each, for bending one pose into the next
glance-N-*     the same for each step down to the look over the glasses, smaller, and glance-shut.webp with the eyes closed"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).parent))
from headpose import PITCHES, YAWS
from lookover import STEPS

RENDERS, OUT = map(Path, sys.argv[1:3])
TILES = ((('sides', 0), ('sides', 1), ('sides', 2)), (('rest', 0), ('rest', 1), ('rest', 2)))     # left, right, top / bottom, front, behind
EXPOSURE = 0.22        # brightness of the sum of all six lights
LIGHT_RANGE = 1        # a light never gives more than the sum of all six. Keep in step with shaders.ts
SIDE_FADE = 90         # the shoulders run out of the picture, so its sides dissolve
CAMERA_Y = -3.02       # where headturn.py puts the camera
DEPTH = (2.3, 3.7)     # nearest and furthest distance stored. Keep in step with figure.ts
JACKET_DARK, JACKET_TOP, JACKET_SIDE = 0.05, 0.70, 0.17
JACKET_CONTRAST, JACKET_RIM, JACKET_LEVEL = 2.3, 0.10, 0.80
DRAWN_AT = 1280          # sizes in pixels below are meant for pictures this wide
LIGHT_WIDTH = 640        # of each grey tile. Light changes slowly across the figure, so it needs fewer pixels than the colour
GRID = (257, 221)        # points across and down. Keep in step with figure.ts


def extend(values, inside):
    """Continues the figure past its outline, so filtering never pulls in black."""
    nearest = ndimage.distance_transform_edt(~inside, return_distances=False, return_indices=True)
    return values[nearest[0], nearest[1]]


def shrink(channel, size):
    return np.asarray(Image.fromarray(channel.astype('f4')).resize(size, Image.BOX))


def jacket_mask(position, front, scale):
    """The jacket: below the chin, beside the neck and almost black from the front. 0 to 1."""
    place = (position[..., :3] / np.maximum(position[..., 3:], 0.01) - 0.5) * 4
    dark = (front < JACKET_DARK) & (place[..., 2] < JACKET_TOP) & (np.abs(place[..., 0]) > JACKET_SIDE) & (position[..., 3] > 0.5)
    closed = ndimage.binary_closing(ndimage.binary_opening(dark, iterations=round(2 * scale)), iterations=round(3 * scale))
    return ndimage.gaussian_filter(closed.astype('f4'), 1.5 * scale)


def polish_jacket(data, scale):
    """Light from behind skims the jacket and turns it into grey suede. This holds that light back and sharpens the shine of the others."""
    mask = jacket_mask(data['position'], data['rest'][..., 1], scale)
    parts = {cell: data[cell[0]][..., cell[1]] for row in TILES for cell in row}
    polished = {}
    for cell, value in parts.items():
        around = ndimage.gaussian_filter(value, 24 * scale) + 1e-4
        shiny = around * (value / around) ** JACKET_CONTRAST * (JACKET_RIM if cell == ('rest', 2) else JACKET_LEVEL)
        polished[cell] = value * (1 - mask) + shiny * mask
    change = sum(polished.values()) / np.maximum(sum(parts.values()), 1e-4)
    pack = lambda name: np.dstack([*(polished[(name, channel)] for channel in range(3)), data[name][..., 3]])
    total = np.dstack([data['all'][..., :3] * np.where(mask > 0.001, change, 1)[..., None], data['all'][..., 3]])
    return {**data, 'all': total, 'sides': pack('sides'), 'rest': pack('rest')}


def depth_grid(position, scale):
    cover = position[..., 3]
    solid = cover > 0.6
    distance = np.where(solid, (position[..., 1] / np.maximum(cover, 0.01) - 0.5) * 4 - CAMERA_Y, 0)
    height, width = distance.shape
    distance = extend(distance, solid)[::2, ::2]
    distance = ndimage.gaussian_filter(ndimage.median_filter(distance, round(5 * scale) * 2 + 1), 1.5 * scale)      # hair is a fuzz of depths, a head is not
    rows, columns = np.meshgrid(np.linspace(0, distance.shape[0] - 1, GRID[1]), np.linspace(0, distance.shape[1] - 1, GRID[0]), indexing='ij')
    sampled = ndimage.map_coordinates(distance, [rows, columns], order=1, mode='nearest')
    return (np.clip((sampled - DEPTH[0]) / (DEPTH[1] - DEPTH[0]), 0, 1) * 65535 + 0.5).astype('<u2')


def save(picture, file, width=None):
    image = Image.fromarray((picture * 255 + 0.5).astype('uint8'))
    if width:
        image = image.resize((width, round(width * image.height / image.width)), Image.LANCZOS)
    image.save(file, quality=86, method=6, alpha_quality=90)


def pack(source):
    """Colour with outline, the six tiles, the depths, and the share of pixels that came out too bright."""
    data = {name: np.maximum(np.nan_to_num(values.astype('f4')), 0) for name, values in np.load(source).items()}
    scale = data['all'].shape[1] / DRAWN_AT
    data = polish_jacket(data, scale)
    alpha = np.clip(data['all'][..., 3], 0, 1)
    inside = alpha > 0.35
    lit = {name: extend(data[name][..., :3] / np.maximum(alpha, 0.05)[..., None], inside) for name in ('all', 'sides', 'rest')}
    height, width = alpha.shape
    small = (LIGHT_WIDTH, round(LIGHT_WIDTH * height / width))
    part = lambda name, channel: shrink(lit[name][..., channel], small) / np.maximum(shrink(lit['all'][..., channel], small), 1e-4)
    tiles = np.block([[np.sqrt(np.clip(part(*cell) / LIGHT_RANGE, 0, 1)) for cell in row] for row in TILES])
    color = np.clip(lit['all'] * EXPOSURE, 0, 1)
    edge = np.clip(np.minimum(np.arange(width), width - 1 - np.arange(width)) / (SIDE_FADE * scale), 0, 1)
    picture = np.dstack([color ** (1 / 2.2), alpha * edge * edge * (3 - 2 * edge)])
    return picture, Image.fromarray((tiles * 255 + 0.5).astype('uint8')), depth_grid(data['position'], scale), (color[inside] >= 1).mean()


def report(name, files, bright):
    print(name, [file.stat().st_size // 1024 for file in files], 'KB, too bright: %.2f%%' % (100 * bright))
    return sum(file.stat().st_size for file in files)


OUT.mkdir(parents=True, exist_ok=True)
total = 0
for index, (yaw, pitch) in enumerate((yaw, pitch) for yaw in YAWS for pitch in PITCHES):
    source = RENDERS / f'{yaw:+.0f}_{pitch:+.0f}.npz'
    if not source.exists():
        continue
    picture, tiles, depths, bright = pack(source)
    files = [OUT / f'{kind}-{index:02d}.{ending}' for kind, ending in (('color', 'webp'), ('light', 'webp'), ('depth', 'bin'))]
    save(picture, files[0])
    if (yaw, pitch) == (0, 0):      # for phones, and for the page without WebGL
        save(picture, OUT / 'front-small.webp', DRAWN_AT)
    tiles.save(files[1], quality=82, method=6)
    files[2].write_bytes(depths.tobytes())
    total += report(f'{index} {yaw} {pitch}', files, bright)

for step in range(1, STEPS + 1):
    source = RENDERS / f'over-{step}.npz'
    if not source.exists():
        continue
    picture, tiles, depths, bright = pack(source)
    files = [OUT / f'glance-{step}-{kind}' for kind in ('color.webp', 'light.webp', 'depth.bin')]
    save(picture, files[0], DRAWN_AT)
    tiles.save(files[1], quality=82, method=6)
    files[2].write_bytes(depths.tobytes())
    total += report(f'glance {step}', files, bright)
if (RENDERS / 'shut.npz').exists():
    save(pack(RENDERS / 'shut.npz')[0], OUT / 'glance-shut.webp', DRAWN_AT)
print(f'total {total / 1e6:.2f} MB')
