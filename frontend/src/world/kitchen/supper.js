import { MathUtils } from 'three'
import { box, cylinder } from '../shapes.js'
import { station } from '../interior/craft.js'
import { makeCup } from './simmer.js'

export function windowTable(scene) {
  const table = station(scene, 'table', 0.061, -1.511, 0.44, (p) => {
    for (const s of [-1, 1])
      for (const d of [-1, 1]) cylinder(p, 0x9b522c, s * 0.33, 0.38, 0.575 + d * 0.133, 0.04, 0.027, 0.76, 12)
    box(p, 0xb96731, 0, 0.758, 0.575, 0.874, 0.067, 0.46, 0.025)
    box(p, 0xf5b970, 0, 0.791, 0.575, 0.87, 0.025, 0.46, 0.012)
    for (let x = -4; x <= 4; x++)
      for (let z = -3; z <= 3; z++)
        box(
          p,
          x % 2 && z % 2 ? 0xc63e32 : x % 2 || z % 2 ? 0xffa385 : 0xfff6cc,
          x * 0.06,
          0.808,
          0.575 + z * 0.06,
          0.061,
          0.009,
          0.061
        )
  })
  const cup = makeCup(table)
  let decor
  cup.bowl.traverse((o) => {
    if (o.userData.part) o.userData.part = 'room:table'
    if (o.userData.parts) o.userData.parts.fill('room:table')
    o.castShadow = false
  })
  return {
    table,
    recipe(id, items = decor) {
      cup.recipe(id)
      decor = items
    },
    tick(time, progress) {
      const lift =
        MathUtils.smootherstep(progress, 0.43, 1.45) * (1 - MathUtils.smootherstep(progress, 4.95, 5.8))
      const sip = lift * (0.5 + 0.5 * Math.sin(progress * 4.6))
      cup.bowl.position.set(0, 0.808 + 0.203 * lift + 0.026 * sip, 0.575 - 0.145 * lift)
      cup.bowl.rotation.x = -0.37 * sip
      cup.fill(1 - MathUtils.smoothstep(progress, 1.43, 4.99), time, 0.75, 1, decor)
      return lift
    },
  }
}
