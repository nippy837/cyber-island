<script setup>
import { computed, ref, watch } from 'vue'
import { ChevronRight, Sailboat, UserRoundMinus, UserRoundPlus } from '@lucide/vue'
import { portraitIcon } from './appearances.js'

const props = defineProps({
  island: { type: Object, required: true },
  username: { type: String, required: true },
  friends: { type: Array, default: () => [] },
  people: { type: Array, default: () => [] },
  busy: Boolean,
  loading: Boolean,
})
const emit = defineEmits(['visit', 'action', 'open'])

const entered = ref('')
const removing = ref('')
const nickname = computed(() => entered.value.trim().toLowerCase())
const hasBoat = computed(() => props.island.owned.includes('boat'))
const ready = computed(() => hasBoat.value && props.island.level >= props.island.rules.sailingLevel && props.island.placed.includes('boat'))
const visitors = computed(() => new Map(props.people.map((person) => [person.username, person])))
const groups = computed(() => [
  { label: '好友申请', rows: props.friends.filter((friend) => friend.status === 'INCOMING') },
  { label: '好友列表', rows: props.friends.filter((friend) => friend.status === 'FRIEND') },
  { label: '已发申请', rows: props.friends.filter((friend) => friend.status === 'OUTGOING') },
])
const hint = computed(() => {
  const name = nickname.value
  if (!name) return ''
  if (!/^[a-zA-Z0-9_]{3,24}$/.test(entered.value.trim())) return '昵称是 3 至 24 位英文字母、数字或下划线'
  if (name === props.username) return '这是你自己的昵称，试试好友的吧'
  const match = props.friends.find((friend) => friend.username === name)
  if (match?.status === 'FRIEND') return '你们已经是好友了'
  if (match?.status === 'OUTGOING') return '申请已发出，等对方同意吧'
  if (match?.status === 'INCOMING') return '对方也想加你，请在好友申请里点「同意」'
  return ''
})

// 收到服务器返回的关系后才清空输入，发送失败时保留昵称。
let submitted = ''
function add() {
  if (props.busy || props.loading || !nickname.value || hint.value) return
  submitted = nickname.value
  emit('action', 'ADD', submitted)
}

watch(() => props.friends, (friends) => {
  if (submitted && friends.some((friend) => friend.username === submitted)) {
    if (nickname.value === submitted) entered.value = ''
    submitted = ''
  }
  if (!friends.some((friend) => friend.username === removing.value && friend.status === 'FRIEND')) {
    removing.value = ''
  }
})

watch(() => props.username, () => {
  entered.value = removing.value = submitted = ''
})
</script>

