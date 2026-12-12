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
  puffer: { name: '河豚', hint: '全天可钓', color: '#e7ac3c' },
  bluefish: { name: '蓝鳍鱼', hint: '全天可钓', color: '#318ada' },
  clown: { name: '小丑鱼', hint: '晴朗的白天', color: '#f67529' },
  lantern: { name: '灯笼鱼', hint: '入夜后', color: '#5651a1' },
  snowfish: { name: '雪花鱼', hint: '下雪时', color: '#81cbdb' },
  rainfish: { name: '彩虹鱼', hint: '雨过天晴', color: '#e97b98' },
  jelly: { name: '星光水母', hint: '流星雨期间', color: '#b995ec' },
  koi: { name: '黄金锦鲤', hint: '全天罕见', color: '#f69f0d' },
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
  bunny: ['小兔', '建岛第 2 天起入住'],
  fox: ['小狐狸', '建岛第 8 天起入住'],
  mushroom: ['红伞菇', '雨停后的草地'],
  bee: ['蜜蜂', '晴或多云的白天，花圃开花或建好菜园'],
  otter: ['小水獭', '鱼缸养鱼或建好水下世界'],
}
export const keepsakes = {
  springBlossom: ['樱花签', '春 · 花瓣压成的小书签'],
  summerStar: ['金海星', '夏 · 潮水送来的星星'],
  autumnLeaf: ['枫叶', '秋 · 留住一抹晚霞'],
  winterFlake: ['雪晶', '冬 · 不会融化的雪花'],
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

// 这里仅定义展示顺序与用途，价格和等级由服务器下发。
export const areaHints = {
  garden: '',
  aquarium: '',
  forest: '',
  spring: '',
  observatory: '晴夜也能许愿',
  archipelago: '解锁群岛航线',
}

const personalities = {
  clingy: ['黏人', '最喜欢挨着你晒太阳。'],
  foodie: ['贪吃', '听见面包袋响，耳朵就竖起来了。'],
  shy: ['胆小', '下雨时喜欢躲在屋檐下。'],
  playful: ['调皮', '总想追上那只飞得最低的海鸥。'],
  cool: ['高冷', '尾巴悄悄地向你这边偏了一点。'],
}
export const catDetails = (type) => personalities[type] || ['好奇', '正慢慢熟悉这座岛。']
