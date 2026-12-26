import { randomSequence, tau } from '../shapes.js'
import { paint } from './craft.js'
import { smudge } from './finish.js'

// 窗外的小海湾和岛上同一座灯塔。只有昼夜两张静态底图，窗前的亮光和雪独立运动。
export function bay(night) {
  return paint(896, 560, (c, w) => {
    c.scale(w / 512, w / 512)
    const random = randomSequence(129)
    const oval = (x, y, a, b, fill) => {
      c.fillStyle = fill
      c.beginPath()
      c.ellipse(x, y, a, b, 0, 0, tau)
      c.fill()
    }
    function path(fill, ...vertices) {
      c.beginPath()
      for (const [x, y] of vertices) c.lineTo(x, y)
      c.closePath()
      c.fillStyle = fill
      c.fill()
    }
    const sky = c.createLinearGradient(0, 0, 0, 320)
    const palette = night
      ? ['#101345', '#234384', '#6282ae', '#f2a78b', '#577ea7', '#356190', '#133a5d']
      : ['#2b90d7', '#5bbcee', '#b4ecfc', '#fff7c9', '#5dc8d8', '#46acc8', '#177493']
    ;[0, 0.338, 0.54, 0.618, 0.621, 0.716, 1].forEach((stop, i) => sky.addColorStop(stop, palette[i]))
    c.fillStyle = sky
    c.fillRect(0, 0, 512, 320)
    if (night) {
      for (let i = 0; i < 178; i++) {
        const x = random() * 512,
          y = random() * 182,
          r = random() ** 3 * 1.5 + 0.32
        oval(x, y, r, r, '#e7faffc1')
        if (i % 24 === 0) {
          smudge(c, x, y, 12, 12, '#d8f3ff9a')
          path(
            '#fff7d2',
            [x, y - 5],
            [x + 1, y - 1],
            [x + 4, y],
            [x + 1, y + 1],
            [x, y + 5],
            [x - 1, y + 1],
            [x - 4, y],
            [x - 1, y - 1]
          )
        }
      }
    }
    smudge(c, 337, 127, 121, 121, '#ffedaf81')
    smudge(c, 337, 127, 58, 58, '#fff7c7d6')
    oval(337, 127, 27, 27, '#fff8cf')
    if (night) {
      oval(325, 126, 5, 5, '#f3d9ab75')
      oval(332, 138, 3, 3, '#f3d9ab75')
      oval(350, 119, 7, 7, '#f3d9ab75')
    }
    for (const [x, y] of [
      [192, 93],
      [46, 136],
      [369, 167],
      [321, 151],
    ]) {
      for (let i = 0; i < 6; i++)
        oval(
          x + i * 12,
          y - random() * 3,
          8 + random() * 12,
          1 + random() * 4,
          night ? '#c5c9f13c' : '#ffffffad'
        )
    }
    for (let i = 0; i < 310; i++) {
      const x = random() * 510,
        y = 202 + random() * 119
      oval(x, y, random() * 10 + 1, random() * 0.91 + 0.3, night ? '#9fccf080' : '#e2ffff9f')
    }
    for (let i = 0; i < 52; i++) {
      oval(
        337 + (random() - 0.5) * (18 + i * 0.95),
        199 + i * 2.25,
        random() * 19 + 3,
        1.03,
        night ? '#ffe29fab' : '#fff1b1c7'
      )
    }
    for (const [x, y, r, color] of [
      [101, 199, 166, night ? '#435880' : '#458aa7'],
      [480, 204, 121, night ? '#2d4b71' : '#3793a0'],
      [35, 241, 186, night ? '#203954' : '#16776e'],
      [527, 261, 124, night ? '#132e4c' : '#11655d'],
    ]) {
      oval(x, y, r, 14, color)
      for (let i = 0; i < 33; i++) {
        const dx = x + (random() - 0.5) * r * 1.75
        const h = 9 + random() * (40 + 18 * Math.cos(dx * 0.05))
        const base = y - 9
        for (let j = 0; j < 3; j++) {
          const width = h * (0.27 - j * 0.043)
          const top = base - h * (0.51 + 0.232 * j)
          path(color, [dx, top], [dx - width, base - h * j * 0.21], [dx + width, base - h * j * 0.21])
        }
      }
    }
    for (const [x, y] of [
      [89, 233],
      [191, 238],
      [203, 243],
      [418, 249],
      [435, 244],
    ]) {
      c.fillStyle = night ? '#3a425d' : '#ffeac4'
      c.fillRect(x - 6, y - 11, 12, 12)
      c.fillStyle = night ? '#ffca63' : '#285d76'
      c.fillRect(x - 3, y - 7, 3, 6)
      c.fillRect(x + 1, y - 7, 3, 4)
      path('#b9473f', [x - 9, y - 10], [x, y - 17], [x + 9, y - 10])
      if (night) smudge(c, x, y - 4, 18, 15, '#ffb03e87')
    }
    // 灯塔的斜墙、灯室、栏杆和朝海面的反光。
    oval(153, 243, 47, 7, night ? '#162940' : '#1e6056')
    for (let i = 0; i < 5; i++) {
      const z = 241 - i * 18,
        r = 19 - i * 1.4
      path(
        i % 2 ? '#e6513d' : '#ffedd2',
        [157 - r, z],
        [157 - r + 1, z - 19],
        [157 + r - 1, z - 19],
        [157 + r, z]
      )
    }
    path('#25274d66', [146, 151], [138, 241], [153, 241], [155, 151])
    c.fillStyle = '#223249'
    c.fillRect(153, 222, 8, 18)
    c.fillRect(155, 192, 5, 8)
    c.fillRect(139, 147, 36, 6)
    c.fillRect(137, 139, 40, 2)
    for (let i = -2; i <= 2; i++) c.fillRect(156 + 9 * i, 139, 2, 12)
    c.fillRect(145, 123, 24, 24)
    c.fillStyle = '#ffdd75'
    c.fillRect(148, 125, 18, 14)
    c.fillStyle = '#21334d'
    c.fillRect(156, 104, 2, 13)
    path('#da493c', [139, 124], [157, 111], [175, 124])
    if (night) {
      const beam = c.createLinearGradient(25, 128, 157, 132)
      beam.addColorStop(0, '#ffe49c00')
      beam.addColorStop(1, '#ffe49cbd')
      path(beam, [18, 93], [157, 128], [157, 137], [18, 151])
      smudge(c, 157, 132, 48, 48, '#ffbd4ebd')
      oval(157, 132, 5, 5, '#fff6ce')
    }
    // 窗玻璃边缘收暗，留下极淡的反射。
    const edge = c.createRadialGradient(256, 134, 75, 256, 145, 281)
    edge.addColorStop(0, '#06162d00')
    edge.addColorStop(0.73, '#07183216')
    edge.addColorStop(1, '#07183288')
    c.fillStyle = edge
    c.fillRect(0, 0, 512, 320)
    path('#f4fbff10', [63, 0], [90, 0], [229, 320], [196, 320])
    path('#f4fbff12', [331, 0], [341, 0], [479, 320], [469, 320])
  })
}
