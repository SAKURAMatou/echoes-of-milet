"""Jean's toy ball: drawn in the flat style and colours of the shirt, with simple physics."""
import cv2
import numpy as np

FRAME = 256
RADIUS = 12
GROUND = 230 - RADIUS
GRAVITY = 4.6  # frame pixels per played frame²
DETAIL = 8

TEAL, TEAL_DARK = (122, 194, 190), (92, 163, 162)
CREAM, CREAM_DARK = (253, 242, 188), (232, 214, 150)


def draw_ball(x, y, angle=0., stretch=1., heading=0., size=1., alpha=1.):
    """Premultiplied 256×256 RGBA. `stretch` lengthens the ball along `heading` (radians)."""
    side = 48 * DETAIL
    axis = (np.arange(side) + .5) / DETAIL - 24
    px, py = np.meshgrid(axis + round(x) - x, axis + round(y) - y)
    # Undo stretch and size so the pattern can be evaluated on a plain disc.
    cos, sin = np.cos(heading), np.sin(heading)
    along = (px * cos + py * sin) / (stretch * size)
    across = (-px * sin + py * cos) * stretch / size
    u, v = along * cos - across * sin, along * sin + across * cos
    distance = np.hypot(u, v)
    inside = distance <= RADIUS
    shaded = np.hypot(u + 3.2, v + 3.6) > RADIUS + .6
    rim = distance > RADIUS - 1.1
    cos, sin = np.cos(angle), np.sin(angle)
    ru, rv = u * cos + v * sin, -u * sin + v * cos
    band = np.abs(rv - (ru ** 2) / 34 + 1.6) < 3.4
    color = np.where(band[..., None], CREAM, TEAL).astype(np.float32)
    dark = np.where(band[..., None], CREAM_DARK, TEAL_DARK).astype(np.float32)
    color = np.where((shaded | rim)[..., None], dark, color)
    glint = np.hypot((u + 5) / 1.5, v + 6.2) < 1.7
    color[glint] = 255
    image = np.dstack([color / 255 * inside[..., None], inside]).astype(np.float32)
    small = cv2.resize(image, (48, 48), interpolation=cv2.INTER_AREA) * alpha

    frame = np.zeros((FRAME, FRAME, 4), np.float32)
    left, top = round(x) - 24, round(y) - 24
    x0, y0 = max(0, left), max(0, top)
    x1, y1 = min(FRAME, left + 48), min(FRAME, top + 48)
    frame[y0:y1, x0:x1] = small[y0 - top:y1 - top, x0 - left:x1 - left]
    return frame


class Ball:
    """Advances one played frame per step and draws itself."""

    def __init__(self, x, y):
        self.x, self.y, self.vx, self.vy = x, y, 0., 0.
        self.angle = 0.
        self.landed = False

    def step(self, bounce=.42):
        self.x += self.vx
        self.y += self.vy + GRAVITY / 2
        self.vy += GRAVITY
        self.angle += self.vx / RADIUS + (.05 if self.y < GROUND else 0)
        self.landed = self.y >= GROUND
        if self.landed:
            self.y = GROUND
            self.vy = -self.vy * bounce if self.vy > 9 else 0.

    def draw(self, size=1., alpha=1.):
        speed = float(np.hypot(self.vx, self.vy))
        if self.landed and speed > 3:
            return draw_ball(self.x, self.y + 1.6, self.angle, 1.13, 0., size, alpha)
        stretch = 1 + min(.2, speed / 190)
        heading = float(np.arctan2(self.vy, self.vx)) if speed else 0.
        return draw_ball(self.x, self.y, self.angle, stretch, heading, size, alpha)
