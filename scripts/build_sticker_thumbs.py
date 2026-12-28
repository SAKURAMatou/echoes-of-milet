"""从 Jean 的动作图集里各取一帧，拼成表情包工具用的缩略图。

动作图集更新后重新运行：python scripts/build_sticker_thumbs.py
顺序和 src/composables/sticker/jeanFrames.ts 的 JEAN_ACTIONS 一致。
"""

import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PET = ROOT / "src/assets/pet"
SIZE = 128

# 动作 -> 最能看出这个动作的时刻（占总帧数的比例）
MOMENTS = {
    "happy": 0.5,
    "excited": 0.35,
    "play": 0.35,
    "curious": 0.5,
    "sit": 0.5,
    "sniff": 0.5,
    "look": 0.5,
    "sleep": 0.5,
    "drag": 0.5,
    "idle": 0.0,
}


def main() -> None:
    animations = json.loads((PET / "manifest.json").read_text("utf-8"))["animations"]
    strip = Image.new("RGBA", (SIZE * len(MOMENTS), SIZE))
    for column, (action, moment) in enumerate(MOMENTS.items()):
        meta = animations[action]
        frame = min(meta["frameCount"] - 1, int(meta["frameCount"] * moment))
        cell = meta["cells"][frame] if "cells" in meta else frame
        width, height = meta["frameWidth"], meta["frameHeight"]
        left = cell % meta["columns"] * width
        top = cell // meta["columns"] * height
        with Image.open(PET / meta["src"]) as sheet:
            picture = sheet.convert("RGBA").crop((left, top, left + width, top + height))
        strip.paste(picture.resize((SIZE, SIZE), Image.LANCZOS), (column * SIZE, 0))
    target = ROOT / "src/assets/sticker/jean-thumbs.webp"
    target.parent.mkdir(parents=True, exist_ok=True)
    strip.save(target, "WEBP", quality=82, method=6)
    print(f"{target.relative_to(ROOT)} {target.stat().st_size} bytes")


if __name__ == "__main__":
    main()
