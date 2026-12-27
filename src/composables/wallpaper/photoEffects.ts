import { createCanvas } from './photoSource'
import { filmWear } from './filmLook'
import { TEXTURE_FRAGMENT } from './textureShader'
import type { ToneStats, WallpaperBackground, WallpaperPhoto, WallpaperSticker } from './types'

/** 模糊始终在固定尺寸上计算，预览和导出的虚化程度才会一致 */
const BLUR_EDGE = 512

const VERTEX = `#version 300 es
in vec2 position;
out vec2 uv;
void main() {
  uv = position * 0.5 + 0.5;
  gl_Position = vec4(position, 0.0, 1.0);
}`

/** 模糊前先去掉人物，否则人物颜色会晕到背景里形成光圈 */
const EXTRACT = `#version 300 es
precision highp float;
uniform sampler2D photo;
uniform sampler2D mask;
uniform bool hasMask;
in vec2 uv;
out vec4 color;
void main() {
  float weight = hasMask ? 1.0 - smoothstep(0.02, 0.4, texture(mask, uv).a) : 1.0;
  color = vec4(texture(photo, uv).rgb * weight, weight);
}`

const BLUR = `#version 300 es
precision highp float;
uniform sampler2D image;
uniform vec2 direction;
uniform float sigma;
in vec2 uv;
out vec4 color;
void main() {
  vec4 sum = vec4(0.0);
  float total = 0.0;
  float stride = max(1.0, sigma * 2.5 / 20.0);
  for (int i = -20; i <= 20; i++) {
    float offset = float(i) * stride;
    float weight = exp(-0.5 * offset * offset / (sigma * sigma));
    sum += texture(image, uv + direction * offset) * weight;
    total += weight;
  }
  color = sum / total;
}`

const TONE = `
const vec3 LUMA = vec3(0.299, 0.587, 0.114);

vec3 adjustTone(vec3 rgb, vec4 tone) {
  rgb *= vec3(1.0 + tone.w * 0.18, 1.0 + tone.w * 0.02, 1.0 - tone.w * 0.18);
  rgb = max(rgb, 0.0);
  rgb = pow(rgb, vec3(exp2(-tone.x * 0.9)));
  rgb = (rgb - 0.5) * (1.0 + tone.y * 0.6) + 0.5;
  rgb = mix(vec3(dot(rgb, LUMA)), rgb, 1.0 + tone.z);
  return clamp(rgb, 0.0, 1.0);
}
`

const COMPOSE = `#version 300 es
precision highp float;
uniform sampler2D photo;
uniform sampler2D mask;
uniform sampler2D blurred;
uniform bool hasMask;
uniform int layer;
uniform int background;
uniform float dim;
uniform float feather;
uniform vec3 average;
uniform vec3 fillFrom;
uniform vec3 fillTo;
uniform vec4 tone;
uniform vec4 sourceStats;
uniform vec4 targetStats;
uniform float unify;
in vec2 uv;
out vec4 color;
${TONE}
vec3 grade(vec3 rgb) {
  float y = dot(rgb, LUMA);
  vec2 chroma = vec2((rgb.b - y) * 0.564, (rgb.r - y) * 0.713);
  float gain = clamp(targetStats.y / max(sourceStats.y, 0.02), 0.6, 1.6);
  float matchedY = (y - sourceStats.x) * gain + targetStats.x;
  vec2 matchedChroma = chroma - sourceStats.zw + targetStats.zw;
  y = mix(y, matchedY, unify);
  chroma = mix(chroma, matchedChroma, unify);
  float r = y + chroma.y / 0.713;
  float b = y + chroma.x / 0.564;
  rgb = vec3(r, (y - 0.299 * r - 0.114 * b) / 0.587, b);

  return adjustTone(rgb, tone);
}

void main() {
  vec3 source = texture(photo, uv).rgb;
  if (!hasMask) {
    color = layer == 1 ? vec4(0.0) : vec4(grade(source), 1.0);
    return;
  }

  float raw = texture(mask, uv).a;
  float alpha = smoothstep(0.5 - feather, 0.5 + feather, raw);
  vec4 surround = texture(blurred, uv);
  vec3 filled = (surround.rgb + average * 0.02) / (surround.a + 0.02);

  // 半透明的发丝里混有原背景色，换背景前先减掉
  vec3 clean = clamp((source - (1.0 - alpha) * filled) / max(alpha, 0.25), 0.0, 1.0);
  vec3 subject = background == 0 ? source : mix(clean, source, smoothstep(0.85, 1.0, alpha));
  subject = grade(subject);

  if (layer == 1) {
    color = vec4(subject * alpha, alpha);
    return;
  }

  // 人物单独成层时，背景里原来的人物用周围颜色补上，避免露出重影
  vec3 plate = layer == 2 ? mix(source, filled, smoothstep(0.02, 0.4, raw)) : source;
  vec3 back = grade(plate);
  if (background == 1) back = grade(filled);
  if (background == 2) back = vec3(dot(back, LUMA));
  if (background == 4) back = fillFrom;
  if (background == 5) back = mix(fillTo, fillFrom, uv.y);
  if (background >= 1 && background <= 3) back *= 1.0 - dim;

  color = vec4(layer == 2 ? back : mix(back, subject, alpha), 1.0);
}`

