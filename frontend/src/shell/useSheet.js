import { computed, nextTick, onUnmounted, ref } from 'vue'
import { lifePages } from './pages.js'

// 只记录当前一次打开的导航路径。返回时恢复上页的滚动位置，连续点按不等待动画结束。
export function useSheet(calm) {
  const dialog = ref(null)
  const panel = ref('')
  const visible = ref(false)
  const instance = ref(0)
  const compact = matchMedia('(max-width:620px)')
  let slide
  const backward = ref(false)
  const trail = ref([])
  const parent = computed(() => trail.value.at(-1)?.id || '')
  let release
  let drag
  let revision = 0

  async function show(id) {
    const sheet = dialog.value
    const token = ++revision
    const origin = sheet.open && compact.matches && !calm.value ? sheet.getBoundingClientRect().top : null
    slide?.cancel()
    clearTimeout(release)
    const index = trail.value.findIndex((item) => item.id === id)
    backward.value = index >= 0
    let top = 0
    if (!sheet.open) {
      instance.value++
      trail.value = id !== 'life' && lifePages[id] ? [{ id: 'life', top: 0 }] : []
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
    visible.value = true
    await nextTick()
    if (token !== revision) return
    if (!sheet.open) sheet.showModal()
    const body = sheet.querySelector('.body:not(.page-leave-active)')
    if (body) body.scrollTop = top
    // 高度变化时只平移面板，避免动画逐帧改高度或拉伸文字。
    if (origin !== null) {
      const delta = origin - sheet.getBoundingClientRect().top
      if (Math.abs(delta) > 1) {
        const css = getComputedStyle(sheet)
        slide = sheet.animate([{ translate: '0 ' + delta + 'px' }, { translate: '0 0' }], {
          duration: parseFloat(css.getPropertyValue('--motion-panel')),
          easing: css.getPropertyValue('--ease-out'),
        })
      }
    }
    sheet.querySelector('h2')?.focus({ preventScroll: true })
  }

  function close() {
    if (!visible.value) return
    revision++
    visible.value = false
    slide?.cancel()
    dialog.value?.close()
    // 原生 dialog 退出顶层后释放表单和私有列表，关闭期间不闪空白。
    const finish = () => {
      if (!visible.value) panel.value = ''
    }
    if (calm.value) finish()
    else release = setTimeout(finish, 260)
  }

  function startDrag(e) {
    if (!e.isPrimary || e.button !== 0 || e.target.closest('button') || !compact.matches) return
    const sheet = dialog.value
    const y = parseFloat(getComputedStyle(sheet).translate.split(' ')[1]) || 0
    slide?.cancel()
    drag = { start: e.clientY - y, delta: 0, id: e.pointerId, height: sheet.offsetHeight }
    e.currentTarget.setPointerCapture(e.pointerId)
    sheet.classList.add('dragging')
  }

  function moveDrag(e) {
    if (drag?.id !== e.pointerId) return
    drag.delta = Math.max(0, e.clientY - drag.start)
    dialog.value.style.translate = '0 ' + drag.delta + 'px'
  }

  function endDrag(e) {
    if (drag?.id !== e.pointerId) return
    const dismiss = e.type === 'pointerup' && drag.delta > Math.min(92, drag.height * 0.24)
    drag = null
    dialog.value.classList.remove('dragging')
    dialog.value.style.removeProperty('translate')
    if (dismiss) close()
  }
  onUnmounted(() => clearTimeout(release))
  return { dialog, panel, visible, instance, parent, backward, show, close, startDrag, moveDrag, endDrag }
}
