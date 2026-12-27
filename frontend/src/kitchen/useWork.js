import { shallowRef, watch } from 'vue'
import { pantryOf } from './pantry.js'

export function serviceId(shift, guest) {
  return [shift.id, guest.id, guest.orderedAt].join(':')
}

// 与种菜、换号和营业轮询共用单写通道。网络延迟期间允许继续落刀，
// 出队前核对账号、订单与阶段，版本号取自最新回包。冲突只刷新，不重放。
export function useWork(store) {
  const { island, busy, offline, life, identityChange } = store
  const hint = shallowRef('')
  const pending = []
  let sending = false
  function current(id) {
    const pantry = pantryOf(island.value)
    const shift = pantry.restaurant?.shift
    return (
      !offline.value &&
      !shift?.pausedAt &&
      (pantry.job?.id === id || shift?.guests?.some((g) => serviceId(shift, g) === id))
    )
  }
  async function drain() {
    if (sending || busy.value) return
    sending = true
    try {
      while (!busy.value && pending.length) {
        const action = pending.shift()
        if (current(action.id)) await life('WORK', action)
      }
    } finally {
      sending = false
    }
  }
  watch(busy, drain)
  watch(identityChange, () => {
    pending.length = 0
    hint.value = ''
  })
  return {
    hint,
    onInstruction(text) {
      hint.value = text
    },
    onWork(work) {
      if (pending.length >= 12 || !current(work.id)) return
      pending.push(work)
      drain()
    },
  }
}
