// 以实际呈现帧的间隔作为预算反馈。降档用短窗口，升档用长窗口，跳过后台恢复和初次着色的尖峰。
const scale = [0.62, 0.77, 0.9, 1]
const fibers = [0.09, 0.38, 0.72, 1]
export function createQuality(mode, smallDevice = false) {
  let tier = mode === 'soft' ? 0 : mode === 'auto' && smallDevice ? 2 : 3
  let quality = fibers[tier]
  let frames = 0,
    late = 0,
    stable = 0,
    stalled = 0,
    cooldown = 18
  function choose(next) {
    mode = next
    tier = mode === 'soft' ? 0 : mode === 'auto' && smallDevice ? 2 : 3
    quality = fibers[tier]
    frames = late = stable = stalled = 0
    cooldown = 18
  }
  function observe(delta) {
    if (mode !== 'auto' || !Number.isFinite(delta) || delta <= 0 || delta > 900) return false
    quality += (fibers[tier] - quality) * Math.min(1, delta / 230)
    // 弱设备可能每帧都超过 160ms，不能把持续的慢帧一直当成“恢复前台”忽略。
    // 连续 8 帧低于约 17 FPS，跳过冷却期，尽快减轻负担。
    stalled = delta > 60 ? stalled + 1 : 0
    if (tier > 0 && stalled >= 8) {
      tier--
      frames = late = stable = stalled = 0
      cooldown = 30
      return true
    }
    if (cooldown > 0) {
      cooldown--
      return false
    }
    if (delta > 22) late++
    if (++frames < 50) return false
    const previous = tier
    stable = late < 3 ? stable + 1 : 0
    if (late >= 15) tier = Math.max(0, tier - 1)
    else if (stable >= 6) tier = Math.min(3, tier + 1)
    frames = late = 0
    if (previous === tier) return false
    cooldown = 60
    stable = 0
    return true
  }
  function ratio(dpr, area) {
    // 限制每帧的像素总数。像素预算允许时每个 CSS 像素至少保留 0.9 个采样。
    const budget = mode === 'fine' ? 5_200_000 : 4_200_000
    const maximum = mode === 'fine' ? 2.5 : 2
    return Math.min(
      Math.max(0.9, Math.min(dpr, maximum) * scale[tier]),
      Math.sqrt(budget / area) * scale[tier]
    )
  }
  return {
    observe,
    choose,
    ratio,
    get quality() {
      return quality
    },
    get economy() {
      return mode === 'soft'
    },
  }
}
