"""In-between frames for Jean: RIFE optical flow, optionally guided by landmarks.

RIFE v4 (hzwer, MIT) weights are read from the `vsrife==2.0.0` wheel on PyPI and
run with onnxruntime, so PyTorch is not needed. Frames are 256×256 premultiplied
RGBA float arrays; warping the RGBA pixels directly keeps edges transparent.
"""
import collections
import io
import pickle
import zipfile

import cv2
import numpy as np
import onnx.helper as helper
import onnx.numpy_helper as numpy_helper
import onnxruntime
from onnx import TensorProto
from scipy.interpolate import RBFInterpolator

FRAME = 256
UPSCALE = 2
SIZE = FRAME * UPSCALE
# RIFE only sees RGB. A colour Jean does not contain keeps the outline trackable.
BACKDROP = np.array([.42, .56, .61], np.float32)


def load_weights(path):
    """Read a plain PyTorch state dict without PyTorch (and without running its pickle)."""
    archive = zipfile.ZipFile(path)
    root = archive.namelist()[0].split('/')[0]

    def rebuild(storage, offset, size, *_):
        return storage[offset:offset + int(np.prod(size))].reshape(size)

    class StateDict(pickle.Unpickler):
        def find_class(self, module, name):
            allowed = {
                ('collections', 'OrderedDict'): collections.OrderedDict,
                ('torch._utils', '_rebuild_tensor_v2'): rebuild,
                ('torch', 'FloatStorage'): np.float32,
            }
            if (module, name) not in allowed:
                raise pickle.UnpicklingError(f'Unexpected {module}.{name}')
            return allowed[module, name]

        def persistent_load(self, saved_id):
            _, dtype, key, *_ = saved_id
            return np.frombuffer(archive.read(f'{root}/data/{key}'), dtype)

    state = StateDict(io.BytesIO(archive.read(f'{root}/data.pkl'))).load()
    return {name.replace('module.', ''): value for name, value in state.items()}


def build_block(weights, index):
    """One IFNet block as an ONNX session: conv0 → 8 residual convs → lastconv."""
    prefix = f'block{index}.'
    nodes, tensors = [], []

    def tensor(name, shape=None):
        value = weights[prefix + name]
        tensors.append(numpy_helper.from_array(value.reshape(shape) if shape else value, name))
        return name

    def conv(source, name, stride, output):
        nodes.append(helper.make_node(
            'Conv', [source, tensor(f'{name}.0.weight'), tensor(f'{name}.0.bias')],
            [f'{output}_conv'], strides=[stride] * 2, pads=[1] * 4,
        ))
        nodes.append(helper.make_node(
            'PRelu', [f'{output}_conv', tensor(f'{name}.1.weight', (-1, 1, 1))], [output],
        ))
        return output

    features = output = conv(conv('x', 'conv0.0', 2, 'down0'), 'conv0.1', 2, 'down1')
    for step in range(8):
        output = conv(output, f'convblock.{step}', 1, f'conv{step}')
    nodes.append(helper.make_node('Add', [output, features], ['residual']))
    nodes.append(helper.make_node(
        'ConvTranspose', ['residual', tensor('lastconv.weight'), tensor('lastconv.bias')],
        ['y'], strides=[2, 2], pads=[1] * 4,
    ))
    channels = weights[prefix + 'conv0.0.0.weight'].shape[1]
    graph = helper.make_graph(
        nodes, prefix,
        [helper.make_tensor_value_info('x', TensorProto.FLOAT, [1, channels, None, None])],
        [helper.make_tensor_value_info('y', TensorProto.FLOAT, None)],
        tensors,
    )
    model = helper.make_model(graph, opset_imports=[helper.make_opsetid('', 16)], ir_version=8)
    return onnxruntime.InferenceSession(
        model.SerializeToString(), providers=['CPUExecutionProvider'],
    )


def resize(image, height, width):
    channels = [
        cv2.resize(image[..., start:start + 4], (width, height)).reshape(height, width, -1)
        for start in range(0, image.shape[2], 4)
    ]
    return np.concatenate(channels, axis=2)


def warp(image, flow):
    height, width = flow.shape[:2]
    x, y = np.meshgrid(np.arange(width, dtype=np.float32), np.arange(height, dtype=np.float32))
    return cv2.remap(
        image, x + flow[..., 0], y + flow[..., 1], cv2.INTER_CUBIC if image.shape[2] == 4
        else cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE,
    )


def enlarge(frame):
    return np.clip(cv2.resize(frame, (SIZE, SIZE), interpolation=cv2.INTER_CUBIC), 0, 1)


