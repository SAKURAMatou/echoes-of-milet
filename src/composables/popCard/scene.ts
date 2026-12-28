import {
  CanvasTexture,
  ExtrudeGeometry,
  type BufferGeometry,
  type Group,
  type Material,
  Mesh,
  Path,
  Shape,
  SRGBColorSpace,
  type Texture,
} from 'three'

import type { CardColors } from './palette'

/** 舞台上的一件东西；尺寸用来决定镜头远近 */
export interface PopModel {
  object: Group
  colors: CardColors
  /** 每一帧画之前按当前角度调整 */
  update(yaw: number): void
  dispose(): void
}

export function createTexture(canvas: HTMLCanvasElement, color = true) {
  const texture = new CanvasTexture(canvas)
  if (color) texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

type Corners = [left: number, bottom: number, width: number, height: number, radius: number]

function traceRect<T extends Path>(shape: T, [left, bottom, width, height, radius]: Corners) {
  const [right, top] = [left + width, bottom + height]
  shape.moveTo(left + radius, bottom)
  shape.lineTo(right - radius, bottom)
  shape.absarc(right - radius, bottom + radius, radius, -Math.PI / 2, 0, false)
  shape.lineTo(right, top - radius)
  shape.absarc(right - radius, top - radius, radius, 0, Math.PI / 2, false)
  shape.lineTo(left + radius, top)
  shape.absarc(left + radius, top - radius, radius, Math.PI / 2, Math.PI, false)
  shape.lineTo(left, bottom + radius)
  shape.absarc(left + radius, bottom + radius, radius, Math.PI, Math.PI * 1.5, false)
  return shape
}

/** 圆角矩形 */
export const roundedRect = (...corners: Corners) => traceRect(new Shape(), corners)
/** 圆角矩形的开口 */
export const roundedHole = (...corners: Corners) => traceRect(new Path(), corners)

/** 按平面位置铺贴图，而不是用默认的坐标 */
export function fitTexture(
  geometry: BufferGeometry,
  left: number,
  bottom: number,
  width: number,
  height: number,
) {
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i += 1) {
    uv.setXY(i, (position.getX(i) - left) / width, (position.getY(i) - bottom) / height)
  }
  return geometry
}

/** 有厚度、带小倒角的板子；z 从 back 到 front */
export function slab(shape: Shape, back: number, front: number, bevel: number) {
  const geometry = new ExtrudeGeometry(shape, {
    depth: front - back - bevel * 2,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
    curveSegments: 12,
  })
  geometry.translate(0, 0, back + bevel)
  return geometry
}

/** 模糊的人影：先缩得很小再放大。Safari 的画布不支持 blur 滤镜 */
export function softShadow(mask: HTMLCanvasElement, color: string) {
  const [small, large] = [document.createElement('canvas'), document.createElement('canvas')]
  small.width = small.height = 22
  large.width = large.height = 176
  const shrink = small.getContext('2d')!
  shrink.imageSmoothingQuality = 'high'
  // 四周留一圈空，放大后边缘才会淡出
  shrink.drawImage(mask, 2, 2, 18, 18)
  shrink.globalCompositeOperation = 'source-in'
  shrink.fillStyle = color
  shrink.fillRect(0, 0, 22, 22)
  const grow = large.getContext('2d')!
  grow.imageSmoothingQuality = 'high'
  grow.drawImage(small, 0, 0, 176, 176)
  return large
}
/** 影子四周留空后，要按这个比例放大才和人物一样大 */
export const SHADOW_SPREAD = 22 / 18

/** 把照片按遮罩抠出来 */
export function cutOut(image: HTMLCanvasElement, mask: HTMLCanvasElement) {
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const context = canvas.getContext('2d')!
  context.imageSmoothingQuality = 'high'
  context.drawImage(mask, 0, 0, canvas.width, canvas.height)
  context.globalCompositeOperation = 'source-in'
  context.drawImage(image, 0, 0)
  return canvas
}

/** 释放显存；keep 里的贴图由舞台统一管理 */
export function disposeGroup(group: Group, keep: Texture[]) {
  group.traverse((object) => {
    if (!(object instanceof Mesh)) return
    object.geometry.dispose()
    for (const material of [object.material].flat() as Material[]) {
      for (const value of Object.values(material)) {
        const texture = value as Texture | null
        if (texture?.isTexture && !keep.includes(texture)) texture.dispose()
      }
      material.dispose()
    }
  })
}
