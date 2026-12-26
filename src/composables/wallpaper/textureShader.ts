/**
 * 程序生成的纹理。除漏光外都以中灰为基准：用“强光”叠加时中灰不改变画面，
 * 暗纹压暗、亮纹提亮，所以深色和浅色背景都适用。
 * 坐标以画面短边为单位，纹路大小与输出尺寸无关；比一个像素还细的纹路会淡出，
 * 小尺寸预览不会出现摩尔纹。
 */
export const TEXTURE_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
uniform int kind;
uniform vec2 extent;
uniform vec2 shift;
uniform float zoom;
uniform float pixel;
/* 旧胶片的划痕、灰尘、细毛、颗粒，1 为标准程度 */
uniform vec4 wear;
in vec2 uv;
out vec4 color;

/* 整数散列：不同显卡得到的纹路相同 */
uvec2 scramble(uvec2 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * 1664525u;
  v.y += v.x * 1664525u;
  v ^= v >> 16u;
  v.x += v.y * 1664525u;
  v.y += v.x * 1664525u;
  v ^= v >> 16u;
  return v;
}

vec2 random2(vec2 cell) {
  return vec2(scramble(uvec2(ivec2(cell) + 1048576)) >> 8u) / 16777216.0;
}

vec2 direction(vec2 cell) {
  float angle = random2(cell).x * 6.2831853;
  return vec2(cos(angle), sin(angle));
}