/** 单个图层的调色和着色；着色保留明暗，亮部偏白、暗部偏黑 */
const LAYER = `#version 300 es
precision highp float;
uniform sampler2D photo;
uniform vec4 tone;
uniform vec3 tint;
uniform float tintAmount;
in vec2 uv;
out vec4 color;
${TONE}
void main() {
  vec4 source = texture(photo, uv);
  vec3 rgb = adjustTone(source.rgb, tone);
  float y = dot(rgb, LUMA);
  vec3 toned = y < 0.5 ? 2.0 * y * tint : 1.0 - 2.0 * (1.0 - y) * (1.0 - tint);
  color = vec4(mix(rgb, toned, tintAmount) * source.a, source.a);
}`

const COPY = `#version 300 es
precision highp float;
uniform sampler2D image;
in vec2 uv;
out vec4 color;
void main() {
  color = vec4(texture(image, uv).rgb, 1.0);
}`

/** 0–100 的强度换算成模糊半径，低段变化更细 */
function blurSigma(strength: number) {
  return 1.2 + (strength / 100) ** 2 * 26
}

const BACKGROUND_INDEX: Record<WallpaperBackground, number> = {
  original: 0,
  blur: 1,
  mono: 2,
  dim: 3,
  color: 4,
  gradient: 5,
}

type LayerName = 'full' | 'subject' | 'plate'
const LAYER_INDEX: Record<LayerName, number> = { full: 0, subject: 1, plate: 2 }

interface Target {
  texture: WebGLTexture
  framebuffer: WebGLFramebuffer
}

export interface PhotoLayers {
  base: HTMLCanvasElement
  /** 只有人物出框时才有 */
  subject: HTMLCanvasElement | null
}

function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16)
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255]
}

export type LayerTone = Pick<
  WallpaperSticker,
  'brightness' | 'contrast' | 'saturation' | 'warmth' | 'tint' | 'tintAmount'
>

/** 每张照片的抠图、虚化、换背景和调色，全部在一个共享的 WebGL2 画布里完成 */
export class PhotoEffectRenderer {
  private readonly canvas = document.createElement('canvas')
  private readonly gl: WebGL2RenderingContext
  private readonly programs = new Map<string, WebGLProgram>()
  private readonly photoTexture: WebGLTexture
  private readonly maskTexture: WebGLTexture
  private readonly targets: [Target, Target]
  readonly maxEdge: number

