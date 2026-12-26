<script setup>
import { ref } from 'vue'
import { Eye, EyeOff } from '@lucide/vue'

const props = defineProps({ busy: Boolean, hasProgress: Boolean, trial: Boolean, error: String })
const emit = defineEmits(['submit', 'edit'])
const registering = ref(props.trial)
const username = ref('')
const password = ref('')
const visible = ref(false)
const importGuest = ref(true)
const validation = ref('')

function edit() {
  validation.value = ''
  emit('edit')
}

function selectMode(register) {
  if (register !== registering.value) {
    password.value = ''
    visible.value = false
    registering.value = register
    edit()
  }
}

function submit() {
  if (props.busy) return
  const name = username.value.trim()
  if (!/^[a-zA-Z0-9_]{3,24}$/.test(name)) {
    validation.value = '账号请用 3 至 24 位英文字母、数字或下划线。'
    return
  }
  const length = [...password.value].length
  if (length < 8 || length > 64 || !password.value.trim()) {
    validation.value = '密码请用 8 至 64 个字符，不能全是空格。'
    return
  }
  const credentials = { username: name, password: password.value }
  if (registering.value) credentials.importGuest = props.hasProgress && importGuest.value
  visible.value = false
  emit('submit', registering.value ? 'register' : 'login', credentials)
}
</script>

<template>
  <form class="account-form" @submit.prevent="submit" @input="edit">
    <div role="group" aria-label="账号操作" class="modes" :class="{ registering }">
      <button type="button" :disabled="busy" :aria-pressed="!registering" @click="selectMode(false)">登录</button>
      <button type="button" :disabled="busy" :aria-pressed="registering" @click="selectMode(true)">注册</button>
    </div>
    <p v-if="registering">
      {{ trial ? '注册会保留这次试玩的进度。' : '账号也是好友找到你的昵称。' }}请记好密码，暂不支持找回。
    </p>
    <p v-else>{{ trial ? '登录会回到原来的岛，试玩进度不会合并。' : '登录后继续经营你的小岛。' }}</p>
    <label for="username">账号</label>
    <input
      id="username"
      v-model="username"
      name="username"
      autocomplete="username"
      autocapitalize="none"
      spellcheck="false"
      autocorrect="off"
      placeholder="3 至 24 位英文字母、数字或下划线"
      :readonly="busy"
      required
    />
    <label for="password">密码</label>
    <div class="secret">
      <input
        id="password"
        v-model="password"
        :type="visible ? 'text' : 'password'"
        name="password"
        :autocomplete="registering ? 'new-password' : 'current-password'"
        :placeholder="registering ? '8 至 64 个字符' : '请输入密码'"
        autocapitalize="none"
        spellcheck="false"
        autocorrect="off"
        :readonly="busy"
        required
      />
      <button type="button" :aria-label="visible ? '隐藏密码' : '显示密码'" @click="visible = !visible">
        <span class="icon-swap"
          ><Transition name="icon"><EyeOff v-if="visible" :size="20" /><Eye v-else :size="20" /></Transition
        ></span>
      </button>
    </div>
    <label v-if="registering && hasProgress" class="transfer">
      <input v-model="importGuest" type="checkbox" :disabled="busy" />
      <span
        >将当前游客小岛转入新账号
        <small>{{ importGuest ? '转入后，需用新账号登录这座小岛。' : '保留原岛，新账号从 0 金币开始。' }}</small>
      </span>
    </label>
    <p v-if="validation || error" role="alert" class="error">{{ validation || error }}</p>
    <button class="primary" type="submit" :disabled="busy">
      {{ busy ? '正在登岛…' : registering ? '注册并登岛' : '登录小岛' }}
    </button>
  </form>
</template>
