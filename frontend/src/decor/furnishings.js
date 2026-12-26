import { isMemorial } from '../life/goalTree.js'

export const treasures = { fries: '小薯条', crumbs: '面包屑', rod: '小鱼竿', diamond: '小钻石' }

const head = { slot: 'head', wear: '戴上', remove: '摘下', hint: '猫咪头饰' }
const cape = { slot: 'shoulders', wear: '穿上', remove: '脱下', hint: '猫咪披肩' }
const paw = { slot: 'paw', wear: '拿起', remove: '放下', hint: '猫咪手持' }

export const items = {
  throne: { name: '国王高背椅', art: 'throne.svg', hint: '点椅子邀请小猫入座' },
  boat: { name: '柠檬号帆船', art: 'boat.webp', hint: '点船拜访好友' },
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
export const buildings = ['house', 'tree0', 'tree1']
export const decorations = Object.keys(items).filter((id) => id !== 'boat' && !items[id].wear)
export function itemName(id) {
  if (isMemorial(id)) return '纪念树'
  if (items[id]) return items[id].name
  if (id === 'house') return '小屋'
  if (id === 'tree0') return '大苹果树'
  if (id === 'tree1') return '小苹果树'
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
