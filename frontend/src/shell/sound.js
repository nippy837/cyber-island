// 一段滤波后的循环白噪声，用两种速度的音量变化模拟潮汐。首次点击才创建音频。
let ctx, master, rain, suspendTimer, foam
let natural = false
let rainfall = 0
export async function setSound(enabled) {
  natural = enabled
  clearTimeout(suspendTimer)
  if (!enabled && !ctx) return
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)
    const clip = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
    foam = clip
    const pcm = clip.getChannelData(0)
    for (let i = 0; i < pcm.length; i++) pcm[i] = Math.random() * 2 - 1
    const wave = ctx.createBufferSource()
    wave.buffer = clip
    wave.loop = true
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 720
    const swell = ctx.createGain()
    swell.gain.value = 0.19
    wave.connect(filter).connect(swell).connect(master)
    // 同一片海浪噪声分出高频雨声，随雨量平滑起落，共用静音开关。
    const mist = ctx.createBiquadFilter()
    mist.type = 'bandpass'
    mist.frequency.value = 2700
    mist.Q.value = 0.65
    rain = ctx.createGain()
    rain.gain.value = rainfall
    wave.connect(mist).connect(rain).connect(master)
    for (const hz of [0.115, 0.173]) {
      const lfo = ctx.createOscillator()
      const gain = ctx.createGain()
      gain.gain.value = 0.077
      lfo.frequency.value = hz
      lfo.connect(gain).connect(swell.gain)
      lfo.start()
    }
    wave.start()
  }
  // 先设置目标音量，避免较慢的 resume 在用户已静音后再次开声。
  master.gain.setTargetAtTime(enabled ? 0.54 : 0, ctx.currentTime, 0.095)
  if (enabled) {
    if (ctx.state !== 'running') await ctx.resume()
  } else {
    // 让淡出完成再停掉白噪声和振荡器。快速重新打开时沿用当前音量。
    suspendTimer = setTimeout(() => ctx.suspend(), 600)
  }
}

export function setRain(amount) {
  rainfall = 0.15 * Math.sqrt(amount)
  if (rain) rain.gain.setTargetAtTime(rainfall, ctx.currentTime, 0.35)
}

export function disposeSound() {
  clearTimeout(suspendTimer)
  ctx?.close()
  ctx = master = rain = foam = null
  rainfall = 0
}

export function chime() {
  if (!ctx || ctx.state !== 'running') return
  for (const [i, note] of [659, 988, 1318].entries()) {
    const tone = ctx.createOscillator()
    const gain = ctx.createGain()
    tone.frequency.value = note
    const start = ctx.currentTime + i * 0.08
    gain.gain.setValueAtTime(0.001, start)
    gain.gain.exponentialRampToValueAtTime(0.095, start + 0.016)
    gain.gain.exponentialRampToValueAtTime(0.001, start + 0.53)
    tone.connect(gain).connect(master)
    tone.start(start)
    tone.stop(start + 0.55)
  }
}

// 海浪的噪声缓冲也用于厨房短促的接触声。连续手势只触发稀疏、相互衔接的声音。
const textures = {
  cut: [0.092, 1650, 240, 0.56, 2.7],
  heat: [0.054, 2950, 650, 0.19, 1.4],
  pour: [0.36, 1220, 350, 0.37, 0.87],
  ladle: [0.29, 650, 1700, 0.23, 1.3],
  wash: [0.24, 2900, 1080, 0.125, 0.8],
  stir: [0.21, 470, 1240, 0.21, 1.2],
  garnish: [0.085, 1100, 420, 0.16, 1.5],
  clean: [0.21, 1460, 1030, 0.081, 0.77],
}
const recent = new Map()
export function utensilSound(type, intensity = 1, touch = false) {
  const now = performance.now()
  const [length, from, to, level, q] = textures[type] || textures.wash
  if (now - (recent.get(type) ?? -1000) < Math.max(50, length * 660)) return
  recent.set(type, now)
  if (
    touch &&
    type === 'cut' &&
    navigator.vibrate &&
    !matchMedia('(prefers-reduced-motion:reduce)').matches
  ) {
    try {
      if (localStorage.getItem('island-contact') === '1' && localStorage.getItem('calm-island') !== '1')
        navigator.vibrate(9)
    } catch {
      /* 本机不支持 */
    }
  }
  if (!natural || ctx?.state !== 'running' || !foam) return
  const source = ctx.createBufferSource(),
    filter = ctx.createBiquadFilter(),
    amp = ctx.createGain(),
    t = ctx.currentTime
  source.buffer = foam
  filter.type = 'bandpass'
  filter.Q.value = q
  filter.frequency.setValueAtTime(from, t)
  filter.frequency.exponentialRampToValueAtTime(to, t + length)
  amp.gain.setValueAtTime(0.0001, t)
  amp.gain.exponentialRampToValueAtTime(level * (0.45 + 0.55 * intensity), t + 0.004)
  amp.gain.exponentialRampToValueAtTime(0.0001, t + length)
  source.connect(filter).connect(amp).connect(master)
  source.start(t, Math.random() * 3, length)
}
