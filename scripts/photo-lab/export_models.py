"""把照片修复用的三个模型拆成“计算图 + 半精度权重”。只有更换模型时才需要重新运行。

输出：
- src/assets/photo-lab/<模型>.onnx      单精度运算的计算图，所有设备都能用
- src/assets/photo-lab/<模型>-f16.onnx  半精度运算的计算图，需要显卡支持 shader-f16
- src/assets/photo-lab/models.json     权重的大小和校验值，供页面使用
- scripts/photo-lab/weights.json        权重在官方文件里的位置，供 fetch-photo-models.mjs 使用

两种计算图共用一份权重。权重不进 git，由 npm run fetch:photo-lab 从官方文件里取出。

准备：pip install torch spandrel onnx onnxruntime onnxconverter-common
      目录里放好四个官方文件，文件名见 SOURCES
运行：python scripts/photo-lab/export_models.py <目录> [只导出的模型]
"""

import copy
import hashlib
import json
import sys
import tempfile
import warnings
from pathlib import Path

import numpy as np
import onnx
import onnxruntime
import spandrel
import torch
from onnx import TensorProto, helper, numpy_helper
from onnxconverter_common import float16

warnings.filterwarnings("ignore")
onnxruntime.set_default_logger_severity(3)

ROOT = Path(__file__).resolve().parent.parent.parent
GRAPHS = ROOT / "src/assets/photo-lab"
RECIPE = ROOT / "scripts/photo-lab/weights.json"
ESRGAN = "https://github.com/xinntao/Real-ESRGAN/releases/download/v0.2.5.0"
HF = "https://huggingface.co"
SOURCES = {
    "general.pth": f"{ESRGAN}/realesr-general-x4v3.pth",
    "general-wdn.pth": f"{ESRGAN}/realesr-general-wdn-x4v3.pth",
    "nafnet.pth": f"{HF}/nyanko7/nafnet-models/resolve/08e8c701eb662688cccda3bf3074e90e902bcd3b/NAFNet-GoPro-width32.pth",
    "swin2sr.onnx": f"{HF}/onnx-community/swin2SR-realworld-sr-x4-64-bsrgan-psnr-ONNX/resolve/9b3baf051f6708d0b697580489e4415b64c7378e/onnx/model.onnx",
}
# wdn 那份会保留更多噪点和纹理，按比例混合就是官方的“降噪强度”
MODELS = {
    "general": {
        "strong": {"general.pth": 1, "general-wdn.pth": 0},
        "normal": {"general.pth": 0.5, "general-wdn.pth": 0.5},
        "soft": {"general.pth": 0.2, "general-wdn.pth": 0.8},
    },
    "nafnet": {"normal": {"nafnet.pth": 1}},
    "swin2sr": {"normal": {"swin2sr.onnx": 1}},
}
# 要把很多数加起来的步骤：合计容易超过半精度的上限 65504，变成无穷大，画面会偏色发黑
SUMMING = {"ReduceMean", "ReduceL2", "GlobalAveragePool"}
# 归一化里除了乘加参数以外的步骤，和求和放在一起用单精度
NORM = SUMMING | {"Sub", "Pow", "Add", "Sqrt", "Div"}
# 自检图像里超过这个数值的步骤也用单精度，给别的照片留 16 倍余量
HALF_SAFE = 65504 / 16
# 参数少于这个数量的留在计算图里
MIN_COUNT = 16
ALIGN = 16


def load_model(path):
    """读成 ONNX，统一输入输出的名字；尺寸只留 height 和 width，浏览器加载时再定。"""
    if path.suffix == ".onnx":
        model = onnx.load(str(path))
    else:
        network = spandrel.ModelLoader(device="cpu").load_from_file(str(path)).model.eval().float()
        with tempfile.NamedTemporaryFile(suffix=".onnx") as file:
            torch.onnx.export(
                network,
                (torch.rand(1, 3, 64, 64),),
                file.name,
                input_names=["image"],
                output_names=["out"],
                opset_version=17,
                dynamic_axes={"image": {2: "height", 3: "width"}, "out": {2: "h", 3: "w"}},
                dynamo=False,
                do_constant_folding=False,
            )
            model = onnx.load(file.name)
    graph = model.graph
    names = {graph.input[0].name: "image", graph.output[0].name: "out"}
    for node in graph.node:
        for field in (node.input, node.output):
            for index, name in enumerate(field):
                field[index] = names.get(name, name)
    for value, name, sizes in (
        (graph.input[0], "image", (1, 3, "height", "width")),
        (graph.output[0], "out", (1, 3, "h", "w")),
    ):
        value.name = name
        for dim, size in zip(value.type.tensor_type.shape.dim, sizes):
            dim.Clear()
            setattr(dim, "dim_value" if isinstance(size, int) else "dim_param", size)
    return model


