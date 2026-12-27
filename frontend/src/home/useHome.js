import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { chime } from '../shell/sound.js'
import { remaining } from '../garden/seeds.js'

// 指引从真实存档推导下一步。玩家随意换顺序、离开页面或中途换装都不必从头做。
export function nextTask(island, plots, indoor, now) {
  if (!island?.farm.guide || island.farm.kitchen?.job || island.farm.kitchen?.restaurant?.shift) return
  const { life, farm, rules, coins, appleReadyAt } = island
  const start = island.plots.length
  const rows = plots.slice(start)
  const ripe = rows.findIndex((p) => p?.left === 0)
  const apple = appleReadyAt.findIndex((t,i) => t <= now && (i<12 || !life.hidden?.includes('foodTree')))
  const step = (n, id, text, arg) => ({ n, id, text, arg })
  if (!farm.produce && !rows.some(Boolean))
    return step(1, 'sow', farm.harvests ? '种一份菜' : '种下第一份菜', start)
  if (!appleReadyAt.some(Boolean) && apple >= 0) return step(2, 'apple', '摘一颗苹果', apple)
  if (!life.petDate) return step(3, 'pet', indoor ? '摸摸小猫' : '进屋找小猫')
  if (!farm.produce) {
    if (ripe >= 0) return step(4, 'collect', '收获' + rows[ripe].name, start + ripe)
    const left = Math.min(...rows.filter(Boolean).map((p) => p.left))
    return step(4, 'field', '看菜园 · 还要 ' + remaining(left))
  }
  if (life.houseLevel < 2) {
    if (coins < rules.houses[2].coins) {
      if (apple >= 0) return step(5, 'apple', '摘苹果攒金币', apple)
      return step(5, 'grow', '收获赚金币')
    }
    return step(5, 'upgrade', '给小屋添个厨房')
  }
  return step(6, 'kitchen', '给小猫煮一碗汤')
}

