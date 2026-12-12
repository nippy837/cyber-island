import { cylinder, group, mesh, oval, ring, tau } from './shapes.js'
import { model, gold, ivory, sides } from './lifeShapes.js'
import * as T from 'three'

const petals = [0xff3960, 0xffac1b, ivory, 0xf3509d]
const leaves = [0x049a63, 0x46c455, 0x9ad72d, 0x11b983]

function blossom(parent, color, x, y, z, size) {
  const bud = group(parent, x, y, z)
  bud.scale.setScalar(size)
  bud.rotation.x = -0.47
  for (let j = 0; j < 5; j++) {
    const a = (j * tau) / 5
    oval(bud, color, 0.51 * Math.sin(a), 0.51 * Math.cos(a), 0, 0.4, 0.56, 0.32, true).rotation.z = -a
  }
  oval(bud, 0xffcd23, 0, 0, 0.31, 0.38, 0.38, 0.24, true)
}

function garland(root) {
  ring(root, 0x259445, 0, 0, 0, 0.19, 0.023)
  for (let i = 0; i < 12; i++) {
    const sprig = group(root, 0, 0, 0, (i * tau) / 12)
    oval(sprig, leaves[i % 4], 0.05, 0.026, 0.2, 0.03, 0.062, 0.018, true).rotation.z = -0.69
    blossom(sprig, petals[i % 4], 0, i % 2 ? 0.019 : -0.003, 0.21, i % 3 ? 0.053 : 0.071)
  }
}

// 两层错开的叶尖绕腰旋转，只给整条裙子设置一个关节。
function skirt(root) {
  cylinder(root, 0x118b50, 0, -0.055, 0, 0.208, 0.268, 0.12, 20)
  for (let i = 0; i < 22; i++) {
    const leaf = group(root, 0, 0, 0, (i * tau) / 22)
    const lower = i % 2
    const blade = oval(
      leaf,
      leaves[i % 4],
      0,
      lower ? -0.082 : -0.062,
      lower ? 0.24 : 0.254,
      0.063,
      lower ? 0.105 : 0.086,
      0.029,
      true,
    )
    blade.rotation.x = lower ? -0.46 : -0.65
    blade.rotation.z = 0.18
  }
  ring(root, 0xffb434, 0, 0, 0, 0.221, 0.016)
  for (let i = -2; i <= 2; i++) {
    blossom(group(root, 0, 0, 0, i * 0.42), petals[(i + 2) % 4], 0, -0.008, 0.241, i === 0 ? 0.059 : 0.047)
  }
}

function scepter(root) {
  cylinder(root, gold, 0, 0.045, 0, 0.02, 0.017, 0.484, 9)
  cylinder(root, 0xb51b49, 0, 0, 0, 0.023, 0.023, 0.158, 9)
  for (const y of [-0.081, 0.081, 0.24]) ring(root, 0xffe178, 0, y, 0, 0.024, 0.009)
  oval(root, gold, 0, -0.2, 0, 0.032)
  cylinder(root, gold, 0, 0.298, 0, 0.09, 0.024, 0.07, 8)
  const jewel = mesh(root, new T.OctahedronGeometry(0.097), 0xf10e3e, 0, 0.381, 0)
  jewel.scale.y = 1.17
  jewel.rotation.y = 0.34
  for (const side of sides) {
    oval(root, gold, side * 0.085, 0.358, 0, 0.018, 0.087, 0.039).rotation.z = -side * 0.45
    oval(root, 0xffe482, side * 0.12, 0.433, 0, 0.023)
  }
  oval(root, 0xffe482, 0, 0.486, 0, 0.028)
  oval(root, ivory, -0.022, 0.405, 0.064, 0.012, 0.023, 0.009).rotation.z = -0.54
}

export function makeWardrobe(cat, head, body) {
  return {
    garland: model(head, null, 0, 0.144, 0, garland),
    skirt: model(body, null, 0, -0.012, -0.027, skirt),
    scepter: model(cat, null, -0.22, 0.226, 0.19, scepter),
  }
}

export function dressKitten(cat, outfit = []) {
  const rig = cat.userData.rig
  for (const id of ['garland', 'crown', 'skirt', 'cape', 'scepter'])
    rig[id].visible = outfit?.includes(id) ?? false
  if (rig.garland.visible) rig.crown.visible = false
}

export function poseWardrobe(rig, stride, raise, sleeping = 0) {
  const { skirt, scepter, paws } = rig
  if (skirt.visible) {
    skirt.rotation.y = 0.13 * stride
    skirt.rotation.z = 0.067 * stride
  }
  if (scepter.visible) {
    const grip = paws[1].paw
    grip.position.set(-0.205, 0.226 + 0.022 * stride + 0.094 * raise - 0.06 * sleeping, 0.171 + 0.097 * sleeping)
    scepter.position.copy(grip.position)
    scepter.position.x -= 0.013
    scepter.rotation.z = 0.32 + 0.083 * stride - 0.14 * raise + 0.32 * sleeping
  } else paws[1].paw.position.x = -0.103
}
