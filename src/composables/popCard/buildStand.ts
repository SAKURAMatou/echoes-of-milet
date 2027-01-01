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

import type { FaceSpec } from './face'
import {
  createTexture,
  disposeGroup,
  fitTexture,
  type PopModel,
  roundedRect,
  slab,
  softShadow,
} from './scene'
import { paintBaseArt, prepareStand, type StandOptions } from './standArt'
import { standFeet, THICKNESS } from './standPlan'
import type { PopPicture } from './types'

/** 立牌上人物的高度和宽度上限 */
const TALL = 3
const WIDE = 3.2
/** 底座顶面的高度 */
const BASE_TOP = 0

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
  options: StandOptions,
  environment: Texture,
): PopModel | null {
  const { colors } = spec
  const stand = prepareStand(picture, options)
  if (!stand) return null
  const { art, plan } = stand
  const { base: board, floor } = plan
  const ratio = plan.art.width / plan.art.height
  const tall = Math.min(TALL, WIDE / ratio)
  const wide = tall * ratio
  /** 毫米换成场景单位；底座中心在原点 */
  const unit = tall / plan.art.height
  const toX = (x: number) => (x - board.center) * unit
  const toY = (y: number) => BASE_TOP + (floor - y) * unit
  const plate = THICKNESS * unit
  const center = toX(plan.art.width / 2)

  const group = new Group()
  const add = (mesh: Mesh, order: number) => {
    mesh.renderOrder = order
    group.add(mesh)
    return mesh
  }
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

  const edge = [...plan.curve, ...standFeet(plan)]
  const outline = new Shape(edge.map(([x, y]) => new Vector2(toX(x), toY(y))).reverse())
  add(new Mesh(slab(outline, -plate / 2, plate / 2, 0.012), [glass(0.2), glass(0.6, true)]), 5)

  // 画面印在正面，背后垫一层白墨，和实物一样
  const print = new PlaneGeometry(wide, tall)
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
    mesh.position.set(center, toY(plan.art.height / 2), z)
  }
  const face = plate / 2 + 0.004
  layer(art, face, 7)
  layer(tinted(art, '#e9eef1'), face - 0.001, 2, 1, true)
  layer(art, face - 0.002, 3, 0.16, true)

  // 底座
  const [baseWidth, baseDepth] = [board.width * unit, board.depth * unit]
  const [baseLeft, baseFront] = [-baseWidth / 2, -baseDepth / 2]
  const baseShape = () =>
    roundedRect(baseLeft, baseFront, baseWidth, baseDepth, board.radius * unit)
  const base = slab(baseShape(), -plate, 0, 0.014)
  base.rotateX(-Math.PI / 2)
  base.translate(0, BASE_TOP - 0.012, 0)
  add(new Mesh(base, [glass(0.4), glass(0.6, true)]), 1)
  const top = fitTexture(
    new ShapeGeometry(baseShape(), 16),
    baseLeft,
    baseFront,
    baseWidth,
    baseDepth,
  )
  top.rotateX(-Math.PI / 2)
  add(
    new Mesh(
      top,
      new MeshPhysicalMaterial({
        // 和卡纸一样，浅色压暗一些
        color: colors.dark ? '#ffffff' : '#c4c8cd',
        map: createTexture(paintBaseArt(spec, plan)),
        transparent: true,
        roughness: 0.35,
        clearcoat: 0.8,
        clearcoatRoughness: 0.12,
        envMap: environment,
        envMapIntensity: 0.6,
      }),
    ),
    1,
  )
  const slot = add(
    new Mesh(
      new PlaneGeometry(board.slot.width * unit, board.slot.height * unit),
      new MeshBasicMaterial({ color: '#0c1726', transparent: true, opacity: 0.4 }),
    ),
    1,
  )
  slot.geometry.rotateX(-Math.PI / 2)
  slot.position.set(toX((plan.tongue.left + plan.tongue.right) / 2), BASE_TOP + 0.003, 0)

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
    mesh.position.y = BASE_TOP - plate - 0.02
    return mesh
  }
  const under = shade(
    softShadow(disc, '#1c3448'),
    0.55,
    new PlaneGeometry(baseWidth * 1.4, baseDepth * 1.75),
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
        const reach = center + side * wide * 0.6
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
