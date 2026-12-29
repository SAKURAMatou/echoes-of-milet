/** 快速调整：在显卡里一次算完，拖动滑块时立刻看到结果 */

export interface Adjust {
  /** 0–100 */
  denoise: number
  /** 0–100 */
  sharpen: number
  /** 以下都是 -100–100 */
  brightness: number
  contrast: number
  shadows: number
  saturation: number
}

export const createAdjust = (): Adjust => ({
  denoise: 0,
  sharpen: 0,
  brightness: 0,
  contrast: 0,
  shadows: 0,
  saturation: 0,
})

export const isAdjusted = (adjust: Adjust) => Object.values(adjust).some((value) => value !== 0)

const VERTEX = `#version 300 es
const vec2 corners[3] = vec2[3](vec2(-1., -1.), vec2(3., -1.), vec2(-1., 3.));
out vec2 uv;
void main() {
  vec2 corner = corners[gl_VertexID];
  uv = vec2(corner.x + 1., 1. - corner.y) * .5;
  gl_Position = vec4(corner, 0., 1.);
}`

const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D photo;
uniform vec2 texel;
uniform float denoise, sharpen, brightness, contrast, shadows, saturation;
in vec2 uv;
out vec4 result;
float luma(vec3 color) { return dot(color, vec3(.299, .587, .114)); }
void main() {
  vec3 center = texture(photo, uv).rgb;
  vec3 color = center;
  if (denoise > 0. || sharpen > 0.) {
    vec3 blur = vec3(0.), smoothed = vec3(0.);
    float blurSum = 0., smoothSum = 0.;
    float tolerance = mix(.02, .16, denoise);
    for (int y = -2; y <= 2; y++) {
      for (int x = -2; x <= 2; x++) {
        vec3 near = texture(photo, uv + vec2(x, y) * texel).rgb;
        float weight = exp(-float(x * x + y * y) / 3.);
        vec3 gap = near - center;
        // 颜色差得多的点当作轮廓，不参与平均
        float similar = weight * exp(-dot(gap, gap) / (2. * tolerance * tolerance));
        blur += near * weight;
        blurSum += weight;
        smoothed += near * similar;
        smoothSum += similar;
      }
    }
    color = mix(center, smoothed / smoothSum, min(1., denoise * 1.5));
    color += (luma(color) - luma(blur / blurSum)) * sharpen * 2.;
  }
  color = clamp(color, 0., 1.);
  color = pow(color, vec3(exp2(-brightness)));
  float light = luma(color);
  float dark = (1. - light) * (1. - light);
  color *= 1. + shadows * dark * (shadows > 0. ? 1.4 : .8);
  color = (color - .5) * (contrast > 0. ? 1. + contrast * .8 : 1. + contrast * .6) + .5;
  color = mix(vec3(luma(color)), color, 1. + saturation);
  result = vec4(clamp(color, 0., 1.), 1.);
}`

const UNIFORMS = ['denoise', 'sharpen', 'brightness', 'contrast', 'shadows', 'saturation'] as const

export function createAdjuster(canvas: HTMLCanvasElement) {
  const gl = canvas.getContext('webgl2', { alpha: false, preserveDrawingBuffer: true })
  if (!gl) throw new Error('WEBGL_UNAVAILABLE')
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(`SHADER: ${gl.getShaderInfoLog(shader)}`)
    }
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  gl.useProgram(program)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  for (const [name, value] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ]) {
    gl.texParameteri(gl.TEXTURE_2D, name, value)
  }
  const locations = Object.fromEntries(
    [...UNIFORMS, 'texel'].map((name) => [name, gl.getUniformLocation(program, name)]),
  )

  return {
    setPicture(picture: ImageBitmap) {
      canvas.width = picture.width
      canvas.height = picture.height
      gl.viewport(0, 0, picture.width, picture.height)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture)
      gl.uniform2f(locations.texel, 1 / picture.width, 1 / picture.height)
    },
    render(adjust: Adjust) {
      for (const name of UNIFORMS) gl.uniform1f(locations[name], adjust[name] / 100)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    },
    dispose() {
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    },
  }
}
