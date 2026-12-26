import { disposeFur } from './fur.js'
import { box, cylinder, group, oval, ring } from './shapes.js'
import { model, sides, ivory, gold, ink } from './lifeShapes.js'
import { applyCatLook, makeKitten } from './companion.js'
import { dressKitten, poseWardrobe } from './wardrobe.js'
import { colors, skins } from '../social/appearances.js'

const brown = 0x56342e
const base = 0xffffff

function hairstyles(parent) {
  const short = model(parent, null, 0, 0.6, 0, (hair) => {
    for (const s of sides) oval(hair, brown, s * 0.207, 0.045, 0.069, 0.038, 0.066, 0.055)
    oval(hair, brown, -0.06, 0.116, 0.173, 0.11, 0.037, 0.046).rotation.z = 0.29
  })
  const braids = model(parent, null, 0, 0.6, 0, (hair) => {
    oval(hair, brown, 0, 0.112, 0.16, 0.167, 0.036, 0.044)
    for (const s of sides) {
      for (let j = 0; j < 4; j++) {
        oval(
          hair,
          brown,
          s * (0.206 + 0.021 * j),
          0.062 - j * 0.078,
          -0.034,
          0.076 - j * 0.009,
          0.073,
          0.082 - j * 0.008
        )
      }
      oval(hair, gold, s * 0.261, -0.134, 0, 0.054, 0.023, 0.048)
    }
  })
  const curls = model(parent, null, 0, 0.6, 0, (hair) => {
    for (let i = -3; i <= 3; i++)
      oval(hair, brown, i * 0.064, 0.114 - i * i * 0.004, 0.153 - i * i * 0.009, 0.064)
    for (const s of sides)
      for (let i = 0; i < 4; i++) {
        oval(hair, brown, s * (0.221 - i * 0.007), 0.069 - i * 0.048, -0.014 - i * 0.046, 0.092)
      }
  })
  return [short, braids, curls]
}

// 把可调色网格与固定五官、配饰分开，选色只改材质，不重建模型。
function makeHuman(parent) {
  const person = group(parent, 0, 0, 0)
  const clothes = model(person, null, 0, 0, 0, (root) => {
    oval(root, base, 0, 0.32, 0, 0.15, 0.18, 0.12)
    oval(root, base, 0, 0.781, -0.022, 0.259, 0.124, 0.242)
    oval(root, base, 0, 0.916, -0.022, 0.036, 0.023, 0.036)
  })
  const skin = model(person, null, 0, 0, 0, (root) => {
    oval(root, base, 0, 0.59, 0.02, 0.23, 0.215, 0.205)
    for (const s of sides) oval(root, base, s * 0.215, 0.592, 0, 0.054)
  })
  const hair = hairstyles(person)
  model(person, null, 0, 0, 0, (root) => {
    oval(root, brown, 0, 0.645, -0.05, 0.241, 0.19, 0.213)
    cylinder(root, ivory, 0, 0.771, -0.022, 0.295, 0.3, 0.031, 24)
    ring(root, 0xd7873b, 0, 0.797, -0.022, 0.244, 0.018)
    oval(root, gold, 0, 0.824, 0.208, 0.037, 0.037, 0.019)
    ring(root, ivory, 0, 0.431, 0, 0.131, 0.024)
    box(root, 0xd68935, 0, 0.338, -0.121, 0.235, 0.266, 0.118, 0.043)
    box(root, 0xa45024, 0, 0.389, -0.171, 0.24, 0.115, 0.05, 0.024)
    oval(root, gold, 0, 0.343, -0.201, 0.023)
    for (const s of sides) {
      oval(root, ink, s * 0.085, 0.604, 0.214, 0.022, 0.033, 0.017)
      oval(root, ivory, s * 0.085 - 0.004, 0.614, 0.229, 0.007)
      oval(root, 0xf88770, s * 0.133, 0.557, 0.182, 0.039, 0.02, 0.018)
      oval(root, 0x4c2624, s * 0.009, 0.549, 0.223, 0.016, 0.006, 0.006).rotation.z = s * 0.42
      cylinder(root, 0x995332, s * 0.092, 0.338, 0.082, 0.022, 0.017, 0.145, 6)
    }
  })
  const legs = sides.map((s) =>
    model(person, null, s * 0.08, 0.221, 0, (leg) => {
      oval(leg, 0x344965, 0, -0.087, 0, 0.06, 0.106, 0.062)
      oval(leg, 0x895440, 0, -0.163, 0.022, 0.07, 0.055, 0.095)
      oval(leg, ivory, 0, -0.202, 0.025, 0.072, 0.022, 0.098)
    })
  )
  const arms = sides.map((s) => {
    const arm = model(person, null, s * 0.137, 0.391, 0, (root) =>
      oval(root, base, 0, -0.06, 0, 0.063, 0.114, 0.055)
    )
    const hand = model(arm, null, 0, -0.161, 0, (root) => oval(root, base, 0, 0, 0, 0.052))
    arm.material = clothes.material
    hand.material = skin.material
    return arm
  })
  person.traverse((node) => (node.castShadow = false))
  return {
    root: person,
    sync(avatar) {
      clothes.material.color.set(colors[avatar.color] ?? colors[0])
      skin.material.color.set(skins[avatar.skin] ?? skins[0])
      const selected = hair[avatar.hair] || hair[0]
      for (const style of hair) style.visible = style === selected
    },
    pose(step, wave, t) {
      legs[0].rotation.x = step * 0.58
      legs[1].rotation.x = -step * 0.58
      arms[0].rotation.z = -(wave ? 2.18 + 0.29 * Math.sin(t * 9) : 0.28)
      arms[1].rotation.z = 0.34 + 0.08 * Math.sin(t * 3)
      arms[0].rotation.x = wave ? 1.21 : -0.41 * step
      arms[0].position.z = wave ? 0.068 : 0
      arms[1].rotation.x = 0.41 * step
    },
  }
}

