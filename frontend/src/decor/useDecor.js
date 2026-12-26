import { computed, nextTick } from 'vue'
import { isMemorial } from '../life/goalTree.js'
import { chime } from '../shell/sound.js'
import { apples, appleTree, gifts, items, itemName, stored, treasures } from './furnishings.js'
export function useDecor(
  { island, busy, life, now, error, request },
  { scene, editing, own, sound, loaded, dialog, close, say, notify, action },
) {
  const gullAway = computed(() => island.value.gullReadyAt > now.value)
  function startEdit(id) {
    if (!loaded.value) return notify('请先开启 3D 画面')
    close()
    scene.value.reset()
    scene.value.edit(id)
  }

  async function finishEdit(type) {
    if (!editing.value || busy.value) return
    const { id, x, z, degrees, valid } = editing.value
    if (type === 'LAYOUT' && !valid) return
    const value = type === 'LAYOUT' ? id + ':' + [x, z, degrees].join(',') : id
    if (!(await life(type, value))) return
    await nextTick()
    scene.value.edit(null)
    if (type === 'LAYOUT') scene.value.catReact('curious')
    if (sound.value) chime()
    if (type === 'STOW')
      return notify(
        isMemorial(id) ? '已收起，可在「生活 → 纪念树」里放回' : itemName(id) + '已收起，可在布置里放回',
      )
    if (type === 'RESET_ITEM' && apples.includes(id))
      return notify(stored(island.value, appleTree(id)) ? '已挂回原树，放回树后可见' : '苹果已挂回原树')
    notify(type === 'RESET_ITEM' ? '已放回原位' : '摆放已保存，可以在布置里撤销')
  }

  function useItem(id) {
    if (busy.value || (!own.value && !gifts.includes(id) && id !== 'christmasSet')) return
    if (id === 'christmasSet') return action('BUY', id, '穿上圣诞套装了', true)
    const item = items[id]
    const buying = !island.value.owned.includes(id)
    const removing = !buying && island.value.placed.includes(id)
    const message = removing
      ? '已' + (item.remove || '收起') + item.name
      : item.wear
        ? island.value.life.catName + '已' + item.wear + item.name
        : id === 'boat'
          ? '帆船已靠岸，点船看看出航条件'
          : id === 'throne'
            ? '高背椅已摆好，点它请小猫入座'
            : item.name + '已摆好'
    // 穿搭通常要连选几件，保留衣橱和滚动位置。
    action(buying ? 'BUY' : 'TOGGLE', id, message, !!item.wear)
  }

  async function pickLoot(point) {
    if (!own.value) return say('这是海鸥送给岛主的小礼物，登录后也有你的份！', point)
    if (busy.value || gullAway.value) return
    const item = island.value.gullItem
    if (!(await request('PICK_GULL'))) {
      if (!dialog.value.open && error.value) notify(error.value)
      return
    }
    if (dialog.value.open) close()
    if (sound.value) chime()
    scene.value?.catReact('gift')
    const message = treasures[item] + '收入背包，经验 +' + island.value.rules.gullXp
    if (point) say(message, point)
    else notify(message)
  }

  return { startEdit, finishEdit, useItem, pickLoot, gullAway }
}
