import { onUnmounted, ref, shallowRef } from 'vue'

// 好友列表单独刷新，账号或关系变化时不再接收旧列表。
export function useFriends(username, readPage) {
  const friends = shallowRef([])
  const friendsLoaded = ref(false)
  const friendsUnavailable = ref(false)
  let friendRead
  async function readFriends() {
    if (!username.value || document.hidden || friendRead) return
    const read = new AbortController()
    friendRead = read
    try {
      const data = await readPage('friends', {}, read.signal)
      if (friendRead !== read) return
      if (!Array.isArray(data.friends)) throw new Error()
      replace(data.friends)
    } catch {
      if (friendRead === read) friendsUnavailable.value = true
    } finally {
      if (friendRead === read) friendRead = null
    }
  }

  function stopFriendRead() {
    friendRead?.abort()
    friendRead = null
  }

  function replace(list) {
    stopFriendRead()
    friends.value = list ?? []
    friendsLoaded.value = !!list
    friendsUnavailable.value = false
  }

  onUnmounted(stopFriendRead)
  return { friends, friendsLoaded, friendsUnavailable, readFriends, replace }
}
