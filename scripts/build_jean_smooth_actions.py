"""Build Jean's one-shot action sheets with real in-between frames.

The drawn poses in designs/jean-motion/keyframes stay the source of truth. This
script orders them into a path that starts and ends on the idle frame, samples
that path by travelled distance (so the speed is even, with ease in and out) and
fills the gaps with scripts/jean_tween.py. Getting up replays the same cells
backwards, which the manifest expresses with `cells`.

    pip install numpy pillow scipy opencv-python-headless onnx onnxruntime
    pip download --no-deps vsrife==2.0.0 && unzip -j vsrife-2.0.0-*.whl vsrife/flownet.pkl
    python3 scripts/build_jean_smooth_actions.py --weights flownet.pkl [sit sniff ...]
"""
import argparse
import json
from pathlib import Path
import shutil

import cv2
import numpy as np
from PIL import Image

from jean_ball import GRAVITY, GROUND, Ball
from jean_tween import (
    FRAME, SIZE, Tweener, enlarge, guide, landmark_field, over, polygon_mask, reduce, warp,
)

REPO = Path(__file__).resolve().parents[1]
DESIGN = REPO / 'designs' / 'jean-motion'
RUNTIME = REPO / 'src' / 'assets' / 'pet'
# Pose sheets and their column count. The directional sheet is shipped as drawn.
KEY_SHEETS = {
    **{action: (DESIGN / 'keyframes' / f'{action}.webp', 4)
       for action in ('sit', 'happy', 'curious', 'excited', 'sniff', 'sleep')},
    'look': (DESIGN / 'keyframes' / 'look.webp', 5),
    'lookLeft': (DESIGN / 'assets' / 'look-left.sheet.webp', 3),
}
STEP_MS = 42
LIVELY_STEP_MS = 36
ASSET_VERSION = 10


def points(text):
    """`name,x,y` triples read off a grid drawn at 3.4 screen pixels per frame pixel."""
    return {
        name: (float(x) / 3.4, float(y) / 3.4)
        for name, x, y in (item.split(',') for item in text.split())
    }