<template>
  <div class="sailing">
    <form @submit.prevent="add">
      <div class="line">
        <label for="friend-name">好友昵称</label>
        <small>我的昵称 · <b>{{ username }}</b></small>
      </div>
      <div class="compose">
        <input
          id="friend-name"
          v-model="entered"
          aria-describedby="friend-hint"
          :readonly="busy"
          placeholder="输入好友的注册账号"
          autocapitalize="none"
          autocomplete="off"
          autocorrect="off"
          spellcheck="false"
          enterkeyhint="send"
        />
        <button class="add" type="submit" :disabled="busy || loading || !nickname || !!hint">
          <UserRoundPlus :size="18" />添加
        </button>
      </div>
      <slot><small id="friend-hint" aria-live="polite">{{ hint || '昵称不区分大小写，对方同意后就能成为好友。' }}</small></slot>
    </form>

    <div v-if="!ready" class="voyage">
      <img src="/art/boat.webp" alt="" />
      <div>
        <strong>{{ island.level < island.rules.sailingLevel ? '升到 ' + island.rules.sailingLevel + ' 级再拜访' : hasBoat ? '帆船还收着' : '买艘帆船去拜访' }}</strong>
        <small v-if="island.level < island.rules.sailingLevel">还差 {{ (island.rules.sailingLevel - 1) * island.rules.xpPerLevel - island.xp }} 经验</small>
        <small v-if="!hasBoat">帆船需要 {{ island.rules.prices.boat }} 金币</small>
        <small v-else-if="!island.placed.includes('boat')">拜访前先摆放帆船</small>
      </div>
      <button v-if="!island.placed.includes('boat')" class="pill" :disabled="busy" @click="emit('open', hasBoat ? 'edit' : 'shop', 'saved')">
        {{ hasBoat ? '去摆船' : '去商店' }}
      </button>
    </div>

    <button class="friends-link" @click="emit('open', 'avatar')">
      <img :src="portraitIcon(island.life.avatar, island.life.catLook)" width="36" height="36" alt="" />
      出行形象
      <small>{{ island.life.avatar?.type === 'human' ? '小人' : '小猫' }}</small>
      <ChevronRight :size="18" />
    </button>

    <p v-if="loading" role="status">正在查看好友…</p>
    <div v-else-if="!friends.length" class="empty">
      <img v-if="ready" src="/art/boat.webp" alt="" />
      <strong>还没有好友</strong>
      <small>加一位好友，看看彼此的小岛吧。</small>
    </div>
    <template v-for="group in groups" :key="group.label">
      <template v-if="group.rows.length">
        <h3>{{ group.label }} <small>{{ group.rows.length }}</small></h3>
        <TransitionGroup name="notify" tag="ul" :aria-label="group.label">
          <li v-for="friend in group.rows" :key="friend.username" :aria-label="friend.username">
            <template v-if="removing === friend.username">
              <span>移除好友「{{ friend.username }}」？</span>
              <button :disabled="busy" @click="removing = ''">取消</button>
              <button class="error" :disabled="busy" @click="emit('action', 'REMOVE', friend.username)">确认移除</button>
            </template>
            <template v-else>
              <img
                v-if="visitors.has(friend.username)"
                class="avatar"
                :src="portraitIcon(visitors.get(friend.username).avatar)"
                alt=""
              />
              <b v-else class="avatar" aria-hidden="true">{{ friend.username[0].toUpperCase() }}</b>
              <span>
                <strong>{{ friend.username }}</strong>
                <small v-if="friend.status === 'FRIEND'">{{ friend.name }} · {{ friend.level }} 级</small>
                <small v-if="visitors.has(friend.username)">正在你岛上</small>
              </span>
              <template v-if="friend.status === 'INCOMING'">
                <button :disabled="busy" @click="emit('action', 'DECLINE', friend.username)">忽略</button>
                <button class="pill" :disabled="busy" @click="emit('action', 'ACCEPT', friend.username)">同意</button>
              </template>
              <button v-else-if="friend.status === 'OUTGOING'" :disabled="busy" @click="emit('action', 'CANCEL', friend.username)">
                取消申请
              </button>
              <template v-else>
                <button v-if="ready" class="pill" :disabled="busy" @click="emit('visit', friend.username)">
                  <Sailboat :size="17" />拜访
                </button>
                <button :aria-label="'移除好友「' + friend.username + '」'" title="移除好友" :disabled="busy" @click="removing = friend.username">
                  <UserRoundMinus :size="19" />
                </button>
              </template>
            </template>
          </li>
        </TransitionGroup>
      </template>
    </template>
  </div>
</template>

<style scoped>
.line,.compose,.voyage,li,h3 { display:flex; align-items:center; gap:8px }
.line { justify-content:space-between; align-items:baseline; flex-wrap:wrap; margin:0 2px }
.line small { overflow-wrap:anywhere; word-break:break-all; text-wrap:balance }
.line b { color:var(--accent-text); user-select:all }
.compose { margin:9px 0 7px }
input { min-width:0; margin:0; padding:13px 14px; font-size:1rem }
button { flex:none; font-size:.9375rem; border-radius:14px }
li button:not(.pill,.error) { color:var(--label-2) }
.add { background:var(--accent-fill); color:white; padding:0 15px; min-height:48px }
.add:disabled { color:var(--label-2); background:var(--fill-2) }
.friends-link { gap:10px; padding-block:10px }
.friends-link small { margin-left:auto; font-size:.9375rem }
.friends-link svg:last-child { margin-left:0 }
.voyage,.empty,ul { border-radius:20px; background:var(--bg-cell); margin:16px 0 0; padding:12px }
.voyage img { width:54px; height:54px }
.voyage div,li span { flex:1; overflow-wrap:anywhere }
strong { font-size:1rem; line-height:1.5 }
.empty,p { text-align:center; padding:20px 8px }
.empty img { width:82px; margin:0 auto 8px }
.empty small { margin-top:4px }
h3 { font-size:1rem; margin:20px 3px 8px }
h3 small { font-size:.9375rem; font-variant-numeric:tabular-nums }
ul { margin:0; list-style:none; padding:0 8px 0 14px }
li { min-height:66px; padding:8px 0; font-size:.9375rem; text-wrap:balance }
li+li { border-top:1px solid var(--fill-2) }
li .avatar { display:grid; place-items:center; width:36px; height:36px; border-radius:50%; color:var(--accent-text); background:var(--fill-2); margin-right:2px; font-size:1rem }
li button:not(.pill) { padding:0 5px }
.pill { padding:0 13px }
@media (hover:hover) {
  li button:not(.pill):not(:disabled):hover { background:var(--fill-2) }
  .add:not(:disabled):hover { filter:brightness(.91) }
}
@media (max-width:370px) {
  li { gap:4px }
  .pill,.add { padding:0 10px }
  input { padding:13px 10px }
  input::placeholder { font-size:.875rem }
  .voyage img { width:40px; height:40px }
  li .avatar { width:32px; height:32px }
}
</style>
