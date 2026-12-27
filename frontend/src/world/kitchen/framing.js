import { MathUtils } from 'three'
const { clamp, lerp, smoothstep } = MathUtils

// [焦点 x y z，横屏可见高度、竖屏最小宽度，偏航、俯角，竖屏焦点偏移]。
// 同一台相机沿着桌面走位。操作台宽度和爪子到锅沿的高度同时限制构图。
const frames = {
  welcome: [0.359, 0.978, 0.392, 1.687, 1.403, -0.058, 0.227, 0.01, 0.022],
  ingredients: [1.44, 0.866, 0.76, 0.809, 0.883, -0.21, 0.537],
  wide: [0, 1.08, 0.13, 2.36, 3.34, 0.05, 0.31],
  shelf: [-1.51, 1.03, 0.29, 1.36, 1.18, -0.15, 0.23],
  sink: [-1.31, 1.02, 0.37, 1.24, 1.02, -0.21, 0.38],
  wash: [-1.315, 0.827, 0.59, 0.65, 0.79, 0.06, 0.72, 0.005, 0.077],
  board: [-0.435, 1.015, 0.38, 1.19, 1.06, 0.112, 0.41],
  slice: [-0.401, 0.807, 0.627, 0.535, 0.764, 0.025, 0.922, 0, 0.057],
  pour: [0.197, 1.067, 0.415, 1.236, 1.82, 0.121, 0.433, 0.005, -0.022],
  stove: [0.38, 0.995, 0.315, 1.245, 1.37, -0.06, 0.285, 0, 0.045],
  pot: [0.522, 1.043, 0.399, 1.032, 1.152, -0.132, 0.53, -0.073, 0.047],
  stir: [0.468, 1.055, 0.374, 1.043, 1.043, -0.128, 0.581, -0.036, 0.044],
  heat: [0.719, 0.715, 0.695, 0.932, 0.85, -0.081, 0.23],
  taste: [0.141, 1.193, 0.411, 0.744, 0.901, 0.202, 0.212],
  ladle: [1.052, 1.001, 0.522, 1.065, 1.48, 0.097, 0.503],
  serve: [1.307, 1.025, 0.377, 1.261, 1.024, 0.037, 0.266],
  dish: [1.5, 0.825, 0.605, 0.518, 0.674, 0.079, 0.839],
  heldDish: [1.307, 0.952, 0.575, 0.563, 0.683, 0.078, 0.527],
  garnish: [1.475, 0.769, 0.598, 0.496, 0.647, 0.01, 1.062, 0.01, 0.023],
  table: [-1.43, 0.914, 1.542, 1.39, 1.119, 0.145, 0.238],
  window: [0.862, 1.61, -1.218, 1.364, 1.7, -0.064, 0.224],
  chef: [0.045, 1.162, 0.327, 0.98, 0.874, 0.084, 0.242],
}

export const kitchenCamera = {
  pose: { x: 0.38, y: 0.98, z: 0.32, yaw: -0.06, pitch: 0.24 },
  span: (w, h) => Math.max(1.39, (1.42 * w) / h),
  distance: (w, h) => Math.max(2.64, h * 0.95, w * 0.81),
  maxScale: 3.2,
  constrain(pose, w, h, base) {
    const aspect = w / h
    pose.scale = clamp(
      pose.scale,
      (0.198 * Math.max(1, aspect)) / base,
      Math.max(2.02, Math.min(5.04, 3.5 * aspect)) / base
    )
    const height = (pose.scale * base) / aspect
    // 镜头自由环绕；有物件的室内范围内才允许平移。俯看时为台面保留前景。
    const inset = Math.max(0, pose.scale * base - 1.42) * 0.44
    pose.x = clamp(pose.x, -2.05 + inset, 2.05 - inset)
    pose.y = clamp(pose.y, Math.min(0.94, 0.1 + height * 0.31), Math.max(1.14, 2.35 - height * 0.42))
    pose.z = clamp(pose.z, -1.19 + 0.42 * inset, 1.8 - 0.4 * inset)
  },
}

export function composition(name, aspect) {
  const [x, y, z, height, width, yaw, pitch, dx = 0, dy = 0] = frames[name] || frames.wide
  const tall = 1 - smoothstep(aspect, 0.62, 1.34)
  const span = Math.max(width, height * aspect)
  if (name === 'welcome') {
    return {
      x: x + dx * tall,
      y: y + dy * tall,
      z,
      span,
      yaw: lerp(yaw, 0.353, tall),
      pitch: lerp(pitch, 0.437, tall),
    }
  }
  if (tall > 0 && (name === 'pot' || name === 'stir')) {
    return {
      x: lerp(x, 0.382, tall),
      y: lerp(y, 1.031, tall),
      z: lerp(z, 0.319, tall),
      span: lerp(span, Math.max(1.219, span), tall),
      yaw: lerp(yaw, 0.375, tall),
      pitch: pitch + 0.081 * tall,
    }
  }
  return {
    x: x + dx * tall,
    y: y + dy * tall,
    z,
    span,
    yaw: lerp(yaw, yaw * 0.75, tall),
    pitch: pitch + 0.044 * tall,
  }
}

export function followShot(phase, t) {
  if (phase === 'ready') return 'serve'
  if (phase === 'eating') return t < 2.13 ? 'wide' : 'table'
  if (phase !== 'cooking') return 'welcome'
  if (t < 2.64) return 'shelf'
  if (t < 6.52) return 'sink'
  if (t < 11.62) return 'slice'
  if (t < 14.72) return 'pour'
  if (t < 17.38) return 'stove'
  if (t < 22.76) return 'pot'
  if (t < 25.65) return 'taste'
  if (t < 28.21) return 'ladle'
  if (t < 30.22) return 'dish'
  return 'serve'
}