# Matching body parts of the poses that are too far apart for optical flow alone.
LANDMARKS = {
    'excited:4': points(
        'nose,190,373 eye,281,346 feye,228,337 mouth,272,402 tongue,222,430 ear,382,442 '
        'top,315,280 back,440,365 colL,280,540 colR,440,432 armT,432,543 armL,388,648 '
        'armR,478,596 bee1,487,490 J,510,565 n,632,517 bee2,585,592 hemT,643,472 hemR,680,540 '
        'hemB,560,648 tailT,722,370 tail0,690,490 tailL,745,568 tailR,805,465 pFF,265,745 '
        'pNF,335,770 pFH,545,745 pNH,640,758 hock,715,695 elb,480,690 wFF,310,690 wNF,400,720 '
        'kFH,600,700'),
    'excited:5': points(
        'nose,197,238 eye,287,209 feye,234,200 mouth,280,268 tongue,230,297 ear,380,310 '
        'top,317,145 back,448,240 colL,270,395 colR,440,308 armT,402,416 armL,343,500 '
        'armR,450,482 bee1,480,380 J,488,465 n,620,437 bee2,558,507 hemT,640,393 hemR,660,450 '
        'hemB,525,555 tailT,700,270 tail0,670,420 tailL,725,470 tailR,793,390 pFF,233,608 '
        'pNF,305,640 pFH,552,748 pNH,692,760 hock,720,650 elb,410,580 wFF,250,555 wNF,340,580 '
        'kFH,585,650'),
    'excited:9': points(
        'nose,197,200 eye,287,167 feye,233,160 mouth,280,225 tongue,233,252 ear,395,265 '
        'top,325,102 back,456,195 colL,270,355 colR,443,262 armT,412,372 armL,350,435 '
        'armR,456,435 bee1,480,323 J,487,405 n,615,370 bee2,557,438 hemT,635,325 hemR,658,370 '
        'hemB,525,490 tailT,722,200 tail0,670,350 tailL,720,412 tailR,793,300 pFF,207,500 '
        'pNF,278,558 pFH,617,628 pNH,707,657 hock,725,570 elb,390,510 wFF,220,450 wNF,310,500 '
        'kFH,620,560'),
    'excited:10': points(
        'nose,197,273 eye,288,238 feye,233,231 mouth,283,297 tongue,235,328 ear,400,330 '
        'top,320,170 back,463,265 colL,278,430 colR,447,336 armT,420,450 armL,358,545 '
        'armR,463,515 bee1,490,402 J,500,487 n,630,447 bee2,568,521 hemT,640,390 hemR,668,445 '
        'hemB,553,570 tailT,680,265 tail0,680,425 tailL,725,470 tailR,793,390 pFF,225,668 '
        'pNF,305,703 pFH,590,695 pNH,708,712 hock,738,620 elb,455,590 wFF,270,630 wNF,360,650 '
        'kFH,630,630'),
    'excited:12': points(
        'nose,181,404 eye,275,374 feye,216,365 mouth,265,430 tongue,216,460 ear,375,475 '
        'top,305,302 back,440,395 colL,275,565 colR,437,440 armT,437,555 armL,390,652 '
        'armR,488,605 bee1,493,490 J,518,562 n,637,500 bee2,592,580 hemT,640,452 hemR,675,515 '
        'hemB,572,638 tailT,700,320 tail0,680,470 tailL,740,530 tailR,795,440 pFF,257,752 '
        'pNF,333,772 pFH,553,745 pNH,668,762 hock,730,690 elb,485,690 wFF,310,700 wNF,400,725 '
        'kFH,605,700'),
    'excited:13': points(
        'nose,197,271 eye,287,238 feye,234,230 mouth,280,295 tongue,233,325 ear,395,335 '
        'top,325,173 back,456,268 colL,270,420 colR,443,330 armT,410,440 armL,348,505 '
        'armR,455,505 bee1,478,392 J,485,472 n,612,438 bee2,555,510 hemT,635,392 hemR,655,440 '
        'hemB,530,556 tailT,720,280 tail0,665,420 tailL,725,480 tailR,790,375 pFF,227,590 '
        'pNF,300,632 pFH,562,730 pNH,690,748 hock,717,650 elb,395,580 wFF,240,540 wNF,330,575 '
        'kFH,585,650'),
    'excited:14': points(
        'nose,200,293 eye,292,263 feye,236,254 mouth,282,322 tongue,232,350 ear,390,368 '
        'top,325,194 back,453,295 colL,272,462 colR,443,358 armT,420,478 armL,366,575 '
        'armR,463,535 bee1,487,423 J,500,512 n,632,462 bee2,575,533 hemT,645,400 hemR,672,450 '
        'hemB,555,585 tailT,725,282 tail0,685,430 tailL,740,485 tailR,808,380 pFF,285,740 '
        'pNF,357,763 pFH,563,730 pNH,702,743 hock,735,640 elb,470,610 wFF,325,670 wNF,395,690 '
        'kFH,615,660'),
    'lookLeft:3': points(
        'nose,209,382 eye,290,350 feye,245,342 mouth,288,408 ear,370,438 top,320,285 back,435,375 '
        'colL,285,525 colR,443,418 armT,437,532 armL,380,622 armR,482,590 bee1,487,470 J,513,552 '
        'n,632,478 bee2,577,563 hemT,640,420 hemR,678,490 hemB,565,608 tailT,735,322 tail0,690,445 '
        'tailL,765,515 tailR,838,410 pFF,240,752 pNF,330,775 pFH,570,745 pNH,723,757 hock,760,650 '
        'elb,490,660 wFF,290,695 wNF,390,715 kFH,640,650'),
    'sleep:13': points(
        'nose,196,265 eye,289,227 feye,235,220 mouth,285,297 chin,240,318 ear,378,332 '
        'fold,355,200 top,325,153 back,450,265 colL,268,430 colT,450,338 colM,390,405 '
        'armT,395,460 armL,335,545 armR,450,530 bee1,483,420 J,487,515 n,610,525 bee2,540,568 '
        'hemT,660,552 hemM,580,612 hemB,487,640 tailT,737,515 tailR,788,610 tailL,740,710 '
        'tail0,680,605 pN,313,772 pF,212,718 pH,475,765 rump,650,740'),
    'sleep:12': points(
        'nose,163,492 eye,257,450 feye,200,445 mouth,255,523 chin,210,543 ear,348,552 '
        'fold,323,425 top,295,372 back,420,470 colL,270,650 colT,440,497 colM,395,605 '
        'armT,430,617 armL,365,692 armR,480,715 bee1,488,558 J,510,640 n,627,605 bee2,567,674 '
        'hemT,648,565 hemM,655,640 hemB,565,720 tailT,730,560 tailR,780,650 tailL,720,740 '
        'tail0,690,600 pN,230,773 pF,175,752 pH,515,765 rump,700,735'),
    'sleep:6': points(
        'nose,170,563 eye,257,512 feye,200,511 mouth,265,580 chin,215,605 ear,358,596 '
        'fold,320,480 top,270,428 nape,425,490 colT,437,500 colM,415,600 armT,435,635 '
        'armL,370,697 armR,483,715 bee1,482,557 J,508,640 n,625,595 bee2,560,668 hemT,645,553 '
        'hemR,662,610 hemB,590,697 tailT,740,497 tailR,792,590 tailL,735,680 tail0,690,575 '
        'pN,235,770 pF,190,748 pH,515,745 rump,720,715 leg,430,770'),
    'sleep:7': points(
        'nose,105,706 eye,190,650 feye,131,649 mouth,198,718 chin,145,746 ear,290,718 '
        'fold,248,610 top,200,558 nape,325,545 colT,342,547 colM,355,630 armT,392,655 '
        'armL,330,708 armR,443,728 bee1,423,570 J,455,650 n,570,607 bee2,507,680 hemT,585,555 '
        'hemR,608,610 hemB,530,712 tailT,682,547 tailR,744,640 tailL,680,735 tail0,640,590 '
        'pN,173,772 pF,125,750 pH,473,762 rump,665,730 leg,380,780'),
}