  constructor() {
    const gl = this.canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
      antialias: false,
    })
    if (!gl) throw new Error('WEBGL_UNAVAILABLE')
    this.gl = gl
    this.maxEdge = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE) as number)

    const quad = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

    this.photoTexture = this.createTexture()
    this.maskTexture = this.createTexture()
    this.targets = [this.createTarget(), this.createTarget()]
    this.programs.set('extract', this.createProgram(EXTRACT))
    this.programs.set('blur', this.createProgram(BLUR))
    this.programs.set('copy', this.createProgram(COPY))
    this.programs.set('layer', this.createProgram(LAYER))
    this.programs.set('compose', this.createProgram(COMPOSE))
  }

  get lost() {
    return this.gl.isContextLost()
  }

  private createTexture() {
    const { gl } = this
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D, texture)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return texture
  }

  private createTarget(): Target {
    const { gl } = this
    const texture = this.createTexture()
    const framebuffer = gl.createFramebuffer()
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0)
    return { texture, framebuffer }
  }

  private createProgram(fragment: string) {
    const { gl } = this
    const program = gl.createProgram()
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type)
      if (!shader) throw new Error('WEBGL_UNAVAILABLE')
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(`SHADER_FAILED: ${gl.getShaderInfoLog(shader)}`)
      }
      gl.attachShader(program, shader)
    }
    gl.bindAttribLocation(program, 0, 'position')
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`SHADER_FAILED: ${gl.getProgramInfoLog(program)}`)
    }
    return program
  }

  private use(name: string) {
    const { gl } = this
    const program = this.programs.get(name)!
    gl.useProgram(program)
    return (uniform: string) => gl.getUniformLocation(program, uniform)
  }

  private bind(unit: number, texture: WebGLTexture) {
    const { gl } = this
    gl.activeTexture(gl.TEXTURE0 + unit)
    gl.bindTexture(gl.TEXTURE_2D, texture)
  }

  private upload(unit: number, texture: WebGLTexture, source: HTMLCanvasElement) {
    const { gl } = this
    this.bind(unit, texture)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false)
  }

  private draw(framebuffer: WebGLFramebuffer | null, width: number, height: number) {
    const { gl } = this
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
    gl.viewport(0, 0, width, height)
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
  }

  /** 模糊已上传到 0 号单元的照片，结果留在 targets[0] */
  private blurPhoto(source: HTMLCanvasElement, sigma: number, hasMask: boolean) {
    const { gl, targets } = this
    const scale = BLUR_EDGE / Math.max(source.width, source.height)
    const width = Math.max(1, Math.round(source.width * scale))
    const height = Math.max(1, Math.round(source.height * scale))
    for (const target of targets) {
      this.bind(2, target.texture)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    }

    let uniform = this.use('extract')
    gl.uniform1i(uniform('photo'), 0)
    gl.uniform1i(uniform('mask'), 1)
    gl.uniform1i(uniform('hasMask'), hasMask ? 1 : 0)
    this.draw(targets[0].framebuffer, width, height)

    uniform = this.use('blur')
    gl.uniform1i(uniform('image'), 2)
    gl.uniform1f(uniform('sigma'), sigma)
    for (let round = 0; round < 2; round += 1) {
      this.bind(2, targets[0].texture)
      gl.uniform2f(uniform('direction'), 1 / width, 0)
      this.draw(targets[1].framebuffer, width, height)
      this.bind(2, targets[1].texture)
      gl.uniform2f(uniform('direction'), 0, 1 / height)
      this.draw(targets[0].framebuffer, width, height)
    }
    return { width, height }
  }

  /** 整张照片的模糊版，用来填满壁纸的空白处 */
  blurredBackdrop(photo: WallpaperPhoto, strength: number) {
    return this.blurImage(photo.preview, strength)
  }

  /** 已经调好色的照片的模糊版，用来补上格子里空出的地方。先缩小，预览和导出的结果才一致 */
  soften(base: HTMLCanvasElement) {
    const scale = Math.min(1, 480 / Math.max(base.width, base.height))
    const small = createCanvas(
      Math.max(1, Math.round(base.width * scale)),
      Math.max(1, Math.round(base.height * scale)),
    )
    small.getContext('2d')?.drawImage(base, 0, 0, small.width, small.height)
    const output = this.blurImage(small, 60)
    small.width = small.height = 0
    return output
  }

  blurImage(source: HTMLCanvasElement, strength: number) {
    const { gl, canvas } = this
    this.upload(0, this.photoTexture, source)
    const { width, height } = this.blurPhoto(source, blurSigma(strength), false)
    canvas.width = width
    canvas.height = height
    const uniform = this.use('copy')
    this.bind(2, this.targets[0].texture)
    gl.uniform1i(uniform('image'), 2)
    this.draw(null, width, height)
    const output = createCanvas(width, height)
    output.getContext('2d')?.drawImage(canvas, 0, 0)
    return output
  }

  /** 给自由图层调色和着色，保留透明度；尺寸与 source 相同 */
  gradeLayer(source: HTMLCanvasElement, sticker: LayerTone) {
    const { gl, canvas } = this
    const { width, height } = source
    this.upload(0, this.photoTexture, source)
    canvas.width = width
    canvas.height = height
    const uniform = this.use('layer')
    gl.uniform1i(uniform('photo'), 0)
    gl.uniform4f(
      uniform('tone'),
      sticker.brightness / 100,
      sticker.contrast / 100,
      sticker.saturation / 100,
      sticker.warmth / 100,
    )
    gl.uniform3fv(uniform('tint'), hexToRgb(sticker.tint))
    gl.uniform1f(uniform('tintAmount'), sticker.tintAmount / 100)
    this.draw(null, width, height)
    const output = createCanvas(width, height)
    output.getContext('2d')?.drawImage(canvas, 0, 0)
    return output
  }

  /** 生成内置纹理；着色器较大，第一次用到时才编译 */
  texture(kind: number, width: number, height: number, zoom: number, seed: number) {
    const { gl, canvas } = this
    if (!this.programs.has('texture')) {
      this.programs.set('texture', this.createProgram(TEXTURE_FRAGMENT))
    }
    const scale = Math.min(1, this.maxEdge / Math.max(width, height))
    canvas.width = Math.max(1, Math.round(width * scale))
    canvas.height = Math.max(1, Math.round(height * scale))
    const short = Math.min(canvas.width, canvas.height)
    const uniform = this.use('texture')
    gl.uniform1i(uniform('kind'), kind)
    gl.uniform2f(
      uniform('extent'),
      width / Math.min(width, height),
      height / Math.min(width, height),
    )
    // 换编号就是移到同一片无限纹理的另一处
    gl.uniform2f(uniform('shift'), (seed * 7.31) % 97, (seed * 13.77) % 89)
    gl.uniform1f(uniform('zoom'), zoom)
    gl.uniform4f(uniform('wear'), ...filmWear(seed))
    gl.uniform1f(uniform('pixel'), 1 / (short * zoom))
    this.draw(null, canvas.width, canvas.height)
    const output = createCanvas(canvas.width, canvas.height)
    output.getContext('2d')?.drawImage(canvas, 0, 0)
    return output
  }

  render(
    photo: WallpaperPhoto,
    input: HTMLCanvasElement,
    target: ToneStats,
    unify: number,
    maxEdge: number,
  ): PhotoLayers {
    const { gl, canvas } = this
    const { effect, mask, stats } = photo
    const scale = Math.min(1, Math.min(maxEdge, this.maxEdge) / Math.max(input.width, input.height))
    const width = Math.max(1, Math.round(input.width * scale))
    const height = Math.max(1, Math.round(input.height * scale))

    this.upload(0, this.photoTexture, input)
    if (mask) {
      this.upload(1, this.maskTexture, mask)
      // 非虚化模式也需要一层轻度模糊，用来补洞和清理发丝边缘
      this.blurPhoto(photo.source, blurSigma(effect.background === 'blur' ? effect.blur : 35), true)
      this.bind(2, this.targets[0].texture)
    }

    canvas.width = width
    canvas.height = height
    const uniform = this.use('compose')
    gl.uniform1i(uniform('photo'), 0)
    gl.uniform1i(uniform('mask'), 1)
    gl.uniform1i(uniform('blurred'), 2)
    gl.uniform1i(uniform('hasMask'), mask ? 1 : 0)
    gl.uniform1i(uniform('background'), BACKGROUND_INDEX[effect.background])
    gl.uniform1f(uniform('dim'), (effect.dim / 100) * 0.9)
    gl.uniform1f(uniform('feather'), 0.04 + (effect.feather / 100) * 0.45)
    gl.uniform3fv(uniform('average'), stats.mean)
    gl.uniform3fv(uniform('fillFrom'), hexToRgb(effect.color))
    gl.uniform3fv(uniform('fillTo'), hexToRgb(effect.color2))
    gl.uniform4f(
      uniform('tone'),
      effect.brightness / 100,
      effect.contrast / 100,
      effect.saturation / 100,
      effect.warmth / 100,
    )
    gl.uniform4f(uniform('sourceStats'), stats.luma, stats.deviation, stats.cb, stats.cr)
    gl.uniform4f(uniform('targetStats'), target.luma, target.deviation, target.cb, target.cr)
    gl.uniform1f(uniform('unify'), unify / 100)

    const capture = (name: LayerName) => {
      gl.uniform1i(uniform('layer'), LAYER_INDEX[name])
      gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT)
      this.draw(null, width, height)
      const output = createCanvas(width, height)
      output.getContext('2d')?.drawImage(canvas, 0, 0)
      return output
    }

    const separate = Boolean(mask && effect.popOut)
    return {
      base: capture(separate ? 'plate' : 'full'),
      subject: separate ? capture('subject') : null,
    }
  }

  dispose() {
    this.gl.getExtension('WEBGL_lose_context')?.loseContext()
    this.canvas.width = this.canvas.height = 0
  }
}

export function averageTone(photos: WallpaperPhoto[]): ToneStats {
  const total = Math.max(1, photos.length)
  const average = (pick: (stats: ToneStats) => number) =>
    photos.reduce((sum, photo) => sum + pick(photo.stats), 0) / total
  return {
    luma: average((stats) => stats.luma),
    deviation: average((stats) => stats.deviation),
    cb: average((stats) => stats.cb),
    cr: average((stats) => stats.cr),
    mean: [0, 1, 2].map((i) => average((stats) => stats.mean[i])) as [number, number, number],
  }
}
