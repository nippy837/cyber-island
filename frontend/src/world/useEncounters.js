import { treasures } from '../decor/furnishings.js'
import { wildlife, areas, fishNames } from '../life/catalog.js'
import { wonders } from '../weather/weather.js'
import { lineFor } from './lines.js'

export function useEncounters({
  island,
  now,
  own,
  scene,
  current,
  destination,
  preview,
  visiting,
  people,
  incoming,
  gullAway,
  isNight,
  climate,
  open,
  say,
  runLife,
  findSouvenir,
  fishAtPier,
  sailHome,
  pickLoot,
}) {
  async function discover(id, point) {
    if (!own.value || preview.value || !island.value.life.environment.includes(id))
      return say(wildlife[id]?.[0] || '海边的小访客', point)
    if (await runLife('COLLECT', id)) say(island.value.feedback || '你又遇见了' + wildlife[id][0] + '。', point)
  }
  return function talk(part, point) {
    if (!current.value) return
    const [kind, id] = part.split(':')
    if (kind === 'souvenir') return findSouvenir(id)
    if (kind === 'reefFish') return say('一条' + fishNames[id] + '从珊瑚间游过。', point)
    if (kind === 'castle') return say('塔楼的窗边，正好能望见西边松林下的宝箱。', point)
    if (kind === 'person') {
      const who = people.value.find((p) => p.username === id)
      if (who) return say(id + (who.waving ? ' 正在挥手！' : ' 正在海边看浪。'), point)
    }
    if (kind === 'explore')
      return say(
        {
          wild: '林间有新鲜的脚印，海风吹得树叶沙沙响。',
          reef: '珊瑚在清澈的海水里慢慢生长。',
          archipelago: '这一片小岛，都是你的家。',
        }[id] || '在陌生的海湾发现了新的风景。',
        point,
      )
    if (kind === 'eco') return discover(id, point)
    if (kind === 'wonder') return say('遇见了' + (wonders[id] || '海上的奇景') + '，拍张照片留念吧。', point)
    if (['butterfly', 'firefly'].includes(part) && current.value.life?.environment?.includes(part))
      return discover(part, point)
    if (kind === 'area')
      return own.value
        ? open(id === 'observatory' ? 'atlas' : id === 'aquarium' ? 'fishing' : 'build')
        : say(areas[id]?.name || '岛主扩建的角落。', point)
    if (own.value) {
      if (part === 'throne') {
        const sitting = scene.value.summon()
        if (sitting === null) return
        return say(sitting ? '今天的国王是' + island.value.life.catName + '！' : '小国王去岛上散步啦。', point)
      }
      if (part === 'cat') return open('cat')
      if (part === 'mailbox') return open(incoming.value ? 'friends' : 'diary')
      if (part === 'house') return open('build')
      if (part === 'goalTree' || part === 'trophy') return open('goals')
      if (part === 'bobber' || part === 'jetty' || part === 'tank') return fishAtPier()
      if (part === 'lighthouse') return open('explore')
    }
    if (part === 'throne') return say('小国王的专属座位。', point)
    if (visiting.value && ['cat', 'mailbox'].includes(part)) return open('host')
    if (part === 'boat') return destination.value ? sailHome() : open('friends')
    if (part === 'loot') return pickLoot(point)
    if (part === 'mailbox' && !own.value) {
      return say(destination.value ? '嘘，岛主的信要留给自己拆。' : '登录后，我会提醒你还有几件待办。', point)
    }
    if (part === 'gull' && own.value) {
      if (gullAway.value) return say('我去海那边找宝贝，一小时内回来！', point)
      return say('有只海鸥带了' + treasures[island.value.gullItem] + '，留意沙滩！', point)
    }
    say(
      lineFor(part.startsWith('pine') ? 'pine' : part, current.value, now.value, isNight.value, climate.value),
      point,
    )
  }
}