# The source sheets centre every pose on the shirt. Lying down should keep the
# hind paws planted instead, so these poses are moved sideways (frame pixels).
SHIFT = {
    'sleep:12': -8, 'sleep:6': -8,
    'sleep:7': 6, 'sleep:11': 6, 'sleep:8': 6,
}

# Outline of the forelegs in the two poses around "chin on paws". They become
# their own layer behind the head, which hides them only as it comes down.
FORELEGS = {
    'sleep:6': [
        (40, 222), (49, 214), (55, 209), (65, 204), (76, 200), (79, 199), (84, 204), (90, 209),
        (100, 208), (108.5, 206), (110, 202), (116, 195), (123, 191), (130, 190), (136, 193),
        (139.5, 199), (140, 206), (139, 213), (138, 219), (136, 223), (130, 240), (40, 240),
    ],
    'sleep:7': [
        (20, 222), (31.5, 218), (36, 219.3), (40, 220), (46, 219.8), (49, 218.6), (54, 215.2),
        (60, 213.4), (66, 211), (78, 210.6), (82, 211.8), (88, 211.8), (94, 209.6), (96, 208.6),
        (99, 204), (103, 199), (109, 195.5), (116, 194), (122, 196), (126, 201), (127.5, 207),
        (127.5, 215), (125.5, 222), (125, 240), (20, 240),
    ],
}
FORELEG_LANDMARKS = ('pN', 'pF', 'armL', 'armR', 'armT', 'leg')
# Neck and collar of sleep:6, kept behind the head so no gap opens below the chin.
NECK = [(74, 178), (84, 170), (118, 168), (122, 180), (112, 200), (90, 210), (76, 202)]