def external(name, tensor, offset):
    result = TensorProto(name=name, data_type=TensorProto.FLOAT16, dims=tensor.dims)
    result.data_location = TensorProto.EXTERNAL
    length = int(np.prod(tensor.dims)) * 2
    for key, value in (("location", "weights.bin"), ("offset", offset), ("length", length)):
        result.external_data.add(key=key, value=str(value))
    return result


def measure(model, image):
    """用单精度跑一遍，返回每个节点输出的最大数值。

    处理器计算半精度模型时，中间会自动换成单精度，溢出不会表现出来，只能这样预先检查。
    """
    types = {
        value.name: value.type.tensor_type.elem_type
        for value in onnx.shape_inference.infer_shapes(model).graph.value_info
    }
    probe = copy.deepcopy(model)
    owners = []
    for node in model.graph.node:
        for name in node.output:
            if types.get(name) != TensorProto.FLOAT:
                continue
            owners.append(node.name)
            size, peak = f"{name}_size", f"{name}_peak"
            probe.graph.node.append(helper.make_node("Abs", [name], [size]))
            probe.graph.node.append(helper.make_node("ReduceMax", [size], [peak], keepdims=0))
            probe.graph.output.append(helper.make_tensor_value_info(peak, TensorProto.FLOAT, []))
    return dict(zip(owners, map(float, run(probe, b"", image)[1:])))


def single_nodes(graph, peaks):
    """半精度计算图里仍然要用单精度的节点：所有求和、含有求和的归一化，以及数值偏大的步骤。"""
    weights = {item.name for item in graph.initializer if np.prod(item.dims) >= MIN_COUNT}
    scope = lambda node: node.name.rsplit("/", 1)[0]
    norms = {scope(node) for node in graph.node if node.op_type == "Pow"}
    return [
        node.name
        for node in graph.node
        if node.op_type in SUMMING
        or (scope(node) in norms and node.op_type in NORM and not weights & set(node.input))
        or peaks.get(node.name, 0) > HALF_SAFE
    ]


