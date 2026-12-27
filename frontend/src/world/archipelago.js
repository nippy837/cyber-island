import regions from '../decor/regions.json' with { type: 'json' }

// 唯一的活动区域清单。规划中的岛不参与取景、海岸线计算或模型加载。
export const { islands, bridges } = regions
export const districts = Object.entries(islands).map(([id, region]) => ({ id, ...region }))

export const extent = districts.reduce(
  (box, { x, z, rx, rz }) => ({
    left: Math.min(box.left, x - rx - 1.7),
    right: Math.max(box.right, x + rx + 1.7),
    back: Math.min(box.back, z - rz - 2.12),
    front: Math.max(box.front, z + rz + 2.12),
  }),
  { left: Infinity, right: -Infinity, back: Infinity, front: -Infinity }
)
export const worldSize = Math.hypot(extent.right - extent.left, extent.front - extent.back)
export const centerX = (extent.left + extent.right) / 2
export const centerZ = (extent.back + extent.front) / 2

export function nearestIsland(x, z) {
  let id = 'home'
  let best = Infinity
  for (const island of districts) {
    const d = Math.hypot((x - island.x) / island.rx, (z - island.z) / island.rz)
    if (d < best) {
      best = d
      id = island.id
    }
  }
  return id
}

// 从地形椭圆在屏幕平面上的投影计算构图。竖屏将两岛斜放，给顶部信息和底栏留出空间。
export function areaShot(key, width, height, edit = false, level = 1) {
  // 手机横屏把底栏移到了左侧。给两边的操作区留位，避免主岛菜园和美食岛长椅被挡。
  const overview = key === 'world' && !edit
  const sideDock = overview && height <= 490 && width > height
  const rail = sideDock ? Math.min(width * 0.19, 140) : 0
  const wideEditor = edit && height < 560 && width > height
  const toolbarW = wideEditor ? Math.min(width * 0.35, 185) : 0
  const toolbarH = edit && !wideEditor ? Math.min(height * 0.4, 202) : 0
  const usableW = width - toolbarW - rail
  const usableH = height - toolbarH
  const aspect = usableW / usableH
  const island = islands[key]
  const bridge = bridges.find((link) => link.id === key)
  const group = island ? [island] : districts
  let yaw = bridge ? -0.16 : (island?.view.yaw ?? (aspect < 0.84 ? 1.415 : 0.07))
  let pitch = bridge ? 0.43 : (island?.view.pitch ?? (aspect < 0.84 ? 0.81 : 0.6))
  if (edit) {
    yaw = !island && aspect < 0.84 ? 1.41 : 0
    pitch = wideEditor ? 0.77 : 1.06
  } else if (island && aspect < 1) pitch = Math.max(pitch, 0.72)
  const c = Math.cos(yaw),
    s = Math.sin(yaw)
  const sin = Math.sin(pitch),
    cos = Math.cos(pitch)
  let left = Infinity,
    right = -Infinity,
    bottom = Infinity,
    top = -Infinity
  for (const part of group) {
    const across = c * part.x - s * part.z
    const depth = s * part.x + c * part.z
    const rx = Math.hypot(c * part.rx, s * part.rz)
    const rz = Math.hypot(s * part.rx, c * part.rz)
    const reach = edit ? 2.15 : !island && aspect < 0.84 ? 1.42 : 0.68
    left = Math.min(left, across - rx - reach)
    right = Math.max(right, across + rx + reach)
    bottom = Math.min(bottom, (-depth - rz - reach) * sin)
    const highest = part.id === 'home' ? (level >= 5 ? 5.35 : 4.3) : 2.95
    top = Math.max(top, (-depth + rz + reach) * sin + 0.6 * cos, -depth * sin + highest * cos + 0.9)
  }
  const across = (left + right) / 2
  const y = edit ? 0.57 : (island?.view.height ?? 0.93)
  const depth = (y * cos - (top + bottom) / 2) / sin
  let x = island?.x ?? c * across + s * depth
  let z = island?.z ?? -s * across + c * depth
  let units = Math.max((right - left) / usableW, (top - bottom) / (usableH * (edit ? 0.9 : 0.77)))
  units *= edit ? 1.03 : (island?.view.margin ?? 1.065)
  if (bridge) {
    x = (bridge.a[0] + bridge.b[0]) / 2
    z = (bridge.a[1] + bridge.b[1]) / 2
    units = Math.max(
      (Math.hypot(bridge.b[0] - bridge.a[0], bridge.b[1] - bridge.a[1]) * 1.29) / usableW,
      4.15 / usableH
    )
  }
  const shiftX = units * (toolbarW / 2 - (sideDock ? 10 : 0))
  // 投影中心在屏幕高度 46% 处。全景下只调镜头，不移动已保存的物件和桥端坐标。
  const bias = overview ? (sideDock ? 0.085 : aspect < 0.84 ? 0.036 : 0.008) : 0
  const shiftZ = (units * (toolbarH * 0.48 - height * bias)) / sin
  return {
    x: x + c * shiftX + s * shiftZ,
    y,
    z: z - s * shiftX + c * shiftZ,
    pitch,
    yaw,
    span: units * width,
  }
}
