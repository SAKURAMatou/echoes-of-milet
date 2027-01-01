import {
  AdditiveBlending,
  AlwaysStencilFunc,
  EqualStencilFunc,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  NotEqualStencilFunc,
  PlaneGeometry,
  ReplaceStencilOp,
  ShaderMaterial,
  ShapeGeometry,
  type Texture,
} from 'three'

import { cutOut } from './cutOut'
import { type FaceSpec, paintBack, paintFront, paintScenery } from './face'
import { FRAME, OPENING, placeSubject, type PopPlacement } from './layout'
import { openness } from './motion'
import {
  createTexture,
  disposeGroup,
  fitTexture,
  type PopModel,
  roundedHole,
  roundedRect,
  SHADOW_SPREAD,
  slab,
  softShadow,
} from './scene'
import type { PopAdjust, PopPicture } from './types'

/**
 * 画面分区写在模板缓冲里：
 * OPEN 是开口里看得到的部分，HIDE 是要挡住人物的说明区和截断的侧边，WOOD 是画框本身
 */
const [OPEN, HIDE, WOOD] = [1, 2, 3]
const writes = (ref: number) => ({
  stencilWrite: true,
  stencilRef: ref,
  stencilFunc: AlwaysStencilFunc,
  stencilZPass: ReplaceStencilOp,
})
const only = (ref: number) => ({
  stencilWrite: true,
  stencilRef: ref,
  stencilFunc: EqualStencilFunc,
})

const [LEFT, BOTTOM] = [-FRAME.width / 2, -FRAME.height / 2]
/** 外圈边条的宽度和前后位置 */
const RIM = 0.055
const RIM_FRONT = 0.05
const BACK = -0.07

/** 各层拉开和收拢时的前后位置 */
const between = (closed: number, open: number, amount: number) => closed + (open - closed) * amount

