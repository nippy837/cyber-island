import { createBeachPlay } from './beachPlay.js'
import { group } from './shapes.js'
import { createCompanion } from './companion.js'
import { createKitchenGarden } from './kitchenGarden.js'
import { createHomestead } from './homestead.js'
import { createHabitat } from './habitat.js'
import { createWonders } from './wonders.js'
import { createExpeditions } from './expeditions.js'

// 存档驱动建设、纪念树和可收集物。逐帧更新只负责运动，不产生离线收益。
export function createLifeScene(scene, kitten) {
  // 天气、海鸟等仍各自更新，在水下统一隐藏，返航时直接恢复当前时刻的状态。
  const surface = group(scene, 0, 0, 0)
  const tags = ['sea', 'cloud', 'gull', 'rock', 'buoy', 'fish', 'butterfly', 'firefly', 'letter']
  for (const node of [...scene.children]) {
    if (tags.includes(node.userData.part) || node.isInstancedMesh || node.geometry?.isInstancedBufferGeometry) {
      surface.add(node)
    }
  }
  const root = group(scene, 0, 0, 0)
  root.visible = false
  const cat = createCompanion(root, kitten)
  const home = createHomestead(scene, root)
  const beach = createBeachPlay(scene)
  const garden = createKitchenGarden(root)
  const habitat = createHabitat(root)
  const wonders = createWonders(scene)
  const expedition = createExpeditions(scene)
  let previous, previousWonder, previousPreview
  return {
    summon: cat.summon,
    playBeach: beach.play,
    sync(state, now, dark, conditions, own, seeds) {
      const life = state.life || {}
      const preview = conditions.end ? null : conditions.weather
      const wonder = state.expedition === 'reef' ? null : (conditions.wonder ?? (preview ? null : life.wonder))
      const changed = previous !== state || previousWonder !== wonder || previousPreview !== preview
      if (changed) {
        root.visible = !state.expedition
        surface.visible = state.expedition !== 'reef'
        expedition.sync(state.expedition)
        wonders.sync(wonder)
        home.sync(life, now)
        habitat.sync(life, preview, own ? state.traces : undefined)
        previous = state
        previousWonder = wonder
        previousPreview = preview
      }
      cat.sync(state, now, dark, conditions, own)
      const grew = garden.sync(state, now, seeds)
      return habitat.bite(life, now) || changed || grew
    },
    tick(time, dt, still, catTime) {
      if (root.visible) {
        cat.tick(time, dt, still, catTime)
        home.tick(time)
        beach.tick(dt, still)
        garden.tick(time, dt, still)
        habitat.tick(time, still)
      } else expedition.tick(time)
      wonders.tick(time)
    },
  }
}