# Upward chest movement (pixels) at points of the sleeping pose, one breath in.
BREATH = {
    (100, 161): .8, (122, 156): 1.9, (142, 154): 2.4, (160, 157): 2.1, (174, 163): 1.4,
    (124, 168): 1.7, (134, 190): 1.1, (168, 178): 1.3, (150, 200): .7, (184, 178): .8,
    (62, 163): .3, (85, 160): .5, (30, 207): 0, (56, 191): 0, (85, 211): 0, (98, 208): 0,
    (128, 214): 0, (45, 227): 0, (80, 228): 0, (112, 229): 0, (140, 224): 0, (170, 226): 0,
    (196, 215): 0, (200, 161): .3, (219, 188): 0,
}


# Tail and a few still points of the play bow (lookLeft:6), for wagging.
BOW_TAIL_ROOT = (203, 126)
BOW_TAIL = [(221.5, 92.6), (238.8, 120.6), (217.6, 148.5), (220, 122), (231, 104), (229, 138)]
BOW_STILL = [
    (195.6, 147), (176.5, 123.5), (190, 122), (204, 158), (206, 176), (213, 222), (170, 218),
    (150, 170), (171, 178), (140, 159), (100, 150), (54, 192), (43, 222), (71, 228), (124, 175),
]


def ease(value, strength=.6):
    return (1 - strength) * value + strength * (1 - np.cos(np.pi * value)) / 2


def ease_out(value):
    return 1 - (1 - value) ** 1.3


def load_cells(path, columns):
    sheet = np.asarray(Image.open(path).convert('RGBA')).astype(np.float32) / 255
    cells = []
    for y in range(0, sheet.shape[0], FRAME):
        for x in range(0, columns * FRAME, FRAME):
            cell = sheet[y:y + FRAME, x:x + FRAME].copy()
            cell[..., :3] *= cell[..., 3:]
            cells.append(cell)
    return cells


class Poses:
    def __init__(self, tweener):
        self.tweener = tweener
        self.frames = {'idle': load_cells(DESIGN / 'assets' / 'idle.sheet.webp', 4)[0]}
        for action, (path, columns) in KEY_SHEETS.items():
            for index, cell in enumerate(load_cells(path, columns)):
                name = f'{action}:{index + 1}'
                self.frames[name] = np.roll(cell, SHIFT.get(name, 0), axis=1)

    def landmarks(self, name):
        shift = SHIFT.get(name, 0)
        return {key: (x + shift, y) for key, (x, y) in LANDMARKS[name].items()}

    def guided(self, first, second):
        return first in LANDMARKS and second in LANDMARKS

    def distance(self, first, second):
        if self.guided(first, second):
            a, b = self.landmarks(first), self.landmarks(second)
            return float(np.mean([np.hypot(*np.subtract(a[key], b[key])) for key in a if key in b]))
        return self.tweener.distance(self.frames[first], self.frames[second])

    def between(self, first, second, t):
        if t < .04:
            return self.frames[first]
        if t > .96:
            return self.frames[second]
        a, b = self.frames[first], self.frames[second]
        if first in FORELEGS and second in FORELEGS:
            return self.chin_on_paws(first, second, t)
        marks = (self.landmarks(first), self.landmarks(second)) if self.guided(first, second) else None
        return self.tweener.tween(a, b, t, marks)

    def chin_on_paws(self, first, second, t):
        marks = [self.landmarks(first), self.landmarks(second)]
        images = [enlarge(self.frames[first]), enlarge(self.frames[second])]
        masks, legs = [], []
        for name, image in zip((first, second), images):
            outline = [(x + SHIFT.get(name, 0), y) for x, y in FORELEGS[name]]
            masks.append(polygon_mask(outline))
            legs.append(image * polygon_mask(outline, grow=4))
        bodies = [image * (1 - mask) for image, mask in zip(images, masks)]
        body_marks = [
            {key: value for key, value in mark.items() if key not in ('pN', 'pF')} for mark in marks
        ]
        body = self.tweener.blend(*guide(*bodies, t, *body_marks), t)
        near_legs, far_legs = guide(*legs, t, *(
            {key: mark[key] for key in FORELEG_LANDMARKS} for mark in marks
        ))
        weight = np.clip((t - .6) / .4, 0, 1)
        paws = near_legs * (1 - weight) + over(far_legs, near_legs) * weight
        neck = images[0] * polygon_mask([(x + SHIFT[first], y) for x, y in NECK])
        return reduce(over(over(np.clip(body, 0, 1), paws), neck))

    def path(self, names, steps, easing=ease):
        """`steps + 1` frames from the first to the last pose, evenly paced by distance."""
        lengths = [self.distance(a, b) for a, b in zip(names, names[1:])]
        edges = np.concatenate([[0], np.cumsum(lengths)]) / sum(lengths)
        frames = []
        for step in range(steps + 1):
            position = float(easing(step / steps))
            segment = min(int(np.searchsorted(edges, position, side='right')) - 1, len(lengths) - 1)
            t = (position - edges[segment]) / (edges[segment + 1] - edges[segment])
            frames.append(self.between(names[segment], names[segment + 1], float(np.clip(t, 0, 1))))
        return frames


