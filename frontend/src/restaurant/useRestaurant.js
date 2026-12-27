import { computed, ref, onUnmounted, watch } from 'vue'
import { chime } from '../shell/sound.js'

export const names = { rabbit: '奶糖', bear: '栗子', penguin: '泡泡' }
export const labels = {
  arrive: '刚靠岸',
  menu: '在看菜单',
  seat: '去入座',
  waiting: '在等汤',
  cook: '在等汤',
  deliver: '正在上菜',
  eat: '在喝汤',
  pay: '等结账',
  clean: '整理餐桌',
  leave: '要回家啦',
}
export const gestures = {
  arrive: 'hello',
  menu: 'hello',
  seat: 'hello',
  waiting: 'water',
  cook: 'water',
  eat: 'water',
  deliver: 'deliver',
  pay: 'collect',
  clean: 'clean',
  leave: 'bye',
}
export const prompts = {
  hello: '挥挥手',
  water: '倒杯水',
  deliver: '帮忙上菜',
  collect: '收金币',
  clean: '擦桌子',
  bye: '说再见',
  wash: '洗蔬菜',
  stir: '搅一搅',
  garnish: '点缀香草',
}
const dishes = ['carrotSoup', 'tomatoSoup', 'pumpkinSoup']
export function useRestaurant(store, ui) {
  const { island, now, busy, life, username, error, offline } = store
  const { scene, open, close, notify, say, sound, home, destination, inCart, exit } = ui
  const restaurant = computed(() => island.value?.farm?.kitchen?.restaurant)
  const shift = computed(() => restaurant.value?.shift)
  const place = ref('foodBench'),
    seatIndex = ref(0)
  const available = (id) => !island.value?.life?.hidden?.includes(id)
  let timer,
    lastTick = 0,
    disposed = false
  function schedule() {
    clearTimeout(timer)
    const s = shift.value
    if (disposed || !s || document.hidden || offline.value) return
    // 暂停时只低频读档，另一台设备恢复后无需手动刷新。
    if (s.pausedAt) {
      timer = setTimeout(async () => {
        if (!busy.value) await store.request()
        schedule()
      }, 12000)
      return
    }
    // 只在到达下一段表演或在线保活时联系服务端，不按帧轮询。
    const due = Math.min(
      s.endsAt > now.value ? s.endsAt : Infinity,
      ...s.guests.map((g) => (g.until > now.value ? g.until : now.value + 650)),
      s.nextAt > now.value ? s.nextAt : Infinity
    )
    const delay = Math.max(300, Math.min(7200, due - now.value + 75))
    timer = setTimeout(async () => {
      if (document.hidden || shift.value?.id !== s.id) return
      if (!busy.value && performance.now() - lastTick > 270) {
        lastTick = performance.now()
        await life('TICK')
      }
      schedule()
    }, delay)
  }
  document.addEventListener('visibilitychange', schedule)
  onUnmounted(() => document.removeEventListener('visibilitychange', schedule))
  watch([shift, offline, username], schedule, { immediate: true })
  onUnmounted(() => {
    disposed = true
    clearTimeout(timer)
  })
  watch(shift, (next, prev) => {
    if (prev && !next && restaurant.value?.report && !destination.value && !inCart.value)
      notify('今天也辛苦啦', 'receipt')
    if (next && !prev && home.indoor.value) home.leave()
  })
  async function command(action, value = '') {
    if (busy.value || destination.value) return false
    const ok = await life(action, value)
    if (!ok) {
      if (error.value) notify(error.value)
      return false
    }
    if (sound.value) chime()
    return true
  }
  async function manage(action, value) {
    if (action === 'OPEN' && scene.value?.patioBusy()) return notify('等小猫吃完这一口吧')
    if (!(await command(action, value))) return
    close()
    if (action === 'OPEN') {
      if (inCart.value) exit()
      home.leave()
      scene.value?.focusArea('food')
      notify('小猫出发啦，准备迎客')
    } else if (action === 'CLOSE' && shift.value) notify('招待完这桌就打烊')
    else if (action !== 'CLOSE') notify(action === 'PAUSE' ? '休息一会儿' : '继续营业')
  }
  async function help(kind, guest) {
    const g = guest || shift.value?.guests.find((g) => g.phase === 'cook')
    if (!g || !kind || !shift.value || shift.value.pausedAt || g.helped?.includes(kind)) return false
    if (['water', 'deliver', 'clean'].includes(kind)) {
      if (inCart.value) exit()
      if (home.indoor.value) home.leave()
      close()
      return scene.value?.tableTool(kind, g.id)
    }
    const hearts = shift.value.hearts
    if (!(await command('HELP', g.id + ':' + kind))) return false
    if (!shift.value?.guests.find((v) => v.id === g.id)?.helped.includes(kind)) return false
    const n = shift.value.hearts
    notify(
      (n >= 5 && hearts < 5 ? '黄金搭档' : prompts[kind] || '谢谢你') +
        '  ' +
        '♥'.repeat(n) +
        '♡'.repeat(5 - n)
    )
    const target = g.table >= 0 ? 'foodTable' + g.table : 'foodCart'
    if (!inCart.value) scene.value?.burst(target)
    return true
  }
  function table(id, index = 0) {
    if (shift.value || scene.value?.patioBusy()) return
    place.value = id
    seatIndex.value = index
    open('patio')
  }
  function interact(part, point) {
    if (destination.value) return false
    if (part === 'serviceSign') {
      open('diner')
      return true
    }
    const [type, id, idx] = part.split(':')
    const key = type === 'stool' ? id : type === 'table' ? 'foodTable' + id : type
    const isTable = key.startsWith('foodTable')
    if (!isTable && key !== 'foodBench' && type !== 'guest') return false
    if (!shift.value) {
      if (key === 'foodBench') rest(key, 0)
      else if (isTable) table(key, idx == null ? 2 : Number(idx))
      return true
    }
    if (shift.value.pausedAt) {
      open('diner')
      return true
    }
    const g = shift.value.guests.find((g) => (type === 'guest' ? g.id === id : 'foodTable' + g.table === key))
    if (!g) {
      open('diner')
      return true
    }
    const kind = gestures[g.phase]
    if (g.line || names[g.id]) say(g.line || names[g.id] + ' · ' + labels[g.phase], point)
    if (kind) help(kind, g)
    return true
  }
  function rest(id, index) {
    if (shift.value) return open('diner')
    if (!scene.value?.patio(id, index, 'rest')) return notify('小猫一会儿再来')
    place.value = id
    seatIndex.value = index
    notify('吹吹海风，晒晒太阳', 'patio')
  }
  function outdoor(recipe) {
    if (inCart.value) exit()
    home.leave()
    const id = ['foodTable0', 'foodTable1'].find(available)
    if (!id) return notify('先摆一张露天餐桌吧')
    return sit('eat', recipe, id, 2)
  }
  async function sit(action, recipe, id = place.value, index = seatIndex.value) {
    if (busy.value || scene.value?.patioBusy() || shift.value) return
    if (!scene.value?.patio(id, index, 'rest')) return notify('这里暂时走不到')
    close()
    if ((action === 'eat' || action === 'apple') && !(await command('EAT', recipe))) return
    if (action !== 'rest') scene.value?.patio(id, index, action, recipe)
  }
  function stock() {
    const { dishes: bowls, ingredients } = island.value.farm.kitchen
    return dishes.map((id) => {
      const rule = island.value.rules.recipes[id],
        veg = id.replace('Soup', '')
      return { id, veg, ...rule, prepared: bowls[id] || 0, raw: ingredients[veg] || 0 }
    })
  }
  return { shift, restaurant, help, manage, interact, place, seatIndex, rest, sit, stock, outdoor }
}
