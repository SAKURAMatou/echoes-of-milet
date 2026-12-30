# 照片修复测试页

地址是 `/zh/milet/interactive/photo-lab`。这是内部测试页：站内没有入口，搜索引擎不收录，只有中文。用来在真实的电脑和照片上比较几个模型的效果和速度，再决定正式功能用哪几个。

照片全程在浏览器里处理，不上传。

## 模型

| 页面上的名字       | 用途                       | 权重                  | 来源和许可                                                                                                                                                  |
| ------------------ | -------------------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Real-ESRGAN 轻量版 | 低清、压缩、噪点；最快     | 2.4 MB × 3 种降噪强度 | [xinntao/Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) `realesr-general-x4v3`，BSD-3-Clause                                                          |
| Swin2SR            | 低清、压缩；最自然，慢很多 | 25.5 MB               | [onnx-community/swin2SR-realworld-sr-x4-64-bsrgan-psnr-ONNX](https://huggingface.co/onnx-community/swin2SR-realworld-sr-x4-64-bsrgan-psnr-ONNX)，Apache-2.0 |
| NAFNet 去拖影      | 手抖、人物晃动；不放大     | 34.2 MB               | [megvii-research/NAFNet](https://github.com/megvii-research/NAFNet) `NAFNet-GoPro-width32`，MIT                                                             |

“降噪强度”是把官方的两份 Real-ESRGAN 权重按比例混合得到的，和官方做法相同。

NAFNet 遇到噪点会把它变成皮肤上的纹路，所以默认先用 Real-ESRGAN 降噪、再去拖影。

## 文件怎么来的

- `src/assets/photo-lab/*.onnx` 是模型的计算图，在 git 里。每个模型有两份：带 `-f16` 的用半精度运算，更快，但需要显卡支持；另一份所有设备都能用。
- 权重和运行库在 `public/photo-lab/`，**不在 git 里**，由 `scripts/fetch-photo-models.mjs` 准备。`npm run dev` 和构建命令会自动先运行它，首次下载约 132 MB 的官方文件，取出权重并转成半精度，最后按校验值核对。
- Cloudflare Pages 单个文件不能超过 25 MB，所以大文件都拆成了 23 MB 一份，浏览器里再拼回去。
- 下载失败不会中断构建，缺哪个模型，页面上就是哪个用不了。之后运行 `npm run fetch:photo-lab` 重试。
- 运行库的加载脚本是 `.mjs` 文件，服务器必须按 JavaScript 类型返回，否则浏览器拒绝执行，页面提示“运行库没有加载成功”。Vite、Cloudflare Pages 和 `verify:ssr:local` 都已支持；换别的静态服务时要留意。

更换模型时运行 `scripts/photo-lab/export_models.py`，它会重新生成计算图、`weights.json` 和 `models.json`，并和官方模型比对输出。

半精度最大只能表示 65504。把很多数加起来的步骤（求平均、归一化）合计容易超过它，变成无穷大，画面就会偏色、发黑，所以这些步骤和其他数值偏大的步骤在半精度计算图里仍用单精度，由导出脚本按实测数值自动挑选。处理器计算半精度模型时中间会自动换成单精度，**和官方模型比对不出这类问题**；换模型后要在支持 `shader-f16` 的显卡上实际看一次。

升级 `onnxruntime-web` 后，要把 `src/assets/photo-lab/parts.json` 里的版本和大小改成新的，否则 `npm run test:photo-lab` 会报错。

## 处理过程

1. 照片先缩到选定的处理尺寸，再切成有重叠的小块逐块处理，避免占满显存。
2. 每块最靠边的部分不用，重叠的中间部分平滑过渡，看不出接缝。
3. 依次尝试显卡半精度、显卡单精度、处理器；前一种出错时自动换下一种，页面上会写明原因。每一块算完都和原图比较平均颜色，差得太多也算出错。模型文件缺失或运行库加载失败时不会换，直接报错；再点一次会用新的后台线程重试。

快速调整（降噪、锐化、亮度等）用 WebGL 实现，不需要模型，拖动时立刻生效，保存的图片里也包含这些调整。

## 测试

```bash
npm run test:photo-lab
```
