import * as T from 'three'
import { model, sides } from '../lifeShapes.js'
import { box, cylinder, group, partGroup, oval, ring } from '../shapes.js'
import { plush, trim } from '../tailoring.js'
import { finish } from '../interior/finish.js'
import { spray } from './simmer.js'

const { cos, sin, PI } = Math
const { smoothstep: step, lerp } = T.MathUtils
const WATER = 0xbcefff
const COUNT = 7
const carrotX = (i) => 0.168 - 0.056 * i
const chopTime = (i) => 7.82 + i * 0.534
const rad = (i) => 0.024 + 0.049 * Math.sqrt(i / COUNT)

function segment(root, i) {
  const r = i ? rad(i) : 0.011,
    R = rad(i + 1)
  return model(root, 'board', 0, 0, 0, (p) => {
    cylinder(p, 0xec6a0f, 0, 0, 0, r, R, 0.056, 28)
    for (const side of sides) {
      const radius = side > 0 ? r : R
      cylinder(p, 0xff9723, 0, side * 0.028, 0, 0.937 * radius, 0.937 * radius, 0.0014, 28)
      cylinder(p, 0xff7916, 0, side * 0.029, 0, 0.51 * radius, 0.51 * radius, 0.001, 18)
    }
    ring(p, 0xe2660c, 0, -0.011, 0, lerp(r, R, 0.71), 0.0013)
  })
}
function greens(p) {
  for (let i = 0; i < 7; i++) {
    const d = sin(i * 5.7)
    const y = 0.102 * cos(i * 4.33),
      z = 0.088 * sin(i * 4.33)
    trim(p, 0x84af20, 0.005, [
      [0, 0, 0],
      [-0.06, 0.33 * y, 0.33 * z],
      [-0.118, y, z],
    ])
    const leaf = plush(p, i % 2 ? 0x579526 : 0x8eb72c, -0.121, y, z, 0.065 + 0.02 * d, 0.022, 0.012)
    leaf.rotation.set(i * 0.91, z * 5, -y * 6, 'YZX')
  }
}
function knife(p) {
  box(p, 0xa4b4b9, 0, 0.052, 0.034, 0.026, 0.089, 0.225, 0.012)
  box(p, 0xf0f8e8, 0, 0.008, 0.034, 0.008, 0.012, 0.208, 0.004)
  box(p, 0x975226, 0, 0.084, -0.142, 0.043, 0.046, 0.167, 0.021)
  for (const z of [-0.11, -0.174]) oval(p, 0xffcd63, 0, 0.085, z, 0.023, 0.007, 0.007)
}