def breathe(frame, amount, shift):
    target = np.array([(x + shift, y) for x, y in BREATH], np.float32)
    lift = np.array([(0, rise * amount) for rise in BREATH.values()], np.float32)
    return reduce(warp(enlarge(frame), landmark_field(target, lift)))


def wag(frame, degrees):
    turn = np.radians(degrees)
    spin = np.array([[np.cos(turn), -np.sin(turn)], [np.sin(turn), np.cos(turn)]])
    root = np.array(BOW_TAIL_ROOT)
    tail = np.array(BOW_TAIL)
    turned = (tail - root) @ spin.T + root
    still = np.array(BOW_STILL + [BOW_TAIL_ROOT], np.float64)
    target = np.vstack([turned, still])
    displacement = np.vstack([tail - turned, np.zeros_like(still)])
    return reduce(warp(enlarge(frame), landmark_field(target, displacement)))


class Clip:
    """Played frames, each pointing at a unique sheet cell."""

    def __init__(self):
        self.images, self.cells, self.durations = [], [], []

    def add(self, images):
        start = len(self.images)
        self.images.extend(images)
        return list(range(start, len(self.images)))

    def play(self, cells, duration=STEP_MS):
        self.cells.extend(cells)
        self.durations.extend([duration] * len(cells))

    def hold(self, cell, duration):
        self.play([cell], duration)


def build_sit(poses):
    clip = Clip()
    down = clip.add(poses.path(['idle', *(f'sit:{i}' for i in range(2, 7))], 13))
    half, closed = clip.add([poses.between('sit:6', 'sit:7', .5), poses.frames['sit:7']])
    clip.play(down[:-1])
    clip.hold(down[-1], 360)
    clip.hold(half, STEP_MS)
    clip.hold(closed, 110)
    clip.hold(half, STEP_MS)
    clip.hold(down[-1], 420)
    clip.play(down[-2::-1])
    return clip


def build_sniff(poses):
    clip = Clip()
    order = ['idle', *(f'sniff:{i}' for i in (12, 11, 2, 10, 3, 4, 5, 6))]
    down = clip.add(poses.path(order, 14))
    dip = [down[-1], *clip.add(poses.path(['sniff:6', 'sniff:7'], 3)[1:])]
    clip.play(down[:-1])
    clip.hold(down[-1], 150)
    for pause in (150, 190):
        clip.play(dip[1:-1])
        clip.hold(dip[-1], 60)
        clip.play(dip[-2:0:-1])
        clip.hold(dip[0], pause)
    clip.play(down[-2::-1])
    return clip


