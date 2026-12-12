// 一段滤波后的循环白噪声，用两种速度的音量变化模拟潮汐。首次点击才创建音频。
let ctx, master, rain, suspendTimer
let rainfall = 0
export async function setSound(enabled) {
  clearTimeout(suspendTimer)
  if (!enabled && !ctx) return
  if (!ctx) {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = 0
    master.connect(ctx.destination)
    const clip = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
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
  ctx = master = rain = null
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
