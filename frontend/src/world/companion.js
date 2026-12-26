import * as T from 'three'
import { createOutdoorCat } from './catMotionOutside.js'
import { batch, group, oval, place } from './shapes.js'
import { model, sides } from './lifeShapes.js'
import { makeWardrobe, poseWardrobe, dressKitten } from './wardrobe.js'
import { makeCrown, makeCape } from './royal.js'
import { finish } from './interior/finish.js'
import { attachFur, updateFur } from './fur.js'
import { normalizeCatLook, sameLook } from '../life/catLooks.js'
import { faceDepth, makeBody, makeEar, makeHead, makeLimb, makePaw, makeTail, palette } from './kittenCoat.js'
import { gloss, makeEyes, makeLids, makeMouth, neckwear, tintScarf } from './catDetails.js'

const defaults = normalizeCatLook()
const currentLooks = new WeakMap()
const shared = new WeakSet()

function fur(cat, look) {
  const skin = []
  cat.traverse((part) => {
    if (part.userData.plush) skin.push(part)
  })
  for (const part of skin) attachFur(part, part.userData.plush)
  updateFur(cat, look, cat.userData.rig.compact)
}

function fitFrame(rig, look) {
  rig.spine.scale.y = look.body === 'mochi' ? 0.913 : look.body === 'cloud' ? 0.954 : 1
  rig.head.scale.y = look.body === 'mochi' ? 1.068 : look.body === 'cloud' ? 1.042 : 1
  // 折耳向前垂下时，发夹随耳廓向前移到外侧。
  const folded = look.ears === 'fold'
  rig.hollyBow.position.set(folded ? 0.144 : 0.151, folded ? 0.146 : 0.134, folded ? 0.181 : 0.118)
  rig.hollyBow.rotation.set(folded ? -0.201 : -0.136, 0.175, -0.569)
}

function fitFace(rig, look) {
  const z = faceDepth(look, look.eyeX, look.eyeY)
  rig.eyes.position.set(0, look.eyeY, z - 0.0007)
  rig.lids.position.set(0, look.eyeY - 0.004, z + 0.007)
  gloss(rig.eyes, look.eyeShape === 'oval' ? 'oval' : 'eye')
  rig.eyes.material.needsUpdate = true
}

// 只替换受外观影响的曲面。既有的举爪动作、表情和装扮关节不重置。
export function applyCatLook(cat, look) {
  const prev = currentLooks.get(cat)
  const next = normalizeCatLook(look)
  if (prev && sameLook(prev, next)) return
  const old = prev ?? defaults
  const rig = cat.userData.rig
  const c = palette(next)
  const coat = next.coat !== old.coat || next.pattern !== old.pattern
  const round = next.roundness !== old.roundness
  const face = next.face !== old.face || next.eyeShape !== old.eyeShape
  const rebuild =
    coat ||
    face ||
    round ||
    next.blush !== old.blush ||
    next.ears !== old.ears ||
    next.tail !== old.tail ||
    next.body !== old.body
  const replace = (part, geometry) => {
    if (!shared.has(part.geometry)) part.geometry.dispose()
    part.geometry = geometry
  }
  if (coat || round || face || next.blush !== old.blush) replace(rig.head, makeHead(c))
  if (coat || round || next.body !== old.body) replace(rig.body, makeBody(c))
  if (coat || next.tail !== old.tail) replace(rig.tail, makeTail(c))
  if (coat || next.ears !== old.ears || next.face !== old.face)
    rig.ears.forEach((part, i) => replace(part, makeEar(c, sides[i])))
  if (coat) {
    for (const [i, pair] of [rig.arms, rig.legs].entries()) {
      replace(pair[0], makeLimb(c, i === 1))
      pair[1].geometry = pair[0].geometry
      const paw = rig.paws[1 - i].paw
      replace(paw, makePaw(c, i === 1))
      rig.paws[3 - i].paw.geometry = paw.geometry
    }
  }
  if (face || next.eyes !== old.eyes) {
    for (const [part, build] of [
      [rig.eyes, makeEyes],
      [rig.lids, makeLids],
    ]) {
      const pieces = new T.Group()
      build(pieces, c)
      const mesh = batch(pieces)
      replace(part, mesh.geometry)
      mesh.material.dispose()
    }
  }
  if (!prev || face || round) fitFace(rig, c)
  if (!prev || old.body !== next.body || old.ears !== next.ears) fitFrame(rig, next)
  if (!prev || next.neck !== old.neck) tintScarf(rig, next.neck)
  if (!prev || rebuild) fur(cat, next)
  else if (next.fur !== old.fur || next.length !== old.length || next.fluff !== old.fluff)
    updateFur(cat, next, rig.compact)
  currentLooks.set(cat, next)
}

function skinPart(parent, geometry, name, x, y, z) {
  const material = new T.MeshLambertMaterial({ vertexColors: true })
  const part = place(parent, new T.Mesh(geometry, material), x, y, z)
  part.userData.plush = name
  return part
}

