// 各面板共用的展示信息，个人记录只按需读取。
export const categories = {
  goal: '其他',
  study: '阅读',
  sport: '运动',
  work: '工作',
  sleep: '早睡',
  water: '喝水',
  code: '编程',
}
export const trophies = {
  study: '书架',
  sport: '哑铃',
  work: '工具箱',
  sleep: '月亮挂饰',
  water: '泉水',
  code: '小机器人',
  goal: '纪念碑',
}

export const fishTypes = {
  puffer: { name: '河豚', hint: '全天可钓', price: 6, color: '#e7ac3c' },
  bluefish: { name: '蓝鳍鱼', hint: '全天可钓', price: 8, color: '#318ada' },
  clown: { name: '小丑鱼', hint: '晴朗的白天', price: 10, color: '#f67529' },
  lantern: { name: '灯笼鱼', hint: '入夜后', price: 10, color: '#5651a1' },
  snowfish: { name: '雪花鱼', hint: '下雪时', price: 20, color: '#81cbdb' },
  rainfish: { name: '彩虹鱼', hint: '雨过天晴', price: 25, color: '#e97b98' },
  jelly: { name: '星光水母', hint: '流星雨期间', price: 30, color: '#b995ec' },
  koi: { name: '黄金锦鲤', hint: '全天罕见', price: 50, color: '#f69f0d' },
}
export const fishNames = Object.fromEntries(Object.entries(fishTypes).map(([id, fish]) => [id, fish.name]))

export const wildlife = {
  shell: ['贝壳', '潮水退去时'],
  rareShell: ['彩虹贝壳', '雨后的沙滩'],
  wood: ['漂流木', '海潮带上岸'],
  chest: ['宝箱', '留意风雨过后的海边'],
  wildflower: ['野花', '草地上的小惊喜'],
  puddle: ['小水坑', '雨天与雨后'],
  snowman: ['雪人', '雪天亲手堆一个'],
  ship: ['神秘船只', '留意起雾的海面'],
  gull: ['海鸥', '拾取一份海鸥礼物'],
  butterfly: ['蝴蝶', '暖季的晴天'],
  firefly: ['萤火虫', '暖季的夜晚'],
  snail: ['蜗牛', '湿润的草地'],
  frog: ['青蛙', '雨天的小水坑'],
  bunny: ['小兔', '偶尔来做客'],
  fox: ['小狐狸', '等它在岛上安家'],
}
export const wonders = {
  aurora: ['极光', '留意冬夜的天空'],
  meteor: ['流星雨', '晴夜里可以许愿'],
  rainbow: ['彩虹', '一场雨刚刚停下'],
  doubleRainbow: ['双彩虹', '雨后偶尔成双'],
  whale: ['鲸鱼', '海面掠过一道水花'],
  blue: ['荧光海', '夜间发亮的浪花'],
  moon: ['超级月亮', '晴夜特别亮的月光'],
}
export const souvenirs = {
  wild: ['旧航海图', '看看瀑布旁的木箱'],
  reef: ['月光珍珠', '找找贝壳里的珠光'],
  archipelago: ['海风徽章', '找找松林下的木箱'],
}

export const homes = [
  { name: '温馨木屋', level: 1, coins: 0, wood: 0 },
  { name: '花园小屋', level: 5, coins: 150, wood: 1 },
  { name: '阁楼海景房', level: 8, coins: 300, wood: 2 },
  { name: '双层别墅', level: 12, coins: 600, wood: 3 },
  { name: '玻璃花房庄园', level: 18, coins: 1200, wood: 4 },
]
export const areas = {
  garden: { name: '菜园', level: 8, coins: 180 },
  aquarium: { name: '水下世界', level: 8, coins: 300, hint: '鱼缸扩到 10 条' },
  forest: { name: '森林瀑布', level: 15, coins: 450 },
  spring: { name: '温泉', level: 15, coins: 600, gems: 1 },
  observatory: { name: '天文台', level: 20, coins: 800, gems: 2, hint: '晴夜也能许愿' },
  archipelago: { name: '私人群岛', level: 30, coins: 1500, gems: 3, hint: '解锁群岛航线' },
}

const personalities = {
  clingy: ['黏人', '最喜欢挨着你晒太阳。'],
  foodie: ['贪吃', '听见面包袋响，耳朵就竖起来了。'],
  shy: ['胆小', '下雨时喜欢躲在屋檐下。'],
  playful: ['调皮', '总想追上那只飞得最低的海鸥。'],
  cool: ['高冷', '尾巴悄悄地向你这边偏了一点。'],
}
export const catDetails = (type) => personalities[type] || ['好奇', '正慢慢熟悉这座岛。']