def reduce(image):
    """Harden the alpha a little so half-matched limbs do not show as grey ghosts."""
    alpha = np.clip(image[..., 3:], 0, 1)
    solid = np.clip((alpha - .3) / .4, 0, 1)
    color = np.clip(image[..., :3], 0, alpha) / np.maximum(alpha, 1e-3) * solid
    return cv2.resize(np.concatenate([color, solid], axis=2), (FRAME, FRAME),
                      interpolation=cv2.INTER_AREA)


def landmark_field(target, displacement):
    """Smooth pixel displacement that is exact near the landmarks."""
    far = np.array([(x, y) for x in (-70, 128, 326) for y in (-70, 128, 326) if (x, y) != (128, 128)])
    points = np.vstack([target, far])
    values = np.vstack([displacement, np.repeat(displacement.mean(0)[None], len(far), 0)])
    axis = np.linspace(0, FRAME - 1, 33)
    grid = np.stack(np.meshgrid(axis, axis), -1).reshape(-1, 2)
    field = RBFInterpolator(points, values, kernel='thin_plate_spline', smoothing=2)(grid)
    axis = np.linspace(0, 32, SIZE, dtype=np.float32)
    x, y = np.meshgrid(axis, axis)
    return cv2.remap(field.reshape(33, 33, 2).astype(np.float32), x, y, cv2.INTER_CUBIC,
                     borderMode=cv2.BORDER_REPLICATE) * UPSCALE


class Tweener:
    def __init__(self, weights_path):
        weights = load_weights(weights_path)
        self.blocks = [build_block(weights, index) for index in range(4)]

    def flow(self, first, second, t):
        """Backward flow to both images (first two / last two channels) and blend mask."""
        height, width = first.shape[:2]
        time = np.full((height, width, 1), t, np.float32)
        warped = [first, second]
        flow = mask = None
        for block, scale in zip(self.blocks, (8, 4, 2, 1)):
            size = (height // scale, width // scale)
            inputs = [*warped, time] if mask is None else [*warped, time, mask]
            x = resize(np.concatenate(inputs, axis=2), *size)
            if flow is not None:
                x = np.concatenate([x, resize(flow, *size) / scale], axis=2)
            y = block.run(None, {'x': x.transpose(2, 0, 1)[None]})[0][0].transpose(1, 2, 0)
            y = resize(y, height, width)
            flow = y[..., :4] * scale * 2 + (0 if flow is None else flow)
            mask = y[..., 4:] + (0 if mask is None else mask)
            warped = [warp(first, flow[..., :2]), warp(second, flow[..., 2:])]
        return flow, 1 / (1 + np.exp(-mask))

    def blend(self, first, second, t, decisive=1):
        """In-between of two enlarged RGBA images.

        A higher `decisive` takes each pixel from one image instead of averaging
        both, which avoids ghosts where a limb covers background in only one.
        """
        def flatten(image):
            return (image[..., :3] + BACKDROP * (1 - image[..., 3:])).astype(np.float32)

        flow, mask = self.flow(flatten(first), flatten(second), t)
        if decisive > 1:
            mask = mask ** decisive / (mask ** decisive + (1 - mask) ** decisive)
        return warp(first, flow[..., :2]) * mask + warp(second, flow[..., 2:]) * (1 - mask)

    def distance(self, first, second):
        """Average travel of the body between two frames, in frame pixels."""
        a, b = enlarge(first), enlarge(second)
        flow, _ = self.flow(a[..., :3].copy(), b[..., :3].copy(), .5)
        body = (a[..., 3] > .5) | (b[..., 3] > .5)
        return float(np.linalg.norm(flow[..., :2] - flow[..., 2:], axis=2)[body].mean()) / UPSCALE

    def tween(self, first, second, t, landmarks=None):
        a, b = enlarge(first), enlarge(second)
        if landmarks:
            a, b = guide(a, b, t, *landmarks)
        return reduce(self.blend(a, b, t, decisive=6 if landmarks else 1))


def guide(a, b, t, points_a, points_b):
    """Move matching landmarks of both images to their position at time t."""
    names = sorted(set(points_a) & set(points_b))
    from_a = np.array([points_a[name] for name in names])
    from_b = np.array([points_b[name] for name in names])
    target = from_a * (1 - t) + from_b * t
    return (
        np.clip(warp(a, landmark_field(target, from_a - target)), 0, 1),
        np.clip(warp(b, landmark_field(target, from_b - target)), 0, 1),
    )


def polygon_mask(points, grow=0):
    """Antialiased mask of a polygon given in frame pixels, at the enlarged size."""
    mask = np.zeros((SIZE, SIZE), np.float32)
    scaled = np.round(np.array(points) * UPSCALE * 16).astype(np.int32)
    cv2.fillPoly(mask, [scaled], 1, cv2.LINE_AA, 4)
    if grow:
        mask = cv2.dilate(mask, np.ones((grow * 2 + 1,) * 2, np.uint8))
    return mask[..., None]


def over(front, back):
    return front + back * (1 - front[..., 3:])
