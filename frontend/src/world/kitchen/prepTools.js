import * as T from 'three'
import { model, sides } from '../lifeShapes.js'
import { partGroup, mesh, oval, cylinder, ring, tau, box } from '../shapes.js'
import { finish } from '../interior/finish.js'
import { produceSize, skinPoint } from './produceShape.js'

function turn(p, color, points, detail = 32) {
  const geo = new T.LatheGeometry(
    points.map(([x, y]) => new T.Vector2(x, y)),
    detail
  )
  return mesh(p, geo, color, 0, 0, 0)
}
function glaze(item, specular = 0x806b4b) {
  item.material.dispose()
  item.material = new T.MeshPhongMaterial({ vertexColors: true, side: T.DoubleSide, specular, shininess: 52 })
  return item
}

export function knife(root) {
  const blade = partGroup(root, 'board')
  blade.name = 'cook:knife'
  const steel = new T.Shape()
  steel.moveTo(-0.162, 0)
  steel.lineTo(0.073, 0)
  steel.quadraticCurveTo(0.168, 0, 0.187, 0.095)
  steel.quadraticCurveTo(0.184, 0.108, 0.169, 0.108)
  steel.lineTo(-0.161, 0.108)
  steel.quadraticCurveTo(-0.169, 0.107, -0.169, 0.092)
  steel.lineTo(-0.169, 0.007)
  steel.closePath()
  const metal = glaze(
    model(blade, 'board', 0, 0.002, 0, (p) => {
      const geo = new T.ExtrudeGeometry(steel, {
        depth: 0.013,
        bevelSize: 0.0015,
        bevelThickness: 0.0015,
        bevelSegments: 2,
        curveSegments: 9,
      })
      geo.translate(0, 0, -0.0065).rotateY(-Math.PI / 2)
      const { position } = geo.attributes
      const color = new T.BufferAttribute(new Float32Array(position.count * 3), 3)
      for (let i = 0; i < position.count; ++i) {
        const y = position.getY(i),
          z = position.getZ(i)
        const f = y < 0.001 ? 1.17 : 0.621 + 1.74 * y + 0.106 * Math.cos(z * 25 + y * 11)
        color.setXYZ(i, 0.81 * f, 0.91 * f, f)
      }
      geo.setAttribute('color', color)
      mesh(p, geo, 0xd6e8f2, 0, 0, 0)
      cylinder(p, 0xd6b279, 0, 0.084, -0.179, 0.023, 0.023, 0.026, 24).rotation.x = Math.PI / 2
      for (const s of sides) {
        oval(p, 0xffc572, s * 0.021, 0.084, -0.224, 0.0025, 0.005, 0.005)
        oval(p, 0xffc572, s * 0.021, 0.084, -0.305, 0.0025, 0.005, 0.005)
      }
    }),
    0x888d91
  )
  metal.material.shininess = 22
  // 侧光随刀面法线移动。出刃处亮、刀背暗，平放时也能读出磨口。
  metal.material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 blade;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nblade=position;')
    shader.fragmentShader =
      'varying vec3 blade;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      if(blade.z>-.17) {
        float edge=1.-smoothstep(.005,.010,blade.y);
        float offset=blade.z+blade.y*.68+normal.y*.12-normal.x*.071;
        float stripe=exp(-270.*offset*offset)+.7*exp(-1200.*pow(abs(offset-.075),2.));
        float grain=sin(760.*blade.y+sin(80.*blade.z))*.013;
        outgoingLight*=vec3(.82,.915,1.02)*(.72+.31*smoothstep(.013,.096,blade.y)+grain);
        outgoingLight+=vec3(.84,.91,1.)*(.28*stripe+.54*edge);
      }
      #include <opaque_fragment>
      `
      )
  }
  finish(
    root,
    model(blade, 'board', 0, 0.084, -0.183, (p) => {
      turn(
        p,
        0x864522,
        [
          [0, 0],
          [0.019, 0],
          [0.022, 0.014],
          [0.023, 0.061],
          [0.022, 0.125],
          [0.025, 0.156],
          [0.022, 0.166],
          [0.017, 0.17],
          [0, 0.17],
        ],
        21
      ).rotation.x = -Math.PI / 2
    })
  )
  return blade
}

// 引导线附着在刀下的那一块上，几何坐标与实际切面共用同一套采样。
export function cutGuide(root) {
  const geo = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array(8 * 4 * 3), 3)
  const ids = []
  for (let i = 0; i < 32; i += 4) ids.push(i, i + 1, i + 2, i + 2, i + 1, i + 3)
  geo.setIndex(ids)
  geo.setAttribute('position', positions)
  const guide = new T.Mesh(
    geo,
    new T.MeshBasicMaterial({
      color: 0xfffee7,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    })
  )
  guide.raycast = () => {}
  guide.name = 'cook:cut-line'
  guide.frustumCulled = false
  guide.visible = false
  root.add(guide)
  // 刀身从俯视方向容易遮住表皮线，在砧板上接出短短两段同方向的引导。
  const marks = new T.InstancedMesh(new T.PlaneGeometry(0.003, 0.013), guide.material, 8)
  const stamp = new T.Object3D()
  stamp.rotation.x = -Math.PI / 2
  for (let i = 0; i < 8; i++) {
    stamp.position.z = (i < 4 ? -1 : 1) * (0.094 + (i % 4) * 0.025)
    stamp.updateMatrix()
    marks.setMatrixAt(i, stamp.matrix)
  }
  marks.raycast = () => {}
  root.add(marks)
  const point = new T.Vector3()
  let lastU, lastRecipe, lastMid
  return (recipe, u, amount, piece, x) => {
    marks.visible = guide.visible = amount > 0.01 && !!piece
    if (!guide.visible) return
    marks.position.set(x, 0.717, 0.638)
    guide.material.opacity = 0.91 * amount
    const mid = (piece.lo + piece.hi) * 0.5
    guide.position.copy(piece.item.position)
    guide.quaternion.copy(piece.item.quaternion)
    if (lastU === u && lastRecipe === recipe && mid === lastMid) return
    lastU = u
    lastRecipe = recipe
    lastMid = mid
    const { length } = produceSize(recipe)
    for (let j = 0; j < 32; j++) {
      const angle = -0.99 + Math.floor(j / 4) * 0.36 + ((j >> 1) % 2) * 0.212
      skinPoint(point, recipe, u, angle)
      positions.setXYZ(
        j,
        point.x - (mid - 0.5) * length + (j % 2 ? 0.002 : -0.002),
        point.y + 0.0035 * Math.cos(angle),
        point.z + 0.0035 * Math.sin(angle)
      )
    }
    positions.needsUpdate = true
  }
}

export function smallDish(root) {
  const bowl = glaze(
    model(root, 'board', 0, 0, 0, (p) => {
      turn(
        p,
        0x4e9c8d,
        [
          [0, 0],
          [0.081, 0],
          [0.086, 0.007],
          [0.092, 0.016],
          [0.117, 0.026],
          [0.148, 0.052],
          [0.17, 0.078],
          [0.178, 0.094],
        ],
        44
      )
      turn(
        p,
        0xfff4d4,
        [
          [0.178, 0.094],
          [0.174, 0.097],
          [0.169, 0.096],
          [0.156, 0.078],
          [0.135, 0.057],
          [0.112, 0.044],
          [0.08, 0.034],
          [0, 0.034],
        ],
        44
      )
      ring(p, 0xffe9b2, 0, 0.094, 0, 0.173, 0.0052)
      ring(p, 0xf7ce8b, 0, 0.011, 0, 0.087, 0.002)
      for (let i = 0; i < 18; i++) {
        const a = (i * tau) / 18
        oval(p, 0xf0ebbf, 0.157 * Math.cos(a), 0.063, 0.157 * Math.sin(a), 0.006)
      }
    })
  )
  bowl.name = 'cook:tray'
  return bowl
}

export function sideShelf(root) {
  const shelf = finish(
    root,
    model(root, 'board', 0, 0, 0, (p) => {
      box(p, 0xdb8840, 0, -0.015, 0, 0.266, 0.03, 0.385, 0.008)
      box(p, 0x854324, -0.004, -0.036, 0, 0.266, 0.021, 0.37, 0.006)
      for (const side of sides) {
        box(p, 0x7f9e70, 0, -0.051, 0.162 * side, 0.26, 0.029, 0.027, 0.005)
        box(p, 0xffbd71, 0, -0.017, 0.192 * side, 0.239, 0.004, 0.002)
      }
      ring(p, 0xc67531, 0, 0, 0, 0.116, 0.003)
      oval(p, 0xf3a752, -0.138, -0.025, 0, 0.021, 0.018, 0.022)
    })
  )
  shelf.name = 'cook:shelf'
  return shelf
}

export function woodenSpoon(root) {
  const spoon = finish(
    root,
    model(root, 'stove', 0, 0, 0, (p) => {
      const scoop = turn(p, 0xb36a32, [
        [0, -0.026],
        [0.019, -0.024],
        [0.04, -0.019],
        [0.053, -0.006],
        [0.06, 0.012],
        [0.058, 0.019],
        [0.054, 0.021],
        [0.046, 0.011],
        [0.034, 0.002],
        [0.015, -0.004],
        [0, -0.005],
      ])
      scoop.scale.z = 1.34
      scoop.rotation.x = Math.PI / 2
      turn(
        p,
        0xb06b32,
        [
          [0, 0.052],
          [0.015, 0.048],
          [0.019, 0.079],
          [0.0138, 0.15],
          [0.017, 0.37],
          [0.023, 0.484],
          [0.02, 0.507],
          [0.011, 0.522],
          [0, 0.525],
        ],
        24
      )
      for (const y of [0.44, 0.449, 0.47]) ring(p, 0x80401e, 0, y, 0, 0.021, 0.0018)
    })
  )
  const { position, uv } = spoon.geometry.attributes
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, position.getY(i), 2.8 * (position.getX(i) + position.getZ(i) * 0.7))
  return spoon
}

// 刀板接触阴影跟着真实块的位置、大小和落板时的高度变化。合为一个绘制调用。
export function contact(root, x0 = -0.4, z0 = 0.64, widthLimit = 0.378, depthLimit = 0.22) {
  const n = 32
  const data = new Uint8Array(n * n * 4)
  for (let i = 0; i < n * n; ++i) {
    const r = Math.hypot((2 * ((i % n) + 0.5)) / n - 1, (2 * (Math.floor(i / n) + 0.5)) / n - 1)
    data.set([255, 255, 255, Math.round(161 * (1 - T.MathUtils.smoothstep(r, 0.08, 1)))], 4 * i)
  }
  const map = new T.DataTexture(data, n, n)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  const material = new T.MeshBasicMaterial({ map, color: 0x772f13, transparent: true, depthWrite: false })
  const m = new T.InstancedMesh(new T.PlaneGeometry(2, 2), material, 9)
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  m.raycast = () => {}
  m.frustumCulled = false
  root.add(m)
  const spot = new T.Object3D()
  spot.rotation.x = -Math.PI / 2
  const shift = new T.Vector3(),
    extent = new T.Vector3(),
    matrix = new T.Matrix4()
  return (parts, opacity) => {
    m.visible = opacity > 0.001
    if (!m.visible) return
    m.count = parts.length
    material.opacity = 0.81 * opacity
    for (const [i, p] of parts.entries()) {
      const { geometry, position, quaternion } = p.item
      const b = geometry.boundingBox
      b.getCenter(shift).multiply(p.item.scale).applyQuaternion(quaternion).add(position)
      b.getSize(extent)
      const c = matrix.makeRotationFromQuaternion(quaternion).elements
      const projected = (k) =>
        Math.abs(extent.x * c[k]) + Math.abs(extent.y * c[k + 4]) + Math.abs(extent.z * c[k + 8])
      const width = projected(0) * 0.63 * p.item.scale.x,
        depth = projected(2) * 0.65 * p.item.scale.z
      const x = T.MathUtils.clamp(shift.x, x0 - widthLimit + width * 0.65, x0 + widthLimit - width * 0.65)
      const z = T.MathUtils.clamp(shift.z, z0 - depthLimit + depth * 0.65, z0 + depthLimit - depth * 0.65)
      const lift = T.MathUtils.smoothstep(position.y - p.to.y, 0.015, 0.125)
      spot.position.set(x, 0.716, z)
      spot.scale.set(width * (1 - lift), depth * (1 - lift), 1)
      spot.updateMatrix()
      m.setMatrixAt(i, spot.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  }
}
