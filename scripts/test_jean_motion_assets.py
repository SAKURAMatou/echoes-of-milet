"""Regression checks for Jean's processed runtime assets."""
import hashlib
import json
from pathlib import Path
import unittest

import numpy as np
from PIL import Image, ImageDraw

from build_jean_motion_assets import garment_anchor, isolate_subject


ROOT = Path(__file__).resolve().parents[1] / 'designs' / 'jean-motion'
RUNTIME_ROOT = Path(__file__).resolve().parents[1] / 'src' / 'assets' / 'pet'
EXPECTED = {
    'idle': (8, 4, 2),
    'sit': (16, 4, 4),
    'happy': (19, 6, 4),
    'curious': (15, 5, 3),
    'excited': (42, 6, 7),
    'sniff': (18, 6, 3),
    'look': (11, 4, 3),
    'lookLeft': (6, 3, 2),
    'lookLeftUp': (6, 3, 2),
    'lookUp': (6, 3, 2),
    'lookRightUp': (6, 3, 2),
    'lookRight': (6, 3, 2),
    'drag': (8, 4, 2),
    'sleep': (38, 7, 6),
    'play': (63, 8, 8),
}


# Largest share of pixels that may change between two played frames. The drawn
# poses alone jumped by 50-70%.
SMOOTH_STEP_LIMIT = {
    'sit': .30, 'happy': .30, 'curious': .30, 'excited': .55,
    'sniff': .40, 'look': .30, 'sleep': .45, 'play': .55,
}


def asset_path(value):
    return ROOT / value.split('?', 1)[0]


