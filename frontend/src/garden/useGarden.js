import { computed } from 'vue'
import { remaining } from './seeds.js'
import { chime } from '../shell/sound.js'
export function useGarden(
  { island, busy, now, offline, error, request },
  { current, own, destination, gardenScene, sound, dialog, open, notify, say, action, close },
) {
  const plots = computed(() =>
    (island.value?.plots ?? []).map((plot) => {
      if (!plot) return null
      const left = Math.max(0, Math.ceil((plot.readyAt - now.value) / 1000))
      return { ...plot, ...island.value.seeds[plot.kind], left }
    }),
  )
  const ready = computed(() => plots.value.findIndex((p) => p?.left === 0))
  const countdown = computed(() => Math.min(...plots.value.filter(Boolean).map((p) => p.left)))
  async function pickApple(index, point) {
    if (!island.value || busy.value || index < 0) return
    if (!own.value) {
      return say(destination.value ? '这颗苹果留给岛主吧。' : '登录后就能摘苹果、赚金币啦！', point)
    }
    const remain = Math.ceil((island.value.appleReadyAt[index] - now.value) / 1000)
    if (remain > 0) {
      if (point) say('我还在长，再等 ' + remaining(remain) + '就熟啦。', point)
      return
    }
    if (!(await request('PICK_APPLE', String(index)))) {
      if (!dialog.value.open && error.value) notify(error.value)
      return
    }
    if (dialog.value.open) close()
    gardenScene(index)
    if (sound.value) chime()
    if (point) say('摘到红苹果，金币 +2 · 经验 +1', point)
    else notify('摘到红苹果，金币 +2 · 经验 +1')
  }

  function harvest(index) {
    const { name } = plots.value[index]
    action(
      'HARVEST',
      String(index),
      (before, after) =>
        '收获' + name + '，金币 +' + (after.coins - before.coins) + ' · 经验 +' + (after.xp - before.xp),
    )
  }

  function garden(index, point) {
    if (!current.value) return
    if (!own.value) {
      const flower = current.value.plots[index]
      const label = flower
        ? island.value.seeds[flower.kind].name + '正在这里晒太阳。'
        : '一小块松软的泥土，等一颗种子。'
      return say(destination.value ? label : '登录后，来种下第一朵花吧！', point)
    }
    const plot = point && plots.value[index]
    if (plot?.left) return say('我是' + plot.name + '，还有 ' + remaining(plot.left) + '就开花啦。', point)
    if (plot && !offline.value) return harvest(index)
    if (ready.value >= 0 && !offline.value) harvest(ready.value)
    else open('grow')
  }

  return { plots, ready, countdown, pickApple, garden, harvest }
}
