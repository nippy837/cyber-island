import { isMemorial } from '../life/goalTree.js'
import { definition } from './placement.js'

export const treasures = { fries: '小薯条', crumbs: '面包屑', rod: '小鱼竿', diamond: '小钻石' }

const head = { slot: 'head', wear: '戴上', remove: '摘下', hint: '猫咪头饰' }
const cape = { slot: 'shoulders', wear: '穿上', remove: '脱下', hint: '猫咪披肩' }
const paw = { slot: 'paw', wear: '拿起', remove: '放下', hint: '猫咪手持' }

export const items = {
  throne: { name: '国王高背椅', art: 'throne.svg', hint: '点椅子邀请小猫入座' },
  boat: { name: '柠檬号帆船', art: 'boat.webp', hint: '点船去探索或拜访好友' },
  tent: { name: '野餐帐篷', art: 'tent.webp' },
  balloons: { name: '彩虹气球', art: 'balloons.webp' },
  windmill: { name: '海风磨坊', art: 'windmill.webp' },
  hollyBow: { name: '圣诞蝴蝶结', art: 'hollyBow.svg', ...head },
  snowCape: { name: '圣诞小斗篷', art: 'snowCape.svg', ...cape },
  candyApple: { name: '苹果糖', art: 'candyApple.svg', ...paw },
  candyCane: { name: '圣诞拐杖糖', art: 'candyCane.svg', ...paw },
  gingerbread: { name: '姜饼人', art: 'gingerbread.svg', ...paw },
  crown: { name: '小皇冠', art: 'crown.svg', ...head },
  cape: { name: '红斗篷', art: 'cape.svg', ...cape },
  scepter: { name: '国王权杖', art: 'scepter.svg', ...paw },
  skirt: {
    name: '桑巴草裙',
    art: 'skirt.svg',
    slot: 'waist',
    hint: '可搭配斗篷',
    wear: '穿上',
    remove: '脱下',
  },
  garland: { name: '热带花环', art: 'garland.svg', ...head },
}

export const clothes = Object.keys(items).filter((id) => items[id].slot)
export const gifts = ['hollyBow', 'snowCape', 'candyApple', 'candyCane', 'gingerbread']
export const festive = ['hollyBow', 'snowCape', 'candyApple']

export function tryOn(placed, id) {
  return [...placed.filter((old) => items[old]?.slot !== items[id].slot), id]
}

export function wardrobeHint(id, placed) {
  const item = items[id]
  const current = item.slot && placed.find((key) => key !== id && items[key]?.slot === item.slot)
  return current ? '换下' + items[current].name : item.hint
}

export const pines = Array.from({ length: 9 }, (_, i) => 'pine' + i)
export const apples = Array.from({ length: 12 }, (_, i) => 'apple' + i)
export const decorations = Object.keys(items).filter((id) => !items[id].wear)
export const buildings = ['house', 'garden', 'plots', 'lighthouse', 'mailbox', 'jetty']
export const foodItems = ['foodCart', 'foodTree', 'foodBench', 'foodTable0', 'foodTable1']
export const coastItems = ['umbrella', 'towel', 'tank', 'forest', 'spring', 'observatory', 'aquarium', 'archipelago']
export const fences = Array.from({ length: 4 }, (_, i) => 'fence' + i)
const labels = {
  foodCart: '小餐车',
  foodTree: '海边苹果树',
  foodBench: '海景长椅',
  foodTable0: '露台餐桌 1',
  foodTable1: '露台餐桌 2',
  house: '小屋',
  lighthouse: '灯塔',
  mailbox: '信箱',
  plots: '花圃',
  garden: '小菜园',
  jetty: '码头',
  umbrella: '遮阳伞',
  towel: '沙滩垫',
  tree0: '大苹果树',
  tree1: '小苹果树',
  goalTree: '初遇纪念树',
  tank: '海上鱼缸',
  forest: '森林瀑布',
  spring: '温泉',
  observatory: '天文台',
  aquarium: '水下世界',
  archipelago: '私人群岛',
}

export const canStow = (id) => !definition(id)?.essential

export function unlocked(island, id) {
  if (decorations.includes(id)) return island.owned?.includes(id)
  if (id === 'tank') return !!island.life?.tank?.length
  if (id === 'goalTree') return island.life?.treeTarget > 0
  if (id !== 'garden' && definition(id)?.zone === 'islet') return island.life?.areas?.includes(id)
  return true
}

export function itemName(id) {
  if (isMemorial(id)) return '纪念树'
  if (items[id]) return items[id].name
  if (labels[id]) return labels[id]
  if (fences.includes(id)) return '木栅栏 ' + (fences.indexOf(id) + 1)
  if (pines.includes(id)) return '松树 ' + (pines.indexOf(id) + 1)
  return '苹果 ' + (apples.indexOf(id) + 1)
}

export function stored(island, id) {
  if (isMemorial(id)) return !island.life.layout[id]
  return items[id] ? !island.placed.includes(id) : !!island.life.hidden?.includes(id)
}

export function appleTree(id) {
  return apples.indexOf(id) < 6 ? 'tree0' : 'tree1'
}