function assemble(look, template = false) {
  const cat = new T.Group()
  const c = palette(look)
  const spine = group(cat, 0, 0.09, 0)
  const body = skinPart(spine, makeBody(c), 'body', 0, 0.09, 0)
  const head = skinPart(spine, makeHead(c), 'head', 0, 0.45, 0.01)
  const ears = sides.map((s) => skinPart(head, makeEar(c, s), 'ear', 0.132 * s, 0.105, 0.018))
  const eyes = model(head, null, 0, 0, 0, (p) => makeEyes(p, c))
  const lids = model(head, null, 0, 0, 0, (p) => makeLids(p, c))
  const mouth = model(head, null, 0, -0.002, 0.216, makeMouth)
  const lip = model(head, null, 0, -0.014, 0.216, (p) => oval(p, 0x49241c, 0, 0, 0, 0.016, 0.015, 0.004))
  const tongue = model(head, null, 0, -0.02, 0.221, (p) => oval(p, 0xf67f76, 0, 0, 0, 0.012, 0.013, 0.008))
  lip.visible = tongue.visible = lids.visible = false
  const tail = skinPart(spine, makeTail(c), 'tail', 0.109, 0.023, -0.068)

  const pair = (parent, geometry, region) => sides.map(() => skinPart(parent, geometry, region, 0, 0, 0))
  const arms = pair(spine, makeLimb(c, false), 'arm')
  const legs = pair(cat, makeLimb(c, true), 'leg')
  const hands = pair(spine, makePaw(c, false), 'paw')
  const feet = pair(cat, makePaw(c, true), 'foot')
  const paws = sides.flatMap((side, i) => {
    hands[i].position.set(side * 0.083, 0.173, 0.138)
    feet[i].position.set(side * 0.063, 0.041, 0.039)
    return [
      { paw: feet[i], end: -1, side, phase: -side },
      { paw: hands[i], end: 1, side, phase: side },
    ]
  })
  const crown = makeCrown(head)
  gloss(crown, 'gold')
  crown.position.y = 0.156
  crown.scale.setScalar(0.71)
  const cape = makeCape(body)
  cape.scale.setScalar(0.823)
  cape.position.y = 0.145
  const foreleg = group(spine, 0, 0, 0)
  const rig = {
    spine,
    head,
    body,
    ears,
    eyes,
    lids,
    mouth,
    lip,
    tongue,
    tail,
    paws,
    arms,
    legs,
    crown,
    cape,
    foreleg,
    ...neckwear(cat, spine),
    ...makeWardrobe(foreleg, head, body),
    neck: look.neck,
    compact: false,
  }
  cat.userData.rig = rig
  fitFace(rig, c)
  fitFrame(rig, look)
  for (const part of [cape, rig.hollyBow, rig.snowCape]) finish(cat, part, true, 4.2)
  dressKitten(cat)
  poseWardrobe(rig, 0, 0)
  cat.traverse((m) => {
    m.castShadow = false
  })
  if (!template) {
    currentLooks.set(cat, look)
    fur(cat, look)
  }
  return cat
}

export function makeKitten(look) {
  return assemble(normalizeCatLook(look))
}

// 同岛访客从无绒毛层的原型复制。只共享不可变的网格，着色、关节和绒毛预算按各人独立管理。
export function createKittenFactory() {
  let template
  return (look) => {
    template ??= assemble(defaults, true)
    const cat = new T.Group()
    const copies = new Map([[template, cat]])
    template.traverse((node) => {
      if (node === template) return
      if (node.geometry) shared.add(node.geometry)
      const copy = node.clone(false)
      copies.get(node.parent).add(copy)
      copies.set(node, copy)
    })
    const source = template.userData.rig
    const rig = { compact: true }
    for (const [name, node] of Object.entries(source)) {
      if (node?.isObject3D) rig[name] = copies.get(node)
      else if (name === 'paws') rig.paws = node.map(({ paw, ...info }) => ({ paw: copies.get(paw), ...info }))
      else if (Array.isArray(node)) rig[name] = node.map((part) => copies.get(part))
    }
    rig.collar.material = rig.collar.material.clone()
    rig.eyes.material = rig.eyes.material.clone()
    cat.userData.rig = rig
    applyCatLook(cat, look)
    return cat
  }
}

// 走草地小径去门廊、遮阳伞和码头。两端有落差的路段由猫咪跳过。
const spots = {
  porch: [-0.23, 0.737, 0.52],
  home: [0.39, 0.62, 1.67],
  gate: [-0.32, 0.67, 1.99],
  dune: [-0.02, 0.663, 2.68],
  sand: [0.13, 0.335, 3.47],
  pier: [0.65, 0.34, 5.04],
  boat: [3.34, 0.497, 4.23],
  watch: [2.88, 0.282, 2.62],
  flowers: [1.46, 0.62, 2.12],
  towel: [-2.33, 0.286, 3.09],
  umbrella: [-3.44, 0.255, 2.48],
}
const paths = [
  ['porch', 'home'],
  ['home', 'seat'],
  ['home', 'gate'],
  ['gate', 'dune'],
  ['dune', 'sand'],
  ['sand', 'pier'],
  ['sand', 'towel'],
  ['towel', 'umbrella'],
  ['dune', 'flowers'],
  ['flowers', 'watch'],
  ['watch', 'boat'],
]

function path(start, end) {
  const queue = [[start]]
  const visited = new Set([start])
  while (queue.length) {
    const route = queue.shift()
    const current = route.at(-1)
    if (current === end) return route.slice(1)
    for (const [a, b] of paths) {
      const next = current === a ? b : current === b ? a : null
      if (!next || visited.has(next)) continue
      visited.add(next)
      queue.push([...route, next])
    }
  }
  return []
}

export function createCompanion(scene, cat) {
  return createOutdoorCat(scene, cat, spots, path, applyCatLook)
}
