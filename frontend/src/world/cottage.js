import * as THREE from 'three'
import { tileColors } from '../home/perks.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Local +Z faces the path. All the parts are static, including the glazing.
export function makeCottage() {
  const house = new THREE.Group()
  const attic = new THREE.Group()
  attic.userData.part = 'attic'
  house.add(attic)
  const paints = new Map()
  const wood = 0x884831,
    oak = 0xbd6d38,
    cream = 0xffefd0,
    plaster = 0xffdc9d
  const teal = 0x217d76,
    glass = 0x458899,
    shadow = 0x5c3830,
    brass = 0xffbd44
  const clay = tileColors[1]

  function add(parent, geometry, color, x, y, z) {
    if (!paints.has(color)) paints.set(color, new THREE.MeshStandardMaterial({ color, roughness: 0.83 }))
    const mesh = new THREE.Mesh(geometry, paints.get(color))
    mesh.position.set(x, y, z)
    mesh.castShadow = mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }

  function box(parent, color, x, y, z, width, height, depth, radius = 0.015) {
    const shape = radius
      ? new RoundedBoxGeometry(width, height, depth, 1, radius)
      : new THREE.BoxGeometry(width, height, depth)
    return add(parent, shape, color, x, y, z)
  }

  function disc(parent, color, x, y, z, radius, depth) {
    const shape = new THREE.CylinderGeometry(radius, radius, depth, 24)
    add(parent, shape, color, x, y, z).rotation.x = Math.PI / 2
  }

  function relief(shape, color, z, depth) {
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 })
    add(house, geo, color, 0, 0, z)
  }

  box(house, 0xb89074, 0, 0.095, 0, 2.51, 0.19, 1.97, 0.04)
  const walls = new THREE.Shape()
  walls.moveTo(-1.22, 0.17)
  walls.lineTo(1.22, 0.17)
  walls.lineTo(1.22, 1.42)
  walls.lineTo(0, 2.445)
  walls.lineTo(-1.22, 1.42)
  relief(walls, plaster, -0.95, 1.9)

  // Each overlapping course of half-round tiles stands slightly proud at its lower lip.
  const pitch = Math.atan(0.84)
  const slope = 1.435 / Math.cos(pitch)
  const tile = new THREE.CylinderGeometry(1, 1, 1, 8, 1, false, 0, Math.PI)
  for (const side of [-1, 1]) {
    const roof = new THREE.Group()
    roof.position.y = 2.445
    roof.rotation.z = -side * pitch
    attic.add(roof)

    box(roof, wood, (side * slope) / 2, 0, 0, slope + 0.03, 0.144, 2.28)
    for (const end of [-1, 1]) {
      box(roof, cream, (side * slope) / 2, 0.006, end * 1.148, slope + 0.06, 0.133, 0.07)
      box(house, wood, side * 1.19, 0.79, end * 0.92, 0.109, 1.26, 0.105)
    }
    for (let row = 0; row < 7; row++) {
      for (let i = 0; i < 10; i++) {
        const color = clay[(i * 7 + row * row + i * row) % clay.length]
        const x = (side * (row + 0.5) * slope) / 7
        const roll = add(roof, tile, color, x, 0.092, (i - 4.5) * 0.236)
        roll.rotation.z = Math.PI / 2 + side * 0.12
        roll.scale.set(0.063, slope / 7 + 0.04, 0.119)
      }
    }
  }
  for (let i = 0; i < 10; i++) {
    disc(attic, clay[(i % 2) + 1], 0, 2.545, (i - 4.5) * 0.237, 0.117, 0.238)
  }

  // Chimney opening at (0.68, 2.68, -0.43).
  box(attic, cream, 0.68, 2.16, -0.43, 0.34, 0.88, 0.345, 0.03)
  box(attic, wood, 0.68, 2.615, -0.43, 0.43, 0.124, 0.43, 0.026)
  box(attic, 0x412927, 0.68, 2.67, -0.43, 0.27, 0.02, 0.26)
  box(attic, 0xd68352, 0.62, 2.37, -0.252, 0.15, 0.077, 0.035)
  box(attic, 0xd68352, 0.74, 2.28, -0.252, 0.115, 0.077, 0.035)

  function arch(radius, color, z) {
    const door = new THREE.Shape()
    door.moveTo(-radius, 0.19)
    door.lineTo(-radius, 0.895)
    door.absarc(0, 0.895, radius, Math.PI, 0, true)
    door.lineTo(radius, 0.19)
    relief(door, color, z, 0.062)
  }
  arch(0.353, wood, 0.94)
  arch(0.292, shadow, 0.957)
  arch(0.269, oak, 0.968)
  for (const x of [-0.17, -0.057, 0.057, 0.17]) {
    const height = 0.69 + Math.sqrt(0.269 ** 2 - x ** 2)
    box(house, 0xa7582f, x, 0.19 + height / 2, 1.032, 0.014, height, 0.008, 0)
  }
  disc(house, brass, 0, 0.911, 1.039, 0.116, 0.034)
  disc(house, glass, 0, 0.911, 1.05, 0.087, 0.026)
  disc(house, shadow, 0.17, 0.586, 1.044, 0.059, 0.039)
  add(house, new THREE.SphereGeometry(0.044, 9, 6), brass, 0.17, 0.59, 1.09)
  box(house, 0xe5b58a, 0, 0.055, 1.14, 0.97, 0.115, 0.48, 0.039)
  box(house, 0xffdfb4, 0, 0.154, 1.09, 0.81, 0.1, 0.305, 0.031)

  disc(attic, wood, 0, 1.72, 0.972, 0.251, 0.071)
  disc(attic, cream, 0, 1.72, 1.01, 0.213, 0.043)
  disc(attic, glass, 0, 1.72, 1.032, 0.176, 0.02)
  box(attic, cream, 0, 1.72, 1.051, 0.036, 0.373, 0.034)
  box(attic, cream, 0, 1.72, 1.051, 0.373, 0.036, 0.034)

  function windowBox(x, z, angle, width) {
    const frame = new THREE.Group()
    frame.position.set(x, 0.819, z)
    frame.rotation.y = angle
    house.add(frame)
    box(frame, wood, 0, 0, 0.02, width + 0.112, 0.635, 0.078)
    box(frame, glass, 0, 0, 0.064, width, 0.526, 0.023)
    box(frame, 0xffbb60, 0, -0.134, 0.079, width, 0.246, 0.01, 0)
    box(frame, cream, 0, 0, 0.087, width, 0.038, 0.036)
    box(frame, cream, 0, 0, 0.087, 0.039, 0.541, 0.036)
    for (const side of [-1, 1]) {
      const shutter = side * (width / 2 + 0.128)
      box(frame, teal, shutter, 0.007, 0.037, 0.128, 0.564, 0.065)
      for (const y of [-0.16, 0.16]) box(frame, 0x41a08b, shutter, y, 0.075, 0.126, 0.046, 0.028)
    }
    box(frame, oak, 0, -0.364, 0.127, width + 0.158, 0.137, 0.199)
    box(frame, wood, 0, -0.302, 0.128, width + 0.19, 0.044, 0.222)
    const count = Math.round((width + 0.1) / 0.1)
    for (let i = 0; i < count; i++) {
      const pos = 0.1 * (i - (count - 1) / 2)
      const leaf = add(frame, new THREE.SphereGeometry(1, 7, 5), i % 2 ? 0x83b52d : 0x47954c, pos, -0.244, 0.167)
      leaf.scale.set(0.075, 0.082, 0.075)
      const petals = [0xff5a39, 0xffcf36, 0xfff6ea]
      add(frame, new THREE.SphereGeometry(0.058, 7, 5), petals[i % 3], pos, -0.22 + (i % 2) * 0.055, 0.211)
    }
  }
  windowBox(-0.78, 0.95, 0, 0.38)
  windowBox(0.78, 0.95, 0, 0.38)
  windowBox(1.22, 0, Math.PI / 2, 0.67)
  windowBox(-1.22, 0, -Math.PI / 2, 0.67)
  return house
}
