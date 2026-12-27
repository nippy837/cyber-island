import { computed, ref } from 'vue'
import { remaining, visibleBeds } from './seeds.js'
import { chime } from '../shell/sound.js'

export function useGarden(
  { island, busy, now, offline, error, request },
  { current, destination, sound, dialog, open, notify, say, close, effect, legacy },
) {
  const plots = computed(() => {
    const state = island.value
    if (!state) return []
    return [...state.plots, ...visibleBeds(state)].map((plot, index) => {
      if (!plot) return null
      const left = Math.max(0, Math.ceil((plot.readyAt - now.value) / 1000))
      const seed = state.seeds[plot.kind]
      const stolen = state.stolen?.[index] ?? 0
      return { ...plot, ...seed, left, stolen, reward: Math.max(0, seed.reward - stolen) }
    })
  })
  const first = computed(() => island.value?.plots.length ?? 3)
  const ready = computed(() => plots.value.findIndex((p) => p?.left === 0))
  const flowerReady = computed(() => plots.value.findIndex((p, i) => i < first.value && p?.left === 0))
  const chosenPlot = ref(null)

  async function submit(type, value, index, name, point) {
    if (busy.value || destination.value || !island.value) return
    if (legacy.value) return open('account')
    const before = island.value
    if (!(await request(type, value, type === 'PLANT' ? { plot: index } : {}))) {
      if (!dialog.value.open && error.value) notify(error.value)
      return
    }
    if (dialog.value.open) close()
    if (sound.value) chime()
    const part =
      type === 'PICK_APPLE'
        ? 'apple' + index
        : index >= first.value
          ? 'bed:' + (index - first.value)
          : 'plot' + index
    effect(part, type, point)
    if (type === 'PLANT') return notify(name + '已种下')
    const coins = island.value.coins - before.coins
    const xp = island.value.xp - before.xp
    const share = type === 'HARVEST' && before.stolen?.[index]
    const note = share ? ' · 好友偷走了 ' + share + ' 金币' : ''
    const carrot = type === 'HARVEST' && before.farm?.beds?.[index - first.value]?.kind === 'carrot'
    const amount = part.startsWith('bed:') || type === 'PICK_APPLE' ? ' +1' : ''
    notify(
      name + amount + '  +' + coins + ' 金币 · +' + xp + ' 经验' + note,
      carrot && !before.farm.guide && !before.farm.kitchen?.restaurant?.shift ? 'cookTrip' : '',
    )
  }

  function pickApple(index, point) {
    if (!island.value || busy.value || index < 0) return
    if (destination.value) return say('这颗留给岛主吧。', point)
    const left = Math.ceil((island.value.appleReadyAt[index] - now.value) / 1000)
    if (left > 0) {
      if (point) say('再等 ' + remaining(left) + ' 就熟了。', point)
      return
    }
    return submit('PICK_APPLE', String(index), index, '苹果', point)
  }

  function plant(index, kind) {
    const seed = island.value?.seeds[kind]
    if (seed && plots.value[index] === null) return submit('PLANT', kind, index, seed.name)
  }

  function harvest(index, point) {
    const plot = plots.value[index]
    if (plot && !plot.left) return submit('HARVEST', String(index), index, plot.name, point)
  }

  function garden(index, point) {
    if (!current.value || busy.value) return
    if (destination.value) {
      if (destination.value.username) return open('host', index)
      return
    }
    const plot = plots.value[index]
    if (plot?.left && point) return say(plot.name + ' · ' + remaining(plot.left), point)
    if (plot && !offline.value) return harvest(index, point)
    open('grow', index)
  }

  return { plots, chosenPlot, ready, flowerReady, pickApple, garden, plant, harvest }
}