/* 梯度噪声，约 -0.7 到 0.7 */
float noise(vec2 p) {
  vec2 cell = floor(p);
  vec2 f = p - cell;
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(direction(cell), f);
  float b = dot(direction(cell + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
  float c = dot(direction(cell + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
  float d = dot(direction(cell + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float visible(float frequency) {
  return 1.0 - smoothstep(0.3, 0.7, frequency * pixel);
}

const mat2 TURN = mat2(0.8, 0.6, -0.6, 0.8);

float fbm(vec2 p, float frequency, int octaves) {
  float sum = 0.0;
  float weight = 1.0;
  p *= frequency;
  for (int i = 0; i < octaves; i++) {
    float keep = visible(frequency);
    if (keep <= 0.0) break;
    sum += noise(p) * weight * keep;
    p = TURN * p * 2.03 + 17.3;
    frequency *= 2.03;
    weight *= 0.5;
  }
  return sum;
}

/* 噪声过零处是连续的细线，用来画石纹；细到不足一个像素时按比例变淡 */
float vein(float value, float width, float frequency) {
  float line = max(width, frequency * pixel * 0.8);
  return exp(-abs(value) / line) * min(1.0, width / line);
}

float marble(vec2 p) {
  vec2 warp = vec2(fbm(p, 1.3, 5), fbm(p + 41.7, 1.3, 5));
  vec2 bent = p + warp * 0.34;
  float cloud = fbm(bent + warp.yx * 0.3, 1.6, 7);
  float broad = noise(TURN * bent * vec2(1.5, 2.6) + 7.0) + fbm(p, 9.0, 4) * 0.09;
  float thin = noise(bent * 4.3 + 23.0) + fbm(p, 16.0, 4) * 0.1;
  float presence = smoothstep(-0.22, 0.42, noise(p * 1.7 + 60.0));
  float value = 0.47 + cloud * 0.36;
  value -= vein(broad, 0.02, 2.6) * (0.1 + 0.24 * presence);
  value -= vein(broad, 0.11, 2.6) * 0.12;
  value -= vein(thin, 0.018, 4.3) * 0.2 * presence;
  value += vein(noise(bent * 2.7 + 88.0), 0.035, 2.7) * 0.12;
  return value + fbm(p, 240.0, 2) * 0.05;
}

float fibre(vec2 p) {
  return fbm(p, 290.0, 3) + fbm(TURN * p * vec2(0.22, 1.0) + 9.0, 330.0, 2) * 0.9;
}

float paper(vec2 p) {
  vec2 offset = vec2(0.0008, 0.0006);
  float relief = fibre(p) - fibre(p + offset);
  return 0.49 + relief * 0.3 + fbm(p, 3.0, 5) * 0.12 + fbm(p + 5.0, 480.0, 2) * 0.14;
}

/* 折面：每个小块是一片朝向随机的平面，交界处就是折痕 */
float facet(vec2 p, float frequency) {
  vec2 q = p * frequency;
  vec2 cell = floor(q);
  float near = 9.0;
  float next = 9.0;
  vec2 tilt = vec2(0.0);
  vec2 reach = vec2(0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      vec2 id = cell + vec2(x, y);
      vec2 offset = id + random2(id) - q;
      float distance = dot(offset, offset);
      if (distance < near) {
        next = near;
        near = distance;
        tilt = random2(id + 71.0) - 0.5;
        reach = offset;
      } else if (distance < next) {
        next = distance;
      }
    }
  }
  float gap = sqrt(next) - sqrt(near);
  float ridge = exp(-gap / max(0.035, frequency * pixel)) * (tilt.y > 0.0 ? 1.0 : -0.8);
  return tilt.x + dot(reach, tilt) * 0.7 + ridge * 0.22;
}

float crumple(vec2 p) {
  vec2 bent = p + vec2(fbm(p, 2.4, 3), fbm(p + 13.0, 2.4, 3)) * 0.03;
  float value = facet(bent, 2.6) * 0.2 + facet(TURN * bent + 5.0, 5.7) * 0.16;
  value += facet(bent * mat2(0.6, 0.8, -0.8, 0.6) + 9.0, 12.0) * 0.11;
  value += facet(TURN * TURN * bent + 3.0, 25.0) * 0.07;
  return 0.49 + value + fbm(p, 2.0, 3) * 0.1 + fbm(p, 260.0, 2) * 0.06;
}

float linen(vec2 p) {
  const float THREADS = 150.0;
  vec2 q = p * THREADS;
  q += vec2(fbm(p, 5.0, 3), fbm(p + 31.0, 5.0, 3)) * 1.6;
  vec2 cell = floor(q);
  vec2 f = fract(q) - 0.5;
  float over = mod(cell.x + cell.y, 2.0);
  vec2 thickness = vec2(
    noise(vec2(cell.x * 0.71, p.y * 26.0)),
    noise(vec2(p.x * 26.0, cell.y * 0.71) + 50.0)
  );
  float weft = (1.0 - 4.0 * f.y * f.y) * mix(0.45, 1.0, over);
  float warp = (1.0 - 4.0 * f.x * f.x) * mix(1.0, 0.45, over);
  float weave = max(weft, warp) - 0.66;
  float slub = mix(thickness.x, thickness.y, over);
  float keep = visible(THREADS);
  return 0.49 + (weave * 0.34 + slub * 0.24) * keep + fbm(p, 4.0, 3) * 0.05;
}

float plaster(vec2 p) {
  float broad = fbm(p, 1.8, 6);
  float patches = smoothstep(-0.02, 0.16, fbm(p + vec2(broad) * 0.25 + 19.0, 2.6, 7));
  float edge = patches * (1.0 - patches) * 4.0;
  float stain = fbm(p * vec2(1.0, 0.3) + 77.0, 7.0, 5);
  float pits = smoothstep(0.34, 0.5, noise(p * 62.0)) * visible(62.0);
  float value = 0.44 + broad * 0.26 + patches * 0.12 - edge * 0.09;
  return value + stain * 0.15 - pits * 0.16 + fbm(p, 120.0, 4) * 0.13;
}

float scratchLines(vec2 p, float frequency, float amount) {
  float column = p.x * frequency + noise(vec2(p.y * 1.3, p.x * 2.0)) * 0.8;
  vec2 seed = random2(vec2(floor(column), 5.0));
  float offset = abs(fract(column) - 0.2 - seed.y * 0.6) / frequency;
  float width = max(0.0005, pixel * 0.6);
  float broken = smoothstep(0.0, 0.3, noise(vec2(floor(column) * 3.7, p.y * 2.2)));
  return step(seed.x, amount) * broken * (1.0 - smoothstep(width * 0.4, width, offset)) *
    min(1.0, 0.0005 / (pixel * 0.6));
}

float specks(vec2 p, float frequency, float amount) {
  vec2 q = p * frequency;
  vec2 cell = floor(q);
  vec2 seed = random2(cell);
  if (seed.x > amount) return 0.0;
  vec2 other = random2(cell + 307.0);
  vec2 offset = fract(q) - 0.25 - other * 0.5;
  float size = 0.03 + seed.y * seed.y * seed.y * 0.15;
  float distance = length(offset) + noise(q * 7.0) * 0.09;
  return 1.0 - smoothstep(size * 0.55, size + frequency * pixel, distance);
}

/* 弯曲的细毛：噪声过零线，只在少数小范围内露出一段 */
float hairs(vec2 p) {
  float line = noise(p * 7.0 + 140.0);
  float where = smoothstep(0.36, 0.44, noise(p * 4.1 + 200.0) + (wear.z - 1.0) * 0.12);
  return vein(line, 0.006, 7.0) * where * min(1.0, wear.z * 2.0);
}

float film(vec2 p) {
  float value = 0.5 + fbm(p, 1.4, 3) * 0.07 + fbm(p, 330.0, 2) * 0.14 * wear.w;
  value += scratchLines(p, 13.0, 0.45 * wear.x) * 0.4;
  value += scratchLines(p + 3.0, 31.0, 0.2 * wear.x) * 0.3;
  value += specks(p, 17.0, 0.07 * wear.y) * 0.4 + specks(p + 7.0, 48.0, 0.05 * wear.y) * 0.34;
  value -= specks(p + 15.0, 26.0, 0.03 * wear.y) * 0.34;
  return value + hairs(p) * 0.5;
}

/* 从画面边缘漏进来的暖光，黑底，用滤色叠加 */
vec3 lightLeak(vec2 p) {
  vec2 q = (uv - 0.5) * 2.0;
  vec2 bend = vec2(fbm(p, 0.7, 3), fbm(p + 21.0, 0.7, 3));
  float side = noise(vec2(p.y * 0.8, 3.0) + shift) * 0.5;
  float edge = max(abs(q.x + side), abs(q.y) * 0.72);
  float glow = smoothstep(0.35, 1.25, edge + bend.x * 1.1);
  float streak = smoothstep(0.05, 0.75, fbm(TURN * p * vec2(0.35, 1.7) + 4.0, 0.9, 3) + 0.25);
  float amount = glow * mix(0.35, 1.0, streak);
  vec3 hue = mix(vec3(0.95, 0.16, 0.1), vec3(1.0, 0.56, 0.16), clamp(0.5 + bend.y * 1.6, 0.0, 1.0));
  hue = mix(hue, vec3(1.0, 0.9, 0.66), smoothstep(0.55, 1.0, amount));
  return hue * amount;
}

void main() {
  vec2 p = (uv - 0.5) * extent / zoom + shift;
  if (kind == 6) {
    color = vec4(clamp(lightLeak(p), 0.0, 1.0), 1.0);
    return;
  }
  float value = 0.5;
  if (kind == 0) value = marble(p);
  if (kind == 1) value = paper(p);
  if (kind == 2) value = crumple(p);
  if (kind == 3) value = linen(p);
  if (kind == 4) value = plaster(p);
  if (kind == 5) value = film(p);
  color = vec4(vec3(clamp(value, 0.02, 0.98)), 1.0);
}`