export function useHome(store, ui) {
  const { island, busy, now, username, error, life } = store
  const {
    scene,
    dialog,
    mode,
    plots,
    notify,
    open,
    close,
    destination,
    own,
    clearFeedback,
    sound,
    legacy,
    pickApple,
    harvest,
    fallback,
    runLife,
  } = ui
  const indoor = ref(false)
  const floor = ref(1)
  function moveTo(next) {
    if (!indoor.value || !scene.value?.changeFloor(next)) return
    close()
    clearFeedback()
    floor.value = next
  }
  const task = computed(() => {
    if (destination.value || mode.value || legacy.value) return
    return nextTask(island.value, plots.value, indoor.value, now.value)
  })
  const showSave = ref(false)
  const heart = ref(null)
  let heartbeat, enteredHouse
  function reset() {
    clearTimeout(heartbeat)
    heart.value = null
    showSave.value = false
    if (indoor.value) scene.value?.leaveRoom()
    indoor.value = false
  }
  onUnmounted(() => clearTimeout(heartbeat))
  watch(username, reset)

  function enter() {
    if (island.value?.farm?.kitchen?.restaurant?.shift) return open('diner')
    if (destination.value || mode.value) return
    close()
    clearFeedback()
    if (fallback.value) return open('room')
    if (!scene.value?.enterRoom()) return
    enteredHouse = island.value.life.house
    indoor.value = true
    floor.value = 1
    nextTick(() => ui.canvas.value?.focus({ preventScroll: true }))
  }

  function leave() {
    close()
    if (!indoor.value) return
    clearFeedback()
    scene.value?.leaveRoom()
    indoor.value = false
    if (enteredHouse !== island.value.life.house && scene.value?.lookAtPart('house')) {
      scene.value.burst('house')
    }
  }

  function observe(subject, keepPanel = false) {
    if (!keepPanel) close()
    if (indoor.value && ['watch', 'fireplace', 'table', 'window'].includes(subject)) react(subject)
    if (indoor.value && subject === 'sofa') react('rest')
    if (indoor.value && subject === 'stove') react('warm')
    if (!scene.value?.lookAtPart(subject) && !fallback.value) notify('先把它放回小岛吧')
    if (indoor.value) floor.value = scene.value.floor
  }

  function react(id) {
    scene.value?.react(id)
    if (indoor.value) floor.value = scene.value.floor
    if (sound.value && ['lamp', 'tree', 'window'].includes(id)) chime()
  }

  function celebrate(point) {
    if (indoor.value || !point) return
    clearTimeout(heartbeat)
    heart.value = { ...point, id: performance.now() }
    heartbeat = setTimeout(() => (heart.value = null), 1250)
  }

  async function pet(point) {
    if (destination.value) return
    if (legacy.value) return open('account')
    close()
    const before = island.value.life.bond
    if (indoor.value) react('cat')
    else {
      scene.value?.catReact('pet')
      scene.value?.burst('cat')
    }
    celebrate(point)
    // 连续轻抚仍有动作。奖励领完或请求在途时无需让相同的存档反复落库。
    const { life, today } = island.value
    if (busy.value || (life.petDate === today && life.petCount >= 3)) return
    if (await runLife('PET')) {
      const gained = island.value.life.bond - before
      if (gained) notify(island.value.life.catName + ' · 亲密 +' + gained)
    }
  }

  async function cook() {
    const first = island.value.farm.guide
    if (!(await runLife('SOUP'))) return
    close()
    if (!indoor.value && !fallback.value) enter()
    if (indoor.value) scene.value?.lookAtPart('cat')
    react('stove')
    if (first && !own.value) showSave.value = true
    notify((first ? '新手任务完成' : '热汤做好了') + ' · 亲密 +2')
  }

  async function guide(enabled) {
    if (busy.value || legacy.value) return
    if (!(await life('GUIDE', enabled ? 'start' : 'skip'))) return notify(error.value)
    close()
    showSave.value = false
    clearFeedback()
  }

  function advance() {
    const current = task.value
    if (!current || busy.value) return
    const { id, arg } = current
    if (id === 'pet') {
      if (!indoor.value && !fallback.value) return enter()
      return pet()
    }
    if (id === 'upgrade' || id === 'kitchen') {
      if (!indoor.value && !fallback.value) enter()
      return open(id)
    }
    leave()
    if (id === 'apple') {
      scene.value?.lookAtPart(arg>=12?'foodTree':'tree' + Math.floor(arg / 6))
      return pickApple(arg)
    }
    if (id === 'grow') return open('grow')
    scene.value?.lookAtPart('garden')
    if (id === 'collect') return harvest(arg)
    if (id === 'sow' || fallback.value) open('grow', arg ?? island.value.plots.length)
  }

  async function interact(id) {
    if (destination.value || mode.value) return
    if (id === 'up' || id === 'down') return moveTo(floor.value + (id === 'up' ? 1 : -1))
    if (id === 'grow') return open('grow', island.value.plots.length)
    if (id === 'aquarium') return open('aquarium')
    if (id === 'sofa') {
      close()
      react(id)
      scene.value?.lookAtPart('sofa')
      return
    }
    if (['lamp', 'window', 'fireplace'].includes(id)) {
      if (id === 'lamp') react(id)
      return observe(id)
    }
    if (indoor.value && ['wardrobe', 'scope', 'radio', 'greenhouse', 'diary'].includes(id)) {
      observe(id, true)
    }
    if (id === 'wood') {
      if (await runLife('COLLECT', 'wood')) {
        close()
        notify(island.value.feedback || '捡到了漂流木')
      }
      return
    }
    if (id === 'cat') return pet()
    if (id === 'tree' || id === 'wardrobe') {
      if (id === 'tree') react(id)
      return open('wardrobe', id)
    }
    if (id === 'stove') return open('kitchen')
    if (id === 'scope') {
      if (island.value.life.houseLevel >= 3) react(id)
      return open('scope')
    }
    if (id === 'greenhouse') {
      close()
      if (await runLife('IRRIGATE')) {
        react(id)
        notify('浇好水了 · 剩余时间缩短 ¼')
      }
      return
    }
    if (id === 'radio') {
      react(id)
      return open('music')
    }
    if (['diary', 'album'].includes(id)) open(id)
  }

  function keyRoom(event) {
    if (event.key === 'Escape' && indoor.value && !mode.value && !dialog.value?.open) {
      event.preventDefault()
      if (!scene.value?.restoreRoom()) leave()
    }
  }

  return {
    indoor,
    floor,
    moveTo,
    react,
    showSave,
    task,
    heart,
    enter,
    leave,
    reset,
    observe,
    guide,
    advance,
    pet,
    cook,
    interact,
    keyRoom,
  }
}