class AssetsTest(unittest.TestCase):
    def test_isolation_removes_neighbor_without_clipping_own_tail(self):
        image = Image.new('RGBA', (160, 100))
        draw = ImageDraw.Draw(image)
        draw.rectangle((35, 20, 110, 85), fill=(245, 210, 150, 255))
        draw.rectangle((100, 40, 150, 55), fill=(245, 210, 150, 255))
        draw.rectangle((0, 40, 12, 55), fill=(245, 210, 150, 255))
        isolated, removed = isolate_subject(image)
        self.assertGreater(removed, 0)
        self.assertEqual(isolated.getpixel((4, 45))[3], 0)
        self.assertEqual(isolated.getpixel((148, 45))[3], 255)

    def test_runtime_sheets_match_variable_frame_manifest(self):
        manifest = json.loads((ROOT / 'assets/manifest.json').read_text(encoding='utf-8'))
        self.assertEqual(manifest['version'], 3)
        self.assertEqual(set(manifest['animations']), set(EXPECTED))
        for action, (count, columns, rows) in EXPECTED.items():
            clip = manifest['animations'][action]
            cells = clip.get('cells', list(range(clip['frameCount'])))
            self.assertEqual((max(cells) + 1, clip['columns'], clip['rows']), (count, columns, rows))
            self.assertEqual(len(clip['durations']), clip['frameCount'])
            self.assertEqual(len(cells), clip['frameCount'])
            self.assertEqual(set(cells), set(range(count)), f'{action} has unused cells')
            sheet = Image.open(asset_path(clip['src'])).convert('RGBA')
            self.assertEqual(sheet.size, (columns * 256, rows * 256))
            for index in range(count):
                x, y = index % columns * 256, index // columns * 256
                alpha = np.asarray(sheet.crop((x, y, x + 256, y + 256)).getchannel('A'))
                self.assertGreater(np.count_nonzero(alpha > 32), 1_000, f'{action} frame {index + 1}')
                self.assertEqual(np.count_nonzero(alpha[:2]), 0, f'{action} frame {index + 1} top')
                self.assertEqual(np.count_nonzero(alpha[:, :2]), 0, f'{action} frame {index + 1} left')
                self.assertEqual(np.count_nonzero(alpha[:, -2:]), 0, f'{action} frame {index + 1} right')
                if action == 'play':
                    # Further left is off screen when the pet is parked at the left edge.
                    self.assertEqual(np.count_nonzero(alpha[:, :31]), 0, f'ball in frame {index + 1}')
            static = Image.open(asset_path(clip['staticSrc'])).convert('RGBA')
            self.assertEqual(static.size, (256, 256))

    def test_final_images_are_webp(self):
        unexpected = [
            str(path) for path in (ROOT / 'assets').rglob('*')
            if path.suffix.lower() in ('.png', '.jpg', '.jpeg', '.gif')
        ]
        self.assertEqual(unexpected, [])

    def test_only_runtime_image_files_remain(self):
        images = sorted(path.name for path in (ROOT / 'assets').glob('*.webp'))
        manifest = json.loads((ROOT / 'assets/manifest.json').read_text(encoding='utf-8'))
        expected = sorted(
            Path(clip[key].split('?', 1)[0]).name
            for clip in manifest['animations'].values()
            for key in ('src', 'staticSrc')
        )
        self.assertEqual(images, expected)

    def test_directional_clips_start_from_idle_and_keep_master_identity(self):
        manifest = json.loads((ROOT / 'assets/manifest.json').read_text(encoding='utf-8'))
        idle = np.asarray(Image.open(ROOT / 'assets/idle.static.webp').convert('RGBA')).astype(np.int16)
        idle_anchor = garment_anchor(Image.fromarray(idle.astype(np.uint8)))
        yy, xx = np.mgrid[:256, :256]
        for action in ('lookLeft', 'lookLeftUp', 'lookUp', 'lookRightUp', 'lookRight'):
            clip = manifest['animations'][action]
            sheet = Image.open(asset_path(clip['src'])).convert('RGBA')
            first = np.asarray(sheet.crop((0, 0, 256, 256))).astype(np.int16)
            self.assertLess(float(np.mean(np.abs(first - idle))), 2.5, f'{action} idle entry')
            for index in range(1, clip['frameCount']):
                x, y = index % clip['columns'] * 256, index // clip['columns'] * 256
                frame_image = sheet.crop((x, y, x + 256, y + 256)).convert('RGBA')
                frame = np.asarray(frame_image)
                anchor = garment_anchor(frame_image)
                if action != 'lookLeft':
                    self.assertLessEqual(abs(anchor[0] - idle_anchor[0]), 3, f'{action} shirt x')
                    self.assertLessEqual(abs(anchor[1] - idle_anchor[1]), 7, f'{action} shirt y')
                else:
                    # Stretching intentionally lowers the torso and clothing;
                    # the rear paw, rather than the shirt, must stay planted.
                    rear = (frame[:, :, 3] > 100) & (yy >= 220) & (xx > 170)
                    self.assertGreater(int(rear.sum()), 20, 'stretch rear paw lost ground contact')
                dark_face = (
                    (frame[:, :, 3] > 96)
                    & (frame[:, :, :3].max(axis=2) < 100)
                    & (yy < (210 if action == 'lookLeft' else 125))
                    & (xx < 175)
                )
                self.assertGreaterEqual(
                    int(np.count_nonzero(dark_face)),
                    8,
                    f'{action} frame {index + 1} lost the dark eye/nose details',
                )

    def test_directional_runtime_assets_match_approved_design_assets(self):
        """The site must ship the exact directional sheets approved in the preview."""
        design_manifest = json.loads((ROOT / 'assets/manifest.json').read_text(encoding='utf-8'))
        runtime_manifest = json.loads((RUNTIME_ROOT / 'manifest.json').read_text(encoding='utf-8'))
        actions = ('lookLeft', 'lookLeftUp', 'lookUp', 'lookRightUp', 'lookRight')
        for action in actions:
            design_clip = design_manifest['animations'][action]
            runtime_clip = runtime_manifest['animations'][action]
            for key in ('frameWidth', 'frameHeight', 'columns', 'rows', 'frameCount',
                        'fps', 'durations', 'loop', 'anchor', 'bytes'):
                self.assertEqual(runtime_clip[key], design_clip[key], f'{action} {key}')
            for key in ('src', 'staticSrc'):
                design_file = asset_path(design_clip[key])
                runtime_file = RUNTIME_ROOT / Path(runtime_clip[key].split('?', 1)[0]).name
                self.assertTrue(runtime_file.is_file(), str(runtime_file))
                self.assertEqual(
                    hashlib.sha256(runtime_file.read_bytes()).digest(),
                    hashlib.sha256(design_file.read_bytes()).digest(),
                    f'{action} {key}',
                )

    def test_smooth_actions_leave_and_return_to_idle_in_small_steps(self):
        design = json.loads((ROOT / 'assets/manifest.json').read_text(encoding='utf-8'))
        runtime = json.loads((RUNTIME_ROOT / 'manifest.json').read_text(encoding='utf-8'))

        def cells_of(action):
            clip = design['animations'][action]
            sheet = np.asarray(Image.open(asset_path(clip['src'])).convert('RGBA')).astype(np.float32)
            order = clip.get('cells', list(range(clip['frameCount'])))
            frames = []
            for cell in order:
                x, y = cell % clip['columns'] * 256, cell // clip['columns'] * 256
                frame = sheet[y:y + 256, x:x + 256].copy()
                frame[:, :, :3] *= frame[:, :, 3:] / 255
                frames.append(frame)
            return frames

        def changed(first, second):
            body = (first[:, :, 3] > 40) | (second[:, :, 3] > 40)
            delta = np.abs(first[:, :, :3] - second[:, :, :3]).mean(axis=2)
            return float(np.mean(delta[body] > 24))

        idle = cells_of('idle')[0]
        for action, limit in SMOOTH_STEP_LIMIT.items():
            frames = cells_of(action)
            self.assertLess(changed(frames[0], idle), .02, f'{action} entry')
            self.assertLess(changed(frames[-1], idle), .02, f'{action} exit')
            steps = [changed(first, second) for first, second in zip(frames, frames[1:])]
            self.assertLess(max(steps), limit, f'{action} step {steps.index(max(steps)) + 1}')
            for key in ('cells', 'durations', 'frameCount', 'columns', 'rows', 'bytes'):
                self.assertEqual(runtime['animations'][action][key], design['animations'][action][key])
            for kind in ('sheet', 'static'):
                name = f'{action}.{kind}.webp'
                self.assertEqual((RUNTIME_ROOT / name).read_bytes(), (ROOT / 'assets' / name).read_bytes())

    def test_sitting_can_continue_straight_into_lying_down(self):
        # petRestCore.ts switches sheets on this pose while Jean rests.
        def cell(name, index):
            columns = EXPECTED[name][1]
            with Image.open(RUNTIME_ROOT / f'{name}.sheet.webp') as sheet:
                left, top = index % columns * 256, index // columns * 256
                return np.asarray(sheet.convert('RGBA').crop((left, top, left + 256, top + 256)))

        seated, passing = cell('sit', 13).astype(int), cell('sleep', 11).astype(int)
        visible = np.maximum(seated[..., 3], passing[..., 3]) > 8
        changed = np.abs(seated - passing).max(axis=2) > 24
        self.assertLess(changed[visible].mean(), .01)

    def test_sleep_key_poses_have_natural_head_contours(self):
        """A grid-boundary cut creates an unnaturally wide flat alpha top."""
        clip = {'columns': 4}
        sheet = Image.open(ROOT / 'keyframes/sleep.webp').convert('RGBA')
        for index in range(12, 16):
            x, y = index % clip['columns'] * 256, index // clip['columns'] * 256
            alpha = np.asarray(sheet.crop((x, y, x + 256, y + 256)).getchannel('A'))
            occupied_rows = np.where(np.any(alpha > 32, axis=1))[0]
            first_row = occupied_rows[0]
            self.assertLessEqual(
                np.count_nonzero(alpha[first_row] > 32),
                20,
                f'sleep frame {index + 1} has a flat clipped head contour',
            )


if __name__ == '__main__':
    unittest.main(verbosity=2)
