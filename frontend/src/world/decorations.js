import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const ivory = 0xfff5d9,
  red = 0xff5b43,
  gold = 0xffb522,
  teal = 0x158c90
const timber = 0x894737,
  oak = 0xc8793c,
  night = 0x254558

function part(group, shape, color, x, y, z) {
  const mesh = new THREE.Mesh(shape, new THREE.MeshStandardMaterial({ color }))
  mesh.position.set(x, y, z)
  mesh.castShadow = mesh.receiveShadow = true
  group.add(mesh)
  return mesh
}

function plank(group, color, x, y, z, w, h, d, r = 0.012) {
  return part(group, new RoundedBoxGeometry(w, h, d, 1, r), color, x, y, z)
}

function drum(group, color, x, y, z, top, base, height) {
  return part(group, new THREE.CylinderGeometry(top, base, height, 20), color, x, y, z)
}

function ball(group, color, x, y, z, radius) {
  return part(group, new THREE.SphereGeometry(radius, 16, 12), color, x, y, z)
}

function rod(group, color, a, b, radius) {
  const start = new THREE.Vector3(...a)
  const end = new THREE.Vector3(...b)
  const mid = start.clone().lerp(end, 0.5)
  const mesh = drum(group, color, mid.x, mid.y, mid.z, radius, radius, start.distanceTo(end))
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.sub(start).normalize())
}

function panel(group, color, points, z, depth) {
  const outline = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
  const shape = new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false })
  return part(group, shape, color, 0, 0, z)
}

function tent(group) {
  plank(group, timber, 0, 0.042, 0, 1.31, 0.084, 1.09)
  panel(
    group,
    0xffca80,
    [
      [-0.65, 0.075],
      [0, 0.983],
      [0.65, 0.075],
    ],
    -0.53,
    1.06,
  )
  panel(
    group,
    0x663b36,
    [
      [-0.389, 0.08],
      [0, 0.855],
      [0.389, 0.08],
    ],
    0.532,
    0.01,
  )
  plank(group, 0xf8a437, 0, 0.123, 0.545, 0.642, 0.081, 0.105)
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const sheet = plank(group, i % 2 ? ivory : red, sign * 0.33, 0.529, (i - 3) * 0.164, 0.058, 1.141, 0.165)
      sheet.rotation.z = sign * 0.625
    }
    rod(group, ivory, [sign * 0.379, 0.105, 0.545], [0, 0.849, 0.545], 0.038)
    rod(group, oak, [sign * 0.629, 0.025, 0.58], [-sign * 0.057, 1.038, 0.58], 0.026)
  }
  rod(group, timber, [0, 0.981, -0.582], [0, 0.981, 0.626], 0.032)
}

function balloons(group) {
  drum(group, oak, 0, 0.154, 0, 0.054, 0.078, 0.308)
  drum(group, gold, 0, 0.235, 0, 0.072, 0.072, 0.075)
  const bunch = [
    [red, -0.067, 2.263, -0.11],
    [gold, 0.297, 1.925, -0.036],
    [0x30bede, -0.36, 1.851, -0.008],
    [0xff849a, 0.006, 1.692, 0.305],
  ]
  for (const [color, x, y, z] of bunch) {
    const balloon = new THREE.Group()
    balloon.position.set(x, y - 0.345, z)
    balloon.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 1, 0),
      new THREE.Vector3(x, y - 0.58, z).normalize(),
    )
    group.add(balloon)
    rod(group, ivory, [0, 0.235, 0], balloon.position.toArray(), 0.012)
    drum(balloon, color, 0, 0, 0, 0.025, 0.055, 0.073)
    const bulb = ball(balloon, color, 0, 0.337, 0, 0.275)
    const p = bulb.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      const taper = 1 + p.getY(i) * 0.78
      p.setXYZ(i, p.getX(i) * taper, p.getY(i) * 1.24, p.getZ(i) * taper)
    }
    bulb.geometry.computeVertexNormals()
    ball(balloon, ivory, -0.127, 0.538, 0.211, 0.042).scale.y = 1.51
  }
}