def split(model, blob, single_names):
    """把参数换成外部的半精度权重。返回两种计算图、权重位置 [官方文件偏移, 数量, 输出偏移] 和总大小。"""
    ranges, offsets, cursor = [], {}, 0
    for tensor in model.graph.initializer:
        data = numpy_helper.to_array(tensor)
        if tensor.data_type != TensorProto.FLOAT or data.size < MIN_COUNT:
            continue
        start = blob.find(data.astype("<f4").tobytes())
        if start < 0:
            print(f"  留在计算图里：{tensor.name} {data.shape}")
            continue
        ranges.append([start, data.size, cursor])
        offsets[tensor.name] = cursor
        cursor += -(-data.size * 2 // ALIGN) * ALIGN

    single = copy.deepcopy(model)
    half = float16.convert_float_to_float16(
        copy.deepcopy(model), keep_io_types=True, node_block_list=single_names
    )
    for graph in (single.graph, half.graph):
        tensors = list(graph.initializer)
        nodes = list(graph.node)
        casts = []
        del graph.initializer[:], graph.value_info[:]
        for tensor in tensors:
            if tensor.name not in offsets:
                graph.initializer.append(tensor)
            elif tensor.data_type == TensorProto.FLOAT16:
                graph.initializer.append(external(tensor.name, tensor, offsets[tensor.name]))
            else:
                stored = f"{tensor.name}_h"
                graph.initializer.append(external(stored, tensor, offsets[tensor.name]))
                casts.append(helper.make_node("Cast", [stored], [tensor.name], to=TensorProto.FLOAT))
        del graph.node[:]
        graph.node.extend(casts + nodes)
    return single, half, ranges, cursor


def same_layout(folder, base, other, ranges):
    """两份官方权重的结构相同；按参数名找到另一份里对应的位置。"""

    def params(name):
        return torch.load(folder / name, weights_only=True, map_location="cpu")["params"]

    base_blob, other_blob = ((folder / name).read_bytes() for name in (base, other))
    names = {value.numpy().astype("<f4").tobytes(): name for name, value in params(base).items()}
    tensors = params(other)
    result = []
    for start, count, cursor in ranges:
        name = names[base_blob[start : start + count * 4]]
        position = other_blob.find(tensors[name].numpy().astype("<f4").tobytes())
        assert position >= 0, name
        result.append([position, count, cursor])
    return result


def take(folder, ranges, size, mix):
    """和 fetch-photo-models.mjs 做同样的事，用来得到校验值。"""
    blobs = {name: (folder / name).read_bytes() for name in mix}
    output = np.zeros(size // 2, "<f2")
    for index, (_, count, cursor) in enumerate(ranges[next(iter(mix))]):
        total = sum(
            np.frombuffer(blobs[name], "<f4", count, ranges[name][index][0]).astype("f8") * share
            for name, share in mix.items()
        )
        output[cursor // 2 : cursor // 2 + count] = total.astype("<f2")
    return output.tobytes()


def run(model, weights, image):
    with tempfile.TemporaryDirectory() as folder:
        onnx.save(model, f"{folder}/model.onnx")
        Path(folder, "weights.bin").write_bytes(weights)
        session = onnxruntime.InferenceSession(
            f"{folder}/model.onnx", providers=["CPUExecutionProvider"]
        )
        return session.run(None, {"image": image})


def export(folder, name, variants, image):
    first, *others = next(iter(variants.values()))
    model = load_model(folder / first)
    peaks = measure(model, image)
    single_names = single_nodes(model.graph, peaks)
    rest = max(peak for node, peak in peaks.items() if node not in set(single_names))
    print(f"  {name} 有 {len(single_names)} 步保留单精度，其余步骤最大数值 {rest:.0f}")
    single, half, ranges, size = split(model, (folder / first).read_bytes(), single_names)
    positions = {first: ranges}
    for other in others:
        positions[other] = same_layout(folder, first, other, ranges)
    entry = {"size": size, "ranges": positions, "variants": {}}
    for variant, mix in variants.items():
        weights = take(folder, positions, size, mix)
        entry["variants"][variant] = {"mix": mix, "sha256": hashlib.sha256(weights).hexdigest()}
        if mix[first] == 1:
            reference = run(model, b"", image)[0]
            for label, graph in (("单精度", single), ("半精度", half)):
                gap = np.abs(run(graph, weights, image)[0] - reference).max() * 255
                print(f"  {name} {label}：和官方模型最多相差 {gap:.2f}（满分 255）")
    for suffix, graph in (("", single), ("-f16", half)):
        path = GRAPHS / f"{name}{suffix}.onnx"
        onnx.save(graph, str(path))
        print(f"  {path.name} {path.stat().st_size / 1000:.0f} KB，权重 {size / 1e6:.1f} MB")
    return entry


def main(folder, only):
    GRAPHS.mkdir(parents=True, exist_ok=True)
    recipe = json.loads(RECIPE.read_text("utf-8")) if RECIPE.exists() else {"models": {}}
    recipe["sources"] = {
        name: {
            "url": url,
            "size": (folder / name).stat().st_size,
            "sha256": hashlib.sha256((folder / name).read_bytes()).hexdigest(),
        }
        for name, url in SOURCES.items()
    }
    # 自检用的平滑图像。不要用随机噪点：NAFNet 遇到不像照片的输入会输出极大的数值，比不出差别
    y, x = np.mgrid[0:64, 0:64] / 64
    image = np.stack([0.5 + 0.3 * np.sin(6 * x + k) * np.cos(5 * y - k) for k in range(3)])
    image = image[None].astype("f4")
    for name, variants in MODELS.items():
        if not only or name in only:
            recipe["models"][name] = export(folder, name, variants, image)
    RECIPE.write_text(json.dumps(recipe, separators=(",", ":")) + "\n", encoding="utf-8")
    # 页面只需要大小和校验值，用来拼文件名
    summary = {
        name: {
            "size": entry["size"],
            "variants": {key: item["sha256"] for key, item in entry["variants"].items()},
        }
        for name, entry in recipe["models"].items()
    }
    text = json.dumps(summary, indent=2, ensure_ascii=False)
    (GRAPHS / "models.json").write_text(text + "\n", encoding="utf-8")


if __name__ == "__main__":
    main(Path(sys.argv[1]), sys.argv[2:])
