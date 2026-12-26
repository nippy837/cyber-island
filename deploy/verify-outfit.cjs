// 仅在使用独立测试库的本机实例上运行，创建 1 个临时账号，不接收外部地址或跟随重定向。
const assert = require('node:assert/strict')
const { existsSync } = require('node:fs')
const { join } = require('node:path')
const { randomBytes } = require('node:crypto')
assert.deepEqual(process.argv.slice(2), ['--isolated'], '先准备隔离实例，再传入 --isolated')
const { clothes, items, festive, gifts, tryOn } = require('../frontend/src/decor/furnishings.js')
const { createKittenFactory } = require('../frontend/src/world/companion.js')
const { dressKitten, poseWardrobe } = require('../frontend/src/world/wardrobe.js')

// 同岛角色共享网格，但不共享关节或穿戴状态。
const kitten = createKittenFactory()
const local = kitten()
const visitor = kitten()
const rig = local.userData.rig
const other = visitor.userData.rig

for (const id of clothes) {
  assert.ok(existsSync(join(__dirname, '../frontend/public/art/', items[id].art)), id)
  assert.notEqual(rig[id], other[id])
  assert.equal(rig[id].geometry, other[id].geometry)
  assert.ok(rig[id].geometry.attributes.position.array.every(Number.isFinite), id)
}

dressKitten(visitor, festive)
const old = Object.freeze(['boat', 'skirt', 'crown', 'cape', 'scepter'])
const next = festive.reduce(tryOn, old)
assert.deepEqual(next, ['boat', 'skirt', ...festive])

for (const id of clothes) {
  const selected = tryOn(next, id)
  const slots = selected.filter((key) => items[key].slot).map((key) => items[key].slot)
  assert.equal(new Set(slots).size, slots.length, id)
  assert.equal(slots.length, 4)
  assert.ok(selected.includes(id) && selected.includes('boat'))
  dressKitten(local, selected)
  for (const item of clothes) {
    assert.equal(rig[item].visible, selected.includes(item), item)
    assert.equal(other[item].visible, festive.includes(item), '同岛换装互不干扰')
  }
  if (items[id].slot !== 'paw') continue
  for (const [stride, raise, nap] of [
    [0, 0, 0],
    [-1, 1, 0],
    [1, 0.5, 0],
    [0, 0, 1],
  ]) {
    poseWardrobe(rig, stride, raise, nap)
    local.updateMatrixWorld()
    assert.ok(rig.foreleg.visible && rig[id].matrixWorld.elements.every(Number.isFinite))
    assert.ok(rig[id].position.distanceTo(rig.paws[1].paw.position) < 0.07, id + ' 脱离手掌')
  }
}

dressKitten(local, gifts)
assert.equal(gifts.filter((key) => items[key].slot === 'paw' && rig[key].visible).length, 1)
dressKitten(local, [])
poseWardrobe(rig, 0, 0)
assert.ok(!rig.foreleg.visible && clothes.every((id) => !rig[id].visible))
console.log('通过：衣橱图标、换装互斥、同岛骨架隔离、行走跳跃与睡眠握持')

async function verifyHarbor() {
  const headers = { 'Content-Type': 'application/json', 'X-Island-Context': 'guest' }
  const username = 'dress_' + randomBytes(6).toString('hex')
  async function api(endpoint, data) {
    const response = await fetch('http://127.0.0.1:8080/api/island/' + endpoint, {
      headers,
      redirect: 'error',
      method: 'POST',
      body: JSON.stringify(data),
    })
    assert.ok(response.ok, endpoint + ' HTTP ' + response.status)
    const session = response.headers
      .getSetCookie()
      .find((s) => s.startsWith('ISLAND_SESSION=') && !s.includes('Max-Age=0'))
    if (session) headers.Cookie = session.split(';')[0]
    headers['X-Island-Context'] = response.headers.get('X-Island-Context')
    return response.json()
  }

  let state = { revision: 0 }
  for (const value of gifts) {
    state = await api('trial', { type: 'BUY', value, revision: state.revision })
    assert.equal(state.coins, 0)
    assert.ok(state.placed.includes(value))
  }
  state = await api('register', {
    username,
    password: randomBytes(16).toString('hex'),
    keepTrial: true,
    revision: state.revision,
  })

  async function act(type, value) {
    const changes = await api('action', { type, value, revision: state.revision })
    Object.assign(state, changes)
  }
  async function check(outfit) {
    // 心跳中夹带的服饰不能取代服务端从存档推导的穿着。
    const { people } = await api('harbor', { host: '', wave: true, outfit: ['crown', 'boat'] })
    const me = people.find((person) => person.username === username)
    assert.equal(me.avatar.type, 'cat')
    assert.deepEqual(me.outfit.sort(), [...outfit].sort())
    assert.deepEqual(state.placed.slice().sort(), [...outfit].sort())
  }

  await check(['hollyBow', 'snowCape', 'gingerbread'])
  await act('CHECK_IN')
  for (let i = 0; i < 5; i++) await act('PICK_APPLE', String(i))
  await act('BUY', 'cape')
  await check(['hollyBow', 'cape', 'gingerbread'])
  const balance = state.coins
  await act('BUY', 'christmasSet')
  await check(festive)
  await act('TOGGLE', 'candyApple')
  await check(['hollyBow', 'snowCape'])
  await act('TOGGLE', 'cape')
  await check(['hollyBow', 'cape'])
  assert.equal(state.coins, balance)
  assert.deepEqual(state.owned.sort(), [...gifts, 'cape'].sort())
  console.log('通过：逐件领取、海港服饰白名单、肩部和手持替换、旧衣留存及免费换回')
}

verifyHarbor().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
