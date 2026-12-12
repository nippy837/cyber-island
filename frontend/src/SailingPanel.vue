<script setup>
import { computed, ref, watch } from 'vue'
import { ArrowRight, ChevronRight, MapPin, Share2, Trash2 } from '@lucide/vue'

const props = defineProps({ island: { type: Object, required: true }, busy: Boolean })
const emit = defineEmits(['visit', 'remove', 'share'])
const entered = ref('')
const removing = ref('')
const ready = computed(() => props.island.level >= 3)
const recent = computed(() => props.island.friends.slice(0, 20))
const codeError = computed(() => {
  if (!entered.value) return ''
  if (!/^[A-Z0-9]{12}$/.test(entered.value)) return '请填写 12 位英文字母或数字'
  return entered.value === props.island.inviteCode ? '这是你自己的登岛码，换个好友的试试。' : ''
})

watch(() => props.island.inviteCode, () => {
  entered.value = ''
  removing.value = ''
})

function normalize(event) {
  const field = event.target
  const code = field.value.replace(/[\s\p{Pd}]+/gu, '').toUpperCase()
  if (field.value !== code) field.value = code
  entered.value = code
}

function visit(code) {
  if (props.busy || !ready.value || !code) return
  removing.value = ''
  emit('visit', code)
}

function remove(code) {
  if (props.busy || removing.value !== code) return
  removing.value = ''
  emit('remove', code)
}
</script>

<template>
  <div class="sailing">
    <template v-if="!ready">
      <div class="voyage">
        <img src="/art/boat.webp" alt="" />
        <div>
          <strong>升到 3 级就能出海</strong>
          <small>当前 {{ island.level }} 级 · 还差 {{ 100 - island.xp }} 经验</small>
        </div>
        <progress :value="island.xp" max="100" aria-label="解锁乘船拜访的经验进度" />
        <small class="scale">经验 {{ island.xp }} / 100</small>
      </div>
      <p>签到、完成待办各得 10 经验。摘苹果、收花和捡起海鸥掉落的物品也能升级。</p>
      <p>出海前，先把登岛码发给好友，邀请他们来看你的小岛。</p>
    </template>

    <template v-else>
      <form @submit.prevent="!codeError && visit(entered)">
        <label for="destination">好友的登岛码</label>
        <div class="route">
          <input
            id="destination"
            :value="entered"
            :readonly="busy"
            :aria-invalid="Boolean(codeError)"
            aria-describedby="destination-note"
            placeholder="输入或粘贴 12 位登岛码"
            autocapitalize="characters"
            autocomplete="off"
            autocorrect="off"
            spellcheck="false"
            @input="normalize"
          />
          <button class="primary" :disabled="busy || !entered || Boolean(codeError)">出发</button>
        </div>
        <small id="destination-note" :class="{ error: codeError }" aria-live="polite">
          {{ codeError || '拜访后会自动记住这座小岛。' }}
        </small>
      </form>
    </template>

    <button type="button" class="share" :disabled="busy" @click="emit('share')">
      <Share2 :size="18" />分享我的登岛码<ChevronRight :size="17" />
    </button>

    <div v-if="ready && recent.length">
      <h3>最近拜访 <small>保留最近 20 座小岛</small></h3>
      <div class="destinations">
        <div class="stop" v-for="friend in recent" :key="friend.code">
          <div v-if="removing === friend.code" class="confirm">
            <span>从最近拜访中移除「{{ friend.name }}」？</span>
            <button :disabled="busy" @click="removing = ''">取消</button>
            <button :disabled="busy" class="error" @click="remove(friend.code)">确认移除</button>
          </div>
          <div v-else class="choice">
            <button class="visit" :disabled="busy" @click="visit(friend.code)">
              <MapPin :size="20" />
              <span>{{ friend.name }}<small>尾号 {{ friend.code.slice(-4) }}</small></span>
              <ArrowRight :size="17" />
            </button>
            <button :aria-label="'移除「' + friend.name + '」'" :disabled="busy" @click="removing = friend.code">
              <Trash2 :size="18" />
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.voyage,.destinations { background:var(--bg-cell); border-radius:20px; padding:12px 16px }
.voyage { display:grid; grid-template-columns:auto 1fr; align-items:center; gap:9px 12px }
.voyage img { width:clamp(62px,17vw,82px) }
.voyage strong { font-size:1.125rem; line-height:1.6 }
.voyage small,form small { margin-top:6px; font-size:.875rem }
.voyage .scale { grid-column:1/-1; margin:0; justify-self:end; font-variant-numeric:tabular-nums }
progress { grid-column:1/-1; width:100%; height:10px; appearance:none; border:0; border-radius:12px; background:var(--fill-2); overflow:hidden }
progress::-webkit-progress-bar { background:transparent }
progress::-webkit-progress-value { border-radius:12px; background:var(--accent-fill); transition:width .32s var(--ease) }
progress::-moz-progress-bar { border-radius:12px; background:var(--accent-fill) }
.route,.choice,.confirm,h3 { display:flex; align-items:center; gap:8px }
.route { margin-top:9px }
.route input { margin:0; padding:13px; font-size:1rem; min-width:0; border-radius:15px }
.route .primary { margin:0; width:auto; flex:none; border-radius:15px; min-height:48px }
.share { width:100%; background:var(--fill-2); color:var(--accent-text); min-height:48px; border-radius:16px; margin-top:16px; font-size:.9375rem }
h3 { font-size:1rem; justify-content:space-between; margin:22px 2px 10px; flex-wrap:wrap }
.destinations { padding:2px 8px }
.stop + .stop { border-top:1px solid var(--fill-2) }
.stop button { border-radius:14px; font-size:.9375rem }
.choice { gap:4px; padding:5px 0 }
.choice button { color:var(--label-2) }
.choice .visit { flex:1; gap:10px; color:var(--accent-text); text-align:left; padding:7px 10px; min-width:0 }
.visit span { flex:1; overflow-wrap:anywhere; color:var(--label); font-size:1rem }
.confirm { justify-content:flex-end; padding:8px; flex-wrap:wrap; font-size:.9375rem }
.confirm span { flex:1 0 120px; overflow-wrap:anywhere }
.confirm .error { padding:0 6px }
@media (hover:hover) {
  .stop button:not(:disabled):hover { background:var(--fill-2) }
  .share:not(:disabled):hover { background:var(--bg-cell) }
}
@media(max-width:370px) {
  .route input { font-size:1rem; padding:12px 10px }
  .route .primary { padding:0 11px }
  .route input::placeholder { font-size:.875rem }
}
</style>
