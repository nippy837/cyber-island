import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { lifePages } from './pages.js'

const clamp = (value, min, max) => Math.max(min, Math.min(value, max))

export function useSheet(calm) {
  const dialog = ref(null)
  const panel = ref('')
  let visible = false
  const instance = ref(0)
  const compact = matchMedia('(max-width:620px)')
  const backward = ref(false)
  const trail = ref([])
  const parent = computed(() => trail.value.at(-1)?.id || '')
  let release, slide, drag, position
  let revision = 0

  // 拖动开始和窗口变尺寸时测量边界。offset 不含位移，移动过程中只更新 translate。
  function bounds() {
    const sheet = dialog.value
    const width = sheet.offsetWidth
    const height = sheet.offsetHeight
    const x = sheet.offsetLeft
    const y = sheet.offsetTop
    const bottom = parseFloat(getComputedStyle(sheet).getPropertyValue('--safe-bottom')) || 0
    const title = sheet.querySelector('.title').offsetHeight
    const gap = 8
    return compact.matches
      ? { x, y, minX: x, maxX: x, minY: y, maxY: innerHeight - title - bottom }
      : { x, y, minX: gap, maxX: innerWidth - width - gap, minY: gap, maxY: innerHeight - height - gap }
  }

  function place(point, box) {
    const x = clamp(point.x, box.minX, box.maxX)
    const y = clamp(point.y, box.minY, box.maxY)
    dialog.value.style.translate = x - box.x + 'px ' + (y - box.y) + 'px'
    return { x, y }
  }

  function align() {
    if (!visible || !dialog.value?.open) return
    if (!position) {
      dialog.value.style.removeProperty('translate')
      return
    }
    const box = bounds()
    if (drag) drag.box = box
    place(position, box)
  }

  // 复位和子页面切换都从屏幕上的实际位置接续，手势可以随时打断。
  function settle(origin) {
    const sheet = dialog.value
    slide?.cancel()
    align()
    if (!origin || calm.value) return
    const dx = origin.left - sheet.offsetLeft
    const dy = origin.top - sheet.offsetTop
    const next = sheet.getBoundingClientRect()
    if (Math.abs(origin.left - next.left) + Math.abs(origin.top - next.top) < 1) return
    const css = getComputedStyle(sheet)
    slide = sheet.animate(
      [{ translate: dx + 'px ' + dy + 'px' }, { translate: sheet.style.translate || '0 0' }],
      {
        duration: parseFloat(css.getPropertyValue('--motion-panel')),
        easing: css.getPropertyValue('--ease-out'),
      }
    )
  }

  // 只记录当前一次打开的导航路径，返回时恢复上页的滚动位置。
  async function show(id, linkLife = true) {
    const sheet = dialog.value
    const token = ++revision
    const origin = sheet.open && (compact.matches || position) ? sheet.getBoundingClientRect() : null
    slide?.cancel()
    clearTimeout(release)
    const index = trail.value.findIndex((item) => item.id === id)
    backward.value = index >= 0
    let top = 0
    if (!sheet.open) {
      if (compact.matches) position = null
      instance.value++
      trail.value = linkLife && id !== 'life' && lifePages[id] ? [{ id: 'life', top: 0 }] : []
      backward.value = false
    } else if (backward.value) {
      top = trail.value[index].top
      trail.value.splice(index)
    } else if (id !== panel.value) {
      trail.value.push({
        id: panel.value,
        top: sheet.querySelector('.body:not(.page-leave-active)')?.scrollTop ?? 0,
      })
    }
    panel.value = id
    visible = true
    await nextTick()
    if (token !== revision) return
    if (!sheet.open) sheet.showModal()
    const body = sheet.querySelector('.body:not(.page-leave-active)')
    if (body) body.scrollTop = top
    settle(origin)
    sheet.querySelector('h2')?.focus({ preventScroll: true })
  }

  function close() {
    if (!visible) return
    revision++
    visible = false
    slide?.cancel()
    stopDrag()
    dialog.value?.close()
    // 原生 dialog 退出顶层后释放表单和私有列表，关闭期间不闪空白。
    const finish = () => {
      if (!visible) panel.value = ''
    }
    if (calm.value) finish()
    else release = setTimeout(finish, 260)
  }

  function resetPosition(event) {
    if (event?.target.closest('button')) return
    const origin = dialog.value.getBoundingClientRect()
    position = null
    settle(origin)
  }

  function startDrag(e) {
    if (!e.isPrimary || e.button !== 0 || e.target.closest('button') || drag) return
    const sheet = dialog.value
    const rect = sheet.getBoundingClientRect()
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, rect, box: bounds(), moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function moveDrag(e) {
    if (drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.x
    const dy = e.clientY - drag.y
    if (!drag.moved) {
      if (Math.hypot(dx, dy) < 4) return
      drag.moved = true
      slide?.cancel()
      dialog.value.classList.add('dragging')
    }
    const { rect, box } = drag
    position = place({ x: rect.left + dx, y: rect.top + dy }, box)
  }

  function stopDrag() {
    drag = null
    dialog.value?.classList.remove('dragging')
  }

  function endDrag(e) {
    if (drag?.id !== e.pointerId) return
    const tap = e.type === 'pointerup' && !drag.moved
    stopDrag()
    if (tap && position && compact.matches) resetPosition()
  }

  function moveByKey(e) {
    if (e.key === 'Home') {
      e.preventDefault()
      return resetPosition()
    }
    const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
    if (!delta || e.altKey || e.metaKey || e.ctrlKey) return
    e.preventDefault()
    const rect = dialog.value.getBoundingClientRect()
    slide?.cancel()
    position = { x: rect.left + delta[0] * 32, y: rect.top + delta[1] * 32 }
    align()
  }

  function changeMode() {
    stopDrag()
    slide?.cancel()
    position = null
    align()
  }
  const observer = new ResizeObserver(align)
  onMounted(() => {
    observer.observe(dialog.value)
    window.addEventListener('resize', align)
    compact.addEventListener('change', changeMode)
  })
  onUnmounted(() => {
    clearTimeout(release)
    slide?.cancel()
    observer.disconnect()
    window.removeEventListener('resize', align)
    compact.removeEventListener('change', changeMode)
  })
  return {
    dialog,
    panel,
    instance,
    parent,
    backward,
    show,
    close,
    startDrag,
    moveDrag,
    endDrag,
    resetPosition,
    moveByKey,
  }
}
