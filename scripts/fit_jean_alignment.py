"""Suggest per-action scale/shift that matches Jean's action sheets to idle.

These actions were drawn separately, so their first and last frames are slightly
larger or smaller than idle. This fits one uniform scale (around the manifest
anchor) plus a shift per action and prints the mismatch before and after.
Copy useful rows into `alignments` in src/assets/pet/index.ts; skip an action
when aligning does not lower its numbers.

Usage: python3 scripts/fit_jean_alignment.py
"""
from itertools import product
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'src' / 'assets' / 'pet'
# The other actions already start and end on the idle frame.
ACTIONS = ('happy', 'curious', 'look')
# (scale step, pixel step), coarse to fine
STEPS = ((0.02, 2), (0.01, 1), (0.005, 0.5))


def load_frame(clip, index):
    """Return one frame as premultiplied RGBA floats."""
    width, height = clip['frameWidth'], clip['frameHeight']
    x, y = index % clip['columns'] * width, index // clip['columns'] * height
    sheet = Image.open(ROOT / clip['src']).convert('RGBA')
    frame = np.asarray(sheet.crop((x, y, x + width, y + height))).astype('float32')
    frame[..., :3] *= frame[..., 3:] / 255
    return frame


def align(frame, anchor, scale, dx, dy):
    ax, ay = anchor['x'], anchor['y']
    matrix = (1 / scale, 0, ax - (ax + dx) / scale, 0, 1 / scale, ay - (ay + dy) / scale)
    size = (frame.shape[1], frame.shape[0])
    channels = [
        Image.fromarray(frame[..., channel]).transform(size, Image.AFFINE, matrix, Image.BILINEAR)
        for channel in range(4)
    ]
    return np.dstack([np.asarray(channel) for channel in channels])


def mismatch(frame, idle):
    """Mean colour difference and share of clearly different pixels (percent)."""
    body = (frame[..., 3] > 40) | (idle[..., 3] > 40)
    delta = np.abs(frame[..., :3] - idle[..., :3]).mean(-1)[body]
    return float(delta.mean()), float((delta > 24).mean() * 100)


def fit(clip, idle):
    frames = [load_frame(clip, 0), load_frame(clip, clip['frameCount'] - 1)]

    def score(params):
        results = [mismatch(align(frame, clip['anchor'], *params), idle) for frame in frames]
        return sum(mean for mean, _ in results), [share for _, share in results]

    params = (1.0, 0.0, 0.0)
    before = best = score(params)
    for scale_step, pixel_step in STEPS:
        while True:
            candidates = [
                (params[0] + s * scale_step, params[1] + x * pixel_step, params[2] + y * pixel_step)
                for s, x, y in product((-1, 0, 1), repeat=3)
            ]
            result, candidate = min((score(option), option) for option in candidates)
            if result[0] >= best[0] - 1e-3:
                break
            best, params = result, candidate
    return params, before[1], best[1]


def main():
    animations = json.loads((ROOT / 'manifest.json').read_text(encoding='utf-8'))['animations']
    idle = load_frame(animations['idle'], 0)
    for action in ACTIONS:
        (scale, x, y), before, after = fit(animations[action], idle)
        print(
            f'{action}: {{ scale: {scale:.3f}, x: {x:g}, y: {y:g} }}'
            f'  first {before[0]:.1f}% -> {after[0]:.1f}%, last {before[1]:.1f}% -> {after[1]:.1f}%'
        )


if __name__ == '__main__':
    main()
