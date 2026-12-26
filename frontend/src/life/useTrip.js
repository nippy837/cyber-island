import { computed, watch } from 'vue'
import { chime } from '../shell/sound.js'
import { fishNames } from './catalog.js'

// 靠岸和保存航程是两件事。场景只保存目视目标，真正的手牌、体力和收获来自当前存档。
export function useTrip(
  { island, busy, error, life },
  { scene, destination, crossSea, sailHome, sound, notify, say }
) {
  const run = computed(() => island.value?.life.voyage?.run)
  const active = computed(() => !!run.value && destination.value?.expedition === run.value.route)
  const encounter = computed(() => (active.value ? run.value.fish : null))
  function depart(summary = '') {
    const trip = run.value
    if (!trip || destination.value) return
    crossSea({
      name: island.value.routes[trip.route]?.name ?? '潮汐湾',
      expedition: trip.route,
      farm: island.value.farm,
      encounterFish: trip.fish,
      placed: [...island.value.placed],
      plots: [null, null, null],
      appleReadyAt: [],
      life: { catLook: island.value.life.catLook },
      day: 1,
      summary,
    })
  }

  async function choose(id) {
    if (!active.value || busy.value) return
    const fish = run.value.fish
    if (!(await life('CHOOSE', id))) return notify(error.value)
    if (id === 'feed') scene.value?.feedFish(fish)
    if (sound.value && ['invite', 'safe', 'dive'].includes(id)) chime()
  }
  function approach(id, point) {
    if (id !== encounter.value) return say(fishNames[id] + '从身边游过', point)
    if (run.value.trust >= run.value.need) return choose('invite')
    if (run.value.food > 0) return choose('feed')
    say('鱼食用完了，可以再陪陪它', point)
  }
  let landing = false
  async function land() {
    if (!active.value || busy.value) return
    const housed = island.value.life.tank.length
    landing = true
    const settled = await life('LAND')
    landing = false
    if (!settled) {
      if (!active.value) sailHome(error.value)
      else notify(error.value)
      return
    }
    const added = island.value.life.tank.length > housed
    sailHome(island.value.feedback || '欢迎回家', added ? 'aquarium' : '')
  }
  // 另一台设备也能继续航行。收到新版本时清掉原来的鱼和失效的手牌。
  watch([run, busy], ([next, writing]) => {
    if (!destination.value?.expedition || writing || landing) return
    if (!active.value) return sailHome('航程已在另一台设备结束')
    const { placed, life } = island.value
    if (
      island.value.farm !== destination.value.farm ||
      next.fish !== destination.value.encounterFish ||
      JSON.stringify(destination.value.life.catLook) !== JSON.stringify(life.catLook) ||
      placed.join() !== destination.value.placed.join()
    ) {
      destination.value = {
        ...destination.value,
        farm:island.value.farm,
        encounterFish: next.fish,
        placed: [...placed],
        life: { catLook: life.catLook },
      }
    }
  })

  return { depart, choose, approach, land }
}
