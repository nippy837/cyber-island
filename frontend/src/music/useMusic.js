import { computed, onUnmounted, reactive, ref, watch } from 'vue'

export function useMusic(api, identity) {
  const track = ref(null)
  const task = ref('')
  const error = ref('')
  const playing = ref(false)
  const volume = ref(35)
  const status = computed(() => {
    if (task.value === 'upload') return '正在上传'
    if (playing.value) return '播放中'
    if (error.value) return '查看详情'
    if (task.value) return '正在准备'
    if (!track.value?.name) return '上传音乐'
    return track.value.enabled ? '点按播放' : '已暂停'
  })
  let session, player, blocked, queued
  let audioContext, source, gain

  function release() {
    blocked = false
    playing.value = false
    if (!player) return
    player.pause()
    URL.revokeObjectURL(player.src)
    player.removeAttribute('src')
    player.load()
    player = null
    source?.disconnect()
    source = null
    gain?.disconnect()
    gain = null
  }

  function reset() {
    session?.abort()
    queued = null
    release()
    track.value = null
    task.value = error.value = ''
    volume.value = 35
  }

  function adjust(value) {
    volume.value = Number(value)
    if (gain) gain.gain.setTargetAtTime(volume.value / 100, audioContext.currentTime, 0.025)
    else if (player) {
      try {
        player.volume = volume.value / 100
      } catch {
        // 系统限制元素音量时由下方增益节点接管。
      }
    }
  }

  async function play(gesture = false) {
    const current = player
    if (!current) return
    blocked = false
    try {
      // 部分手机忽略媒体元素的音量设置，这时使用独立增益节点。
      if (!gain && volume.value !== 100 && current.volume === 1 && window.AudioContext) {
        audioContext ??= new AudioContext()
        gain = audioContext.createGain()
        gain.gain.value = volume.value / 100
        source = audioContext.createMediaElementSource(current)
        source.connect(gain).connect(audioContext.destination)
      }
      if (gain && audioContext.state !== 'running') {
        if (!gesture && !navigator.userActivation?.hasBeenActive) {
          blocked = true
          return
        }
        await audioContext.resume()
      }
      if (current !== player || !track.value?.enabled) return
      await current.play()
    } catch (e) {
      if (current !== player || e.name === 'AbortError') return
      if (e.name === 'NotAllowedError') blocked = true
      else error.value = '这首音乐无法播放，请换一首试试'
    }
  }

  function prepare(blob) {
    release()
    const audio = new Audio(URL.createObjectURL(blob))
    player = audio
    audio.loop = true
    audio.onplaying = () => {
      if (player === audio) playing.value = true
    }
    audio.onpause = () => {
      if (player === audio) playing.value = false
    }
    adjust(volume.value)
  }

  // 独立的上传和播放状态不占用岛上操作锁，换账号时中止旧请求并释放音频。
  async function run(action, options, file) {
    if (task.value || !session || session.signal.aborted) return
    const { signal } = session
    task.value = action
    error.value = ''
    let reload = false
    try {
      let result = await api(signal, options)
      // 快速连按或键盘连续调音量时，只补交最后一次设置，不让旧回包盖住新选择。
      while (action === 'save' && !signal.aborted && queued) {
        const body = queued
        queued = null
        result = await api(signal, { method: 'POST', body })
      }
      if (signal.aborted) return
      if (result.version !== track.value?.version) release()
      track.value = result
      if (action !== 'save') adjust(result.volume)
      if (!result.enabled) {
        blocked = false
        player?.pause()
      } else {
        if (!player) {
          task.value = 'download'
          const blob =
            file || (await api(signal, { path: '/content?version=' + encodeURIComponent(result.version) }))
          if (signal.aborted) return
          prepare(blob)
        }
        if (player.paused) play()
      }
      return true
    } catch (e) {
      if (signal.aborted || e.name === 'AbortError') return
      error.value = e.status ? e.message : '音乐暂时无法同步，请检查网络后重试'
      queued = null
      if (track.value && action !== 'save') adjust(track.value.volume)
      reload = e.status === 409 && action !== 'load'
    } finally {
      if (!signal.aborted) task.value = ''
    }
    if (reload && !signal.aborted) {
      const message = error.value
      if (await run('load')) error.value = message
    }
  }

  function save(enabled) {
    if (task.value && task.value !== 'save') return
    const body = { version: track.value.version, enabled, volume: volume.value }
    track.value.enabled = enabled
    if (!enabled) {
      blocked = false
      playing.value = false
      player?.pause()
    } else if (player?.paused) {
      play(true)
    }
    if (task.value === 'save') {
      queued = body
      return
    }
    return run('save', { method: 'POST', body })
  }

  function toggle() {
    if (!track.value?.version) return
    return save(!playing.value)
  }

  function upload(file) {
    const body = new FormData()
    body.append('file', file)
    if (track.value.version) body.append('version', track.value.version)
    return run('upload', { method: 'POST', path: '/upload', body }, file)
  }

  function remove() {
    return run('remove', { method: 'DELETE', path: '?version=' + encodeURIComponent(track.value.version) })
  }

  // 浏览器可能拦截自动播放。等到用户的下一次有效操作再开始，不弹权限提示。
  function resume() {
    if (blocked && track.value?.enabled) play(true)
  }
  function start() {
    reset()
    if (identity.value) {
      session = new AbortController()
      run('load')
    }
  }
  watch(identity, start, { flush: 'sync' })
  window.addEventListener('click', resume)
  onUnmounted(() => {
    reset()
    audioContext?.close()
    window.removeEventListener('click', resume)
  })

  return reactive({
    track,
    task,
    status,
    playing,
    volume,
    error,
    adjust,
    toggle,
    upload,
    remove,
    saveVolume: () => save(track.value.enabled),
    retry: start,
  })
}
