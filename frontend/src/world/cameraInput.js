const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y)
const bearing = (a, b) => Math.atan2(b.y - a.y, b.x - a.x)
const middle = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

// 统一使用 Pointer Events。两指接管手势后，直到所有手指离开都不再触发点击或长按。
export function cameraInput(
  canvas,
  signal,
  { view, invalidate, onDrag, hit, tap, editor, project, beginEdit, beginStroke, beginTool, reduced }
) {
  const contacts = new Map()
  let hold, drag, pinch, safariScale
  function listen(type, handler) {
    canvas.addEventListener(type, handler, { signal, passive: false })
  }

  function point(e, rect = canvas.getBoundingClientRect()) {
    // 部分触控板的 GestureEvent 没有坐标，此时围绕当前画面中心缩放。
    return {
      x: Number.isFinite(e.clientX) ? e.clientX - rect.left : canvas.clientWidth * 0.5,
      y: Number.isFinite(e.clientY) ? e.clientY - rect.top : view().centerY,
      at: e.timeStamp,
    }
  }

  function cancel() {
    clearTimeout(hold)
    drag?.tool?.end(null, true)
    contacts.clear()
    drag = pinch = safariScale = null
  }

  function startPinch() {
    clearTimeout(hold)
    drag?.tool?.end(null, true)
    drag = pinch = null
    if (contacts.size !== 2) return
    const [a, b] = contacts.values()
    const center = middle(a, b)
    pinch = { center, distance: distance(a, b), angle: bearing(a, b), twist: 0, moved: false }
  }

  function editOffset(origin) {
    const pose = editor.current()
    if (!pose) return
    const p = project(pose.x, pose.y, pose.z)
    return { x: p.x - origin.x, y: p.y - origin.y }
  }

  listen('pointerdown', (e) => {
    if (e.button < 0 || e.button > 2) return
    const start = point(e)
    canvas.setPointerCapture(e.pointerId)
    contacts.set(e.pointerId, start)
    if (contacts.size > 1) return startPinch()
    const mode =
      editor.active() && e.button === 0
        ? 'edit'
        : e.button === 2 || e.altKey
          ? 'rotate'
          : e.button === 1 || e.shiftKey || view().map || view().close
            ? 'pan'
            : 'rotate'
    drag = { start, mode, moved: false, tap: e.button === 0, t: e.timeStamp, vx: 0, vy: 0 }
    if (mode === 'edit') {
      if (editor.current().id === editor.target(hit(start)?.part)) drag.offset = editOffset(start)
    } else if (drag.tap) {
      if (!e.altKey && !e.shiftKey && !e.ctrlKey) {
        // 工具独占第一根手指。从第二指落下到最后一指松开，全程只操作镜头。
        const tool = beginTool?.(start, e.pointerType)
        if (tool) {
          drag.tool = tool
          invalidate()
          return
        }
      }
      // 普通触摸不需要在按下时遍历整个场景。真正开始长按时才拾取物件。
      hold = setTimeout(() => {
        if (!drag || drag.moved) return
        // 直接拖动始终平移。近景停留片刻才把手势交给小猫，同一次轻抚只结算一次。
        const stroke = view().close && beginStroke?.(start)
        if (stroke) {
          drag.mode = 'stroke'
          drag.stroke = stroke
        } else if (beginEdit(start)) {
          drag.mode = 'edit'
          drag.offset = editOffset(start)
        } else return
        drag.moved = true
      }, 480)
    }
  })

  function movePinch() {
    const [a, b] = contacts.values()
    const center = middle(a, b)
    const d = distance(a, b)
    const angle = bearing(a, b)
    const diff = angle - pinch.angle
    const turn = Math.atan2(Math.sin(diff), Math.cos(diff))
    // 手指过近、交叉或只是微微颤动时，不应使小岛突然转向。
    if (Math.min(d, pinch.distance) > 14 && Math.abs(turn) < Math.PI / 2) {
      if (!pinch.moved) {
        pinch.moved = true
        view().grab(hit(pinch.center)?.point)
        onDrag()
      }
      pinch.twist += turn
      view().gesture(pinch.center, center, d / pinch.distance, Math.abs(pinch.twist) > 0.075 ? turn : 0)
      invalidate()
    }
    Object.assign(pinch, { center, distance: d, angle })
  }

  function shift(mode, from, to, immediate = true) {
    const active = view()
    if (mode === 'pan') active.gesture(from, to, 1, 0, immediate)
    else
      active.rotate(
        ((from.x - to.x) * 4) / canvas.clientWidth,
        ((to.y - from.y) * 2) / canvas.clientHeight,
        immediate
      )
    invalidate()
  }

  listen('pointermove', (e) => {
    const previous = contacts.get(e.pointerId)
    if (!previous) return
    const rect = canvas.getBoundingClientRect()
    const next = point(e, rect)
    contacts.set(e.pointerId, next)
    if (pinch) return movePinch()
    if (!drag) return
    if (drag.tool) {
      const samples = e.getCoalescedEvents?.()
      if (samples?.length) for (const sample of samples) drag.tool.move(point(sample, rect))
      else drag.tool.move(next)
      invalidate()
      return
    }
    if (drag.mode === 'stroke') {
      const span = Math.min(105, canvas.clientWidth * 0.23)
      const direction = (next.x - drag.start.x) / span
      drag.stroke(
        Math.max(-1, Math.min(1, direction)),
        Math.max(-1, Math.min(1, (next.y - drag.start.y) / span))
      )
      return
    }
    let from = previous
    if (!drag.moved) {
      if (distance(next, drag.start) < 5) return
      drag.moved = true
      clearTimeout(hold)
      onDrag()
      from = drag.start
      if (drag.mode !== 'edit') {
        const pivot =
          drag.mode === 'rotate' && view().close
            ? hit({ x: canvas.clientWidth / 2, y: view().centerY })
            : null
        view().grab(pivot?.point)
      }
    }
    if (drag.mode === 'edit') return editor.move(e, drag.offset)
    const dt = Math.max(4, e.timeStamp - drag.t)
    const blend = 1 - Math.exp(-dt / 28)
    drag.vx += ((next.x - from.x) / dt - drag.vx) * blend
    drag.vy += ((next.y - from.y) / dt - drag.vy) * blend
    drag.t = e.timeStamp
    shift(drag.mode, from, next)
  })

  function release(e, canceled) {
    if (!contacts.delete(e.pointerId)) return
    clearTimeout(hold)
    if (pinch || contacts.size) {
      if (contacts.size === 2) startPinch()
      else pinch = null
      // 留下一根手指时可以接着平移，但不把这根手指当作新的点击。
      drag =
        contacts.size === 1
          ? {
              start: contacts.values().next().value,
              moved: false,
              tap: false,
              mode: 'pan',
              t: e.timeStamp,
              vx: 0,
              vy: 0,
            }
          : null
      return
    }
    const end = drag
    drag = null
    if (end?.tool) {
      end.tool.end(canceled ? null : point(e), canceled)
      invalidate()
      return
    }
    if (!end || canceled) return
    const last = point(e)
    if (end.moved) {
      if (end.mode === 'edit' || end.mode === 'stroke' || reduced() || e.timeStamp - end.t > 60) return
      // 余速短促且有上限。减少动态效果时不追加任何位移。
      const speed = Math.hypot(end.vx, end.vy)
      if (speed < 0.08) return
      const ms = Math.min(48, 74 / speed) * Math.exp(-(e.timeStamp - end.t) / 55)
      shift(end.mode, last, { x: last.x + end.vx * ms, y: last.y + end.vy * ms }, false)
      return
    }
    if (!end.tap || distance(last, end.start) >= 5) return
    if (editor.active()) editor.move(e)
    else tap({ x: last.x, y: last.y }, e.pointerType)
  }
  listen('pointerup', (e) => release(e, false))
  listen('pointercancel', (e) => release(e, true))
  listen('lostpointercapture', (e) => release(e, true))
  // 触摸在 pointerup 时已处理。抑制稍后合成的 click，避免它点到刚打开的弹窗背景。
  listen('touchend', (e) => {
    if (e.cancelable) e.preventDefault()
  })
  listen('contextmenu', (e) => e.preventDefault())
  listen('wheel', (e) => {
    e.preventDefault()
    if (contacts.size || safariScale) return
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? canvas.clientHeight : 1
    const delta = -e.deltaY * unit * (e.ctrlKey ? 0.01 : 0.002)
    onDrag()
    view().zoom(Math.exp(Math.max(-0.8, Math.min(0.8, delta))), point(e))
    invalidate()
  })
  // macOS Safari 触控板捏合发送 GestureEvent。触屏已有指针时不重复应用。
  listen('gesturestart', (e) => {
    e.preventDefault()
    if (!contacts.size) safariScale = 1
  })
  listen('gesturechange', (e) => {
    e.preventDefault()
    if (!safariScale || contacts.size || !(e.scale > 0)) return
    onDrag()
    view().zoom(e.scale / safariScale, point(e))
    safariScale = e.scale
    invalidate()
  })
  listen('gestureend', () => {
    safariScale = null
  })
  window.addEventListener('blur', cancel, { signal })
  signal.addEventListener('abort', cancel, { once: true })
  return cancel
}
