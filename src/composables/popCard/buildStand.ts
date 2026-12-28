import {
  BackSide,
  DoubleSide,
  FrontSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  type Texture,
  Vector2,
} from 'three'

import { type FaceSpec, paintBase } from './face'
import { standShape } from './outline'
import {
  createTexture,
  cutOut,
  disposeGroup,
  fitTexture,
  type PopModel,
  roundedRect,
  slab,
  softShadow,
} from './scene'
import type { PopPicture } from './types'

/** 立牌上人物的高度和宽度上限 */
const TALL = 3
const WIDE = 3.2
/** 计算轮廓用的像素高度，四周另留空 */
const GRID = 340
const PAD = 62
/** 透明边的宽度 */
const MARGIN = 0.085
const PLATE = 0.1
const BASE_DEPTH = 1.25
const BASE_TOP = 0
const BASE_THICK = 0.12

/** 只留人物，四周的空白不占立牌的高度 */
function trimPicture({ image, mask, subject }: PopPicture) {
  const art = mask ? cutOut(image, mask) : image
  if (!mask || !subject) return art
  // subject 不含最边上的零星像素（鼻尖、发梢），放宽一圈后再找真正的边界
  const slack = 0.06
  const x = Math.floor(Math.max(0, subject.x - slack) * art.width)
  const y = Math.floor(Math.max(0, subject.y - slack) * art.height)
  const width = Math.ceil(Math.min(1, subject.x + subject.width + slack) * art.width) - x
  const height = Math.ceil(Math.min(1, subject.y + subject.height + slack) * art.height) - y
  const { data } = art.getContext('2d')!.getImageData(x, y, width, height)
  let [left, top, right, bottom] = [width, height, 0, 0]
  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 60) continue
    const column = ((i - 3) / 4) % width
    const row = Math.floor((i - 3) / 4 / width)
    left = Math.min(left, column)
    right = Math.max(right, column + 1)
    top = Math.min(top, row)
    bottom = Math.max(bottom, row + 1)
  }
  if (right <= left) return art
  const canvas = document.createElement('canvas')
  canvas.width = right - left
  canvas.height = bottom - top
  canvas.getContext('2d')!.drawImage(art, -x - left, -y - top)
  return canvas
}

function tinted(art: HTMLCanvasElement, color: string) {
  const canvas = document.createElement('canvas')
  canvas.width = art.width
  canvas.height = art.height
  const context = canvas.getContext('2d')!
  context.drawImage(art, 0, 0)
  context.globalCompositeOperation = 'source-in'
  context.fillStyle = color
  context.fillRect(0, 0, canvas.width, canvas.height)
  return canvas
}