/** 彩虹反光，角度变化时会流动 */
function createSheen(seed: number) {
  return new ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: AdditiveBlending,
    ...only(OPEN),
    uniforms: { shift: { value: (seed % 997) / 97 } },
    vertexShader: `
      varying vec2 place; varying vec3 view; varying vec3 facing;
      void main() {
        place = position.xy;
        vec4 eye = modelViewMatrix * vec4(position, 1.0);
        view = normalize(-eye.xyz);
        facing = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `
      varying vec2 place; varying vec3 view; varying vec3 facing;
      uniform float shift;
      vec3 rainbow(float t) { return 0.5 + 0.5 * cos(6.2832 * (t + vec3(0.0, 0.33, 0.67))); }
      void main() {
        vec3 mirror = reflect(-view, facing);
        float t = place.x * 0.35 + place.y * 0.28 + mirror.x * 1.9 + mirror.y * 1.3 + shift;
        float band = pow(0.5 + 0.5 * sin(t * 7.0), 5.0);
        gl_FragColor = vec4(rainbow(t * 1.1) * band * 0.3, 1.0);
      }`,
  })
}

/** 照片铺满开口（没有抠出人物时用） */
function coverOpening(image: HTMLCanvasElement) {
  const [width, height] = [OPENING.right - OPENING.left, OPENING.top - OPENING.bottom]
  const ratio = image.width / image.height
  // 放大一些，转动时边上不会露空
  const scale = Math.max(width / ratio, height) * 1.12
  return { width: scale * ratio, height: scale }
}

export interface CardModel extends PopModel {
  /** 只移动人物，不用重做贴图 */
  place(adjust: PopAdjust): void
}

export function buildCard(
  picture: PopPicture,
  spec: FaceSpec,
  adjust: PopAdjust,
  environment: Texture,
): CardModel {
  const { colors, seeds } = spec
  const group = new Group()
  const add = (mesh: Mesh, order: number, z = 0) => {
    mesh.renderOrder = order
    mesh.position.z = z
    group.add(mesh)
    return mesh
  }
  const paper = ({ color, finish }: ReturnType<typeof paintFront>) => {
    const surface = createTexture(finish, false)
    return new MeshPhysicalMaterial({
      // 浅色卡纸在灯光下容易发白，压暗一些
      color: colors.dark ? '#ffffff' : '#cdd1d6',
      map: createTexture(color),
      metalnessMap: surface,
      metalness: 0.75,
      roughnessMap: surface,
      roughness: 1,
      iridescence: 1,
      iridescenceMap: surface,
      iridescenceIOR: 1.6,
      iridescenceThicknessRange: [300, 300],
      envMap: environment,
      envMapIntensity: 1.1,
      clearcoat: 0.5,
      clearcoatRoughness: 0.2,
      ...writes(WOOD),
    })
  }
  const metal = new MeshPhysicalMaterial({
    color: colors.metal,
    metalness: 0.9,
    roughness: 0.26,
    envMap: environment,
    envMapIntensity: 1.25,
    ...writes(WOOD),
  })

  // 画框：外圈金属边条，里面是印着花纹和说明的卡纸
  const openingCorners = [
    OPENING.left,
    OPENING.bottom,
    OPENING.right - OPENING.left,
    OPENING.top - OPENING.bottom,
    0.03,
  ] as const
  const board = roundedRect(
    LEFT + RIM / 2,
    BOTTOM + RIM / 2,
    FRAME.width - RIM,
    FRAME.height - RIM,
    0.03,
  )
  board.holes.push(roundedHole(...openingCorners))
  const boardGeometry = fitTexture(
    slab(board, -0.045, 0, 0.01),
    LEFT,
    BOTTOM,
    FRAME.width,
    FRAME.height,
  )
  add(new Mesh(boardGeometry, [paper(paintFront(spec)), metal]), 0)
  const rim = roundedRect(LEFT, BOTTOM, FRAME.width, FRAME.height, 0.06)
  rim.holes.push(
    roundedHole(LEFT + RIM, BOTTOM + RIM, FRAME.width - RIM * 2, FRAME.height - RIM * 2, 0.025),
  )
  add(new Mesh(slab(rim, BACK, RIM_FRONT, 0.014), metal), 0)

  const reverse = fitTexture(
    new ShapeGeometry(
      roundedRect(LEFT + 0.03, BOTTOM + 0.03, FRAME.width - 0.06, FRAME.height - 0.06, 0.04),
    ),
    LEFT,
    BOTTOM,
    FRAME.width,
    FRAME.height,
  )
  add(new Mesh(reverse, paper(paintBack(spec))), 0, BACK + 0.012).rotation.y = Math.PI

  // 开口和遮挡区，只写模板缓冲，本身看不见
  const invisible = { colorWrite: false, depthWrite: false }
  const hole = new ShapeGeometry(roundedRect(...openingCorners))
  add(new Mesh(hole, new MeshBasicMaterial({ ...invisible, ...writes(OPEN) })), 1, 0.001)

  // 开口里的背景
  const plain = !picture.mask || !picture.subject
  const [wide, high] = [OPENING.right - OPENING.left, OPENING.top - OPENING.bottom]
  const middle = (OPENING.top + OPENING.bottom) / 2
  const cover = plain ? coverOpening(picture.image) : { width: wide + 1.3, height: high + 1.4 }
  const scenery = add(
    new Mesh(
      new PlaneGeometry(cover.width, cover.height),
      new MeshBasicMaterial({
        map: createTexture(plain ? picture.image : paintScenery(spec)),
        depthTest: false,
        depthWrite: false,
        ...only(OPEN),
      }),
    ),
    3,
  )
  scenery.position.y = middle
  add(new Mesh(hole, createSheen(seeds.patternSeed)), 5, 0.002)

  let placement: PopPlacement | null = null
  let person: Mesh | null = null
  let inner: Mesh | null = null
  let outer: Mesh | null = null
  const ratio = picture.image.width / picture.image.height

  if (!plain) {
    placement = placeSubject(picture.subject!, picture.cut, ratio, adjust)
    // 说明区始终挡在人物前面；人物被照片截断的那一侧也由画框挡住
    const far = 4
    const hide = (left: number, bottom: number, width: number, height: number) => {
      const geometry = new PlaneGeometry(width, height)
      geometry.translate(left + width / 2, bottom + height / 2, 0)
      const material = new MeshBasicMaterial({ ...invisible, depthTest: false, ...writes(HIDE) })
      add(new Mesh(geometry, material), 2)
    }
    hide(-far, OPENING.bottom - far, far * 2, far)
    if (picture.cut.left) hide(-far, -far, far + OPENING.left, far * 2)
    if (picture.cut.right) hide(OPENING.right, -far, far - OPENING.right, far * 2)

    const unit = new PlaneGeometry(1, 1)
    const shadow = createTexture(softShadow(picture.mask!, '#0c1726'))
    const flat = { transparent: true, depthWrite: false }
    inner = add(
      new Mesh(
        unit,
        new MeshBasicMaterial({
          map: shadow,
          opacity: colors.dark ? 0.55 : 0.32,
          ...flat,
          depthTest: false,
          ...only(OPEN),
        }),
      ),
      4,
    )
    // 探出画框的部分，在画框上投下一点影子
    outer = add(
      new Mesh(
        unit,
        new MeshBasicMaterial({
          map: shadow,
          opacity: 0.34,
          ...flat,
          depthTest: false,
          ...only(WOOD),
        }),
      ),
      6,
    )
    person = add(
      new Mesh(
        unit,
        new MeshBasicMaterial({
          map: createTexture(cutOut(picture.image, picture.mask!)),
          ...flat,
          alphaTest: 0.02,
          stencilWrite: true,
          stencilRef: HIDE,
          stencilFunc: NotEqualStencilFunc,
        }),
      ),
      7,
    )
  }

  const model: CardModel = {
    object: group,
    colors,
    place(next) {
      if (plain) return
      placement = placeSubject(picture.subject!, picture.cut, ratio, next)
    },
    update(yaw) {
      const amount = openness(yaw)
      scenery.position.z = between(-0.002, plain ? -0.12 : -0.7, amount)
      if (!placement || !person || !inner || !outer) return
      const { x, y, width, height } = placement
      person.position.set(x, y, between(RIM_FRONT + 0.02, 0.36, amount))
      person.scale.set(width, height, 1)
      inner.position.set(x - 0.14 * amount, y - 0.08 * amount, between(-0.001, -0.42, amount))
      outer.position.set(x - 0.05 * amount, y - 0.05 * amount, RIM_FRONT + 0.01)
      for (const shadow of [inner, outer]) {
        shadow.scale.set(width * SHADOW_SPREAD, height * SHADOW_SPREAD, 1)
      }
    },
    dispose: () => disposeGroup(group, [environment]),
  }
  return model
}
