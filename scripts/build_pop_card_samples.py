"""从巡礼页的插画里抠出 milet 和 Jean，做成立体卡工具的示例图（透明底）。

插画更新后重新运行：python scripts/build_pop_card_samples.py
"""

from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "public/background/pilgrimageOMG.webp"
TARGET = ROOT / "src/assets/pop-card"
# 插画左侧两个主角所在的范围
CROP = (20, 140, 850, 1020)
# 单独的 Jean：在抠好的图里的范围，以及要擦掉的牵绳扣
JEAN = (308, 330, 757, 801)
LEASH = (0, 130, 52, 215)

NEIGHBORS = ((1, 0), (-1, 0), (0, 1), (0, -1))


def spread(allowed, starts):
    """从 starts 出发，标出 allowed 里连在一起的部分。"""
    height, width = allowed.shape
    seen = np.zeros_like(allowed)
    queue = deque()
    for y, x in starts:
        if allowed[y, x] and not seen[y, x]:
            seen[y, x] = True
            queue.append((y, x))
    while queue:
        y, x = queue.popleft()
        for dy, dx in NEIGHBORS:
            ny, nx = y + dy, x + dx
            if 0 <= ny < height and 0 <= nx < width and allowed[ny, nx] and not seen[ny, nx]:
                seen[ny, nx] = True
                queue.append((ny, nx))
    return seen


def largest(solid):
    """只留最大的一块，去掉文字和零星杂点。"""
    rest, best = solid.copy(), np.zeros_like(solid)
    while rest.sum() > best.sum():
        part = spread(rest, [np.argwhere(rest)[0]])
        rest &= ~part
        if part.sum() > best.sum():
            best = part
    return best


def soften(solid):
    mask = Image.fromarray((solid * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(1.1))
    return mask.point(lambda value: max(0, min(255, int((value - 90) * 2.2))))


def save(image, name):
    image = image.crop(image.getchannel("A").getbbox())
    image.save(TARGET / name, quality=88, method=6)
    print(name, image.size, (TARGET / name).stat().st_size // 1024, "KB")


def main():
    TARGET.mkdir(parents=True, exist_ok=True)
    picture = Image.open(SOURCE).convert("RGB").crop(CROP)
    pixels = np.asarray(picture).astype(int)
    height, width, _ = pixels.shape
    paper = np.median(np.concatenate([pixels[0], pixels[:, 0]]), axis=0)
    plain = np.abs(pixels - paper).max(axis=2) <= 14
    # 脚边浅浅的地面阴影也算背景
    saturation = pixels.max(axis=2) - pixels.min(axis=2)
    floor = np.arange(height)[:, None] > height * 0.86
    plain |= floor & (saturation < 48) & (pixels.mean(axis=2) > 175)
    border = [(y, x) for x in range(width) for y in (0, height - 1)]
    border += [(y, x) for y in range(height) for x in (0, width - 1)]
    solid = largest(~spread(plain, border))

    both = picture.convert("RGBA")
    both.putalpha(soften(solid))
    both = both.crop(both.getchannel("A").getbbox())
    save(both, "milet-jean.webp")

    jean = both.crop(JEAN)
    alpha = np.asarray(jean.getchannel("A")) > 128
    alpha = alpha.copy()
    left, top, right, bottom = LEASH
    alpha[top:bottom, left:right] = False
    jean.putalpha(soften(largest(alpha)))
    save(jean, "jean.webp")


if __name__ == "__main__":
    main()
