// 一段滤波后的循环白噪声，用两种速度的音量变化模拟潮汐。首次点击才创建音频。
let ctx, master, rain
export async function setSound(enabled) {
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
    rain.gain.value = 0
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
  if (enabled) await ctx.resume()
  master.gain.setTargetAtTime(enabled ? 0.54 : 0, ctx.currentTime, 0.095)
}

export function setRain(amount) {
  if (rain) rain.gain.setTargetAtTime(0.15 * Math.sqrt(amount), ctx.currentTime, 0.35)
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
