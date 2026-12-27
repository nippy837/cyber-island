import { gloss } from '../catDetails.js'
import { model, sides } from '../lifeShapes.js'
import { group } from '../shapes.js'
import { fabric, plush, sample, trim } from '../tailoring.js'
import { styles, faceZ } from './guestCoat.js'

const cocoa = 0x512c1d
const { sin, cos, PI } = Math
export function expression(head, shape) {
  const bird = shape === styles.penguin,
    bear = shape === styles.bear
  const z = (x, y) => faceZ(shape, x, y)
  const eyes = model(head, null, 0, 0, 0, (p) => {
    for (const side of sides) {
      const x = side * shape.eye
      const pupil = group(p, x, 0, z(x, 0) + 0.001, side * 0.298)
      plush(pupil, bear ? 0x42261a : 0x492c20, 0, 0, 0, bird ? 0.015 : 0.018, bird ? 0.023 : 0.021, 0.011)
      plush(pupil, 0xffefd4, -0.0034, 0.0077, 0.01, 0.00358, 0.00366, 0.00183)
    }
  })
  gloss(eyes, 'eye')
  const lids = model(head, null, 0, 0, 0, (p) => {
    for (const side of sides) {
      trim(
        p,
        cocoa,
        bear ? 0.0061 : 0.0046,
        sample(14, (u) => {
          const x = side * shape.eye + (u - 0.5) * (bear ? 0.082 : 0.052),
            y = 0.001 + 0.017 * sin(PI * u)
          return [x, y, z(x, y) + 0.0024]
        })
      )
    }
  })
  gloss(lids, 'oval')
  if (bird)
    model(head, null, 0, 0, 0, (p) => {
      for (const side of sides)
        for (let k = 0; k < 2; k++) {
          trim(
            p,
            0xfe9070,
            0.0046,
            sample(4, (u) => {
              const x = side * (0.132 + 0.023 * k - 0.012 * u),
                y = -0.044 + 0.022 * u + 0.004 * k
              return [x, y, z(x, y) + 0.0023]
            })
          )
        }
    })
  const mouth = group(head, 0, bear ? -0.023 : -0.021, z(0, -0.021))
  if (bird) {
    model(mouth, null, 0, 0, 0, (p) => {
      plush(p, 0xffae2f, 0, 0.003, 0.008, 0.033, 0.019, 0.023)
      plush(p, 0xffa434, 0, -0.008, 0.008, 0.03, 0.011, 0.018)
      trim(
        p,
        0xb96019,
        0.0026,
        sample(14, (u) => {
          const x = (u - 0.5) * 0.045
          return [x, -0.003 - 0.0055 * sin(PI * u), 0.027 + 0.002 * sin(PI * u) - 0.007 * (2 * u - 1) ** 2]
        })
      )
    })
  } else {
    if (bear) {
      const nose = model(head, null, 0, mouth.position.y, mouth.position.z, (p) => {
        fabric(p, 0x59301d, 22, 12, (u, v) => {
          const a = u * 2 * PI,
            r = sin(v * PI),
            h = -cos(v * PI)
          return [0.016 * r * sin(a) * (1 + 0.36 * h), 0.007 + 0.011 * h, 0.003 + 0.011 * cos(a) * r]
        })
        trim(p, cocoa, 0.0029, [
          [0, 0.004, 0.004],
          [0, -0.007, 0.002],
        ])
      })
      gloss(nose, 'eye')
    }
    const lips = model(mouth, null, 0, 0, 0, (p) => {
      for (const side of sides) {
        trim(
          p,
          cocoa,
          0.00354,
          sample(14, (u) => {
            const x = side * (bear ? 0.033 : 0.027) * (0.5 - 0.5 * cos(PI * u))
            const y = (bear ? -0.006 : 0) - 0.013 * sin(PI * u)
            return [x, y, z(x, mouth.position.y + y) - mouth.position.z + 0.0022]
          })
        )
      }
    })
    gloss(lips, 'oval')
  }
  const y = bear ? -0.038 : bird ? -0.027 : -0.031
  const puff = model(head, null, 0, y, z(0, y) + (bird ? 0.032 : 0.002), (p) =>
    plush(p, bird ? 0xba5e19 : cocoa, 0, 0, 0, 0.008, 0.009, 0.004)
  )
  return { eyes, lids, mouth, puff }
}