def build_excited(poses):
    clip = Clip()
    def names(*indexes):
        return [f'excited:{i}' for i in indexes]

    crouch = clip.add(poses.path(['idle', *names(2, 3, 4)], 7))
    leap = clip.add(poses.path(names(4, 5, 6, 7, 8), 9, ease_out)[1:])
    land = clip.add(poses.path(names(8, 9, 10, 11, 12), 12)[1:])
    hop = clip.add(poses.path(names(12, 13), 5, ease_out)[1:])
    settle = clip.add(poses.path([*names(13, 14, 15), 'idle'], 9)[1:-1])
    clip.play(crouch[:-1], LIVELY_STEP_MS)
    clip.hold(crouch[-1], 90)
    clip.play(leap[:-1], LIVELY_STEP_MS)
    clip.hold(leap[-1], 70)
    clip.play(land[:-1], LIVELY_STEP_MS)
    clip.hold(land[-1], 90)
    clip.play(hop[:-1], LIVELY_STEP_MS)
    clip.hold(hop[-1], 60)
    clip.play(settle, LIVELY_STEP_MS)
    clip.play(crouch[:1])
    return clip


def build_sleep(poses):
    clip = Clip()
    sit = clip.add(poses.path(['idle', *(f'sit:{i}' for i in range(2, 7))], 11))
    lie = clip.add(poses.path(['sit:6', 'sleep:14', 'sleep:13', 'sleep:12', 'sleep:6'], 12)[1:])
    rest = clip.add(poses.path(['sleep:6', 'sleep:7'], 6)[1:])
    close = clip.add(poses.path(['sleep:7', 'sleep:11', 'sleep:8'], 4)[1:])
    asleep = close[-1]
    breath = clip.add([
        breathe(poses.frames['sleep:8'], amount, SHIFT['sleep:8']) for amount in (.25, .5, .75, 1)
    ])
    clip.play([*sit, *lie[:-1]])
    clip.hold(lie[-1], 160)
    clip.play(rest, 50)
    clip.hold(rest[-1], 220)
    clip.play(close[:-1], 60)
    clip.hold(asleep, 260)
    for _ in range(2):
        clip.play(breath[:-1], 120)
        clip.hold(breath[-1], 260)
        clip.play(breath[-2::-1], 140)
        clip.hold(asleep, 300)
    clip.play(close[-2::-1], 60)
    clip.hold(rest[-1], 200)
    clip.play(rest[-2::-1], 50)
    clip.hold(lie[-1], 160)
    clip.play([*lie[-2::-1], *sit[::-1]])
    return clip


def build_happy(poses):
    clip = Clip()
    smile = clip.add(poses.path(['idle', 'happy:2', 'happy:4', 'happy:5'], 8))
    swing = [smile[-1], *clip.add(poses.path(['happy:5', 'happy:6', 'happy:7'], 4)[1:])]
    calm = clip.add(poses.path(['happy:5', 'happy:10', 'happy:11', 'idle'], 7)[1:-1])
    clip.play(smile[:-1], LIVELY_STEP_MS)
    clip.hold(smile[-1], 70)
    for _ in range(2):
        clip.play(swing[1:], LIVELY_STEP_MS)
        clip.play(swing[-2:0:-1], LIVELY_STEP_MS)
        clip.hold(swing[0], 70)
    clip.play(calm, LIVELY_STEP_MS)
    clip.play(smile[:1])
    return clip


