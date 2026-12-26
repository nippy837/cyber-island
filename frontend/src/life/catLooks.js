// 调色板、预设和微调范围在模型、相册、出行与衣橱间复用。
export const coatColors = {
  apricot: '#ffbe7d',
  oat: '#e8d5ba',
  honey: '#e89a5c',
  ash: '#a89995',
  ginger: '#ffab4c',
  cream: '#f4d29b',
  snow: '#fff6e9',
  smoke: '#8997aa',
  cocoa: '#98604a',
  midnight: '#39405d',
  peach: '#ffa991',
  lilac: '#b9a6d8',
}
export const eyeColors = {
  brown: '#623e2e',
  ink: '#38556b',
  amber: '#e79731',
  jade: '#36b68d',
  blue: '#4aacec',
  violet: '#9a7ce4',
}
export const catOptions = {
  body: { cream: '奶油圆润', cloud: '蓬松团子', mochi: '糯米团子' },
  face: { round: '圆脸', bun: '包子脸', wide: '扁圆脸' },
  eyeShape: { bead: '豆豆眼', oval: '椭圆眼', bright: '灵动圆眼' },
  blush: { soft: '渐变', lines: '短线', none: '不加腮红' },
  ears: { classic: '立耳', fold: '折耳', tuft: '簇毛耳', round: '圆耳' },
  tail: { classic: '长尾', fluffy: '蓬松尾', bob: '短尾', curl: '卷尾' },
  fur: { short: '柔顺短毛', fluffy: '蓬松长毛', velvet: '细腻绒毛' },
  coat: {
    apricot: '杏酪',
    oat: '燕麦',
    honey: '蜂糖',
    ash: '暖灰',
    ginger: '橘糖',
    cream: '奶油',
    snow: '雪白',
    smoke: '雾灰',
    cocoa: '可可',
    midnight: '墨黑',
    peach: '蜜桃',
    lilac: '丁香',
  },
  pattern: { tabby: '虎斑', solid: '纯色', tuxedo: '燕尾服', calico: '三花', cow: '奶牛', point: '重点色' },
  eyes: { brown: '栗棕', ink: '墨蓝', amber: '琥珀', jade: '翡翠', blue: '湖蓝', violet: '紫罗兰' },
  neck: { sage: '鼠尾草', rose: '蔷薇', sky: '晴空', none: '不佩戴' },
}
export const catParts = {
  body: '体型',
  face: '脸型',
  eyeShape: '眼型',
  blush: '腮红',
  ears: '耳朵',
  tail: '尾巴',
  fur: '毛发',
  coat: '毛色',
  pattern: '花纹',
  eyes: '瞳色',
  neck: '颈巾',
}
export const catDials = { length: '毛长', fluff: '蓬松度', roundness: '圆润度' }
export const defaultLook = Object.freeze({
  coat: 'apricot',
  pattern: 'tabby',
  ears: 'classic',
  tail: 'classic',
  eyes: 'brown',
  body: 'cream',
  fur: 'velvet',
  length: 55,
  fluff: 52,
  roundness: 55,
  face: 'round',
  eyeShape: 'oval',
  blush: 'lines',
  neck: 'sage',
})
export const catPresets = [
  { ...defaultLook, fur: 'short', length: 32, fluff: 38, roundness: 64, eyeShape: 'bead', blush: 'soft' },
  {
    ...defaultLook,
    body: 'cloud',
    fur: 'fluffy',
    length: 86,
    fluff: 91,
    roundness: 78,
    face: 'bun',
    eyeShape: 'bead',
    blush: 'soft',
  },
  { ...defaultLook, body: 'mochi', length: 44, fluff: 49, roundness: 90, face: 'wide' },
]

export function normalizeCatLook(look) {
  const result = { ...defaultLook }
  for (const [key, choices] of Object.entries(catOptions)) {
    const id = look?.[key]
    if (typeof id === 'string' && Object.hasOwn(choices, id)) result[key] = id
  }
  for (const key of Object.keys(catDials)) {
    const x = look?.[key]
    if (Number.isInteger(x)) result[key] = Math.max(0, Math.min(100, x))
  }
  return result
}
export const sameLook = (a, b) => Object.keys(defaultLook).every((key) => a[key] === b[key])

// 只合并本地真正改过的字段，别的设备换了花色仍能保留。
export function rebaseLook(next, previous, draft) {
  const result = { ...next }
  for (const key of Object.keys(defaultLook)) {
    if (draft[key] !== previous[key]) result[key] = draft[key]
  }
  return result
}

export function randomLook() {
  const pick = (rows) => rows[Math.floor(Math.random() * rows.length)]
  const look = { ...pick(catPresets) }
  for (const [key, options] of Object.entries(catOptions)) {
    if (['body', 'fur', 'face'].includes(key) && Math.random() < 0.56) continue
    look[key] = pick(Object.keys(options))
  }
  if (look.pattern === 'cow') look.coat = pick(['midnight', 'smoke', 'cocoa', 'ash'])
  if (Math.random() < 0.46) look.eyes = 'brown'
  return look
}
