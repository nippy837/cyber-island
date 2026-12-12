import { onMounted, onUnmounted, ref, shallowRef, watch, watchEffect } from 'vue'

export function useScene({
  island,
  current,
  own,
  now,
  sceneNight,
  climate,
  calm,
  error,
  bubble,
  notify,
  onTalk,
  onGarden,
  onPick,
}) {
  const scene = shallowRef(null)
  let flashTimer
  const canvas = ref(null)
  const marker = ref(null)
  const boatPin = ref(null)
  const lootPin = ref(null)
  const fishPin = ref(null)
  const editing = ref(null)
  const moved = ref(false)
  const loaded = ref(false)
  const fallback = ref(false)
  const flash = ref(false)
  function placePin(node, point) {
    if (!node) return
    node.hidden = !point
    if (point)
      node.style.transform = 'translate3d(' + Math.round(point.x) + 'px,' + Math.round(point.y) + 'px,0)'
  }
  function snapshot() {
    const save = document.createElement('a')
    save.href = scene.value.photo()
    save.download = (current.value?.name || '小满岛') + '.png'
    save.click()
    flash.value = !calm.value
    clearTimeout(flashTimer)
    flashTimer = setTimeout(() => {
      flash.value = false
    }, 230)
    notify('已生成小岛照片')
  }

  function keyCamera(e) {
    if (!scene.value) return
    if (editing.value && e.key === 'Escape') return scene.value.edit(null)
    const actions = {
      ArrowLeft: () => scene.value.rotate(-0.32),
      ArrowRight: () => scene.value.rotate(0.32),
      '+': () => scene.value.zoom(1.18),
      '-': () => scene.value.zoom(0.85),
      Home: () => scene.value.reset(),
    }
    if (actions[e.key]) {
      e.preventDefault()
      actions[e.key]()
    }
  }

  function placeMarker(point, changed) {
    marker.value.style.transform =
      'translate3d(' + Math.round(point.x) + 'px,' + Math.round(point.y) + 'px,0)'
    moved.value = changed
  }

  onMounted(async () => {
    try {
      const { createScene } = await import('./scene.js')
      if (!canvas.value) return
      scene.value = createScene(canvas.value, {
        reduced: () => calm.value,
        onMove: placeMarker,
        onEdit: (pose) => {
          if (!editing.value || !pose) error.value = ''
          bubble.value = null
          editing.value = pose
        },
        onFishMove: (point) => placePin(fishPin.value, point),
        onLootMove: (point) => placePin(lootPin.value, point),
        onBoatMove: (point) => placePin(boatPin.value, point),
        onGarden,
        onTalk,
        onPick,
        onDrag: () => {
          bubble.value = null
        },
      })
      loaded.value = true
    } catch (e) {
      console.warn('使用静态小岛视图', e)
      fallback.value = true
    }
  })
  watchEffect(() => {
    if (loaded.value && current.value)
      scene.value.sync(
        current.value,
        now.value,
        sceneNight.value,
        climate.value,
        own.value,
        island.value.seeds,
      )
  })

  // 切换减少动态效果时，静止的场景也需要收到一次绘制请求。
  watch(calm, () => scene.value?.invalidate())
  onUnmounted(() => {
    clearTimeout(flashTimer)
    scene.value?.dispose()
  })
  return {
    scene,
    canvas,
    marker,
    boatPin,
    lootPin,
    fishPin,
    moved,
    editing,
    loaded,
    fallback,
    flash,
    snapshot,
    keyCamera,
  }
}