function windmill(group) {
  drum(group, timber, 0, 0.076, 0, 0.429, 0.46, 0.152)
  drum(group, ivory, 0, 0.822, 0, 0.285, 0.41, 1.39)
  drum(group, oak, 0, 0.68, 0, 0.404, 0.414, 0.066)
  drum(group, timber, 0, 1.524, 0, 0.398, 0.389, 0.087)
  drum(group, teal, 0, 1.789, 0, 0.025, 0.439, 0.489)
  ball(group, gold, 0, 2.05, 0, 0.069)
  plank(group, oak, 0, 0.26, 0.398, 0.228, 0.402, 0.065, 0.03)
  drum(group, oak, 0, 0.46, 0.398, 0.114, 0.114, 0.065).rotation.x = Math.PI / 2
  ball(group, gold, 0.052, 0.318, 0.434, 0.028)
  for (const angle of [0, Math.PI / 2, -Math.PI / 2, Math.PI]) {
    const frame = new THREE.Group()
    group.add(frame)
    frame.rotation.y = angle
    plank(frame, timber, 0, 1.003, 0.334, 0.178, 0.234, 0.043)
    plank(frame, night, 0, 1.003, 0.355, 0.123, 0.181, 0.021)
  }
  const rotor = new THREE.Group()
  rotor.name = 'rotor'
  rotor.position.set(0, 1.415, 0.485)
  group.add(rotor)
  for (let i = 0; i < 4; i++) {
    const wing = new THREE.Group()
    wing.rotation.z = ((i + 0.5) * Math.PI) / 2
    rotor.add(wing)
    plank(wing, timber, 0, 0.402, 0, 0.055, 0.805, 0.065)
    plank(wing, oak, 0.077, 0.528, -0.012, 0.176, 0.536, 0.044)
    plank(wing, ivory, 0.084, 0.528, 0.015, 0.113, 0.482, 0.027)
    for (const y of [0.428, 0.615]) plank(wing, oak, 0.085, y, 0.032, 0.137, 0.022, 0.017)
  }
  drum(rotor, timber, 0, 0, -0.068, 0.109, 0.109, 0.327).rotation.x = Math.PI / 2
  ball(rotor, gold, 0, 0, 0.092, 0.083)
}

function boat(group) {
  // Elliptical hull, a thin painted stripe and a recessed wooden deck.
  drum(group, teal, 0, 0.012, 0, 0.767, 0.648, 0.132).scale.z = 0.425
  drum(group, ivory, 0, 0.152, 0, 0.876, 0.759, 0.163).scale.z = 0.425
  drum(group, gold, 0, 0.24, 0, 0.907, 0.873, 0.067).scale.z = 0.425
  drum(group, 0xe9a659, 0, 0.269, 0, 0.811, 0.799, 0.035).scale.z = 0.397
  plank(group, ivory, -0.35, 0.353, 0, 0.336, 0.151, 0.349, 0.045)
  plank(group, teal, -0.35, 0.429, 0, 0.351, 0.051, 0.364)
  for (const x of [-0.439, -0.289])
    drum(group, night, x, 0.353, 0.176, 0.037, 0.037, 0.024).rotation.x = Math.PI / 2
  drum(group, timber, 0.08, 1.122, 0, 0.023, 0.041, 1.677)
  ball(group, gold, 0.08, 1.976, 0, 0.043)
  panel(
    group,
    red,
    [
      [0.08, 1.961],
      [-0.354, 1.85],
      [0.08, 1.763],
    ],
    -0.013,
    0.026,
  )
  rod(group, timber, [-0.743, 0.57, 0.02], [0.103, 0.57, 0.02], 0.027)
  // Billow both sails along the Z axis, keeping their head and foot fastened.
  for (const [x, edge, top, bottom, color] of [
    [0.026, -0.712, 1.742, 0.588, ivory],
    [0.153, 0.797, 1.599, 0.457, gold],
  ]) {
    const sail = new THREE.PlaneGeometry(1, 1, 8, 10)
    const p = sail.attributes.position
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) + 0.5,
        v = p.getY(i) + 0.5
      const belly = Math.sin(v * Math.PI)
      p.setXYZ(
        i,
        x + (edge - x) * u * (1 - v + 0.105 * belly),
        bottom + (top - bottom) * v,
        0.04 + 0.178 * u * belly,
      )
    }
    sail.computeVertexNormals()
    part(group, sail, color, 0, 0, 0).material.side = THREE.DoubleSide
  }
}

export function makeDecoration(id) {
  const group = new THREE.Group()
  const build = { tent, balloons, windmill, boat }[id]
  build(group)
  return group
}