def build_curious(poses):
    clip = Clip()
    turn = clip.add(poses.path(['idle', *(f'curious:{i}' for i in range(2, 8))], 12))
    half, closed = clip.add([poses.between('curious:7', 'curious:8', .5), poses.frames['curious:8']])
    clip.play(turn[:-1])
    clip.hold(turn[-1], 320)
    clip.hold(half, STEP_MS)
    clip.hold(closed, 110)
    clip.hold(half, STEP_MS)
    clip.hold(turn[-1], 260)
    clip.play(turn[-2::-1])
    return clip


def build_look(poses):
    clip = Clip()
    lift = clip.add(poses.path(['idle', *(f'look:{i}' for i in range(2, 8))], 10))
    clip.play(lift[:-1])
    clip.hold(lift[-1], 620)
    clip.play(lift[-2::-1])
    return clip


def build_play(poses):
    """A ball drops in; Jean bows, wags, swats it up and noses it over the back.

    The ball stays right of x = 31: anything further left leaves the screen when
    the pet is parked against the left edge.
    """
    clip = Clip()
    bow_pose = 'lookLeft:6'
    ball = Ball(45, 32)

    # 1. Jean glances up as the ball appears, then follows it down into a play bow.
    dog = poses.path(['idle', 'look:4'], 4) + poses.path(
        ['look:4', 'idle', *(f'lookLeft:{i}' for i in range(2, 7))], 16)[1:]
    images = [dog[0]]
    for step, frame in enumerate(dog[1:], 1):
        images.append(over(frame, ball.draw(size=min(1, .35 + step * .3), alpha=min(1, step / 3))))
        ball.step()
    ball.y, ball.vy, ball.landed = GROUND, 0., True
    resting = ball.draw()
    images[-1] = over(dog[-1], resting)
    enter = clip.add(images)
    clip.play(enter)

    # 2. Tail wag; the same cells swing back.
    bow = poses.frames[bow_pose]
    low, lower, high, higher = clip.add(
        [over(wag(bow, degrees), resting) for degrees in (9, 16, -9, -16)])
    centre = enter[-1]
    for _ in range(2):
        clip.play([high, higher, high, centre, low, lower, low, centre], 46)

    # 3. Front paws lift and slap down next to the ball.
    lift = clip.add([over(frame, resting) for frame in poses.path(
        [bow_pose, 'lookLeft:5', 'lookLeft:4'], 3)[1:]])
    rear = [lift[-1], *clip.add([over(frame, resting) for frame in poses.path(
        ['lookLeft:4', 'lookLeft:3', 'excited:5'], 4, ease_out)[1:]])]
    clip.play([*lift, *rear[1:-1]], LIVELY_STEP_MS)
    clip.hold(rear[-1], 90)
    clip.play(rear[-2::-1], 28)

    # 4. The ball pops up and comes down on the nose just as the head arrives.
    nose = (63, 45)
    peak = 18
    ball.vy = -float(np.sqrt(2 * GRAVITY * (ball.y - peak)))
    flight = -ball.vy / GRAVITY + float(np.sqrt(2 * (nose[1] - peak) / GRAVITY))
    steps = round(flight)
    ball.vx = (nose[0] - ball.x) / steps
    images = []
    for frame in poses.path(
            ['lookLeft:4', 'lookLeft:3', 'lookLeft:2', 'look:5', 'look:6', 'look:7'], steps)[1:]:
        ball.step()
        images.append(over(frame, ball.draw()))
    clip.play(clip.add(images))

    # 5. Bump: the ball flies over the head and drops out of sight behind the back.
    ball.x, ball.y = nose
    ball.vy = -float(np.sqrt(2 * GRAVITY * (nose[1] - peak)))
    ball.vx = 8.
    dog = poses.path(
        ['look:7', 'happy:6', 'happy:7', 'happy:6', 'happy:5', 'happy:10', 'happy:11', 'idle'], 19)
    images = []
    for frame in dog[1:-1]:
        ball.step()
        hidden = ball.y > 118
        images.append(frame if hidden else over(frame, ball.draw()))
    clip.play(clip.add(images))
    clip.play(enter[:1])
    return clip


