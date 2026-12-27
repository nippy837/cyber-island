import { ref, computed, watch, nextTick, onUnmounted } from 'vue'
import {
  onTable,
  taskOf,
  bowlsOf,
  pantryOf,
  shiftOf,
  recipes,
  hasIngredients,
  defaultRecipe,
} from './pantry.js'
import { recipeOf, cooking } from './recipe.js'

// 过桥和演出可以随时结束。只有抵达并收到服务端确认，才把一碗汤从库存移到桌上。
export function useKitchen(store, ui) {
  const { island, now, busy, offline, request, username } = store
  const { scene, home, close, open, clearFeedback, notify, destination, runLife, calm, legacy } = ui
  const inCart = ref(false),
    transit = ref(''),
    eating = ref(false)
  const task = computed(() => taskOf(island.value))
  const shift = computed(() => shiftOf(island.value))
  const choice = ref('')
  const selected = computed(() => {
    if (eating.value) return choice.value
    return task.value?.recipe || choice.value || defaultRecipe(island.value)
  })
  let carried,
    route,
    meal,
    serial = 0,
    retryAt = 0

  function stop() {
    ++serial
    clearInterval(route)
    clearTimeout(meal)
    transit.value = ''
    carried = null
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
  watch(username, () => {
    choice.value = ''
  })
  watch(shift, (next) => {
    if (next && (transit.value === 'home' || transit.value === 'food' || eating.value)) stop()
  })
  onUnmounted(stop)

  // 客户端仅调度刷新。离线、后台和跨设备都由同一份服务端任务决定是否出锅。
  watch([now, task, busy], async () => {
    const job = task.value
    if (
      !job ||
      shift.value ||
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
    if (previous && !next && shift.value && inCart.value && scene.value?.kitchenFollow()) {
      const diner = shift.value.guests.find((g) => g.phase === 'deliver')
      if (diner) {
        exit()
        nextTick(() => scene.value?.tableTool('deliver', diner.id, true))
      }
    }
    if (previous && !next && !shift.value && bowlsOf(island.value, previous.recipe)) {
      choice.value = previous.recipe
      if (!destination.value && !inCart.value && !ui.mode.value)
        notify(recipeOf(island.value, previous.recipe).name + '出锅了', 'cart')
    }
  })

  async function enter() {
    if (destination.value || ui.mode.value || ui.editing.value || transit.value) return
    if (legacy.value) return open('account')
    if (shift.value && !task.value) return open('diner')
    if (inCart.value) return focus('auto')
    if (!scene.value) return open('recipe')
    close()
    home.leave()
    clearFeedback()
    transit.value = 'enter'
    const token = ++serial
    if (!busy.value && !shift.value) request()
    try {
      const ok = await scene.value.enterCart(store.serverNow)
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
    const recipe = carried
    stop()
    if (id === 'food') return enter()
    if (!recipe || shift.value || onTable(island.value)) return
    const token = serial
    if (!(await runLife('SERVE', recipe)) || token !== serial || !onTable(island.value)) return
    home.enter()
    home.react('table')
    home.observe('table')
    notify('汤放在窗边啦', 'recipe')
  }
  function walk(id, recipe = selected.value) {
    if (destination.value || busy.value || transit.value) return
    if (shift.value && !(id === 'food' && task.value)) return open('diner')
    close()
    home.leave()
    if (inCart.value) exit()
    clearFeedback()
    if (id === 'food' && (task.value || !hasIngredients(island.value, recipe))) return enter()
    if (!scene.value) return open('recipe')
    carried = recipe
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
    if (shift.value?.pausedAt || (shift.value && !task.value)) return open('diner')
    if (task.value) {
      const { help } = cooking(task.value, shift.value, store.serverNow())
      const work = {
        sink: ['wash'],
        board: ['cut', 'pour'],
        stove: ['stir', 'pour', 'ladle'],
        serve: ['garnish', 'ladle'],
      }
      if (help && work[key]?.includes(help)) return act(help)
      if (['chef', 'stove', 'serve', 'sink', 'board', 'window'].includes(key)) return focus(key)
      return open(key === 'shelf' ? 'pantry' : shift.value ? 'diner' : 'recipe')
    }
    if (key === 'chef') {
      focus('chef')
      if (!busy.value && !eating.value) runLife('PET')
    } else if (key === 'shelf') open('pantry')
    else if (key === 'book' || key === 'table' || key === 'serve' || key === 'stove') open('recipe')
    else if (['sink', 'board', 'window'].includes(key)) focus(key)
  }
  async function act(action, recipe = selected.value) {
    if (destination.value || transit.value || legacy.value) return
    if (['wash', 'cut', 'pour', 'stir', 'heat', 'ladle', 'garnish'].includes(action)) {
      return scene.value?.kitchenTool(action)
    }
    if (busy.value) return
    if (eating.value || !recipes.includes(recipe)) return
    if (action === 'watch') return focus('auto')
    if (action === 'visit' && task.value) return enter()
    if (shift.value) return open('diner')
    if (action === 'drink' || action === 'store') recipe = pantryOf(island.value).tableRecipe || 'carrotSoup'
    choice.value = recipe
    if (action === 'select') return
    if (action === 'recipe') return open('recipe')
    if (action === 'outdoor') return ui.outdoor(recipe)
    if (action === 'garden') {
      close()
      exit()
      home.leave()
      scene.value?.lookAtPart('garden')
      return open('grow', island.value.plots.length)
    }
    if (action === 'visit') return walk('food', recipe)
    if (action === 'home' && inCart.value) return walk('home', recipe)
    const command = { start: 'COOK', eat: 'EAT', drink: 'EAT', home: 'SERVE', store: 'STORE' }[action]
    if (!command) return
    // 吃掉最后一碗后，成功回包里已没有这份摆盘。只给用餐动画保留消费前的外观。
    const pantry = pantryOf(island.value)
    const supper = command === 'EAT' && {
      recipe: recipe === 'table' ? pantry.tableRecipe : recipe,
      garnish:
        recipe === 'table'
          ? pantry.tableGarnish
          : recipe === pantry.lastGarnishRecipe
            ? pantry.lastGarnish
            : [],
    }
    const token = serial
    if (!(await runLife(command, action === 'drink' ? 'table' : recipe)) || token !== serial) return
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
        scene.value?.serveMeal(supper)
        meal = setTimeout(() => {
          eating.value = false
          choice.value = ''
        }, 9000)
        if (!inCart.value) {
          const dish = recipeOf(island.value, recipe)
          notify(dish.name + ' · 亲密 +' + dish.bond)
        }
      } else {
        home.react('table')
        notify('汤放在窗边啦', 'recipe')
      }
    }
  }
  return { inCart, transit, eating, selected, act, interact, enter, walk, finish, exit, focus }
}
