import { ref, computed, watch, nextTick, onUnmounted } from 'vue'
import { isWorking, onTable, taskOf, bowlsOf, hasCarrot } from './pantry.js'

// 过桥和演出可以随时结束。只有抵达并收到服务端确认，才把一碗汤从库存移到桌上。
export function useKitchen(store, ui) {
  const { island, now, busy, offline, request, username } = store
  const { scene, home, close, open, clearFeedback, notify, destination, runLife, calm, legacy } = ui
  const inCart = ref(false),
    transit = ref(''),
    eating = ref(false)
  const task = computed(() => taskOf(island.value))
  let route,
    meal,
    serial = 0,
    retryAt = 0

  function stop() {
    ++serial
    clearInterval(route)
    clearTimeout(meal)
    transit.value = ''
    eating.value = false
  }
  function exit() {
    stop()
    scene.value?.leaveCart()
    inCart.value = false
    clearFeedback()
  }
  watch([username, destination, ui.editing, ui.mode], () => {
    if (transit.value || inCart.value || eating.value) exit()
  })
  onUnmounted(stop)

  // 客户端仅调度刷新。离线、后台和跨设备都由同一份服务端任务决定是否出锅。
  watch([now, task, busy], async () => {
    const job = task.value
    if (
      !job ||
      busy.value ||
      offline.value ||
      document.hidden ||
      now.value < job.readyAt ||
      performance.now() < retryAt
    )
      return
    retryAt = performance.now() + 2000
    await request()
  })
  watch(task, (next, previous) => {
    if (next && !previous) {
      retryAt = 0
      if (transit.value === 'food' || transit.value === 'home') stop()
    }
    if (previous && !next && bowlsOf(island.value) && !destination.value && !inCart.value && !ui.mode.value)
      notify('暖心胡萝卜汤出锅了', 'cart')
  })

  async function enter() {
    if (destination.value || ui.mode.value || ui.editing.value || inCart.value || transit.value) return
    if (legacy.value) return open('account')
    if (!scene.value) return open('recipe')
    home.leave()
    clearFeedback()
    transit.value = 'enter'
    const token = ++serial
    if (!busy.value) request()
    try {
      const ok = await scene.value.enterCart()
      if (token === serial) inCart.value = ok
    } catch (e) {
      console.warn('厨房加载失败', e)
      notify('厨房没能打开，请再试一次')
    } finally {
      if (token === serial) transit.value = ''
    }
  }

  async function finish() {
    const id = transit.value
    if (!id || id === 'enter' || busy.value) return
    stop()
    if (id === 'food') return enter()
    const token = serial
    if (!onTable(island.value) && !(await runLife('SERVE', 'carrotSoup'))) return
    if (token !== serial || !onTable(island.value)) return
    home.enter()
    home.react('table')
    home.observe('table')
    notify('汤放在窗边啦', 'recipe')
  }
  function walk(id) {
    if (destination.value || busy.value || transit.value) return
    home.leave()
    if (inCart.value) exit()
    clearFeedback()
    if (id === 'food' && (task.value || !hasCarrot(island.value))) return enter()
    if (!scene.value) return open('recipe')
    transit.value = id
    if (calm.value || !scene.value.deliver(id)) return finish()
    route = setInterval(() => {
      if (!scene.value?.motion().moving) finish()
    }, 120)
  }
  function focus(place) {
    close()
    scene.value?.kitchenShot(place)
  }
  function interact(part) {
    if (part === 'cart') return enter()
    if (!inCart.value) return
    const key = part.slice(5)
    if (key === 'chef') {
      focus('chef')
      if (!busy.value && !eating.value) runLife('PET')
    } else if (key === 'shelf') open('pantry')
    else if (key === 'book' || key === 'table' || key === 'serve' || key === 'stove') open('recipe')
    else if (['sink', 'board', 'window'].includes(key)) focus(key)
  }
  async function act(action) {
    if (busy.value || destination.value || transit.value || legacy.value) return
    if (action === 'garden') {
      close()
      exit()
      home.leave()
      scene.value?.lookAtPart('garden')
      return open('grow', island.value.plots.length)
    }
    if (action === 'visit') return walk('food')
    if (action === 'home' && inCart.value) return walk('home')
    if (action === 'watch') return focus('auto')
    if (eating.value) return
    const command = { start: 'COOK', eat: 'EAT', drink: 'EAT', home: 'SERVE', store: 'STORE' }[action]
    if (!command) return
    const token = serial
    if (!(await runLife(command, action === 'drink' ? 'table' : 'carrotSoup')) || token !== serial) return
    close()
    await nextTick()
    if (command === 'COOK') {
      if (!inCart.value && scene.value) return enter()
      focus('auto')
    } else if (command === 'STORE') {
      notify('已收回料理库存')
    } else {
      if (!inCart.value) {
        if (!home.indoor.value) home.enter()
        home.observe('table')
      }
      if (command === 'EAT') {
        eating.value = true
        scene.value?.serveMeal()
        meal = setTimeout(() => {
          eating.value = false
        }, 9000)
        if (!inCart.value) notify('暖心胡萝卜汤 · 亲密 +3')
      } else {
        home.react('table')
        notify('汤放在窗边啦', 'recipe')
      }
    }
  }
  return { inCart, transit, eating, act, interact, enter, walk, finish, exit, focus }
}