function makeCat(parent, root) {
  parent.add(root)
  const rig = root.userData.rig
  const { head, eyes, tail, paws, cape, spine } = rig
  return {
    root,
    sync(avatar, outfit) {
      applyCatLook(root, avatar?.catLook)
      dressKitten(root, outfit)
    },
    pose(step, wave, t, delight = 0, options = {}) {
      const greet = wave ? 0.87 + Math.sin(t * 9) * 0.13 : 0
      const smile = options.smile ?? 0
      const breath = options.breath ?? Math.sin(t * 2.7)
      const hug = options.carrot || 0
      spine.position.y = 0.09 + 0.038 * Math.abs(step) + 0.0021 * breath
      head.rotation.z = -0.06 * step + 0.16 * greet + 0.096 * delight + 0.249 * hug
      head.rotation.y = 0.04 * greet - 0.075 * (options.lick || 0)
      eyes.scale.y = 1 - 0.94 * Math.max(smile, delight ** 3, greet, options.blink ?? 0)
      tail.rotation.z = 0.123 * Math.sin(2 * t) + 0.192 * delight
      tail.scale.x = hug > 0.5 ? -1 : 1
      tail.position.x = 0.109 * tail.scale.x
      cape.rotation.y = step * 0.084
      for (const { paw, end, phase, side } of paws) {
        const swing = step * phase
        if (end < 0) {
          paw.position.set(side * 0.063, 0.041 + Math.max(swing, 0) * 0.067, 0.039 + swing * 0.086)
          paw.rotation.x = -Math.max(swing, 0) * 0.614
          if (side < 0) {
            paw.position.y += 0.076 * hug
            paw.position.z += 0.109 * hug
            paw.rotation.x -= 1.124 * hug
          }
        } else {
          paw.position.set(side * 0.083, 0.173 + swing * 0.039, 0.138 - 0.018 * swing)
          paw.rotation.x = 0
        }
      }
      const hand = paws[3].paw
      hand.position.x += 0.134 * greet
      hand.position.y += 0.116 * greet
      hand.position.z += 0.017 * greet
      hand.rotation.x = -1.643 * greet
      poseWardrobe(rig, step, greet + 0.58 * delight, 0, options)
    },
  }
}

// 预览与海港共用一套角色。每个槽位首次出现该形象时才建立关节。
export function createTraveler(parent, kitten = makeKitten) {
  const figure = group(parent, 0, 0, 0)
  let cat, human, active
  return {
    figure,
    sync(avatar, outfit) {
      if (active) active.root.visible = false
      active =
        avatar?.type === 'human'
          ? (human ??= makeHuman(figure))
          : (cat ??= makeCat(figure, kitten(avatar?.catLook)))
      active.root.visible = true
      active.sync(avatar, outfit)
    },
    dispose() {
      if (cat) disposeFur(cat.root)
    },
    pose(step, wave, t, delight = 0, options) {
      active.pose(step, wave, t, delight, options)
    },
  }
}