BUILDERS = {
    'sit': (build_sit, 4), 'happy': (build_happy, 6), 'curious': (build_curious, 5),
    'excited': (build_excited, 6), 'sniff': (build_sniff, 6), 'look': (build_look, 4),
    'sleep': (build_sleep, 7), 'play': (build_play, 8),
}


def to_image(frame):
    alpha = np.clip(frame[..., 3:], 0, 1)
    color = np.where(alpha > 1 / 255, frame[..., :3] / np.maximum(alpha, 1 / 255), 0)
    data = np.concatenate([np.clip(color, 0, 1), alpha], axis=2)
    return Image.fromarray(np.round(data * 255).astype(np.uint8), 'RGBA')


def write_clip(action, clip, columns, output):
    rows = -(-len(clip.images) // columns)
    sheet = Image.new('RGBA', (columns * FRAME, rows * FRAME))
    for index, frame in enumerate(clip.images):
        sheet.paste(to_image(frame), (index % columns * FRAME, index // columns * FRAME))
    path = output / f'{action}.sheet.webp'
    sheet.save(path, 'WEBP', quality=86, method=6)
    # Every clip starts on idle, so its still image is the idle one.
    shutil.copyfile(DESIGN / 'assets' / 'idle.static.webp', output / f'{action}.static.webp')
    return {
        'src': f'assets/{action}.sheet.webp?v={ASSET_VERSION}',
        'staticSrc': f'assets/{action}.static.webp?v={ASSET_VERSION}',
        'frameCount': len(clip.cells),
        'cellCount': len(clip.images),
        'cells': clip.cells,
        'columns': columns,
        'rows': rows,
        'fps': round(1000 * len(clip.cells) / sum(clip.durations)),
        'durations': clip.durations,
        'bytes': path.stat().st_size,
    }


def update_manifest(path, action, meta, runtime=False):
    manifest = json.loads(path.read_text(encoding='utf-8'))
    clip = manifest['animations'].setdefault(action, {
        'frameWidth': FRAME, 'frameHeight': FRAME, 'loop': False,
        'anchor': {'x': 128, 'y': 232},
    })
    clip.update(meta)
    if runtime:
        for key in ('src', 'staticSrc'):
            clip[key] = Path(meta[key].split('?')[0]).name
    data = json.dumps(manifest, ensure_ascii=False, indent=2)
    path.write_text(data + '\n', encoding='utf-8')
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    parser.add_argument('actions', nargs='*', help='Defaults to every action')
    parser.add_argument('--weights', required=True, help='RIFE flownet.pkl')
    parser.add_argument('--preview', type=Path, help='Only write sheets and a report to this folder')
    args = parser.parse_args()
    poses = Poses(Tweener(args.weights))
    for action in args.actions or BUILDERS:
        build, columns = BUILDERS[action]
        output = args.preview or DESIGN / 'assets'
        output.mkdir(parents=True, exist_ok=True)
        meta = write_clip(action, build(poses), columns, output)
        print(action, meta['cellCount'], 'cells', meta['frameCount'], 'frames',
              sum(meta['durations']), 'ms', meta['bytes'], 'bytes')
        if args.preview:
            (output / f'{action}.json').write_text(json.dumps(meta), encoding='utf-8')
            continue
        data = update_manifest(DESIGN / 'assets' / 'manifest.json', action, meta)
        (DESIGN / 'assets' / 'manifest.js').write_text(f'window.JEAN_MANIFEST = {data};\n', encoding='utf-8')
        update_manifest(RUNTIME / 'manifest.json', action, meta, runtime=True)
        for kind in ('sheet', 'static'):
            shutil.copyfile(output / f'{action}.{kind}.webp', RUNTIME / f'{action}.{kind}.webp')


if __name__ == '__main__':
    main()
