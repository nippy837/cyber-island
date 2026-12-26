import * as T from 'three'
import { randomSequence, tau } from '../shapes.js'

// 纹理随房间释放，房内多个木制家具只共用一张小贴图。纤维写入 mipmap，远处不闪烁。
const swatches = new WeakMap()

function pattern(scene, cloth) {
  if (!swatches.has(scene)) swatches.set(scene, new Map())
  const cache = swatches.get(scene)
  if (!cache.has(cloth)) {
    const size = cloth ? 128 : 256
    const values = new Uint8Array(size * size * 4)
    const random = randomSequence(2409)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = (x * tau) / size,
          v = (y * tau) / size
        // 经纬线交错抬起。木纹在结疤附近弯曲，避免笔直的塑料条纹。
        const ring = Math.sin(v * 18 + Math.sin(2 * u + v) * 0.7 + 1.3 * Math.sin(3 * v - u))
        const warp = (((x + 2) >> 2) + ((y + 2) >> 2)) % 2
        const lightness = cloth
          ? 225 + 22 * Math.cos(((warp ? x : y) * Math.PI) / 2) + (random() - 0.5) * 31
          : 235 +
            ring * 7 +
            Math.cos(v * 43 + 3.3 * ring) * 5 +
            8 * Math.cos(v * 5 + Math.cos(u)) +
            12 * (random() - 0.5)
        const j = (y * size + x) * 4
        values[j] = values[j + 1] = values[j + 2] = Math.min(255, lightness)
        values[j + 3] = 255
      }
    }
    const map = new T.DataTexture(values, size, size)
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.generateMipmaps = true
    map.minFilter = T.LinearMipmapLinearFilter
    map.magFilter = T.LinearFilter
    map.anisotropy = 2
    map.needsUpdate = true
    cache.set(cloth, map)
  }
  return cache.get(cloth)
}

// 合批后使用家具坐标铺纹理，移动镜头纹理不会游移。模型的原色作为染色。
export function finish(scene, piece, cloth = false, weave = 1.9) {
  const { position, normal, color } = piece.geometry.attributes
  const uv = new T.BufferAttribute(new Float32Array(position.count * 2), 2)
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i)
    if (cloth) uv.setXY(i, (x + 0.38 * z) * weave, (y + z) * weave)
    else uv.setXY(i, x + 0.35 * z + 0.3 * y, y + 0.77 * z)
    const light = (cloth ? 1.17 : 1.09) * (1 - Math.max(0, -normal.getY(i)) * 0.29)
    color.setXYZ(i, color.getX(i) * light, color.getY(i) * light, color.getZ(i) * light)
  }
  piece.geometry.setAttribute('uv', uv)
  piece.material.map = pattern(scene, cloth)
  return piece
}

// 水平面和墙纸上的局部接触暗部一起烘进贴图，不另增加灯光或投影面。
export function smudge(c, x, y, w, h, color = '#351e1b95', angle = 0) {
  c.save()
  c.translate(x, y)
  if (angle) c.rotate(angle)
  c.scale(w, h)
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  c.fillStyle = g
  c.fillRect(-1, -1, 2, 2)
  c.restore()
}