export function prep(root) {
  const carrot = partGroup(root, 'board')
  const leafy = model(carrot, 'board', -0.193, 0, 0, greens)
  const dirt = model(carrot, 'sink', 0, 0, 0, (p) => {
    for (let i = 0; i < 21; i++) {
      const a = i * 13.783,
        r = rad(i * 0.312)
      oval(p, 0x804627, 0.17 - 0.0167 * i, r * sin(a), r * cos(a), 0.011, 0.008, 0.012, true)
    }
  })
  const slices = Array.from({ length: COUNT }, (_, i) => segment(root, i))
  const boardKnife = model(root, 'board', 0, 0, 0, knife)
  const water = new T.Mesh(
    new T.CylinderGeometry(0.015, 0.021, 1, 12),
    new T.MeshPhongMaterial({ color: WATER, transparent: true, opacity: 0.61, depthWrite: false })
  )
  root.add(water)
  const droplets = spray(root, -1.32, 0.755, 0.63)
  const platter = model(root, 'board', 0, 0, 0, (p) => {
    cylinder(p, 0x4d9585, 0, 0.035, 0, 0.158, 0.122, 0.07, 32)
    ring(p, 0xfff1d7, 0, 0.069, 0, 0.157, 0.009)
    cylinder(p, 0xfff1d7, 0, 0.07, 0, 0.153, 0.153, 0.005, 32)
  })
  const point = new T.Vector3()
  const chop = (t, i) => step(t, chopTime(i) - 0.03, chopTime(i) + 0.333)
  return (t, grip) => {
    const take = step(t, 0.62, 1.62),
      wash = step(t, 2.03, 3.23),
      stop = step(t, 5.7, 6.19)
    const move = step(t, 5.94, 7.19)
    const running = step(t, 3.08, 3.38) * (1 - stop)
    const roll = sin(6 * t) * running
    water.visible = running > 0
    water.scale.y = 0.362 * running
    water.position.set(-1.32, 1.09 - water.scale.y * 0.5, 0.63)
    droplets(t, running)
    carrot.visible = t >= 0 && t < 11.84
    dirt.scale.setScalar(0.001 + 1 - step(t, 3.68, 5.65))
    dirt.visible = t < 5.65
    leafy.scale.setScalar(1 - step(t, 10.9, 11.51))
    carrot.position.set(
      -1.99 + 0.426 * take + 0.244 * wash + 0.92 * move + 0.019 * roll,
      0.839 + 0.117 * take - 0.19 * wash + 0.014 * roll + 0.19 * sin(move * PI) + 0.01 * move,
      0.6 - 0.106 * sin(take * PI) + 0.03 * wash + 0.008 * move
    )
    carrot.rotation.set(
      0.341 * roll,
      0.163 * roll,
      (1 - wash) * (0.39 + 0.103 * sin(t * 7)) - 0.086 * move
    )
    if (carrot.visible) {
      for (const side of sides) {
        point
          .set(side * 0.126, -0.01, -0.05)
          .applyEuler(carrot.rotation)
          .add(carrot.position)
        grip(
          side,
          point.x,
          point.y,
          point.z,
          step(t, 0.04, 0.68) * (1 - step(t, side < 0 ? 9.31 : 7.02, side < 0 ? 9.86 : 7.51))
        )
      }
    }
    const scoop = step(t, 11.28, 12.19),
      carry = step(t, 12.05, 13.65),
      tilt = step(t, 13.3, 14.06) * (1 - step(t, 14.39, 14.96))
    const lift = step(t, 11.61, 12.36)
    platter.visible = t > 11.24 && t < 15.04
    platter.position.set(
      -0.374 + 0.895 * carry,
      0.724 + 0.185 * lift + 0.248 * carry - 0.045 * tilt,
      0.715 - 0.214 * lift + 0.02 * tilt
    )
    platter.rotation.z = -tilt * 1.18
    const hold = scoop * (1 - step(t, 14.39, 15.04))
    platter.scale.setScalar(Math.max(0.001, hold))
    if (platter.visible) {
      for (const side of sides) {
        point
          .set(side * 0.157, 0.059, -0.064)
          .applyEuler(platter.rotation)
          .add(platter.position)
        grip(side, point.x, point.y, point.z, hold)
      }
    }
    const knifeIn = step(t, 7.09, 7.56) * (1 - step(t, 11.22, 11.68))
    boardKnife.visible = knifeIn > 0
    if (boardKnife.visible) {
      const cutIndex = (t - chopTime(0)) / 0.534
      const up = sin(cutIndex * PI) ** 2
      const x = -0.4 + carrotX(T.MathUtils.clamp(cutIndex, 0, COUNT - 1)) - 0.028
      boardKnife.position.set(x, 0.715 + 0.158 * up, 0.624)
      boardKnife.rotation.x = 0.146 * up
      boardKnife.scale.setScalar(knifeIn)
      grip(1, x, 0.802 + 0.168 * up, 0.487, knifeIn)
    }
    for (const [i, item] of slices.entries()) {
      item.visible = t >= 0
      if (!item.visible) continue
      const cut = chop(t, i)
      const drop = step(t, 13.52 + i * 0.113, 13.99 + i * 0.113)
      const a = i * 2.4 - 0.63 * Math.min(t, 23)
      point.set(carrotX(i), 0, 0).applyEuler(carrot.rotation).add(carrot.position)
      item.position.set(
        lerp(point.x, -0.4 + carrotX(i) + 0.043, cut),
        lerp(point.y, 0.744 + 0.04 * sin(cut * PI), cut),
        lerp(point.z, 0.701 + 0.046 * sin(i * 2.5), cut)
      )
      point
        .set(0.074 * cos(i * 2.38), 0.096 + i * 0.009, 0.074 * sin(i * 2.38))
        .applyEuler(platter.rotation)
        .add(platter.position)
      point.y += sin(scoop * PI) * 0.123
      item.position.lerp(point, scoop)
      point.set(
        0.72 + 0.142 * sin(a),
        0.928 + 0.006 * cos(t * 6 + i) - 0.052 * step(t, 27, 29),
        0.51 + 0.142 * cos(a)
      )
      item.position.lerp(point, drop)
      item.rotation.set(
        carrot.rotation.x * (1 - cut) + 0.146 * sin(t * 2.15 + i) * drop,
        0,
        -PI * 0.5 * (1 - cut) + 0.079 * sin(i + 2 * t) * drop + platter.rotation.z * (1 - drop)
      )
      item.scale.setScalar(1 - 0.35 * drop)
      item.material.color.setRGB(1, 1 - 0.118 * drop, 1 - 0.083 * drop)
    }
  }
}

export function woodenSpoon(root) {
  return finish(
    root,
    model(root, 'stove', 0, 0, 0, (p) => {
      plush(p, 0x9c5323, 0, 0, 0, 0.059, 0.077, 0.024)
      plush(p, 0xda8634, 0, 0, 0.012, 0.049, 0.062, 0.018)
      cylinder(p, 0xad5c26, 0, 0.278, 0, 0.022, 0.014, 0.443, 18)
      plush(p, 0xbc6e2a, 0, 0.496, 0, 0.022, 0.03, 0.022)
      ring(p, 0xde8e46, 0, 0.465, 0, 0.022, 0.002)
    })
  )
}