export function buildStand(
  picture: PopPicture,
  spec: FaceSpec,
  environment: Texture,
): PopModel | null {
  const { colors } = spec
  const art = trimPicture(picture)
  const ratio = art.width / art.height
  const tall = Math.min(TALL, WIDE / ratio)
  const wide = tall * ratio

  const grid = document.createElement('canvas')
  const inner = { width: Math.max(1, Math.round(GRID * ratio)), height: GRID }
  grid.width = inner.width + PAD * 2
  grid.height = inner.height + PAD * 2
  const sketch = grid.getContext('2d', { willReadFrequently: true })!
  sketch.drawImage(art, PAD, PAD, inner.width, inner.height)
  const { data } = sketch.getImageData(0, 0, grid.width, grid.height)
  const alpha = new Uint8ClampedArray(grid.width * grid.height)
  for (let i = 0; i < alpha.length; i += 1) alpha[i] = data[i * 4 + 3]
  const unit = tall / GRID
  const shape = standShape(alpha, grid.width, grid.height, MARGIN / unit)
  if (!shape) return null

  const group = new Group()
  const add = (mesh: Mesh, order: number) => {
    mesh.renderOrder = order
    group.add(mesh)
    return mesh
  }
  const toX = (x: number) => (x - grid.width / 2) * unit
  const toY = (y: number) => (shape.foot - y) * unit
  const glass = (opacity: number, both = false) =>
    new MeshPhysicalMaterial({
      color: '#eef8fc',
      transparent: true,
      opacity,
      roughness: 0.05,
      envMap: environment,
      envMapIntensity: 1.5,
      clearcoat: 1,
      depthWrite: false,
      side: both ? DoubleSide : FrontSide,
    })

  const outline = new Shape(shape.points.map(([x, y]) => new Vector2(toX(x), toY(y))).reverse())
  add(new Mesh(slab(outline, -PLATE / 2, PLATE / 2, 0.012), [glass(0.2), glass(0.6, true)]), 5)

  // 画面印在正面，背后垫一层白墨，和实物一样
  const print = new PlaneGeometry(wide, tall)
  const bottom = toY(PAD + inner.height)
  const layer = (map: HTMLCanvasElement, z: number, order: number, opacity = 1, back = false) => {
    const mesh = add(
      new Mesh(
        print,
        new MeshBasicMaterial({
          map: createTexture(map),
          transparent: true,
          opacity,
          alphaTest: 0.02,
          depthWrite: false,
          side: back ? BackSide : FrontSide,
        }),
      ),
      order,
    )
    mesh.position.set(0, bottom + tall / 2, z)
  }
  const face = PLATE / 2 + 0.004
  layer(art, face, 7)
  layer(tinted(art, '#e9eef1'), face - 0.001, 2, 1, true)
  layer(art, face - 0.002, 3, 0.16, true)

  // 底座
  const baseWidth = Math.max(2.1, wide * 0.94)
  const [baseLeft, baseFront] = [-baseWidth / 2, -BASE_DEPTH / 2]
  const baseShape = () => roundedRect(baseLeft, baseFront, baseWidth, BASE_DEPTH, 0.3)
  const base = slab(baseShape(), -BASE_THICK, 0, 0.014)
  base.rotateX(-Math.PI / 2)
  base.translate(0, BASE_TOP - 0.012, 0)
  add(new Mesh(base, [glass(0.4), glass(0.6, true)]), 1)
  const top = fitTexture(
    new ShapeGeometry(baseShape(), 16),
    baseLeft,
    baseFront,
    baseWidth,
    BASE_DEPTH,
  )
  top.rotateX(-Math.PI / 2)
  add(
    new Mesh(
      top,
      new MeshPhysicalMaterial({
        // 和卡纸一样，浅色压暗一些
        color: colors.dark ? '#ffffff' : '#c4c8cd',
        map: createTexture(paintBase(spec, baseWidth, BASE_DEPTH)),
        roughness: 0.35,
        clearcoat: 0.8,
        clearcoatRoughness: 0.12,
        envMap: environment,
        envMapIntensity: 0.6,
      }),
    ),
    1,
  )
  const slotWidth = (shape.tab.right - shape.tab.left) * unit + 0.1
  const slot = add(
    new Mesh(
      new PlaneGeometry(slotWidth, PLATE + 0.05),
      new MeshBasicMaterial({ color: '#0c1726', transparent: true, opacity: 0.4 }),
    ),
    1,
  )
  slot.geometry.rotateX(-Math.PI / 2)
  slot.position.set(toX((shape.tab.left + shape.tab.right) / 2), BASE_TOP + 0.003, 0)

  // 桌面上的影子：底座一圈，人物一道。人物的影子方向固定，不跟着立牌转
  const disc = document.createElement('canvas')
  disc.width = disc.height = 64
  const dot = disc.getContext('2d')!
  dot.beginPath()
  dot.ellipse(32, 32, 30, 30, 0, 0, Math.PI * 2)
  dot.fill()
  const shade = (map: HTMLCanvasElement, opacity: number, geometry: PlaneGeometry) => {
    const mesh = add(
      new Mesh(
        geometry,
        new MeshBasicMaterial({
          map: createTexture(map),
          transparent: true,
          opacity,
          depthWrite: false,
          side: DoubleSide,
        }),
      ),
      0,
    )
    mesh.position.y = BASE_TOP - BASE_THICK - 0.02
    return mesh
  }
  const under = shade(
    softShadow(disc, '#1c3448'),
    0.55,
    new PlaneGeometry(baseWidth * 1.4, BASE_DEPTH * 1.75),
  )
  under.geometry.rotateX(-Math.PI / 2)
  const cast = shade(softShadow(art, '#24445c'), 0.3, new PlaneGeometry(1, 1))
  cast.frustumCulled = false
  const corners = [
    [-1, 1],
    [1, 1],
    [-1, 0],
    [1, 0],
  ]

  return {
    object: group,
    colors,
    update(yaw) {
      cast.rotation.y = -yaw
      // 正侧面时影子只剩一条线，淡掉更自然
      const facing = Math.min(1, Math.abs(Math.cos(yaw)) * 1.5)
      ;(cast.material as MeshBasicMaterial).opacity = 0.3 * facing
      const { position } = cast.geometry.attributes
      corners.forEach(([side, rise], index) => {
        const reach = (side * wide * 0.6) as number
        position.setXYZ(
          index,
          reach * Math.cos(yaw) + rise * 1.1,
          0,
          -reach * Math.sin(yaw) - rise * 1.9,
        )
      })
      position.needsUpdate = true
    },
    dispose: () => disposeGroup(group, [environment]),
  }
}
