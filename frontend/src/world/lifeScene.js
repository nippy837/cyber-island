import { createGuests } from './restaurant/guests.js'
import { createSkipper } from './skipper.js'
import { createBeachPlay } from './beachPlay.js'
import { group } from './shapes.js'
import { createCompanion } from './companion.js'
import { createKitchenGarden } from './kitchenGarden.js'
import { createHomestead } from './homestead.js'
import { openSites } from './shore.js'
import { createHabitat } from './habitat.js'
import { createWonders } from './wonders.js'
import { createExpeditions } from './expeditions.js'

// 存档驱动建设、纪念树和可收集物。逐帧更新只负责运动，不产生离线收益。
export function createLifeScene(scene, kitten, invalidate, anchors) {
  // 天气、海鸟等仍各自更新，在水下统一隐藏，返航时直接恢复当前时刻的状态。
  const surface = group(scene, 0, 0, 0)
  const tags = ['sea', 'cloud', 'gull', 'rock', 'buoy', 'fish', 'butterfly', 'firefly', 'letter']
  for (const node of [...scene.children]) {
    if (
      tags.includes(node.userData.part) ||
      node.isInstancedMesh ||
      node.geometry?.isInstancedBufferGeometry
    ) {
      surface.add(node)
    }
  }
  const root = group(scene, 0, 0, 0)
  root.visible = false
  const home = createHomestead(root, anchors)
  const beach = createBeachPlay(scene)
  const garden = createKitchenGarden(anchors.garden)
  const habitat = createHabitat(root, anchors)
  const cat = createCompanion(root, kitten, anchors)
  const guests = createGuests(root,anchors,cat.nav)
  const wonders = createWonders(scene)
  const expedition = createExpeditions(scene)
  let previous, previousWonder, previousPreview, skipper, sites
  return {
    visitPatio: cat.visitPatio,
    patio: cat.patio,
    summon: cat.summon,
    motion: cat.motion,
    travel: cat.travel,
    kitchenTrip: cat.kitchenTrip,
    walkTo: cat.walkTo,
    greetSkipper: () => skipper?.greet(),
    dispose() { guests.dispose(); skipper?.dispose() },
    catReact: (id, direction) => cat.react(id, direction),
    feedFish(id) {
      expedition.feed?.(id)
      skipper?.greet()
    },
    playBeach: beach.play,
    sync(state, now, dark, conditions, own, seeds) {
      const life = state.life || {}
      const preview = conditions.end ? null : conditions.weather
      const underwater = state.expedition === 'reef' || state.expedition === 'tide'
      const wonder = underwater ? null : (conditions.wonder ?? (preview ? null : life.wonder))
      const changed = previous !== state || previousWonder !== wonder || previousPreview !== preview
      if (changed) {
        root.visible = !state.expedition
        surface.visible = !underwater
        if (state.expedition && !skipper) skipper = createSkipper(scene, invalidate)
        skipper?.sync(state)
        expedition.sync(state.expedition, state.encounterFish)
        wonders.sync(wonder)
        sites = openSites(state)
        home.sync(life, now, sites)
        habitat.sync(life, preview, own ? state.traces : undefined, sites)
        previous = state
        previousWonder = wonder
        previousPreview = preview
      }
      const grew = garden.sync(state, now, seeds)
      cat.sync(state, now, dark, conditions, own, sites.blocks)
      guests.sync(state,now)
      return habitat.bite(life, now) || changed || grew
    },
    tick(time, dt, still, yaw, carrying, paused = false, quality = 1, camera) {
      if (root.visible) {
        guests.tick(time,dt,still,quality,camera)
        garden.tick(time, dt, still, carrying)
        if (!paused) cat.tick(time, dt, still, yaw)
        home.tick(time)
        beach.tick(dt, still)
        habitat.tick(time, still)
      } else {
        expedition.tick(time)
        skipper?.tick(time, still, yaw)
      }
      wonders.tick(time)
    },
  }
}
