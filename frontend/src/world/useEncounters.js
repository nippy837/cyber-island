import { treasures } from '../decor/furnishings.js'
import { wildlife, keepsakes } from '../life/catalog.js'
import { traceLine } from '../life/memories.js'
import { wonders } from '../weather/weather.js'
import { lineFor } from './lines.js'
import { isMemorial } from '../life/goalTree.js'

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
  approach,
  fishAtPier,
  sailHome,
  pickLoot,
  readPage,
}) {
  let inspection = 0
  async function inspectTree(part, point, ticket) {
    if (!own.value) return say('这棵纪念树陪着岛主度过了最初的时光。', point)
    try {
      const data = await readPage('goal-archive', { id: part.slice(6) })
      const tree = data.entries[0]
      if (tree && ticket === inspection && own.value && island.value.life.layout[part]) {
        const letters = Array.from(tree.title)
        const title = letters.length > 12 ? letters.slice(0, 12).join('') + '…' : tree.title
        say('「' + title + '」在 ' + tree.completedOn + ' 长成。', point)
      }
    } catch {
      if (ticket === inspection && own.value) say('暂时没能读到这棵树的回忆。', point)
    }
  }
  async function discover(id, point) {
    const label = (keepsakes[id] || wildlife[id])?.[0] || '海边的小访客'
    if (!own.value || preview.value || !island.value.life.environment.includes(id)) return say(label, point)
    if (keepsakes[id] && island.value.life.discoveries.includes(id))
      return say(label + '已经收在自然图鉴的「四季」里啦。', point)
    if (await runLife('COLLECT', id)) say(island.value.feedback || '你又遇见了' + label + '。', point)
  }
  return function talk(part, point) {
    if (!current.value) return
    inspection++
    if (isMemorial(part)) return inspectTree(part, point, inspection)
    const [kind, id] = part.split(':')
    if (kind === 'souvenir') return findSouvenir(id)
    if (kind === 'reefFish') return approach(id, point)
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
        point
      )
    if (kind === 'eco') return discover(id, point)
    if (kind === 'trace' && own.value) {
      const trace = island.value.traces?.find((record) => record.type === id)
      if (trace) return say(traceLine(trace, island.value.today), point)
    }
    if (kind === 'wonder') return say('遇见了' + (wonders[id] || '海上的奇景') + '，拍张照片留念吧。', point)
    if (['butterfly', 'firefly'].includes(part) && current.value.life?.environment?.includes(part))
      return discover(part, point)
    if (!destination.value && part === 'tank') return open('aquarium')
    if (!destination.value && part === 'lighthouse') return open('explore')
    if (kind === 'area')
      return own.value
        ? open(id === 'observatory' ? 'atlas' : id === 'aquarium' ? 'aquarium' : 'build')
        : say(island.value.rules.areas[id]?.name || '岛主扩建的角落。', point)
    if (own.value) {
      if (part === 'throne') {
        const sitting = scene.value.summon()
        if (sitting === null) return
        return say(
          sitting ? '今天的国王是' + island.value.life.catName + '！' : '小国王去岛上散步啦。',
          point
        )
      }
      if (part === 'mailbox') return open(incoming.value ? 'friends' : 'diary')
      if (part === 'goalTree' || part === 'trophy') return open('trees')
      if (part === 'bobber' || part === 'jetty') return fishAtPier()
    }
    if (part === 'throne') return say('小国王的专属座位。', point)
    if (visiting.value && ['cat', 'mailbox'].includes(part)) return open('host')
    if (part === 'boat') return destination.value ? sailHome() : open('friends')
    if (part === 'loot') return pickLoot(point)
    if (part === 'mailbox' && !own.value) {
      return say(destination.value ? '嘘，岛主的信要留给自己拆。' : '登录后，来这里收朋友的信吧。', point)
    }
    if (part === 'gull' && own.value) {
      if (gullAway.value) return say('我去海那边找宝贝，一小时内回来！', point)
      return say('有只海鸥带了' + treasures[island.value.gullItem] + '，留意沙滩！', point)
    }
    say(
      lineFor(
        part.startsWith('pine') ? 'pine' : part,
        current.value,
        now.value,
        isNight.value,
        climate.value
      ),
      point
    )
  }
}
